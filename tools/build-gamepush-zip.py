import os
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAGE_DIR = ROOT / "dist" / "gamepush"
ZIP_PATH = ROOT / "dist" / "mythfall_gamepush_v0.0.4.zip"

TEXT_EXTS = {".html", ".js", ".css"}
SKIP_ASSET_EXTS = {".json"}


def build():
    if STAGE_DIR.exists():
        shutil.rmtree(STAGE_DIR)
    STAGE_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Copy prototype/* directly into root of archive and rewrite ../public/ -> public/
    proto_dir = ROOT / "prototype"
    rewrites = 0
    for src in sorted(proto_dir.iterdir()):
        if not src.is_file():
            continue
        dst = STAGE_DIR / src.name
        if src.suffix.lower() in TEXT_EXTS:
            text = src.read_text(encoding="utf-8")
            count = text.count("../public/")
            if count:
                text = text.replace("../public/", "public/")
                rewrites += count
            dst.write_text(text, encoding="utf-8", newline="\n")
        else:
            shutil.copy2(src, dst)

    # 2. Copy public/assets/* (excluding unused .json metadata)
    assets_src = ROOT / "public" / "assets"
    assets_dst = STAGE_DIR / "public" / "assets"
    asset_count = 0
    for dirpath, _, filenames in os.walk(assets_src):
        rel = Path(dirpath).relative_to(assets_src)
        target_dir = assets_dst / rel
        target_dir.mkdir(parents=True, exist_ok=True)
        for fn in sorted(filenames):
            src = Path(dirpath) / fn
            if src.suffix.lower() in SKIP_ASSET_EXTS:
                continue
            shutil.copy2(src, target_dir / fn)
            asset_count += 1

    # 3. Pack contents of STAGE_DIR so index.html is strictly at ZIP root
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    file_count = 0
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for dirpath, _, filenames in os.walk(STAGE_DIR):
            for fn in sorted(filenames):
                full = Path(dirpath) / fn
                arcname = full.relative_to(STAGE_DIR).as_posix()
                zf.write(full, arcname)
                file_count += 1

    # 4. Sanity check ZIP root
    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        names = set(zf.namelist())
        assert "index.html" in names, "index.html missing from ZIP root!"
        assert "app.js" in names, "app.js missing from ZIP root!"
        assert "style.css" in names, "style.css missing from ZIP root!"
        for n in names:
            assert not n.startswith("/") and ".." not in n, f"Bad archive path: {n}"

    size_mb = ZIP_PATH.stat().st_size / (1024 * 1024)
    print(f"Built {ZIP_PATH}")
    print(f"Files: {file_count} (assets: {asset_count}, path rewrites: {rewrites})")
    print(f"Archive size: {size_mb:.2f} MB")


if __name__ == "__main__":
    build()
