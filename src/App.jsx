import { useEffect, useRef, useState } from "react";
import { useOsc } from "./useOsc.js";
import { useMidi } from "./midi.js";
import { bus } from "./bus.js";
import NoiseGate from "./NoiseGate.jsx";
import Performance from "./Performance.jsx";
import MidiSetup from "./MidiSetup.jsx";

// Ardour OSC verbs we use. See: https://manual.ardour.org/using-control-surfaces/controlling-ardour-with-osc/
const OSC = {
  play: "/transport_play",
  stop: "/transport_stop",
  toggleRoll: "/toggle_roll",
  recToggle: "/rec_enable_toggle",
  addMarker: "/add_marker", // drops a marker at the playhead
  save: "/save_state",
};

// One-tap chapter buttons. Tweak these to match the ADHD Vibes episode structure.
const CHAPTERS = [
  { label: "Cold open", emoji: "❄️" },
  { label: "Intro", emoji: "👋" },
  { label: "Main segment", emoji: "🎙️" },
  { label: "Mask ON", emoji: "🎭" },
  { label: "Mask OFF", emoji: "🫧" },
  { label: "Tangent", emoji: "🌀" },
  { label: "Ad break", emoji: "💸" },
  { label: "Outro", emoji: "✅" },
];

const fmt = (ms) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(t / 3600)).padStart(2, "0");
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, "0");
  const s = String(t % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
};

export default function App() {
  const { status, send } = useOsc();
  const midi = useMidi();
  const [recording, setRecording] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [markers, setMarkers] = useState([]); // { t, label } relative to record start
  const timerRef = useRef(null);

  // Local elapsed clock, anchored to when we hit Record in the app.
  // This is the timeline our chapter export is written against.
  useEffect(() => {
    if (recording && startedAt != null) {
      timerRef.current = setInterval(() => setElapsed(Date.now() - startedAt), 250);
      return () => clearInterval(timerRef.current);
    }
  }, [recording, startedAt]);

  const toggleRecord = () => {
    send(OSC.recToggle);
    send(OSC.play);
    if (!recording) {
      setStartedAt(Date.now());
      setElapsed(0);
      setMarkers([]);
    }
    setRecording((r) => !r);
  };

  const stop = () => {
    send(OSC.stop);
    setRecording(false);
  };

  const tagChapter = (label) => {
    send(OSC.addMarker); // tell Ardour to drop a marker at the playhead
    const t = startedAt ? Date.now() - startedAt : 0;
    setMarkers((m) => [...m, { t, label }]);
  };

  const removeMarker = (i) => setMarkers((m) => m.filter((_, idx) => idx !== i));

  // Let the LX25+ (or any controller) drive the same actions as the buttons.
  // A ref keeps the bus subscription stable while always calling fresh handlers.
  const handlersRef = useRef({});
  handlersRef.current = {
    play: () => send(OSC.play),
    stop,
    rec: toggleRecord,
    chapter: tagChapter,
  };
  useEffect(() => {
    const offTransport = bus.on("transport", (which) => {
      const h = handlersRef.current;
      if (which === "play") h.play();
      else if (which === "stop") h.stop();
      else if (which === "rec") h.rec();
    });
    const offChapter = bus.on("chapter", (label) => handlersRef.current.chapter(label));
    return () => {
      offTransport();
      offChapter();
    };
  }, []);

  // Export chapters in the Podcast Namespace JSON format (podcasting 2.0).
  const exportChapters = () => {
    const doc = {
      version: "1.2.0",
      chapters: [...markers]
        .sort((a, b) => a.t - b.t)
        .map((m) => ({ startTime: Math.floor(m.t / 1000), title: m.label })),
    };
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `adhd-vibes-chapters-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dot = status === "open" ? "ok" : status === "connecting" ? "warn" : "bad";

  return (
    <div className="app">
      <header>
        <h1>ADHD&nbsp;Vibes <span className="muted">control</span></h1>
        <div className={`status ${dot}`}>
          <span className="led" /> bridge: {status}
        </div>
      </header>

      <section className="transport">
        <div className="clock">{fmt(elapsed)}</div>
        <div className="buttons">
          <button className="big play" onClick={() => send(OSC.play)}>▶ Play</button>
          <button className="big stop" onClick={stop}>■ Stop</button>
          <button className={`big rec ${recording ? "armed" : ""}`} onClick={toggleRecord}>
            ● {recording ? "Recording" : "Record"}
          </button>
          <button className="big" onClick={() => send(OSC.save)}>💾 Save</button>
        </div>
      </section>

      <NoiseGate send={send} />

      <Performance send={send} />

      <section className="chapters">
        <h2>Tag a chapter</h2>
        <p className="muted">
          One tap drops an Ardour marker <em>and</em> logs it on the timeline below.
        </p>
        <div className="grid">
          {CHAPTERS.map((c) => (
            <button key={c.label} className="chip" onClick={() => tagChapter(c.label)}>
              <span className="emoji">{c.emoji}</span>
              {c.label}
            </button>
          ))}
        </div>
      </section>

      <section className="log">
        <div className="log-head">
          <h2>Chapter log</h2>
          <button className="ghost" disabled={!markers.length} onClick={exportChapters}>
            ⬇ Export chapters JSON
          </button>
        </div>
        {markers.length === 0 ? (
          <p className="muted empty">No markers yet — hit Record, then tag as you go.</p>
        ) : (
          <ul>
            {[...markers]
              .map((m, i) => ({ ...m, i }))
              .sort((a, b) => a.t - b.t)
              .map((m) => (
                <li key={m.i}>
                  <code>{fmt(m.t)}</code>
                  <span>{m.label}</span>
                  <button className="x" onClick={() => removeMarker(m.i)}>✕</button>
                </li>
              ))}
          </ul>
        )}
      </section>

      <MidiSetup midi={midi} />

      <footer className="muted">
        Talks to Ardour 8 over OSC (port 3819). Enable it in Ardour:
        Preferences → Control Surfaces → Open Sound Control.
      </footer>
    </div>
  );
}
