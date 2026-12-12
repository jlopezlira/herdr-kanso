import { hc, shared, panes, spaces, terminals, machines } from "herdr";
import { bounded, parseOr, tryOrAsync } from "./pure.js";
import { homeOn, serviceOn } from "./platform-host.js";
import { processApi } from "./platform-processes.js";
import { fileApi } from "./platform-files.js";
import { projectDir } from "./platform-transcripts.js";
import { base, awayOf, isSessionId, RESUME_LABEL, AWAY_LABEL, asleepTerminal } from "./resume.js";
import { machineOf, commandStamp, idle, atPrompt, optionsOf, validPath, shellOf, exitCommand, resumeCommand } from "./sleep-model.js";

export const changed = () => ({ message: "The session changed", changed: true });

export async function call(cx, args) {
  if (cx.owns && !cx.owns()) throw changed();
  const result = await bounded(hc(args).catch(() => null), cx.timer);
  if (result?.code === 0) return result.stdout;
  const why = result && !result.late ? "was refused" : "did not answer";
  throw { message: `${args[0]} ${why}`, uncertain: !result || result.late, machine: machineOf(args[1]) };
}

export async function record(cx, terminal) {
  const x = parseOr(await call(cx, ["get", terminal, "--json"]));
  if (!x?.state || (!x.pid && x.state === "live") || (x.address && x.address !== terminal && x.address !== terminal.split("/").at(-1))) {
    throw new Error(`${terminal}'s get could not be read`);
  }
  return x;
}

const shellCwd = async (proc, pid) => (await proc.cwd([pid])).values?.get(pid);
const sessionHead = async (fs, file) => parseOr((await fs.read(file, 65536)).split("\n")[0]);
const sessionId = (app, head) => app === "pi" && head?.type === "session" ? head.id
  : app === "codex" && head?.type === "session_meta" && head.payload?.cli_version === "0.174.0" ? head.payload.id : null;

async function liveFile(proc, fs, app, pid, cwd, root) {
  const files = await proc.openFiles([pid]);
  if (files.state !== "ok") return null;
  const candidates = [...new Set(files.values.filter((entry) => entry.pid === pid && entry.path.endsWith(".jsonl")).map((entry) => entry.path))];
  const file = candidates[0];
  if (candidates.length !== 1 || !validPath(file) || !file.startsWith(root + (app === "pi" ? "/.pi/agent/sessions/" : "/.codex/sessions/"))) return null;
  const head = await sessionHead(fs, file), id = sessionId(app, head);
  if (!isSessionId(id) || (head.payload ?? head).cwd !== cwd) return null;
  if (app === "codex" ? !base(file).startsWith("rollout-") || !file.endsWith(`-${id}.jsonl`) : !file.endsWith(`_${id}.jsonl`)) return null;
  return { file, id };
}

async function claudeFile(fs, pid, cwd, root, start, waking) {
  const session = parseOr(await fs.read(`${root}/.claude/sessions/${pid}.json`));
  if (session?.pid !== pid || !isSessionId(session.sessionId) || session.cwd !== cwd || (!waking && session.status !== "idle")) return null;
  if (!Number.isFinite(session.startedAt) || Math.abs(start - session.startedAt) > 2500) return null;
  const file = `${root}/.claude/projects/${projectDir(cwd)}/${session.sessionId}.jsonl`;
  if (!(await fs.test(file, "nonempty"))) return null;
  return { file, id: session.sessionId, idleSince: session.statusUpdatedAt ?? null };
}

async function verify(cx, x, terminal, app, waking) {
  const { pid, cwd, argv } = x.foreground;
  if (x.state !== "live" || !x.created_ms || !shellOf(x) || !validPath(cwd) || pid === x.pid || argv[0] !== app || (!waking && !idle(x))) return null;
  if (!["pi", "claude", "codex"].includes(app)) return null;
  const on = machineOf(terminal), proc = await serviceOn(processApi, on);
  const identity = await proc.identity(pid);
  if (!identity || !Number.isFinite(identity.start) || base(identity.comm) !== app || await shellCwd(proc, x.pid) !== cwd) return null;
  const fs = await serviceOn(fileApi, on), root = await homeOn(on);
  if (!validPath(root)) return null;
  const found = app === "claude" ? await claudeFile(fs, pid, cwd, root, identity.start, waking) : await liveFile(proc, fs, app, pid, cwd, root);
  if (!found) return null;
  const options = optionsOf(app, argv, found.id, found.file);
  if (!options) return null;
  const proof = { ...found, options, cwd, app };
  if (!resumeCommand(proof)) return null;
  const exit = waking ? null : exitCommand(app, await call(cx, ["read", terminal]));
  return waking || exit ? { start: identity.start, resume: found.id, proof: { ...proof, exit } } : null;
}

