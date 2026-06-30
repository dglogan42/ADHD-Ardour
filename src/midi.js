import { useEffect, useRef, useState } from "react";
import { bus } from "./bus.js";

// --- Nektar Impact LX25+ integration -----------------------------------------
// The LX25+ has 25 keys, 8 pots, 8 pads and transport buttons. Exactly which
// note/CC numbers it emits depends on the preset loaded on the device, so we
// ship sensible defaults AND a learn mode (see MidiSetup.jsx). Bindings persist.
//
// A binding maps a physical trigger -> a semantic action on the bus:
//   trigger: { kind: "note" | "cc", num }
//   action:  { type, arg }   // type matches a bus event; arg is its payload
//
// Continuous actions (gate-threshold / gate-range) read CC value/127.
// Momentary actions (chapter / transport / gate-toggle) fire on noteOn or CC>=64.

export const ACTIONS = [
  { type: "transport", arg: "play", label: "Transport: Play" },
  { type: "transport", arg: "stop", label: "Transport: Stop" },
  { type: "transport", arg: "rec", label: "Transport: Record" },
  { type: "gate-toggle", arg: null, label: "Noise gate: Engage/Bypass" },
  { type: "gate-threshold", arg: null, label: "Noise gate: Threshold (pot)" },
  { type: "gate-range", arg: null, label: "Noise gate: Reduction (pot)" },
  { type: "mask-wet", arg: null, label: "Voice mask: wet/dry (pot)" },
  { type: "overwhelm", arg: null, label: "Overwhelm: intensity (pot)" },
  { type: "chapter", arg: "Cold open", label: "Chapter: Cold open" },
  { type: "chapter", arg: "Intro", label: "Chapter: Intro" },
  { type: "chapter", arg: "Main segment", label: "Chapter: Main segment" },
  { type: "chapter", arg: "Mask ON", label: "Chapter: Mask ON" },
  { type: "chapter", arg: "Mask OFF", label: "Chapter: Mask OFF" },
  { type: "chapter", arg: "Tangent", label: "Chapter: Tangent" },
  { type: "chapter", arg: "Ad break", label: "Chapter: Ad break" },
  { type: "chapter", arg: "Outro", label: "Chapter: Outro" },
];

const actionKey = (a) => `${a.type}:${a.arg ?? ""}`;

// Action types that carry a continuous 0..1 value (pots/faders) rather than firing.
const CONTINUOUS = new Set(["gate-threshold", "gate-range", "mask-wet", "overwhelm"]);

// Best-guess defaults for a factory LX25+ preset. The 8 pads commonly send
// notes 36-43; the pots send CCs. These are a starting point — re-bind via Learn
// if your preset differs (the app will just work once learned).
const DEFAULT_BINDINGS = [
  { kind: "cc", num: 22, action: { type: "gate-threshold", arg: null } }, // pot 1
  { kind: "cc", num: 23, action: { type: "gate-range", arg: null } },     // pot 2
  { kind: "cc", num: 24, action: { type: "mask-wet", arg: null } },       // pot 3
  { kind: "cc", num: 25, action: { type: "overwhelm", arg: null } },      // pot 4
  { kind: "note", num: 36, action: { type: "chapter", arg: "Cold open" } },
  { kind: "note", num: 37, action: { type: "chapter", arg: "Intro" } },
  { kind: "note", num: 38, action: { type: "chapter", arg: "Main segment" } },
  { kind: "note", num: 39, action: { type: "chapter", arg: "Mask ON" } },
  { kind: "note", num: 40, action: { type: "chapter", arg: "Mask OFF" } },
  { kind: "note", num: 41, action: { type: "chapter", arg: "Tangent" } },
  { kind: "note", num: 42, action: { type: "chapter", arg: "Ad break" } },
  { kind: "note", num: 43, action: { type: "chapter", arg: "Outro" } },
];

const STORAGE_KEY = "lx25-bindings";

export const loadBindings = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return DEFAULT_BINDINGS;
};

const saveBindings = (b) => localStorage.setItem(STORAGE_KEY, JSON.stringify(b));

// Hook: connects to Web MIDI, routes the LX25+ to bus actions, exposes learn.
export function useMidi() {
  const [supported] = useState(() => typeof navigator !== "undefined" && !!navigator.requestMIDIAccess);
  const [device, setDevice] = useState(null); // human-readable input name
  const [bindings, setBindings] = useState(loadBindings);
  const [learning, setLearning] = useState(null); // action being learned, or null
  const [activity, setActivity] = useState(0); // bumps on every message (UI blink)

  const bindingsRef = useRef(bindings);
  const learningRef = useRef(learning);
  bindingsRef.current = bindings;
  learningRef.current = learning;

  const learn = (action) => setLearning(action);
  const cancelLearn = () => setLearning(null);
  const resetBindings = () => {
    setBindings(DEFAULT_BINDINGS);
    saveBindings(DEFAULT_BINDINGS);
  };

  useEffect(() => {
    if (!supported) return;
    let access;

    const onMessage = (e) => {
      const [status, d1, d2] = e.data;
      const cmd = status & 0xf0;
      let trigger = null;
      if (cmd === 0x90 && d2 > 0) trigger = { kind: "note", num: d1, value: d2 / 127 };
      else if (cmd === 0xb0) trigger = { kind: "cc", num: d1, value: d2 / 127 };
      if (!trigger) return;
      setActivity((n) => n + 1);

      // Learn mode: bind this trigger to the armed action, replacing any conflicts.
      const arming = learningRef.current;
      if (arming) {
        const next = bindingsRef.current
          .filter((b) => !(b.kind === trigger.kind && b.num === trigger.num)) // free the control
          .filter((b) => actionKey(b.action) !== actionKey(arming)) // unbind old trigger for this action
          .concat([{ kind: trigger.kind, num: trigger.num, action: { type: arming.type, arg: arming.arg } }]);
        setBindings(next);
        saveBindings(next);
        setLearning(null);
        return;
      }

      // Normal mode: dispatch any binding matching this trigger.
      for (const b of bindingsRef.current) {
        if (b.kind !== trigger.kind || b.num !== trigger.num) continue;
        const { type, arg } = b.action;
        if (CONTINUOUS.has(type)) {
          bus.emit(type, trigger.value); // pots: pass the 0..1 value through
        } else if (trigger.kind === "note" || trigger.value >= 0.5) {
          bus.emit(type, arg); // momentary: pads/buttons
        }
      }
    };

    const wire = () => {
      const inputs = [...access.inputs.values()];
      // Prefer a Nektar/Impact/LX device, else take the first input available.
      const pick =
        inputs.find((i) => /nektar|impact|lx\s?25|lx25/i.test(i.name || "")) || inputs[0] || null;
      inputs.forEach((i) => (i.onmidimessage = null));
      if (pick) {
        pick.onmidimessage = onMessage;
        setDevice(pick.name);
      } else {
        setDevice(null);
      }
    };

    navigator
      .requestMIDIAccess({ sysex: false })
      .then((a) => {
        access = a;
        wire();
        access.onstatechange = wire; // hot-plug the LX25+ any time
      })
      .catch(() => setDevice(null));

    return () => {
      if (access) {
        access.onstatechange = null;
        [...access.inputs.values()].forEach((i) => (i.onmidimessage = null));
      }
    };
  }, [supported]);

  return { supported, device, bindings, learning, learn, cancelLearn, resetBindings, activity, actionKey };
}
