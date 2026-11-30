"""Build the Chrome Web Store release of the extension.

    python scripts/build-extension.py

Copies chrome-extension/ to release/backlink-generator-extension/ with the live settings
(SITE = https://www.backlinkgenerator.in, no localhost permission), leaves out files the
store doesn't need, and zips it to release/backlink-generator-extension-v<version>.zip.
The source folder keeps its local test settings.
"""
import json, os, re, shutil, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "chrome-extension")
OUT = os.path.join(ROOT, "release")
DIR = os.path.join(OUT, "backlink-generator-extension")
LIVE = "https://www.backlinkgenerator.in"
SKIP = {"README.md", "report.html", "report.js", "report.css"}

# Empty the folder rather than deleting it: Windows refuses to delete a folder that's open
# (e.g. loaded unpacked in Chrome or open in Explorer).
os.makedirs(DIR, exist_ok=True)
for name in os.listdir(DIR):
    path = os.path.join(DIR, name)
    shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
shutil.copytree(SRC, DIR, dirs_exist_ok=True, ignore=lambda d, names: [n for n in names if n in SKIP or n.startswith(".")])

# Live site address.
cfg = os.path.join(DIR, "config.js")
text = open(cfg, encoding="utf-8").read()
text = re.sub(r'const SITE = "[^"]*";', f'const SITE = "{LIVE}";', text)
open(cfg, "w", encoding="utf-8", newline="\n").write(text)

# No localhost permission in the store build.
man_path = os.path.join(DIR, "manifest.json")
manifest = json.load(open(man_path, encoding="utf-8"))
manifest["host_permissions"] = [h for h in manifest.get("host_permissions", []) if "localhost" not in h and "127.0.0.1" not in h]
open(man_path, "w", encoding="utf-8", newline="\n").write(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")

# Safety check: nothing in the build may still point at the dev server.
for base, _, files in os.walk(DIR):
    for f in files:
        if f.endswith((".js", ".html", ".json", ".css")):
            body = open(os.path.join(base, f), encoding="utf-8").read()
            if re.search(r"localhost|127\.0\.0\.1", body) and not (f == "config.js" and f'"{LIVE}"' in body and "localhost" not in body.split("const SITE")[1].split(";")[0]):
                sys.exit(f"Release still mentions localhost in {f}; fix it before publishing.")

zip_path = os.path.join(OUT, f"backlink-generator-extension-v{manifest['version']}.zip")
if os.path.exists(zip_path): os.remove(zip_path)
with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
    for base, _, files in os.walk(DIR):
        for f in sorted(files):
            p = os.path.join(base, f)
            z.write(p, os.path.relpath(p, DIR).replace(os.sep, "/"))
names = zipfile.ZipFile(zip_path).namelist()
print(f"Version {manifest['version']}: {len(names)} files, {os.path.getsize(zip_path) // 1024} KB")
print("Folder:", DIR)
print("Zip:   ", zip_path)
for n in names: print("  ", n)