export async function proofOf(cx, x, terminal, waking = false) {
  if (!x.foreground?.pid || atPrompt(x) || (!waking && !idle(x))) return null;
  const proof = await bounded(tryOrAsync(() => verify(cx, x, terminal, base(x.foreground.argv?.[0]), waking)), cx.timer);
  return proof?.late ? null : proof;
}

export async function canResume(cx, terminal, x, mark) {
  if (!atPrompt(x) || x.state !== "live" || !resumeCommand(mark)) return false;
  if (mark.legacy) return true;
  if (x.created_ms !== mark.created || x.pid !== mark.shell || !validPath(mark.cwd) || !validPath(mark.file)) return false;
  const on = machineOf(terminal), proc = await serviceOn(processApi, on);
  if (await shellCwd(proc, x.pid) !== mark.cwd) return false;
  const fs = await serviceOn(fileApi, on);
  if (mark.app === "claude") return fs.test(mark.file, "nonempty");
  return sessionId(mark.app, await sessionHead(fs, mark.file)) === mark.id;
}

export function layoutOf(order) {
  const space = spaces().find((s) => s.id === order.space);
  if (!space) throw changed();
  if (space.machine && machines().some((m) => m.name === space.machine && m.layout === "unavailable")) throw { machine: space.machine };
  const target = order.tab ?? (!order.wake && order.scope !== "project" ? space.tabs.find((t) => t.active)?.id : null);
  if ((!order.wake && order.scope !== "project" && !target) || (order.wake && order.scope === "agent" && !order.terminal)) throw changed();
  const tabs = space.tabs.filter((t) => (!target || t.id === target) && (order.wake || !t.settled));
  const all = panes().filter((p) => tabs.some((t) => t.id === p.tab));
  const known = new Map(terminals().map((k) => [k.address, k]));
  const selected = (p) => order.only ? order.only.includes(p.terminal) : !order.terminal || order.terminal === p.terminal;
  const showing = new Set(all.filter(selected).map((p) => p.tab));
  const mine = all.filter((p) => {
    if (!p.terminal) return false;
    if (!order.wake) return order.scope !== "agent" || (order.pane && p.pane === order.pane);
    const k = known.get(p.terminal), mark = awayOf(k);
    const settled = tabs.some((t) => t.id === p.tab && t.settled);
    if (order.scope === "project" && settled && mark?.whole === false) return false;
    return (selected(p) && (asleepTerminal(k) || mark?.sent)) || (mark?.keep && settled && showing.has(p.tab));
  });
  const signature = JSON.stringify([tabs.map((t) => [t.id, Boolean(t.settled)]), all.map((p) => [p.tab, p.pane, p.terminal])]);
  return { space, mine: mine.toSorted((a, b) => Number(selected(b)) - Number(selected(a))), signature, siblings: all.length > 1 };
}

export async function inspect(cx, p, wake = false) {
  const { terminal, pane, tab } = p, x = await record(cx, terminal), fg = x.foreground;
  const reported = ["idle", "working", "done", "blocked", "error"].includes(x.status?.state);
  const app = base(fg?.argv?.[0] ?? x.status?.app);
  const running = x.state === "live" && !atPrompt(x) && (Boolean(fg?.pid) || reported);
  const name = shared("kanso.names")?.[terminal] || x.labels?.["kanso.name"] || x.labels?.["kanso.thread"] || x.name || x.title || terminal;
  const row = { terminal, tab, pane, app, name, running, command: commandStamp(x), pid: fg?.pid, shell: x.pid, created: x.created_ms,
    status: x.status?.state, turn: x.turn, stamp: x.status_ms, mark: x.labels?.[AWAY_LABEL] || null };
  const id = x.labels?.[RESUME_LABEL];
  const proof = !wake && running ? await proofOf(cx, x, terminal) : null;
  const identity = running && fg?.pid && !proof ? await bounded(tryOrAsync(async () => (await serviceOn(processApi, machineOf(terminal))).identity(fg.pid)), cx.timer) : null;
  const start = Number.isFinite(identity?.start) ? identity.start : null;
  if (!wake) return { ...row, start, ...proof, prior: id || null };
  const mark = awayOf(x) ?? (!row.mark && isSessionId(id) ? { id, app: "claude", options: [], legacy: true, created: x.created_ms, shell: x.pid } : null);
  if (!mark) throw changed();
  const unknown = Boolean(mark.keep && (!mark.pid || !row.pid || (mark.start && !start)));
  const ended = Boolean(mark.keep && !unknown && (!running || mark.pid !== row.pid || mark.created !== row.created || (mark.start && Math.abs(start - mark.start) > 1500)));
  return { ...row, start, name: mark.name || name, app: mark.app, resume: mark.id, proof: mark, ended, unknown };
}

export async function review(cx, order) {
  const { mine, signature, siblings } = layoutOf(order);
  const rows = await Promise.all(mine.map((p) => inspect(cx, p, order.wake)));
  return { rows, signature, siblings };
}
