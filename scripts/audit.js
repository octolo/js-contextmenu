import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.env.npm_execpath;

function npmCommand(...args) {
  return npm ? [process.execPath, npm, ...args] : ["npm", ...args];
}

function runStep(step, execute) {
  console.log(`\n## ${step.name}\n`);
  const [command, ...args] = step.command;
  const result = execute(command, args, { cwd: root, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  if (result.signal) console.error(`Terminated by ${result.signal}`);
  return !result.error && result.status === 0;
}

export function runAudit(execute = spawnSync) {
  const steps = [
    { name: "Git whitespace", command: ["git", "diff", "--check"] },
    { name: "Lint", command: npmCommand("run", "lint") },
    {
      name: "Types and unused declarations",
      command: [
        process.execPath,
        "node_modules/typescript/lib/tsc.js",
        "-p", "tsconfig.typecheck.json",
        "--noEmit", "--noUnusedLocals", "--noUnusedParameters"
      ]
    },
    {
      name: "Cognitive complexity",
      command: npmCommand("run", "lint:complexity")
    },
    { name: "Build", command: npmCommand("run", "build") },
    {
      name: "Unit tests and coverage",
      command: npmCommand("run", "test:unit:coverage"),
      needsBuild: true
    },
    {
      name: "Browser tests",
      command: [
        process.execPath,
        "node_modules/@playwright/test/cli.js",
        "test"
      ],
      needsBuild: true
    },
    {
      name: "Package contents",
      command: npmCommand("run", "pack:check"),
      needsBuild: true
    },
    {
      name: "Dependency vulnerabilities",
      command: npmCommand("audit", "--audit-level=low")
    }
  ];
  const results = [];
  let built = false;

  for (const step of steps) {
    if (step.needsBuild && !built) {
      results.push({ name: step.name, status: "SKIPPED (build failed)" });
      continue;
    }
    const passed = runStep(step, execute);
    const status = passed ? "PASSED" : "FAILED";
    results.push({ name: step.name, status });
    if (step.name === "Build") built = passed;
  }

  console.log("\n## Audit summary\n");
  for (const { name, status } of results) console.log(`${status}: ${name}`);
  return results.every(({ status }) => status === "PASSED") ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runAudit();
}
