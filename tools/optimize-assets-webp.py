import os
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "public" / "assets"
LOSSLESS_FILES = {"ui_menu_32bit_v01.png"}

def convert_one(png_path: Path):
    webp_path = png_path.with_suffix(".webp")
    orig_size = png_path.stat().st_size
    with Image.open(png_path) as im:
        dims = im.size
        mode = "RGBA" if ("A" in im.getbands() or im.mode in ("P", "LA", "RGBA")) else "RGB"
        out_im = im.convert(mode)
        if png_path.name in LOSSLESS_FILES:
            out_im.save(webp_path, "WEBP", lossless=True, quality=100, method=4)
        else:
            out_im.save(webp_path, "WEBP", quality=88, method=4)
    with Image.open(webp_path) as check_im:
        assert check_im.size == dims, f"Dimension mismatch for {webp_path}"
    new_size = webp_path.stat().st_size
    png_path.unlink()
    return orig_size, new_size

pngs = sorted(ASSETS_DIR.rglob("*.png"))
with ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4)) as pool:
    results = list(pool.map(convert_one, pngs))

orig_total = sum(a for a, _ in results)
new_total = sum(b for _, b in results)
all_webp = sum(p.stat().st_size for p in ASSETS_DIR.rglob("*.webp"))
print(f"Converted {len(results)} remaining PNGs: {orig_total/1048576:.2f} MB -> {new_total/1048576:.2f} MB | All WebP total: {all_webp/1048576:.2f} MB")

# Update atlas metadata JSONs inside public/assets/
json_updated = 0
for jp in ASSETS_DIR.rglob("*.json"):
    txt = jp.read_text(encoding="utf-8")
    new_txt = re.sub(r'("image"\s*:\s*"[^"]+)\.png"', r'\1.webp"', txt)
    if new_txt != txt:
        jp.write_text(new_txt, encoding="utf-8")
        json_updated += 1
print(f"Updated {json_updated} atlas JSON files")

# Update runtime JS/CSS references in prototype/
proto_targets = [
    ROOT / "prototype" / "visuals-data.js",
    ROOT / "prototype" / "ui-art-data.js",
    ROOT / "prototype" / "icons-data.js",
    ROOT / "prototype" / "menu-icons-data.js",
    ROOT / "prototype" / "pantheon-effects.js",
    ROOT / "prototype" / "visuals.js",
    ROOT / "prototype" / "style.css",
]
for p in proto_targets:
    txt = p.read_text(encoding="utf-8")
    new_txt = re.sub(r'([a-zA-Z0-9_./-]+)\.png', r'\1.webp', txt)
    if new_txt != txt:
        p.write_text(new_txt, encoding="utf-8")
        print(f"Updated refs in {p.relative_to(ROOT)}")

# Update public/assets/...png references in assets/manifest.json
manifest = ROOT / "assets" / "manifest.json"
if manifest.exists():
    txt = manifest.read_text(encoding="utf-8")
    new_txt = re.sub(r'(public/assets/[a-zA-Z0-9_./-]+)\.png', r'\1.webp', txt)
    if new_txt != txt:
        manifest.write_text(new_txt, encoding="utf-8")
        print("Updated public/assets export paths in assets/manifest.json")
