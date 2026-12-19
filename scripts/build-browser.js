import * as esbuild from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const core = resolve(root, "packages/core");
const builder = resolve(root, "packages/builder");
const webComponent = resolve(root, "packages/web-component");
const reactPackage = resolve(root, "packages/react");
const vuePackage = resolve(root, "packages/vue");

function emitDeclarations(project) {
  const tsc = resolve(root, "node_modules/typescript/lib/tsc.js");
  const result = spawnSync(process.execPath, [tsc, "-p", project], {
    cwd: root,
    stdio: "inherit"
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function coreGlobal() {
  return {
    name: "js-contextmenu-global",
    setup(build) {
      build.onResolve({ filter: /^@octolo\/js-contextmenu$/ }, (args) => ({
        path: args.path,
        namespace: "js-contextmenu-global"
      }));
      build.onLoad({ filter: /.*/, namespace: "js-contextmenu-global" }, () => ({
        contents: `const api = globalThis.JSContextMenu;
export const createContextMenu = api.createContextMenu;
export const createContextMenuDiscovery = api.createContextMenuDiscovery;
export const createTooltipDiscovery = api.createTooltipDiscovery;
export const DEFAULT_CLASS_NAMES = api.DEFAULT_CLASS_NAMES;
export const escapeText = api.escapeText;
export const iconPreview = api.iconPreview;
export const mergeClassNames = api.mergeClassNames;
export const resolveAction = api.resolveAction;
export const resolveIcon = api.resolveIcon;
`,
        loader: "js"
      }));
    }
  };
}

for (const directory of [core, builder, webComponent, reactPackage, vuePackage]) {
  await rm(resolve(directory, "dist"), { recursive: true, force: true });
}

await mkdir(resolve(core, "dist"), { recursive: true });
await mkdir(resolve(core, "browser"), { recursive: true });

await esbuild.build({
  absWorkingDir: core,
  entryPoints: [resolve(core, "src/index.ts")],
  outfile: resolve(core, "dist/index.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  sourcemap: true,
  logLevel: "warning"
});

await esbuild.build({
  absWorkingDir: core,
  entryPoints: [resolve(core, "src/index.ts")],
  outfile: resolve(core, "browser/js-contextmenu.js"),
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "JSContextMenu",
  platform: "browser",
  target: "es2022",
  logLevel: "warning"
});

emitDeclarations("packages/core/tsconfig.json");

await mkdir(resolve(builder, "dist"), { recursive: true });
await mkdir(resolve(builder, "browser"), { recursive: true });

await esbuild.build({
  absWorkingDir: builder,
  entryPoints: [resolve(builder, "src/index.ts")],
  outfile: resolve(builder, "dist/index.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: ["@octolo/js-contextmenu"],
  sourcemap: true,
  logLevel: "warning"
});

await esbuild.build({
  absWorkingDir: builder,
  entryPoints: [resolve(builder, "src/index.ts")],
  outfile: resolve(builder, "browser/js-contextmenu-builder.js"),
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "JSContextMenuBuilder",
  platform: "browser",
  target: "es2022",
  logLevel: "warning",
  plugins: [coreGlobal()]
});

await esbuild.build({
  absWorkingDir: builder,
  entryPoints: [resolve(builder, "presets/demo-shell.ts")],
  outfile: resolve(builder, "browser/js-contextmenu-demo.js"),
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "JSContextMenuDemo",
  platform: "browser",
  target: "es2022",
  loader: { ".css": "css" },
  logLevel: "warning",
  plugins: [coreGlobal()]
});

await esbuild.build({
  absWorkingDir: builder,
  entryPoints: [resolve(builder, "presets/static-boot.js")],
  outfile: resolve(builder, "browser/js-contextmenu-demo-boot.js"),
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  logLevel: "warning"
});

await esbuild.build({
  absWorkingDir: builder,
  entryPoints: [resolve(builder, "presets/framework-preview-react.tsx")],
  outfile: resolve(builder, "browser/js-contextmenu-react-preview.js"),
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "JSContextMenuReactPreview",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  plugins: [coreGlobal()]
});

await esbuild.build({
  absWorkingDir: builder,
  entryPoints: [resolve(builder, "presets/framework-preview-vue.ts")],
  outfile: resolve(builder, "browser/js-contextmenu-vue-preview.js"),
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "JSContextMenuVuePreview",
  platform: "browser",
  target: "es2022",
  logLevel: "warning",
  plugins: [coreGlobal()]
});

emitDeclarations("packages/builder/tsconfig.json");

await mkdir(resolve(webComponent, "dist"), { recursive: true });
await mkdir(resolve(webComponent, "browser"), { recursive: true });

await esbuild.build({
  absWorkingDir: webComponent,
  entryPoints: [resolve(webComponent, "src/index.ts")],
  outfile: resolve(webComponent, "dist/index.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: ["@octolo/js-contextmenu"],
  sourcemap: true,
  logLevel: "warning"
});

await esbuild.build({
  absWorkingDir: webComponent,
  entryPoints: [resolve(webComponent, "src/index.ts")],
  outfile: resolve(webComponent, "browser/js-contextmenu-element.js"),
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "JSContextMenuElement",
  platform: "browser",
  target: "es2022",
  logLevel: "warning",
  plugins: [coreGlobal()]
});

emitDeclarations("packages/web-component/tsconfig.json");

await mkdir(resolve(reactPackage, "dist"), { recursive: true });
await esbuild.build({
  absWorkingDir: reactPackage,
  entryPoints: [resolve(reactPackage, "src/index.tsx")],
  outfile: resolve(reactPackage, "dist/index.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  external: ["@octolo/js-contextmenu", "react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  sourcemap: true,
  logLevel: "warning"
});
emitDeclarations("packages/react/tsconfig.json");

await mkdir(resolve(vuePackage, "dist"), { recursive: true });
await esbuild.build({
  absWorkingDir: vuePackage,
  entryPoints: [resolve(vuePackage, "src/index.ts")],
  outfile: resolve(vuePackage, "dist/index.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: ["@octolo/js-contextmenu", "vue"],
  sourcemap: true,
  logLevel: "warning"
});
emitDeclarations("packages/vue/tsconfig.json");
