"""Checks what build.py made against what the website and the app expect.

    python3 tool/voices/live/check.py <out-dir>
"""
import hashlib
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[3]
out = Path(sys.argv[1])
site = (root / "web/worker/siege/hear.ts").read_text(encoding="utf-8")
app = (root / "lib/siege/voice/gravel_store.dart").read_text(encoding="utf-8")

files = {name: (out / file, int(size.replace("_", ""))) for name, file, size in re.findall(
    r"'(gravel-[a-z0-9-]+)': \{ from: `\$\{GRAVEL\}/([\w.-]+)`, bytes: ([\d_]+) \}", site)}
wrong = [f"{name}: {path.name} is {path.stat().st_size} bytes, not {size}"
         for name, (path, size) in files.items() if path.stat().st_size != size]
wanted = re.findall(r"name: '([\w-]+)',\s*bytes: (\d+),\s*sha256: '(\w+)'", app)
for name, size, digest in wanted:
    data = files[name][0].read_bytes()
    if len(data) != int(size) or hashlib.sha256(data).hexdigest() != digest:
        wrong.append(f"{name}: not the file the app expects")
if wrong or len(files) != 10 or len(wanted) != 7:
    raise SystemExit("\n".join(wrong) or "The lists were not found.")
print("All as expected.")
