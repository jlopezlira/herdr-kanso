import { q } from "./kdb.js";

export async function delegatedTask(db, id) {
  const [task] = await db.read(`SELECT * FROM delegations WHERE id=${q(id)};`);
  return task ?? null;
}

export function delegatedTasks(db, project, before = null) {
  const next = before
    ? `AND (updated < ${q(before.updated)} OR updated = ${q(before.updated)} AND id < ${q(before.id)})`
    : "";
  return db.read(`SELECT * FROM delegations WHERE project=${q(project)} ${next} ORDER BY updated DESC, id DESC LIMIT 9;`);
}

export function reserveDelegation(db, { id, project, parent, parentCreated, task, agent }, now = Date.now()) {
  return db.held(`INSERT INTO delegations(id, project, parent, parent_created, task, agent, state, updated)
    VALUES(${q(id)}, ${q(project)}, ${q(parent)}, ${q(parentCreated)}, ${q(task)}, ${q(agent)}, 'launching', ${q(now)})
    ON CONFLICT(id) DO NOTHING RETURNING id;`);
}

export function recordLaunch(db, id, { state, detail = null, child = null }, now = Date.now()) {
  return db.held(`UPDATE delegations SET state=${q(state)}, detail=${q(detail)}, child=coalesce(${q(child)}, child),
    revision=revision+1, updated=${q(now)}
    WHERE id=${q(id)} AND state IN ('launching', 'unconfirmed', 'needs-task') RETURNING id;`);
}

export function recordResult(db, task, { result, reference }, now = Date.now()) {
  return db.held(`UPDATE delegations SET state='review', result=${q(result)}, reference=${q(reference)}, detail=NULL,
    revision=revision+1, updated=${q(now)} WHERE id=${q(task.id)} AND revision=${q(task.revision)}
    AND state IN ('active', 'review', 'changes', 'needs-task') RETURNING id;`);
}

export function reviewResult(db, task, state, now = Date.now()) {
  if (!["accepted", "changes", "active"].includes(state)) return false;
  const previous = state === "active" ? "needs-task" : "review";
  return db.held(`UPDATE delegations SET state=${q(state)}, detail=NULL, revision=revision+1, updated=${q(now)}
    WHERE id=${q(task.id)} AND state=${q(previous)} AND revision=${q(task.revision)} RETURNING id;`);
}
