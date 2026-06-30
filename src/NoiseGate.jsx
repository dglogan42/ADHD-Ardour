import { useEffect, useRef, useState } from "react";
import { bus } from "./bus.js";

// --- Noise cancelling via Ardour's gate plugin -------------------------------
// A noise gate is the practical "noise cancelling" tool for podcasts: it mutes
// the signal whenever it drops below a threshold, so room tone / fan / keyboard
// hiss between sentences falls away.
//
// This panel drives a gate plugin already inserted on a track in Ardour via OSC.
// Ardour's plugin OSC commands (see the OSC control-surface manual) act on a
// strip + plugin by their 1-based index:
//
//   /strip/plugin/activate    [strip, plugin]
//   /strip/plugin/deactivate  [strip, plugin]
//   /strip/plugin/parameter   [strip, plugin, paramIndex, value]   // value 0..1
//
// Parameter *indexes* differ per plugin/build, so they're editable below — open
// "Calibrate" and nudge until Ardour's gate UI moves, then leave it.
// Setup in Ardour: drag "a-Gate" onto your voice track, note the track number.

const DEFAULTS = {
  strip: 1,
  plugin: 1,
  thresholdParam: 0, // index of "Threshold" on the gate
  rangeParam: 1,     // index of "Range" / reduction depth
};

// Map a slider's dB value into the 0..1 range Ardour expects for the parameter.
const norm = (val, min, max) => (val - min) / (max - min);

export default function NoiseGate({ send }) {
  const [cfg, setCfg] = useState(DEFAULTS);
  const [engaged, setEngaged] = useState(false);
  const [threshold, setThreshold] = useState(-45); // dB
  const [range, setRange] = useState(-40); // dB of attenuation when closed
  const [showCal, setShowCal] = useState(false);

  const setCfgField = (k) => (e) => setCfg((c) => ({ ...c, [k]: Number(e.target.value) }));

  const toggle = () => {
    const next = !engaged;
    setEngaged(next);
    send(next ? "/strip/plugin/activate" : "/strip/plugin/deactivate", cfg.strip, cfg.plugin);
  };

  const pushThreshold = (db) => {
    setThreshold(db);
    send("/strip/plugin/parameter", cfg.strip, cfg.plugin, cfg.thresholdParam, norm(db, -80, 0));
  };

  const pushRange = (db) => {
    setRange(db);
    send("/strip/plugin/parameter", cfg.strip, cfg.plugin, cfg.rangeParam, norm(db, -80, 0));
  };

  // Let the LX25+ pots/pad drive the gate. A pot sends 0..1, which we map onto
  // the -80..0 dB sliders. Refs keep the subscription stable across renders.
  const fnRef = useRef({});
  fnRef.current = { toggle, pushThreshold, pushRange };
  useEffect(() => {
    const toDb = (v) => Math.round(v * 80 - 80); // 0..1 -> -80..0 dB
    const offTog = bus.on("gate-toggle", () => fnRef.current.toggle());
    const offThr = bus.on("gate-threshold", (v) => fnRef.current.pushThreshold(toDb(v)));
    const offRng = bus.on("gate-range", (v) => fnRef.current.pushRange(toDb(v)));
    return () => {
      offTog();
      offThr();
      offRng();
    };
  }, []);

  return (
    <section className="gate">
      <div className="gate-head">
        <h2>Noise cancelling</h2>
        <button className={`toggle ${engaged ? "on" : ""}`} onClick={toggle}>
          <span className="knob" />
          {engaged ? "Engaged" : "Bypassed"}
        </button>
      </div>

      <div className={`sliders ${engaged ? "" : "dim"}`}>
        <label>
          <span>Threshold <em>{threshold} dB</em></span>
          <input
            type="range" min={-80} max={0} step={1} value={threshold}
            onChange={(e) => pushThreshold(Number(e.target.value))}
          />
          <small>Quieter than this = gated out. Set just below your speaking level.</small>
        </label>

        <label>
          <span>Reduction <em>{range} dB</em></span>
          <input
            type="range" min={-80} max={0} step={1} value={range}
            onChange={(e) => pushRange(Number(e.target.value))}
          />
          <small>How hard the gate clamps down on the noise floor.</small>
        </label>
      </div>

      <button className="link" onClick={() => setShowCal((s) => !s)}>
        {showCal ? "▾ Calibrate" : "▸ Calibrate"} (strip &amp; plugin indexes)
      </button>

      {showCal && (
        <div className="cal">
          <label>Track # <input type="number" min={1} value={cfg.strip} onChange={setCfgField("strip")} /></label>
          <label>Plugin # <input type="number" min={1} value={cfg.plugin} onChange={setCfgField("plugin")} /></label>
          <label>Threshold param <input type="number" min={0} value={cfg.thresholdParam} onChange={setCfgField("thresholdParam")} /></label>
          <label>Range param <input type="number" min={0} value={cfg.rangeParam} onChange={setCfgField("rangeParam")} /></label>
          <p className="muted">
            In Ardour: add <code>a-Gate</code> to your voice track. Track # is its mixer
            position; Plugin # is its slot on that track. Nudge a slider and watch the gate's
            own UI move to confirm the param indexes line up.
          </p>
        </div>
      )}
    </section>
  );
}
