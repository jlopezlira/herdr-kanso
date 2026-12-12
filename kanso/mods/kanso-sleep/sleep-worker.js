import { run, spaces, shared, setShared } from "herdr";
import { bounded, tryOrAsync, retry, parseOr } from "./pure.js";
import { JOB, RESULT, atPrompt, blankShell, commandStamp, sameRow, hideCommands, showCommands, resumeCommand, idle } from "./sleep-model.js";
import { changed, call, record, proofOf, inspect, layoutOf, review, canResume } from "./sleep-host.js";
import { withClaim } from "./sleep-store.js";
import { newId } from "./kdb.js";
import { RESUME_LABEL, AWAY_LABEL, awayOf, clearSleep, SLEEP_PENDING, SLEEP_WAKING, SLEEP_FAILED, COULD_NOT_SLEEP, withoutTerminals, failedTerminals } from "./resume.js";

const WAIT = 600;
const CHECKS = 30;
const labelled = (terminal, mark) => ["label", terminal, `${AWAY_LABEL}=${JSON.stringify(mark)}`, ...(mark.id ? [`${RESUME_LABEL}=${mark.id}`] : [])];
const sameMark = (x, mark) => JSON.stringify(awayOf(x)) === JSON.stringify(mark);
const original = (x, row) => x.created_ms === row.created && x.pid === row.shell && x.state === "live";
const commands = (cx, list) => {
  if (cx.owns && !cx.owns()) throw changed();
  list.forEach(([cmd, args]) => run(cmd, args));
};
const verifyLayout = (job) => {
  if (layoutOf(job.order).signature !== job.signature || Date.now() - job.at > 180000) throw changed();
};
const unique = (values) => [...new Set(values)];
const sleepMark = (r, whole = true) => ({ whole, start: r.start, name: r.name, app: r.app, pid: r.pid, shell: r.shell, created: r.created, ...(r.resume ? r.proof : { keep: true }) });

async function removeMark(cx, row, mark) {
  const current = await record(cx, row.terminal);
  if (!sameMark(current, mark)) throw changed();
  await call(cx, mark.keep ? ["label", row.terminal, `${AWAY_LABEL}=`] : clearSleep(row.terminal));
}

async function exitOne(cx, job, row) {
  const { terminal, name } = row, mark = sleepMark(row, job.order.scope !== "agent");
  await call(cx, labelled(terminal, mark));
  try {
    const fresh = await inspect(cx, row);
    if (!sameRow(row, { ...fresh, mark: row.mark })) throw changed();
    const x = await record(cx, terminal);
    verifyLayout(job);
    if (!sameMark(x, mark) || !original(x, row) || !idle(x) || x.foreground?.pid !== row.pid || commandStamp(x) !== row.command || x.turn !== row.turn || x.status_ms !== row.stamp) throw changed();
    await call(cx, ["send", terminal, fresh.proof.exit, "--if", "idle"]);
  } catch (error) {
    if (!error.uncertain) await removeMark(cx, row, mark);
    throw error;
  }
  const back = await retry(CHECKS, async () => {
    await cx.sleep(WAIT);
    const x = await record(cx, terminal);
    if (!sameMark(x, mark) || !original(x, row) || (!atPrompt(x) && x.foreground?.pid !== row.pid)) throw new Error(`${name}’s terminal changed.`);
    return atPrompt(x);
  });
  if (!back) throw new Error(`${name}’s exit was not confirmed.`);
}

async function putAway(cx, job, rows) {
  const keep = rows.filter((r) => !r.resume), exits = rows.filter((r) => r.resume);
  if (keep.length && job.order.scope === "agent") throw changed();
  if (rows.some((r) => r.prior)) throw new Error("Review the previous Sleep before putting this tab away.");
  const labels = await Promise.allSettled(keep.map((r) => call(cx, labelled(r.terminal, sleepMark(r)))));
  const written = keep.filter((_, i) => labels[i].status === "fulfilled");
  try {
    const missed = labels.find((l) => l.status === "rejected");
    if (missed) throw missed.reason;
    const stopped = await Promise.allSettled(exits.map((r) => exitOne(cx, job, r)));
    const failures = stopped.flatMap((s, i) => s.status === "rejected" ? [{ error: s.reason, terminal: exits[i].terminal }] : []);
    if (failures.length) {
      const failed = failures[0].error;
      throw { ...failed, message: failed.message, changed: failed.changed && failures.length === exits.length, failed: failures.map((f) => f.terminal) };
    }
    for (const row of keep) {
      const fresh = await inspect(cx, row);
      if (fresh.mark !== JSON.stringify(sleepMark(row)) || !sameRow(row, { ...fresh, mark: row.mark })) throw changed();
    }
    verifyLayout(job);
    if (job.order.scope !== "agent") commands(cx, hideCommands(layoutOf(job.order).space, unique(rows.map((r) => r.tab)), spaces()));
    return { state: "saved", rows };
  } catch (error) {
    await Promise.allSettled(written.map((r) => removeMark(cx, r, sleepMark(r))));
    if (exits.length && error.changed && !error.failed) throw new Error("The session changed. Check the agents that are already asleep.");
    throw error;
  }
}

async function resumed(cx, row, mark) {
  const x = await record(cx, row.terminal);
  if (!original(x, row) || !sameMark(x, mark)) throw changed();
  if (atPrompt(x)) return false;
  const live = await proofOf(cx, x, row.terminal, true);
  if (live?.resume !== mark.id || live.proof.app !== mark.app || (!mark.legacy && (live.proof.file !== mark.file || live.proof.cwd !== mark.cwd))) return false;
  await removeMark(cx, row, mark);
  return true;
}

