#!/usr/bin/env bash
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)/extensions/rmt-auto"
DEST="/mnt/d/PokeIdleMulti/extensions/PokeIdleRmtAuto"
EXT_JSON="/mnt/d/PokeIdleMulti/extensions/extensions.json"
WIN_FOLDER='C:\Users\tauan\AppData\Local\PokeIdleMulti\extensions\PokeIdleRmtAuto'

mkdir -p "$DEST/src"
cp "$SRC/manifest.json" "$DEST/manifest.json"
cp "$SRC/src/"*.js "$DEST/src/"

python3 - "$EXT_JSON" "$WIN_FOLDER" <<'PY'
import hashlib, json, os, shutil, sys

ext_json, win_folder = sys.argv[1], sys.argv[2]
digest = hashlib.sha256(win_folder.encode("utf-16le")).hexdigest()[:32]
ext_id = "".join(chr(ord("a") + int(c, 16)) for c in digest)

data = []
if os.path.exists(ext_json):
    shutil.copy2(ext_json, ext_json + ".pre-rmt.bak")
    with open(ext_json, "r", encoding="utf-8-sig") as f:
        data = json.load(f)

entry = {
    "Id": ext_id,
    "Folder": win_folder,
    "Name": "PokeIdle RMT Auto",
    "Popup": None,
    "Icon": None,
    "Options": None,
    "OpensWindow": False,
}

updated = False
for i, item in enumerate(data):
    if item.get("Folder", "").lower() == win_folder.lower() or item.get("Id") == ext_id:
        data[i] = entry
        updated = True
        break
if not updated:
    data.append(entry)

with open(ext_json, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print(f"Instalado com sucesso: {ext_id} -> {win_folder}")
PY
