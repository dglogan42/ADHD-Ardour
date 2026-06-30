// Tiny pub/sub so the MIDI layer, the on-screen buttons, and the panels all
// speak one shared vocabulary of semantic actions instead of wiring directly
// to each other. Actions:
//   "transport"      arg: "play" | "stop" | "rec"
//   "chapter"        arg: label string
//   "gate-toggle"    arg: none
//   "gate-threshold" arg: 0..1
//   "gate-range"     arg: 0..1
const listeners = new Map(); // event -> Set<fn>

export const bus = {
  on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(fn);
    return () => listeners.get(event)?.delete(fn);
  },
  emit(event, arg) {
    listeners.get(event)?.forEach((fn) => fn(arg));
  },
};
