import assert from "node:assert/strict";
import { it } from "node:test";
import { runAudit } from "../scripts/audit.js";

it("runs one build and all checks when commands pass", (t) => {
  t.mock.method(console, "log", () => {});
  const commands = [];
  const status = runAudit((command, args) => {
    commands.push([command, ...args]);
    return { status: 0 };
  });

  assert.equal(status, 0);
  assert.equal(commands.length, 9);
  assert.equal(commands.filter((args) => args.includes("build")).length, 1);
});

it("continues independent checks but skips build consumers after build failure", (t) => {
  t.mock.method(console, "log", () => {});
  const commands = [];
  const status = runAudit((command, args) => {
    commands.push([command, ...args]);
    return { status: args.includes("build") ? 1 : 0 };
  });

  assert.equal(status, 1);
  assert.equal(commands.length, 6);
  assert.ok(commands.at(-1).includes("--audit-level=low"));
  assert.ok(!commands.some((args) => args.includes("pack:check")));
  assert.ok(!commands.some((args) => args.includes("test:unit:coverage")));
  assert.ok(!commands.some((args) => args.includes("test")));
});

it("fails on command startup errors and signal termination", (t) => {
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", () => {});
  for (const failure of [
    { status: null, error: new Error("Missing executable") },
    { status: null, signal: "SIGTERM" }
  ]) {
    let calls = 0;
    const status = runAudit(() => {
      calls += 1;
      return calls === 1 ? failure : { status: 0 };
    });

    assert.equal(status, 1);
    assert.equal(calls, 9);
  }
});
