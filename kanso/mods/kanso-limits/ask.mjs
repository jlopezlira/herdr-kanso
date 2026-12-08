import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { createInterface } from "node:readline";
import { text } from "node:stream/consumers";

const ID = "kanso-limits";
const ANSWER_MS = 12_000;
const BROWSERS = ["open", "xdg-open"];
const windows = process.platform === "win32";

const parsed = (line) => { try { return JSON.parse(line); } catch { return null; } };
const mine = (message) => message?.id === ID || message?.response?.request_id === ID;

const ask = ({ argv: [command, ...args], says }, env) => new Promise((resolve) => {
  const child = spawn(command, args, { cwd: tmpdir(), env, shell: windows, stdio: [says ? "pipe" : "ignore", "pipe", says ? "ignore" : "pipe"], windowsHide: true });
  const end = (answer) => {
    clearTimeout(deadline);
    child.kill();
    resolve(answer);
  };
  const deadline = setTimeout(() => end({ trouble: "It did not answer." }), ANSWER_MS);
  child.on("error", (error) => end({ trouble: error.message }));
  if (!says) {
    Promise.all([text(child.stdout), text(child.stderr)]).then(([said, errors]) => end({ text: said, errors }), (error) => end({ trouble: error.message }));
    return;
  }
  child.on("close", () => end({ trouble: "It closed without an answer." }));
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (mine(parsed(line))) end({ text: line, errors: "" });
  });
  child.stdin.on("error", () => {});
  child.stdin.write(says.map((line) => `${JSON.stringify(line)}\n`).join(""));
});

const shut = mkdtempSync(join(tmpdir(), `${ID}-`));
BROWSERS.forEach((name) => writeFileSync(join(shut, name), "#!/bin/sh\n", { mode: 0o755 }));
const env = { ...process.env, NO_COLOR: "1", PATH: [shut, process.env.PATH].join(delimiter) };
const asked = JSON.parse(process.argv.at(-1)).filter(({ browses }) => !(browses && windows));
const answers = await Promise.all(asked.map(async (plan) => [plan.key, await ask(plan, env)]));
rmSync(shut, { recursive: true, force: true });
process.stdout.write(JSON.stringify(Object.fromEntries(answers)), () => process.exit());
