# ADHD Vibes — Control

> A touch-friendly web control surface for [Ardour](https://ardour.org) — drive transport,
> tag podcast chapters, ride a noise gate, and map it all to a Nektar LX25+. Built for the
> *ADHD Vibes* podcast to take the executive-function tax out of recording.

![License: MIT](https://img.shields.io/badge/License-MIT-purple.svg)
![Stack](https://img.shields.io/badge/stack-Vite%20%2B%20React%20%2B%20Node-cyan.svg)
![Ardour](https://img.shields.io/badge/Ardour-8%20OSC-green.svg)

A web-based **OSC control surface + chapter tagger + noise-gate remote** for
[Ardour](https://ardour.org), built for the *ADHD Vibes* podcast. Run it on your laptop or a
tablet next to the mic and drive transport, drop named chapter markers, and engage noise
cancelling with one tap — or with the pads and pots of a Nektar Impact LX25+.

> **Using Audacity instead of Ardour?** There's a native port in [`audacity/`](audacity/) —
> a Nyquist noise-gate plugin, label-track chapters, and a `mod-script-pipe` control
> script that exports the same Podcasting 2.0 chapters JSON.

## Screenshots / demo

<!-- Drop a still in docs/screenshot.png and a screen capture in docs/demo.gif.
     Capture the running UI at http://localhost:5173 (transport, noise gate, chapter
     chips, controller panel). On Linux, Peek or `wf-recorder` make quick GIFs. -->

| Control surface | Live tagging demo |
| --- | --- |
| ![ADHD Vibes control surface](docs/screenshot.png) | ![Usage demo](docs/demo.gif) |

_Placeholders — add `docs/screenshot.png` and `docs/demo.gif` and they'll render here._

## Why a bridge?

Browsers can't speak OSC (it rides on UDP). So there's a tiny Node process in the middle:

```
Browser (Vite + React)  ⇄ WebSocket :8088 ⇄  bridge  ⇄ OSC/UDP :3819 ⇄  Ardour
```

- `server/bridge.mjs` — forwards JSON ⇄ OSC both directions, auto-relays Ardour feedback.
- `src/` — the React control surface (transport, one-tap chapter buttons, chapter log + export).

## One-time Ardour setup

1. **Edit → Preferences → Control Surfaces**
2. Tick **Open Sound Control (OSC)**, then **Show Protocol Settings**.
3. Confirm the port is **3819** and set "Gain" feedback if you want metering later.
4. Leave Ardour running with a session open.

## Run it

```bash
npm install
npm run dev        # starts the bridge AND the Vite UI together
```

- UI: http://localhost:5173 (also exposed on your LAN — open it from a tablet)
- Bridge: ws://localhost:8088

To point at Ardour on another machine:

```bash
ARDOUR_HOST=192.168.1.50 npm run bridge
```

## Starter session (Host + Guest tracks with a gate)

So the noise-cancelling panel works the moment you open a session, there's a Lua
setup script that builds Host + Guest audio tracks with Ardour's gate inserted as
the first plugin on each (bypassed, ready to engage).

- Quick run: in Ardour open **Window > Scripting**, paste
  `ardour/adhd_vibes_setup_console.lua`, press Enter.
- Reusable button: the same script is installed as an EditorAction at
  `~/.config/ardour8/scripts/adhd_vibes_setup.lua` — find it in Ardour's Script Manager.

Host becomes **OSC strip 1** with the gate as **plugin 1**, which matches the
control surface defaults. After running it once, **Session > Save As Template**
("ADHD Vibes") to spin up every episode the same way.

If the script prints "no gate found", your build names the gate differently —
check the plugin list and add its id to `GATE_IDS` at the top of the script.

## Nektar LX25+ controller

The UI reads the LX25+ over the **Web MIDI API** (Chrome/Edge, over `localhost`).
Pads → chapters, two pots → the gate's threshold/reduction, transport buttons →
transport. Numbers depend on the device preset, so every action has a **Learn**
button: arm it, wiggle the control, done. Bindings persist in localStorage.

## What it does

- **Transport**: Play / Stop / Record (arm + roll) / Save, over OSC.
- **Chapter tagging**: each chip drops an Ardour marker *and* logs `{ time, label }` against
  a clock that starts when you hit Record. Single continuous take = accurate chapter times.
- **Export**: writes a Podcasting 2.0 `chapters` JSON you can attach to your feed.

## Known limits / v2 ideas

- Chapter times are anchored to the app's Record press, not Ardour's playhead. For
  multi-take editing, switch to reading Ardour's transport position via OSC feedback
  (`/transport_frame`, `/position/smpte`) — the bridge already relays feedback to the UI.
- `/add_marker` creates an *unnamed* marker in Ardour; the names live in this app's log.
  A future Lua action script in Ardour could consume the exported JSON and rename markers.
- Add metering: Ardour can stream strip meters over OSC — wire them to a VU in React.

## License

Released under the [MIT License](LICENSE). © 2026 David Logan.
