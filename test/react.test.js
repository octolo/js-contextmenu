import assert from "node:assert/strict";
import { it } from "node:test";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stateKey = "__jscmReactStrictModeTest";

it("keeps the React context menu alive through Strict Mode effect replay", async () => {
  const state = {
    effects: [],
    refs: [],
    refIndex: 0,
    created: 0,
    destroyed: 0,
    discoveriesCreated: 0,
    discoveriesDestroyed: 0
  };
  globalThis[stateKey] = state;
  try {
    const result = await build({
      entryPoints: [resolve(root, "packages/react/src/index.tsx")],
      bundle: true,
      format: "esm",
      platform: "node",
      jsx: "automatic",
      write: false,
      plugins: [{
        name: "react-hook-test-stubs",
        setup(build) {
          build.onResolve({ filter: /^react$/ }, () => ({
            path: "react",
            namespace: "react-hook-test"
          }));
          build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
            path: "jsx-runtime",
            namespace: "react-hook-test"
          }));
          build.onResolve({ filter: /^@octolo\/js-contextmenu$/ }, () => ({
            path: "context-menu",
            namespace: "react-hook-test"
          }));
          build.onLoad({ filter: /.*/, namespace: "react-hook-test" }, (args) => {
            if (args.path === "react") {
              return {
                loader: "js",
                contents: `
                  const state = globalThis.${stateKey};
                  export function useRef(initial) {
                    const index = state.refIndex++;
                    if (!state.refs[index]) state.refs[index] = { current: initial };
                    return state.refs[index];
                  }
                  export function useEffect(effect) {
                    state.effects.push(effect);
                  }
                `
              };
            }
            if (args.path === "jsx-runtime") {
              return {
                loader: "js",
                contents: "export const jsx = () => null; export const jsxs = () => null;"
              };
            }
            return {
              loader: "js",
              contents: `
                const state = globalThis.${stateKey};
                export function createContextMenu() {
                  state.created += 1;
                  return { destroy() { state.destroyed += 1; } };
                }
                export function createTooltipDiscovery() {
                  return { destroy() {} };
                }
                export function createContextMenuDiscovery(root, options) {
                  state.discoveriesCreated += 1;
                  state.discoveryRoot = root;
                  state.discoveryOptions = options;
                  return { destroy() { state.discoveriesDestroyed += 1; } };
                }
              `
            };
          });
        }
      }]
    });
    const source = result.outputFiles[0].text;
    const module = await import(
      `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
    );
    module.useContextMenu();

    const effect = state.effects[0];
    const strictModeCleanup = effect();
    strictModeCleanup();
    const activeCleanup = effect();
    await Promise.resolve();

    assert.equal(state.created, 1);
    assert.equal(state.destroyed, 0);

    activeCleanup();
    await Promise.resolve();
    assert.equal(state.destroyed, 1);

    const hookRoot = {};
    const options = {};
    module.useContextMenuDiscovery({ current: hookRoot }, options);
    const discoveryCleanup = state.effects[1]();
    assert.equal(state.discoveriesCreated, 1);
    assert.equal(state.discoveryRoot, hookRoot);
    assert.equal(state.discoveryOptions, options);
    discoveryCleanup();
    assert.equal(state.discoveriesDestroyed, 1);
  } finally {
    delete globalThis[stateKey];
  }
});
