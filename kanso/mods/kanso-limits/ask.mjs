import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { createInterface } from "node:readline";

const ID = "kanso-limits";
const ANSWER_MS = 12_000;
const BROWSERS = ["open", "xdg-open"];
const windows = process.platform === "win32";

const parsed = (line) => { try { return JSON.parse(line); } catch { return null; } };
const mine = (message) => message?.id === ID || message?.response?.request_id === ID;

async function visit({ origin, token }, path) {
  const { hostname } = new URL(origin);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("It answered from another computer.");
  return (await fetch(new URL(path, origin), { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(ANSWER_MS) })).text();
}

const ask = ({ argv: [command, ...args], says, visits }, env) => new Promise((resolve) => {
  const child = spawn(command, args, { cwd: tmpdir(), env, shell: windows, stdio: [says ? "pipe" : "ignore", "pipe", "pipe"], windowsHide: true });
  const heard = { text: [], errors: [] };
  const end = (answer) => {
    clearTimeout(deadline);
    child.kill();
    resolve(answer);
  };
  const deadline = setTimeout(() => end({ trouble: "It did not answer." }), ANSWER_MS);
  child.on("error", (error) => end({ trouble: error.message }));
  child.on("close", () => end(says || visits ? { trouble: "It closed without an answer." } : { text: heard.text.join("\n"), errors: heard.errors.join("\n") }));
  createInterface({ input: child.stderr }).on("line", (line) => heard.errors.push(line));
  createInterface({ input: child.stdout }).on("line", (line) => {
    heard.text.push(line);
    if (says && mine(parsed(line))) end({ text: line, errors: "" });
    if (visits && parsed(line)?.origin) visit(parsed(line), visits).then((text) => end({ text, errors: "" }), (error) => end({ trouble: error.message }));
  });
  if (!says) return;
  child.stdin.on("error", () => {});
  child.stdin.write(says.map((line) => `${JSON.stringify(line)}\n`).join(""));
});

const shut = mkdtempSync(join(tmpdir(), `${ID}-`));
BROWSERS.forEach((name) => writeFileSync(join(shut, name), "#!/bin/sh\n", { mode: 0o755 }));
const env = { ...process.env, NO_COLOR: "1", PATH: [shut, process.env.PATH].join(delimiter) };
const asked = JSON.parse(process.argv.at(-1)).filter(({ browses }) => !(browses && windows));
const answers = await Promise.all(asked.map(async (plan) => [plan.key, await ask(plan, env)]));
rmSync(shut, { recursive: true, force: true });
process.stdout.write(JSON.stringify(Object.fromEntries(answers)));
