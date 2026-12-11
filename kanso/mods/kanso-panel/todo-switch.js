import { exec, appHome } from "herdr";
import { paths, pathApi, appHomeDir } from "./platform-paths.js";
import { serviceOn } from "./platform-host.js";
import { systemApi } from "./platform-system.js";

export const TODO_SCRIPT = ["kanso-panel", "kanso-todo"];
const TODO_RUN_MS = 120_000;
const NO_SH = /spawn sh ENOENT|'sh' is not recognized|^sh: (command )?not found/im;

const scriptThere = async (platform, run) => {
  const home = await systemApi(platform, run).userHome();
  return pathApi(platform === "windows" ? "windows" : "macos").join(appHomeDir(platform, home), "mods", ...TODO_SCRIPT);
};

export const runTodo = (verb, machine = null, args = []) => (machine
  ? serviceOn(async (platform, run) => {
    const r = await run("sh", [await scriptThere(platform, run), verb, ...args], { timeout: TODO_RUN_MS }).catch((e) => ({ code: -1, stdout: "", stderr: String(e?.message ?? e) }));
    return platform === "windows" && r.code !== 0 && NO_SH.test(r.stderr ?? "") ? { ...r, windows: true } : r;
  }, machine)
  : exec("sh", [paths.join(appHome(), "mods", ...TODO_SCRIPT), verb, ...args], { timeout: TODO_RUN_MS }))
  .catch((e) => ({ code: -1, stdout: "", stderr: String(e?.message ?? e) }));

export const todoOn = async (machine = null) => {
  const r = await runTodo("status", machine);
  if (r.windows) return "windows";
  return r.code === 0 ? r.stdout.trim().split("\n").at(-1) === "on" : null;
};

export const olderThere = (r) => r.code !== 0 && /usage: kanso-todo add/.test(r.stderr ?? "");
