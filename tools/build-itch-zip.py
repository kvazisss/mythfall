import os
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAGE_DIR = ROOT / "dist" / "itch"
ZIP_PATH = ROOT / "dist" / "mythfall_itch_v0.0.4.zip"

TEXT_EXTS = {".html", ".js", ".css"}
SKIP_ASSET_EXTS = {".json"}
SKIP_PROTO_FILES = {"pikabu-sdk.js", "README.md"}


def patch_index_for_itch(html: str) -> str:
    # Remove Pikabu SDK and pikabu-sdk.js script tags
    html = re.sub(r'\s*<script[^>]*games\.pikabu\.ru/sdk/sdk\.js[^>]*></script>', "", html)
    html = re.sub(r'\s*<script[^>]*pikabu-sdk\.js[^>]*></script>', "", html)
    # Remove inline GamePush loader script before </body>
    html = re.sub(r'\s*<script>\s*window\.onGPInit\s*=[\s\S]*?</script>', "", html)
    # Inject itch.io demo mode flag right before </head>
    html = html.replace(
        "</head>",
        '  <script>window.__MYTHFALL_DEMO__ = true;</script>\n</head>',
        1,
    )
    return html


def build():
    if STAGE_DIR.exists():
        shutil.rmtree(STAGE_DIR)
    STAGE_DIR.mkdir(parents=True, exist_ok=True)

    proto_dir = ROOT / "prototype"
    rewrites = 0
    for src in sorted(proto_dir.iterdir()):
        if not src.is_file() or src.name in SKIP_PROTO_FILES:
            continue
        dst = STAGE_DIR / src.name
        if src.suffix.lower() in TEXT_EXTS:
            text = src.read_text(encoding="utf-8")
            count = text.count("../public/")
            if count:
                text = text.replace("../public/", "public/")
                rewrites += count
            if src.name == "index.html":
                text = patch_index_for_itch(text)
            dst.write_text(text, encoding="utf-8", newline="\n")
        else:
            shutil.copy2(src, dst)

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

    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        names = set(zf.namelist())
        assert "index.html" in names, "index.html missing from ZIP root!"
        assert "app.js" in names, "app.js missing from ZIP root!"
        assert "pikabu-sdk.js" not in names, "pikabu-sdk.js should not be in itch ZIP!"
        idx = zf.read("index.html").decode("utf-8")
        assert "__MYTHFALL_DEMO__ = true" in idx, "demo flag missing from index.html!"
        assert "pikabu.ru" not in idx, "pikabu.ru still in itch index.html!"
        assert "onGPInit" not in idx, "GamePush still in itch index.html!"

    size_mb = ZIP_PATH.stat().st_size / (1024 * 1024)
    print(f"Built {ZIP_PATH}")
    print(f"Files: {file_count} (assets: {asset_count}, path rewrites: {rewrites})")
    print(f"Archive size: {size_mb:.2f} MB")


if __name__ == "__main__":
    build()
