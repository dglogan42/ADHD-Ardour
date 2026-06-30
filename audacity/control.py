#!/usr/bin/env python3
"""ADHD Vibes — Audacity control surface.

The Ardour build talks OSC; Audacity exposes a local named pipe (mod-script-pipe).
This script is the Audacity-side equivalent of that control surface:

  * transport  : Play / Stop / Record over the scripting pipe
  * chapters   : one-key tagging against a clock that starts on Record
  * export     : writes an Audacity label file (File > Import > Labels) AND a
                 Podcasting 2.0 chapters.json — the same format the web UI emits

Enable the pipe first: Audacity > Edit > Preferences > Modules >
mod-script-pipe = Enabled, then restart Audacity. If the pipe isn't found this
still runs fully offline for chapter tagging + export; only transport needs it.

Run:  python3 control.py
"""

import json
import os
import sys
import time
from datetime import date

# --- Scripting-pipe plumbing (per Audacity's official pipe_test.py) -----------
if sys.platform == "win32":
    TONAME = "\\\\.\\pipe\\ToSrvPipe"
    FROMNAME = "\\\\.\\pipe\\FromSrvPipe"
    EOL = "\r\n\0"
else:
    TONAME = "/tmp/audacity_script_pipe.to." + str(os.getuid())
    FROMNAME = "/tmp/audacity_script_pipe.from." + str(os.getuid())
    EOL = "\n"

CHAPTERS = [
    ("1", "Cold open"),
    ("2", "Intro"),
    ("3", "Main segment"),
    ("4", "Mask ON"),
    ("5", "Mask OFF"),
    ("6", "Tangent"),
    ("7", "Ad break"),
    ("8", "Outro"),
]


class Audacity:
    """Thin wrapper over the scripting pipe; degrades gracefully if absent."""

    def __init__(self):
        self.tofile = None
        self.fromfile = None
        try:
            if os.path.exists(TONAME) and os.path.exists(FROMNAME):
                self.tofile = open(TONAME, "w")
                self.fromfile = open(FROMNAME, "r")
        except OSError:
            self.tofile = self.fromfile = None

    @property
    def connected(self):
        return self.tofile is not None and self.fromfile is not None

    def do(self, command):
        if not self.connected:
            print(f"  (offline — would send: {command})")
            return ""
        self.tofile.write(command + EOL)
        self.tofile.flush()
        # Read the response up to the trailing blank line.
        result = ""
        line = ""
        while True:
            line = self.fromfile.readline()
            if line == "\n" and result:
                break
            if line == "":
                break
            result += line
        return result


def fmt(seconds):
    s = int(seconds)
    return f"{s // 3600:02d}:{(s % 3600) // 60:02d}:{s % 60:02d}"


def export(markers):
    if not markers:
        print("No chapters to export.")
        return
    markers = sorted(markers, key=lambda m: m["t"])
    stamp = date.today().isoformat()

    # 1) Audacity label track: start<TAB>end<TAB>text  (point labels: start==end)
    labels_path = f"adhd-vibes-labels-{stamp}.txt"
    with open(labels_path, "w") as f:
        for m in markers:
            f.write(f"{m['t']:.3f}\t{m['t']:.3f}\t{m['label']}\n")

    # 2) Podcasting 2.0 chapters.json (same shape as the web control surface)
    chapters_path = f"adhd-vibes-chapters-{stamp}.json"
    doc = {
        "version": "1.2.0",
        "chapters": [{"startTime": int(m["t"]), "title": m["label"]} for m in markers],
    }
    with open(chapters_path, "w") as f:
        json.dump(doc, f, indent=2)

    print(f"Wrote {labels_path} (File > Import > Labels) and {chapters_path}")


def main():
    aud = Audacity()
    print("ADHD Vibes — Audacity control")
    print("  pipe:", "connected" if aud.connected else "offline (transport disabled)")
    print("  keys: p=play  s=stop  r=record(start clock)  1-8=tag chapter  x=export  q=quit")
    for key, label in CHAPTERS:
        print(f"        {key} = {label}")

    started_at = None
    markers = []

    while True:
        try:
            cmd = input("> ").strip().lower()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not cmd:
            continue
        if cmd == "q":
            break
        elif cmd == "p":
            aud.do("Play")
        elif cmd == "s":
            aud.do("Stop")
        elif cmd == "r":
            aud.do("Record1stChoice")
            started_at = time.time()
            markers = []
            print("  recording — clock started")
        elif cmd == "x":
            export(markers)
        else:
            match = next((lbl for k, lbl in CHAPTERS if k == cmd), None)
            if match:
                t = (time.time() - started_at) if started_at else 0.0
                markers.append({"t": t, "label": match})
                print(f"  [{fmt(t)}] {match}")
            else:
                print("  unknown key")

    if markers:
        export(markers)
    print("bye")


if __name__ == "__main__":
    main()
