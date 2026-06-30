import { useEffect, useRef, useState } from "react";
import { bus } from "./bus.js";

// --- Live "masking" performance ----------------------------------------------
// Two faders you ride during a take (pots 3 & 4 on the LX25+ by default):
//
//   Mask wet/dry  -> a plugin parameter on the voice strip (your comp/mask chain).
//                    Sent as /strip/plugin/parameter [strip, plugin, param, 0..1].
//   Overwhelm     -> the fader of a track playing the Overwhelm bed.
//                    Sent as /strip/fader [strip, 0..1].
//
// Targets are session-specific, so the indexes are editable under "Calibrate".
// Ride them together and the effort to mask + the sensory load rise as one.

const MASK_DEFAULTS = { strip: 1, plugin: 2, param: 0 }; // voice strip, mask plugin slot
const OVERWHELM_STRIP = 3; // a track playing the Overwhelm bed

export default function Performance({ send }) {
  const [mask, setMask] = useState(0); // 0..1
  const [load, setLoad] = useState(0); // 0..1
  const [cfg, setCfg] = useState({ ...MASK_DEFAULTS, owStrip: OVERWHELM_STRIP });
  const [showCal, setShowCal] = useState(false);
  const setField = (k) => (e) => setCfg((c) => ({ ...c, [k]: Number(e.target.value) }));

  const pushMask = (v) => {
    setMask(v);
    send("/strip/plugin/parameter", cfg.strip, cfg.plugin, cfg.param, v);
  };
  const pushLoad = (v) => {
    setLoad(v);
    send("/strip/fader", cfg.owStrip, v);
  };

  // Pots (via the bus) ride the same faders the on-screen sliders do.
  const fnRef = useRef({});
  fnRef.current = { pushMask, pushLoad };
  useEffect(() => {
    const offMask = bus.on("mask-wet", (v) => fnRef.current.pushMask(v));
    const offLoad = bus.on("overwhelm", (v) => fnRef.current.pushLoad(v));
    return () => {
      offMask();
      offLoad();
    };
  }, []);

  const pct = (v) => `${Math.round(v * 100)}%`;

  return (
    <section className="perf">
      <h2>Performance — mask &amp; overwhelm</h2>
      <p className="muted">Ride these live (LX25+ pots 3 &amp; 4). 0% = the real voice.</p>

      <div className="sliders">
        <label>
          <span>🎭 Mask <em>{pct(mask)}</em></span>
          <input type="range" min={0} max={1} step={0.01} value={mask}
            onChange={(e) => pushMask(Number(e.target.value))} />
          <small>Flattens the voice toward the "acceptable" broadcast tone.</small>
        </label>
        <label>
          <span>🌀 Overwhelm <em>{pct(load)}</em></span>
          <input type="range" min={0} max={1} step={0.01} value={load}
            onChange={(e) => pushLoad(Number(e.target.value))} />
          <small>Brings up the sensory-load bed underneath.</small>
        </label>
      </div>

      <button className="link" onClick={() => setShowCal((s) => !s)}>
        {showCal ? "▾ Calibrate" : "▸ Calibrate"} (OSC targets)
      </button>
      {showCal && (
        <div className="cal">
          <label>Mask: track # <input type="number" min={1} value={cfg.strip} onChange={setField("strip")} /></label>
          <label>Mask: plugin # <input type="number" min={1} value={cfg.plugin} onChange={setField("plugin")} /></label>
          <label>Mask: param # <input type="number" min={0} value={cfg.param} onChange={setField("param")} /></label>
          <label>Overwhelm: track # <input type="number" min={1} value={cfg.owStrip} onChange={setField("owStrip")} /></label>
          <p className="muted">
            Mask rides a plugin parameter on the voice strip (a dry/wet or drive control on
            your comp/mask chain). Overwhelm rides the fader of a track playing the
            <code> Overwhelm</code> bed — render the Nyquist generator to a clip and loop it there.
          </p>
        </div>
      )}
    </section>
  );
}
