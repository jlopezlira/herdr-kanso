import { folderKey } from "./platform-paths.js";

export const TODO_MS = 4000;
export const FOLLOW_MS = 300;
export const SWITCH_MS = 15_000;
export const DONE = "Done";
export const PROJECTS = "SELECT id, name, folder, machine FROM projects WHERE removed IS NULL;";
export const sameRows = (next, kept) => next.length === kept.length
  && next.every((row, i) => row === kept[i] || Object.keys(row).every((key) => row[key] === kept[i][key]));

export const stepState = (step) => (step.done_at != null ? "done" : step.started_at != null ? "doing" : "next");

export function plansOf(todos) {
  const steps = todos.toSorted((a, b) => a.created - b.created);
  const planKey = (step) => `${step.on ?? ""}:${step.by ?? ""}:${step.gone ? "gone" : ""}`;
  return [...Map.groupBy(steps, planKey).values()]
    .map((mine) => ({
      plan: { by: mine[0].by ?? null, on: mine[0].on ?? "", gone: Boolean(mine[0].gone), steps: mine },
      last: Math.max(...mine.map((s) => s.done_at ?? s.started_at ?? s.created)),
      doing: mine.some((s) => stepState(s) === "doing"),
    }))
    .toSorted((a, b) => Number(b.doing) - Number(a.doing) || b.last - a.last)
    .map(({ plan }) => plan);
}

export const placeOf = (machine, folder, platformOf = () => null) => `${machine ?? ""}:${folderKey(String(folder ?? "").replace(/\/+$/, ""), platformOf(machine || null))}`;

export function withSpaces(projects, spaces, homeDir, platformOf = () => null) {
  const known = new Set(projects.map((p) => placeOf(p.machine, p.folder, platformOf)));
  const opened = spaces.filter((s) => s.folder && placeOf(s.machine, s.folder, platformOf) !== placeOf(null, homeDir, platformOf))
    .map((s) => ({ id: placeOf(s.machine, s.folder, platformOf), name: s.name, folder: s.folder, machine: s.machine ?? null, auto: true }));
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
