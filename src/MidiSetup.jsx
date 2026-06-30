import { ACTIONS } from "./midi.js";

// Compact "controller" panel: shows the LX25+ connection + a learn table.
// Click "Learn" next to an action, then move the pad/pot/button on the LX25+.
export default function MidiSetup({ midi }) {
  const { supported, device, bindings, learning, learn, cancelLearn, resetBindings, activity, actionKey } = midi;

  if (!supported) {
    return (
      <section className="midi">
        <h2>Controller</h2>
        <p className="muted">
          This browser has no Web MIDI support. Use Chrome or Edge over <code>localhost</code>
          (Web MIDI is blocked on plain-HTTP LAN addresses).
        </p>
      </section>
    );
  }

  // Index bindings by action so we can show what each is mapped to.
  const byAction = new Map();
  for (const b of bindings) byAction.set(actionKey(b.action), b);
  const triggerLabel = (b) => (b ? `${b.kind.toUpperCase()} ${b.num}` : "—");

  return (
    <section className="midi">
      <div className="midi-head">
        <h2>Controller — Nektar LX25+</h2>
        <span className={`pill ${device ? "ok" : ""}`} key={activity}>
          {device ? `🎹 ${device}` : "no device"}
        </span>
      </div>

      <div className="midi-grid">
        {ACTIONS.map((a) => {
          const b = byAction.get(actionKey(a));
          const isLearning = learning && actionKey(learning) === actionKey(a);
          return (
            <div className={`midi-row ${isLearning ? "learning" : ""}`} key={actionKey(a)}>
              <span className="midi-label">{a.label}</span>
              <code className="midi-trigger">{triggerLabel(b)}</code>
              {isLearning ? (
                <button className="ghost armed" onClick={cancelLearn}>move a control…</button>
              ) : (
                <button className="ghost" onClick={() => learn(a)}>Learn</button>
              )}
            </div>
          );
        })}
      </div>

      <button className="link" onClick={resetBindings}>↺ Reset to LX25+ defaults</button>
      <p className="muted small">
        Pads → chapters, two pots → the noise gate, transport buttons → transport.
        If a control does nothing, hit Learn and wiggle it once.
      </p>
    </section>
  );
}
