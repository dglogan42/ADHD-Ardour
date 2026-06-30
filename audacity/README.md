# ADHD Vibes — Audacity edition

The Ardour tooling, ported to [Audacity](https://www.audacityteam.org/)'s own
extension points. Same jobs (noise cancelling, chapter tagging, transport), native
mechanisms.

| Job | Ardour build | Audacity build |
| --- | --- | --- |
| Noise cancelling | a-Gate via OSC | **`adhd-vibes-noise-gate.ny`** (Nyquist effect) |
| Chapters | OSC markers + JSON | **label track** + JSON (`control.py`) |
| Control surface | OSC + Web MIDI | **mod-script-pipe** (`control.py`) |

## 1. Noise gate plugin (`adhd-vibes-noise-gate.ny`)

A speech-tuned gate: soft knee, asymmetric attack/release, adjustable reduction
floor. Install it one of two ways:

- **Tools > Nyquist Plug-in Installer…**, pick the `.ny`, then enable it in
  **Tools > Add / Remove Plug-ins**; or
- copy it into Audacity's `Plug-Ins` folder (Linux: `~/.audacity-files/plug-ins/`
  or `~/.local/share/audacity/Plug-Ins/`) and restart.

It then appears at the bottom of the **Effect** menu as "ADHD Vibes Noise Gate".
Select a clip, run it, tune Threshold to sit just under your speaking level.

> Audacity ships a built-in Noise Gate and Noise Reduction too — this one exists so
> the gating is tuned for the show and tweakable/scriptable as a plain-text plugin.

### `adhd-vibes-voice-mask.ny` — the "masking" effect

The show's thematic centrepiece, as a plugin. It does the *opposite* of help:
deliberately over-compresses and flattens the voice into a polished, affect-less
"acceptable" broadcast tone (heavy squash + body cut + air roll-off). The **Mask
amount** control is a wet/dry blend — 0% is the real, unflattened voice (breath and
all), 100% is fully masked. Automate that one control to perform the mask slipping
on and off, or A/B masked vs unmasked in a single click. Installs the same way as
the gate.

## 2. Control surface (`control.py`)

The Audacity-side equivalent of the OSC control surface. Drives transport and tags
chapters against a clock that starts on Record, then exports.

Enable the pipe once: **Edit > Preferences > Modules > mod-script-pipe = Enabled**,
restart Audacity. Then:

```bash
python3 control.py
```

Keys: `p` play · `s` stop · `r` record (starts the clock) · `1`–`8` tag a chapter ·
`x` export · `q` quit. If the pipe isn't found it still runs offline for tagging +
export — only transport needs Audacity live.

## 3. Chapters out

On export you get two files:

- `adhd-vibes-labels-YYYY-MM-DD.txt` — import via **File > Import > Labels** to drop
  every chapter onto a label track at the right time.
- `adhd-vibes-chapters-YYYY-MM-DD.json` — Podcasting 2.0 chapters, identical to the
  web control surface's output, ready for your feed.

## Status

The Nyquist gate is written to idiomatic Nyquist but hasn't been run in Audacity
yet — load it, test on a clip, and adjust if a control misbehaves. `control.py`
compiles clean and follows Audacity's official pipe protocol.
