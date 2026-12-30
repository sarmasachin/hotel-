/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn } = require("child_process");
const fs = require("fs");
const env = { ...process.env, NODE_ENV: "production" };
for (const line of fs.readFileSync(".env.production.local", "utf8").split(/\r?\n/)) {
  if (!line || line.startsWith("#")) continue;
  const i = line.indexOf("=");
  if (i === -1) continue;
  env[line.slice(0, i)] = line.slice(i + 1);
}
const child = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "start", "-p", "3011"], {
  cwd: process.cwd(),
  env,
  detached: true,
  stdio: "ignore",
});
child.unref();
console.log("started pid", child.pid);
