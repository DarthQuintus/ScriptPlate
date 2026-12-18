#!/usr/bin/env python3
"""Build ScriptPlate.js, the only script to install, from the files in "src".

    python3 build.py

src/main.js is the frame with the settings. The placeholders in it are replaced
by the store, the widget and the app.
"""

import pathlib
import re

root = pathlib.Path(__file__).resolve().parent
HEADER = "// Variables used by Scriptable.\n// These must be at the very top of the file. Do not edit.\n"

script = re.sub(r"^/\* (src/\w+\.js) \*/$", lambda m: (root / m[1]).read_text("utf-8").strip("\n"),
                (root / "src/main.js").read_text("utf-8"), flags=re.M)
(root / "ScriptPlate.js").write_text(HEADER + script, "utf-8")
print("Built ScriptPlate.js")
