import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const presetDirectory = resolve(root, "packages/builder/presets");
const sourcePath = resolve(presetDirectory, "presets.json");
const outputPath = resolve(presetDirectory, "presets-data.js");
const source = await readFile(sourcePath, "utf8");
const catalog = JSON.parse(source);

if (!Array.isArray(catalog)) {
  throw new TypeError("Preset catalog must be a JSON array");
}

const serialized = JSON.stringify(catalog)
  .replaceAll("<", "\\u003c")
  .replaceAll("\u2028", "\\u2028")
  .replaceAll("\u2029", "\\u2029");

await writeFile(
  outputPath,
  `globalThis.JSContextMenuPresetCatalog = ${serialized};\n`
);
