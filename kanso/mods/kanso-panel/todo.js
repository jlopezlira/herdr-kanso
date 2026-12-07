export const TODO_MS = 4000;
export const FOLLOW_MS = 300;
export const SWITCH_MS = 15_000;
export const DONE = "Done";
export const PROJECTS = "SELECT id, name, folder, machine FROM projects WHERE removed IS NULL;";
const stepsAt = (machine) => `SELECT todos.*, coalesce(${machine}, '') || ':' || rtrim(coalesce(projects.folder, ''), '/') AS place`;
const HELD_STEPS = "FROM todos JOIN projects ON projects.id=todos.project WHERE projects.removed IS NULL";
export const TODOS = `${stepsAt("projects.machine")}, '' AS "on" ${HELD_STEPS};`;
export const heldTodos = (machine) => `${stepsAt(machine)}, ${machine} AS "on" ${HELD_STEPS} AND projects.machine='';`;

export const sameRows = (next, kept) => next.length === kept.length
  && next.every((row, i) => row === kept[i] || Object.keys(row).every((key) => row[key] === kept[i][key]));

export const stepState = (step) => (step.done_at != null ? "done" : step.started_at != null ? "doing" : "next");

const second = (ms) => Math.floor(Number(ms) / 1000);

const agentKey = (step) => `${step.on ?? ""}:${step.by ?? ""}`;

function sessionOf(step, sessions) {
  const starts = (sessions.get(agentKey(step)) ?? []).filter((since) => second(since) <= second(step.created));
  return starts.length ? Math.max(...starts) : null;
}

export function plansOf(todos) {
  const known = Map.groupBy(todos.filter((s) => s.gone && s.by_since != null), agentKey);
  const sessions = new Map([...known].map(([agent, mine]) => [agent, [...new Set(mine.map((s) => Number(s.by_since)))]]));
  const steps = todos.map((t) => (t.gone && t.by_since == null ? { ...t, by_since: sessionOf(t, sessions) } : t)).toSorted((a, b) => a.created - b.created);
  const planKey = (step) => `${agentKey(step)}:${step.gone ? `gone:${step.by_since ?? ""}` : ""}`;
  return [...Map.groupBy(steps, planKey).values()]
    .map((mine) => ({
      plan: { by: mine[0].by ?? null, on: mine[0].on ?? "", gone: Boolean(mine[0].gone), steps: mine },
      last: Math.max(...mine.map((s) => s.done_at ?? s.started_at ?? s.created)),
      doing: mine.some((s) => stepState(s) === "doing"),
    }))
    .toSorted((a, b) => Number(b.doing) - Number(a.doing) || b.last - a.last)
    .map(({ plan }) => plan);
}

export const placeOf = (machine, folder) => `${machine ?? ""}:${String(folder ?? "").replace(/\/+$/, "")}`;

export function withSpaces(projects, spaces, homeDir) {
  const known = new Set(projects.map((p) => placeOf(p.machine, p.folder)));
  const opened = spaces.filter((s) => s.folder && placeOf(s.machine, s.folder) !== placeOf(null, homeDir))
    .map((s) => ({ id: placeOf(s.machine, s.folder), name: s.name, folder: s.folder, machine: s.machine ?? null, auto: true }));
  return [...projects, ...opened.filter((p, i) => !known.has(p.id) && opened.findIndex((x) => x.id === p.id) === i)];
}

export function ageOf(at, now) {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days}d` : days < 365 ? `${Math.floor(days / 30)}mo` : `${Math.floor(days / 365)}y`;
}
