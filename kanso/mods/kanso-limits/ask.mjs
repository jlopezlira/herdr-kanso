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

async function visit({ origin, token }, path) {
  const { hostname } = new URL(origin);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("It answered from another computer.");
  return (await fetch(new URL(path, origin), { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(ANSWER_MS) })).text();
}

const ask = ({ argv: [command, ...args], says, visits }, env) => new Promise((resolve) => {
  const stays = Boolean(says || visits);
  const child = spawn(command, args, { cwd: tmpdir(), env, shell: windows, stdio: [says ? "pipe" : "ignore", "pipe", stays ? "ignore" : "pipe"], windowsHide: true });
  const end = (answer) => {
    clearTimeout(deadline);
    child.kill();
    resolve(answer);
  };
  const deadline = setTimeout(() => end({ trouble: "It did not answer." }), ANSWER_MS);
  child.on("error", (error) => end({ trouble: error.message }));
  if (!stays) {
    Promise.all([text(child.stdout), text(child.stderr)]).then(([said, errors]) => end({ text: said, errors }), (error) => end({ trouble: error.message }));
    return;
  }
  child.on("close", () => end({ trouble: "It closed without an answer." }));
  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = parsed(line);
    if (says && mine(message)) end({ text: line, errors: "" });
    if (visits && message?.origin) visit(message, visits).then((said) => end({ text: said, errors: "" }), (error) => end({ trouble: error.message }));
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
