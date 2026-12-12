import { q, kdbOn } from "./kdb.js";
import { machineOf } from "./sleep-model.js";
import { parseOr } from "./pure.js";

const STALE_MS = 300000;
const KEEP_MS = 86400000;
export async function claim(db, job, now = Date.now()) {
  const id = q(job.id);
  const rows = await db.run(["BEGIN IMMEDIATE;",
    `DELETE FROM sleep_jobs WHERE updated < ${now - KEEP_MS};`,
    `UPDATE sleep_jobs SET state='expired' WHERE state='claimed' AND updated < ${now - STALE_MS};`,
    `INSERT OR IGNORE INTO sleep_jobs(id,state,request,updated) VALUES(${id},'queued',${q(JSON.stringify(job))},${now});`,
    `UPDATE OR IGNORE sleep_jobs SET state='claimed',updated=${now} WHERE id=${id} AND state='queued' RETURNING request;`,
    "COMMIT;"]);
  return parseOr(rows[0]?.request);
}

export function finish(db, id, result) {
  return db.run(`UPDATE sleep_jobs SET state='finished',result=${q(JSON.stringify(result))},updated=${Date.now()} WHERE id=${q(id)} AND state='claimed';`);
}

const readJob = async (db, id) => (await db.read(`SELECT state,result FROM sleep_jobs WHERE id=${q(id)};`))[0];
const unresolved = { state: "failed", error: "Check which agents are still running before trying again." };

async function reconcile(job, hosts, database) {
  const saved = await Promise.all(hosts.map(async (on) => readJob(await database(on), job.id)));
  if (saved.some((r) => r?.state === "claimed")) {
    if (!job.driver) return null;
    await Promise.all(hosts.map(async (on) => finish(await database(on), job.id, unresolved)));
    return unresolved;
  }
  const results = saved.map((r) => r?.state === "finished" ? parseOr(r.result) : null);
  if (results.some((r) => !r || r.state !== results[0].state)) return unresolved;
  const rows = results.flatMap((r) => r.rows ?? []);
  return { ...results[0], rows: job.rows.flatMap((r) => rows.filter((x) => x.terminal === r.terminal)) };
}

export async function withClaim(cx, local, job, runJob) {
  const hosts = [...new Set(job.rows.map((row) => machineOf(row.terminal)))].toSorted();
  const database = (on) => on ? kdbOn(cx.timer, on) : local;
  const enter = async (held) => {
    if (held.length === hosts.length) {
      const rows = held.flatMap((request) => request.rows);
      if (!rows.length || Date.now() - job.at > 30000) return { state: "changed" };
      if (cx.owns && !cx.owns()) return unresolved;
      return runJob(cx, { ...held[0], rows: job.rows.map((r) => rows.find((x) => x.terminal === r.terminal)) });
    }
    const on = hosts[held.length];
    const db = await database(on);
    if (cx.owns && !cx.owns()) return unresolved;
    const request = await claim(db, { ...job, rows: job.rows.filter((r) => machineOf(r.terminal) === on) });
    if (!request) return held.length ? unresolved : reconcile(job, hosts, database);
    const result = await enter([...held, request]).catch((error) => ({ state: "failed", error: error.message }));
    const own = result.rows?.filter((row) => machineOf(row.terminal) === on);
    if (!cx.owns || cx.owns()) await finish(db, job.id, { ...result, rows: own });
    return result;
  };
  return enter([]);
}
