const { spawnSync } = require("node:child_process");
const { loadEnvConfig } = require("@next/env");

loadEnvConfig(process.cwd());
const compile = spawnSync(process.execPath, ["node_modules/typescript/bin/tsc", "-p", "tsconfig.seed.json"], { stdio: "inherit" });
if (compile.status !== 0) process.exit(compile.status ?? 1);
const run = spawnSync(process.execPath, [".seed-build/scripts/seed.js"], { stdio: "inherit" });
process.exit(run.status ?? 1);
