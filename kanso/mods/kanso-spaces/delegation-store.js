import { q } from "./kdb.js";
import { deliveryFor, deliveryOf } from "./delegation-model.js";

const hostNow = "(CAST(strftime('%s','now') AS INTEGER) * 1000)";
const DELIVERY_HOLD_MS = 90_000;
const deliveryWait = `updated > ${hostNow} - ${DELIVERY_HOLD_MS}`;
const tasks = `SELECT *, (state LIKE 'sending-%' AND ${deliveryWait}) AS delivery_waiting FROM delegations`;

export async function delegatedTask(db, id) {
  const [task] = await db.read(`${tasks} WHERE id=${q(id)};`);
  return task ?? null;
}

export function delegatedTasks(db, project, before = null) {
  const next = before
    ? `AND (updated < ${q(before.updated)} OR updated = ${q(before.updated)} AND id < ${q(before.id)})`
    : "";
  return db.read(`${tasks} WHERE project=${q(project)} ${next} ORDER BY updated DESC, id DESC LIMIT 9;`);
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

export function acceptResult(db, task, now = Date.now()) {
  return db.held(`UPDATE delegations SET state='accepted', detail=NULL, revision=revision+1, updated=${q(now)}
    WHERE id=${q(task.id)} AND state='review' AND revision=${q(task.revision)} RETURNING id;`);
}

export async function claimDelivery(db, task, action) {
  const delivery = deliveryFor(action);
  if (!delivery) return null;
  const [claim] = await db.run(`UPDATE delegations SET state=${q(delivery.state)}, revision=revision+1, updated=${hostNow}
    WHERE id=${q(task.id)} AND state=${q(delivery.before)} AND revision=${q(task.revision)} RETURNING id, state, revision;`);
  return claim ?? null;
}

export function finishDelivery(db, claim, delivered, recover = false) {
  const delivery = deliveryOf(claim);
  if (!delivery) return false;
  const state = delivered ? delivery.after : delivery.before;
  const detail = state === delivery.before ? "detail" : "NULL";
  return db.held(`UPDATE delegations SET state=${q(state)}, detail=${detail}, revision=revision+1, updated=${hostNow}
    WHERE id=${q(claim.id)} AND state=${q(claim.state)} AND revision=${q(claim.revision)}
    ${recover ? `AND NOT (${deliveryWait})` : ""} RETURNING id;`);
}
