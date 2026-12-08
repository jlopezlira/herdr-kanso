import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import { PLANS, failed } from "./plans.js";
import { parseOr } from "./pure.js";

const ANSWER_MS = 20_000;

const ask = ({ argv: [command, ...args], asks, reply }) => new Promise((resolve) => {
  const child = spawn(command, args, { cwd: tmpdir(), shell: process.platform === "win32", stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
  const deadline = setTimeout(() => end(failed("It did not answer.")), ANSWER_MS);
  const end = (answer) => {
    clearTimeout(deadline);
    child.stdin.end();
    child.kill();
    resolve(answer);
  };
  child.stdin.on("error", () => {});
  child.on("error", (error) => end(failed(error.message)));
  child.on("close", () => end(failed("It closed without an answer.")));
  createInterface({ input: child.stdout }).on("line", (line) => {
    const answer = reply(parseOr(line));
    if (answer) end(answer);
  });
  child.stdin.write(asks.map((line) => `${JSON.stringify(line)}\n`).join(""));
});

const keys = process.argv.slice(2).filter((key) => Object.hasOwn(PLANS, key));
const answers = await Promise.all(keys.map(async (key) => [key, await ask(PLANS[key])]));
process.stdout.write(JSON.stringify(Object.fromEntries(answers)));