async function shellReady(cx, row, mark) {
  const screen = parseOr(await call(cx, ["read", row.terminal, "--json"]));
  const fresh = await record(cx, row.terminal);
  if (!original(fresh, row) || !atPrompt(fresh) || !sameMark(fresh, mark) || commandStamp(fresh) !== row.command) throw changed();
  if (fresh.status !== null || !blankShell(screen)) throw { prompt: true, message: `Check ${row.name}’s shell. Leave the prompt empty and try again.` };
}

async function wakeOne(cx, job, row) {
  const { proof, terminal } = row;
  if (proof.keep) {
    const fresh = await inspect(cx, row, true);
    if (!sameRow(row, fresh)) throw changed();
    if (row.ended) await tryOrAsync(() => removeMark(cx, row, proof));
    else await removeMark(cx, row, proof);
    return row.unknown ? "shown" : row.ended ? "ended" : "running";
  }
  const sent = { ...proof, sent: true };
  if (!proof.sent) {
    const x = await record(cx, terminal);
    const ready = await bounded(canResume(cx, terminal, x, proof), cx.timer);
    if (ready !== true || !original(x, row) || x.labels?.[RESUME_LABEL] !== row.resume || (!proof.legacy && !sameMark(x, proof))) throw changed();
    await call(cx, labelled(terminal, sent));
    try {
      await shellReady(cx, row, sent);
      verifyLayout(job);
      await call(cx, ["send", terminal, resumeCommand(proof)]);
    }
    catch (error) {
      if (!error.uncertain) {
        const fresh = await record(cx, terminal);
        if (original(fresh, row) && sameMark(fresh, sent)) await call(cx, labelled(terminal, proof));
      }
      throw error;
    }
  }
  if (await retry(CHECKS, async () => { await cx.sleep(WAIT); return resumed(cx, row, sent); })) return "resumed";
  throw new Error(`${row.name}’s return was not confirmed.`);
}

async function wake(cx, job, rows) {
  const results = await Promise.allSettled(rows.map((row) => wakeOne(cx, job, row)));
  const outcomes = rows.map((r, i) => ({ ...r, outcome: results[i].value ?? "failed", why: results[i].reason?.message, prompt: results[i].reason?.prompt }));
  const failed = outcomes.filter((r) => r.outcome === "failed");
  const hidden = new Set(failed.filter((r) => r.proof.keep).map((r) => r.tab));
  const ids = unique(outcomes.filter((r) => (r.outcome !== "failed" || r.prompt) && !hidden.has(r.tab)).map((r) => r.tab));
  if (ids.length) commands(cx, showCommands(layoutOf(job.order).space, ids));
  return { state: failed.length ? "partial" : "done", rows: outcomes };
}

export async function executeSleep(cx, job) {
  try {
    const check = await review(cx, job.order);
    if (check.signature !== job.signature || check.rows.length !== job.rows.length || !job.rows.every((r, i) => sameRow(r, check.rows[i]))) throw changed();
    verifyLayout(job);
    const rows = check.rows.filter((r) => job.order.wake || r.running);
    if (!rows.length || unique(rows.map((r) => r.terminal)).length !== rows.length) throw changed();
    const ended = rows.find((r) => r.ended);
    const show = ended ? rows.filter((r) => r.tab === ended.tab && r.proof?.keep) : rows;
    return await (job.order.wake ? wake(cx, job, show) : putAway(cx, job, rows));
  } catch (error) {
    return { state: error.changed ? "changed" : error.machine ? "offline" : "failed", machine: error.machine, error: error.message, failed: error.failed };
  }
}

export function queueSleep(job) {
  if (shared(JOB)) return false;
  const moving = job.rows.filter((r) => job.order.wake || r.running).map((r) => r.terminal);
  setShared(SLEEP_FAILED, withoutTerminals(shared(SLEEP_FAILED), moving));
  setShared(job.order.wake ? SLEEP_WAKING : SLEEP_PENDING, { terminals: moving });
  setShared(JOB, job);
  return true;
}

const HEARTBEAT = 2000;
class SleepWorker {
  tick(next, local) {
    const job = shared(JOB);
    if (!job) return;
    const now = Date.now(), age = now - (job.touched ?? 0);
    if (this.active && this.active === job.driver) {
      if (age >= HEARTBEAT) setShared(JOB, { ...job, touched: now });
      return;
    }
    if (job.driver && age < HEARTBEAT * 3) return;
    const driver = newId();
    setShared(JOB, { ...job, driver, touched: now });
    const owns = () => shared(JOB)?.driver === driver;
    this.active = driver;
    next.spawn(async (task) => {
      try {
        if (!owns()) return;
        const context = { timer: task.timer, sleep: (ms) => task.sleep(ms), owns };
        const result = await tryOrAsync(() => withClaim(context, local, job, executeSleep), { state: "failed", error: "Could not save the operation." });
        if (!result || !owns()) return;
        const pending = job.order.wake ? SLEEP_WAKING : SLEEP_PENDING;
        if (!job.order.wake && result.state !== "saved") {
          const failures = result.failed ?? shared(pending)?.terminals ?? [];
          setShared(SLEEP_FAILED, { text: COULD_NOT_SLEEP, terminals: unique([...failedTerminals(shared(SLEEP_FAILED)), ...failures]) });
        }
        setShared(pending, null);
        setShared(RESULT, { ...result, id: job.id });
        setShared(JOB, null);
        task.notify();
      } finally { if (this.active === driver) this.active = null; }
    });
  }
}

export function watchSleep(cx, local) {
  const worker = new SleepWorker();
  cx.timer.every(400, (next) => worker.tick(next, local));
}
