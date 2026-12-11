const ENGINES = { "claude-code": "claude", claude: "claude", codex: "codex", pi: "pi" };
const STATES = { completed: "done", in_progress: "doing", pending: "next" };
const QUOTED = String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;
const OBJECT = new RegExp(String.raw`\{(?:[^{}"']|${QUOTED})*\}`, "g");
const field = (name) => new RegExp(String.raw`["']?${name}["']?\s*:\s*(${QUOTED})`);

export const engineOf = (terminal) => [terminal?.report?.app, terminal?.status?.app, terminal?.agent, terminal?.program?.key]
  .map((name) => ENGINES[name ?? ""]).find(Boolean) ?? null;

export function planAgents(terminals, localOf) {
  return terminals.flatMap((k) => {
    const engine = engineOf(k), who = localOf(k.address);
    const pid = k.foreground?.pid ?? k.pid, cwd = k.foreground?.cwd ?? k.cwd;
    if (!engine || !who || !cwd || (k.state && k.state !== "live")) return [];
    return [{ engine, who, pid: pid == null ? "" : String(pid), since: k.created_ms == null ? null : Number(k.created_ms), cwd: String(cwd) }];
  });
}

export const planArgs = (agents) => agents.flatMap((a) => [a.engine, a.who, a.pid, a.since == null ? "" : String(Math.floor(a.since / 1000)), a.cwd]);

const parsed = (text) => { try { return JSON.parse(text); } catch { return null; } };

const unquoted = (text) => (text.startsWith('"') ? parsed(text) : text.slice(1, -1).replace(/\\(.)/g, (_, c) => ({ n: "\n", t: "\t" })[c] ?? c));

const step = (key, text, state, detail = null) => (typeof text === "string" && text.trim()
  ? [{ key: String(key), text: text.trim(), detail: typeof detail === "string" && detail.trim() ? detail.trim() : null, state }]
  : []);

const listed = (plan) => (Array.isArray(plan) ? plan.flatMap((s, i) => step(i, s?.step, STATES[s?.status] ?? "next")) : null);

const scripted = (code) => {
  const at = code.lastIndexOf("update_plan(");
  if (at < 0) return null;
  const objects = code.slice(at).match(OBJECT) ?? [];
  return objects.flatMap((object) => {
    const text = object.match(field("step"))?.[1], status = object.match(field("status"))?.[1];
    return text == null ? [] : [{ step: unquoted(text), status: status == null ? null : unquoted(status) }];
  });
};

const codexPlan = (entry) => {
  const p = entry?.payload;
  if (entry?.type === "event_msg" && p?.type === "plan_update") return listed(p.plan);
  if (entry?.type !== "response_item") return null;
  if (p?.type === "function_call" && p.name === "update_plan") return listed(parsed(p.arguments)?.plan);
  if (p?.type === "custom_tool_call" && typeof p.input === "string") return listed(scripted(p.input));
  return null;
};

const piCall = (list, call) => {
  const args = typeof call?.args === "string" ? parsed(call.args) : call?.args;
  if (call?.name !== "todo" || call.status !== "ok" || !args) return list;
  const todos = list.todos ?? [];
  if (args.action === "add" && typeof args.text === "string") return { todos: [...todos, { id: list.next, text: args.text, done: false }], next: list.next + 1 };
  if (args.action === "toggle") return { ...list, todos: todos.map((t) => (t.id === args.id ? { ...t, done: !t.done } : t)) };
  if (args.action === "clear") return { todos: [], next: 1 };
  return { ...list, todos };
};

const piEntry = (list, entry) => {
  const m = entry?.message;
  if (entry?.type !== "message" || m?.role !== "toolResult") return list;
  if (m.toolName === "todo" && Array.isArray(m.details?.todos)) return { todos: m.details.todos, next: Number(m.details.nextId) || m.details.todos.length + 1 };
  return m.toolName === "codemode" && Array.isArray(m.details?.calls) ? m.details.calls.reduce(piCall, list) : list;
};

const piPlan = (body) => {
  const { todos } = body.split("\n").map(parsed).reduce(piEntry, { todos: null, next: 1 });
  return todos ? todos.flatMap((t) => step(t?.id, t?.text, t?.done ? "done" : "next")) : null;
};

const lastPlan = (body) => body.split("\n").map((line) => (line.trim() ? codexPlan(parsed(line)) : null)).findLast((plan) => plan) ?? null;


const tasksPlan = (body) => body.split("\x1d").slice(1)
  .map((part) => parsed(part.slice(part.indexOf("\n") + 1)))
  .filter((task) => task && task.metadata?._internal !== true && task.status !== "deleted")
  .toSorted((a, b) => Number(a.id) - Number(b.id) || String(a.id).localeCompare(String(b.id)))
  .flatMap((task) => step(task.id, task.subject, STATES[task.status] ?? "next", task.description));

const PLANS = { tasks: tasksPlan, codex: lastPlan, pi: piPlan };

export function readPlans(text) {
  return String(text ?? "").split("\x1e").slice(1).flatMap((record) => {
    const end = record.indexOf("\n");
    const [who, engine, project, folder, session, kind] = record.slice(0, end < 0 ? record.length : end).split("\x1f");
    const body = end < 0 ? "" : record.slice(end + 1);
    const steps = PLANS[kind]?.(body) ?? null;
    return who && engine && session && steps?.length ? [{ who, engine, project: project ?? "", folder: folder ?? "", session, steps }] : [];
  });
}

export const planPrefix = (plan) => `${plan.engine}:${plan.session}:`;

export const planShape = (plan) => JSON.stringify([plan.project, plan.folder, plan.steps]);

export function planSql(plan, { now, since = null, q }) {
  const prefix = planPrefix(plan);
  const ids = plan.steps.map((s) => prefix + s.key);
  const value = (n) => (n == null ? "NULL" : String(Math.round(n)));
  const at = (s, state) => (s.state === state ? value(now) : "NULL");
  const rows = plan.steps.map((s, i) => `(${[q(ids[i]), q(plan.project), q(plan.folder), q(s.text), q(s.detail), value(now + i), q(plan.who), value(since), at(s, "doing"), at(s, "done")].join(",")})`);
  const keep = (column) => `${column}=CASE WHEN excluded.${column} IS NULL THEN NULL ELSE coalesce(todos.${column}, excluded.${column}) END`;
  const upsert = [
    `INSERT INTO todos(id, project, folder, text, detail, created, "by", by_since, started_at, done_at) VALUES ${rows.join(", ")}`,
    "ON CONFLICT(id) DO UPDATE SET project=excluded.project, folder=excluded.folder, text=excluded.text, detail=excluded.detail,",
    `"by"=excluded."by", by_since=excluded.by_since, ${keep("started_at")}, ${keep("done_at")};`,
  ].join(" ");
  const gone = `DELETE FROM todos WHERE "by"=${q(plan.who)} AND substr(id, 1, ${prefix.length})=${q(prefix)} ${ids.length ? ` AND id NOT IN (${ids.map(q).join(", ")})` : ""};`;
  return [...(rows.length ? [upsert] : []), gone];
}
