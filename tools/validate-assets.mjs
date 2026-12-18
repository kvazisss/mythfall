import { readFile, stat } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse((await readFile(resolve(root, "assets/manifest.json"), "utf8")).replace(/^\uFEFF/, ""));
const statuses = ["planned", "prompt_ready", "generated", "processed", "validated", "approved"];
const ids = new Set();
const atlasKeys = new Set();
const errors = [];
const counts = Object.fromEntries(statuses.map(status => [status, 0]));
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

async function fileExists(assetPath, prefix, problem) {
  if (typeof assetPath !== "string" || !assetPath.startsWith(prefix) ||
      assetPath.split("/").includes("..") || assetPath.includes("\\")) {
    problem("неверный путь " + assetPath);
    return false;
  }
  const absolute = resolve(root, assetPath);
  const local = relative(root, absolute);
  if (isAbsolute(local) || local.startsWith(".." + sep) ||
      !(await stat(absolute).catch(() => null))?.isFile()) {
    problem("файл отсутствует " + assetPath);
    return false;
  }
  return true;
}

for (const asset of manifest.assets) {
  const problem = message => errors.push(asset.id + " · " + message);
  if (!/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(asset.id) || ids.has(asset.id)) {
    problem("некорректный или дублирующийся ID");
  }
  ids.add(asset.id);
  if (atlasKeys.has(asset.atlasKey)) problem("дублирующийся ключ атласа");
  atlasKeys.add(asset.atlasKey);
  const stage = statuses.indexOf(asset.status);
  if (stage < 0) problem("некорректный статус");
  else counts[asset.status]++;
  if (stage >= 2 && !asset.sourcePath) problem("отсутствует ссылка на исходник");
  if (stage >= 3 && !asset.processedPath) problem("отсутствует ссылка на обработанный файл");
  if (asset.sourcePath) {
    await fileExists(asset.sourcePath, asset.category === "preview" ? "assets/previews/" : "assets/source/", problem);
  }
  for (const reference of asset.sourcePaths ?? []) {
    await fileExists(reference, "assets/source/", problem);
  }
  if (asset.processedPath) {
    const prefix = asset.category === "preview" ? "assets/previews/" : "assets/processed/";
    if (await fileExists(asset.processedPath, prefix, problem) && asset.processedPath.endsWith(".png")) {
      const png = await readFile(resolve(root, asset.processedPath));
      if (png.length < 26 || !png.subarray(0, 8).equals(pngSignature)) {
        problem("неверный заголовок PNG");
      } else if (asset.frameCount !== null) {
        const width = png.readUInt32BE(16);
        const height = png.readUInt32BE(20);
        const { frameWidth, frameHeight, frameCount, pivot } = asset;
        if (!frameWidth || !frameHeight || width % frameWidth || height % frameHeight ||
            (width / frameWidth) * (height / frameHeight) !== frameCount) {
          problem("размер PNG не совпадает с сеткой кадров");
        }
        if (pivot && (pivot.x < 0 || pivot.y < 0 || pivot.x >= frameWidth || pivot.y >= frameHeight)) {
          problem("pivot находится за пределами ячейки");
        }
        if (["hero", "enemy", "prop"].includes(asset.category) && png[25] !== 6) {
          problem("ожидается PNG RGBA");
        }
        for (const clip of Object.values(asset.animations)) {
          if (!Number.isFinite(clip.fps) || clip.fps <= 0 ||
              !clip.frames.every(frame => Number.isInteger(frame) && frame >= 0 && frame < frameCount)) {
            problem("некорректные данные анимации");
          }
        }
      }
    }
  }
  for (const [assetPath, prefix] of [[asset.exportPath, "public/assets/"], [asset.importMetadata, "public/assets/"]]) {
    if (assetPath) await fileExists(assetPath, prefix, problem);
  }
  if (asset.uiIcon) {
    const { atlas, metadata, key } = asset.uiIcon;
    await fileExists(atlas, "public/assets/icons/", problem);
    if (await fileExists(metadata, "public/assets/icons/", problem)) {
      const icons = JSON.parse(await readFile(resolve(root, metadata), "utf8"));
      if (!Object.hasOwn(icons.frames ?? {}, key) || !atlas.endsWith("/" + icons.image)) {
        problem("не найдена ячейка значка в атласе");
      }
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ records: ids.size, ...counts }));
}

