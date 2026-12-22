"""Create host-ready and portable tester ZIPs from the compiled browser build."""
from pathlib import Path
import hashlib
import json
import zipfile
import stat

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
DIST = ROOT / "dist" / VERSION
REQUIRED = ("index.html", "boot.js", "gen/ui.js", "gen/worker.js",
            "gen/sim-worker.js", "gen/bbgm.css", "gen/reborn-version.txt",
            "test-guide.html", "credits.html", "LICENSE.txt",
            "THIRD-PARTY-NOTICES.txt", "editor/index.html", ".htaccess")
for name in REQUIRED:
    p = BUILD / name
    if not p.is_file() or not p.stat().st_size:
        raise SystemExit("Missing release file: " + name)
if (BUILD / "gen/reborn-version.txt").read_text().strip() != VERSION:
    raise SystemExit("Build version mismatch")
DIST.mkdir(parents=True, exist_ok=True)
files = sorted(p for p in BUILD.rglob("*") if p.is_file())
# Public packages omit developer diagnostics and source maps. The regular CI
# browser artifact retains them for development troubleshooting.
files = [p for p in files if not (p.name.endswith(".map") or p.name.endswith("-build.json") or p.name in {"ROADMAP.md","roadmap.js","test.html"})]
web = DIST / ("MOBA-GM-Reborn-" + VERSION + "-web.zip")
portable = DIST / ("MOBA-GM-Reborn-" + VERSION + "-portable.zip")
# Remove sourceMappingURL comments from deployed JS to avoid missing map requests.
def write_readable(z, name, data):
    entry = zipfile.ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = (stat.S_IFREG | 0o644) << 16
    z.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)


def add_build(z, prefix=""):
    for p in files:
        arc = prefix + p.relative_to(BUILD).as_posix()
        if p.parent.name == "gen" and p.suffix == ".js":
            text = p.read_text(encoding="utf-8")
            text = "\n".join(line for line in text.split("\n") if not line.startswith("//# sourceMappingURL="))
            write_readable(z, arc, text)
        else:
            write_readable(z, arc, p.read_bytes())

with zipfile.ZipFile(web, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    add_build(z)
with zipfile.ZipFile(portable, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    add_build(z, "build/")
    z.write(ROOT / "tools/server-reborn.cjs", "tools/server-reborn.cjs")
    z.write(ROOT / "PUBLIC-TEST.md", "PUBLIC-TEST.md")
    z.writestr("START-MOBA-GM.bat", '@echo off\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul || (echo Install Node.js 20 or newer, then try again. & pause & exit /b 1)\r\nnode tools\\server-reborn.cjs --open\r\npause\r\n')
    z.writestr("START-HERE.txt", "MOBA GM Reborn Public Test 1\nExtract this archive. Install Node.js 20 or newer if needed. Windows: double-click START-MOBA-GM.bat. Other systems: open a terminal here and run node tools/server-reborn.cjs --open. Keep the terminal open. Visit http://127.0.0.1:3040/ if the browser does not open. No npm install or compilation required. Export careers before switching origins or versions.\n")
for archive, prefix in [(web,""),(portable,"build/")]:
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        names = set(z.namelist())
        assert all(prefix+p in names for p in REQUIRED)
        web_names = [prefix + p.relative_to(BUILD).as_posix() for p in files]
        bad_modes = [n for n in web_names if ((z.getinfo(n).external_attr >> 16) & 0o444) != 0o444]
        if bad_modes:
            raise SystemExit('Unreadable web ZIP entries: ' + ', '.join(sorted(bad_modes)))
        assert not any(x.endswith(".map") or x.endswith("-build.json") or x.endswith("/roadmap.js") for x in names)
        assert z.read(prefix+"gen/reborn-version.txt").decode().strip() == VERSION
        print(archive.name, len(names), "files", archive.stat().st_size, "bytes")
(DIST / "SHA256SUMS.txt").write_text("".join(hashlib.sha256(p.read_bytes()).hexdigest()+"  "+p.name+"\n" for p in (web,portable)),encoding="utf-8")
