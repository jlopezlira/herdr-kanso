import { base, isSessionId, promptEmpty } from "./resume.js";
import { spaceBeside } from "./tabkit.js";

export const JOB = "kanso.sleep.request";
export const RESULT = "kanso.sleep.result";
export const machineOf = (address) => address.includes("/") ? address.split("/")[0] : null;
export const appName = (app) => app === "pi" ? "Pi" : app === "codex" ? "Codex" : app === "claude" ? "Claude Code" : "Custom agent";
export const idle = (x) => x.status?.state === "idle";
export const shellOf = (x) => ["bash", "zsh", "sh", "fish"].includes(base(x?.argv?.[0])) && x.argv.length === 1;
export const atPrompt = (x) => Boolean(x?.pid) && x.foreground?.pid === x.pid && shellOf(x)
  && shellOf(x.foreground) && base(x.argv[0]) === base(x.foreground.argv[0]);
export function blankShell(screen) {
  if (!screen?.complete || screen.how !== "screen" || typeof screen.text !== "string") return false;
  const lines = screen.text.trimEnd().split(/\r?\n/), prompt = lines.at(-1);
  if (lines.slice(-3, -1).some((l) => /^(?:>|\.\.\.|quote>|dquote>|heredoc>|\$ |% |.*\ue0b0 .+\S$)/.test(l))) return false;
  return /^(?:[\w.-]+@[\w.-]+:[\w.~/-]+)?[$%]$/.test(prompt)
    || /^\ue0b6[^\ue0b0\r\n]+(?:\ue0b0[^\ue0b0\r\n]*){2,12}\ue0b0$/.test(prompt);
}
export const commandStamp = (x) => {
  const words = JSON.stringify([x.argv, x.foreground?.argv, x.foreground?.cwd]);
  return [...words].reduce((sum, ch) => Math.imul(sum ^ ch.charCodeAt(0), 16777619), 2166136261);
};
export const validPath = (path) => typeof path === "string" && /^\/[a-zA-Z0-9_@+./-]+$/.test(path) && !path.split("/").includes("..");
const model = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
export function optionsOf(app, args, id, file) {
  if (!Array.isArray(args) || args[0] !== app) return null;
  const rest = args.slice(1);
  const suffix = app === "pi" ? ["--session", file] : [app === "codex" ? "resume" : "--resume", id];
  const resumed = rest.length >= 2 && rest.at(-2) === suffix[0] && rest.at(-1) === suffix[1];
  if (app === "pi" && !resumed) return null;
  const opts = resumed ? rest.slice(0, -2) : rest;
  if (!opts.length) return [];
  return opts.length === 2 && opts[0] === "--model" && typeof opts[1] === "string" && model.test(opts[1]) ? opts : null;
}

export function resumeCommand(mark) {
  const { app, id, file, options } = mark;
  if (!isSessionId(id) || !["claude", "codex", "pi"].includes(app) || !Array.isArray(options)) return null;
  if (app === "pi" && (!validPath(file) || !file.endsWith(`${id}.jsonl`))) return null;
  const args = [app, ...options, ...(app === "pi" ? ["--session", file] : [app === "codex" ? "resume" : "--resume", id])];
  const safe = optionsOf(app, args, id, file);
  return safe && safe.length === options.length ? args.join(" ") : null;
}

export function exitCommand(app, screen) {
  const text = String(screen ?? "").trimEnd();
  if (/\b(?:queued|waiting|confirm|permission|pending|esc to cancel|esc to interrupt)\b/i.test(text.split("\n").slice(-12).join("\n"))) return null;
  if (app === "claude" && promptEmpty(text) && /(?:^|\n) *─{8,} *\n *❯ *\n *─{8,}(?:\n *\? for shortcuts)?$/.test(text)) return "/exit";
  if (app === "codex" && /OpenAI Codex \(v0\.174\.0\)/.test(text) && /\n *› *\n+ *\? for shortcuts +\d+% context left$/.test(text)) return "/exit";
  if (app === "pi" && /\bpi v1\.9\.1\b/.test(text) && /\n─{8,} *\n *\n─{8,} *\n\/[^\n]+\n[^\n]*\d+%\/\d+k[^\n]*$/.test(text)) return "/quit";
  return null;
}

export function hideCommands(space, ids, all) {
  const settle = ids.map((id) => ["tab.settle", { id }]);
  const tabs = space?.tabs ?? [];
  if (!space?.active || !tabs.some((t) => t.active && ids.includes(t.id))) return settle;
  const tab = tabs.find((t) => !t.settled && !ids.includes(t.id));
  const other = tab ? null : spaceBeside(space.id, all);
  return [...settle, ...(tab ? [["tab.select", { id: tab.id }]] : other ? [["space.select", { id: other.id }]] : [])];
}

export function showCommands(space, ids) {
  const tabs = space.tabs.filter((t) => ids.includes(t.id));
  return [...tabs.filter((t) => t.settled).map((t) => ["tab.unsettle", { id: t.id }]),
    ...(!space.active ? [["space.select", { id: space.id }]] : []), ...(tabs.length ? [["tab.select", { id: tabs[0].id }]] : [])];
}

export function sameRow(a, b) {
  const identity = (r) => [r.terminal, r.tab, r.pane, r.created, r.shell, r.pid, r.app, r.running, r.resume, r.status, r.turn, r.stamp,
    r.command, r.ended, r.unknown, r.proof?.id, r.proof?.file, r.proof?.cwd, r.proof?.options, r.proof?.idleSince, r.proof?.exit, r.mark];
  return b && JSON.stringify(identity(a)) === JSON.stringify(identity(b)) && (a.start === b.start || (a.start && b.start && Math.abs(a.start - b.start) < 1500));
}
