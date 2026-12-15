import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { clone, databaseTimer, exec, failure, load, success, temporary } from "./helpers.mjs";

const path = (name) => `kanso-spaces/${name}.js`;
const model = ["delegationArgs", "launchReply", "parentOfDelegation", "delegationStatus"];
const store = ["delegatedTask", "delegatedTasks", "reserveDelegation", "recordLaunch", "recordResult", "acceptResult", "claimDelivery", "finishDelivery"];
const request = { id: "task1", project: "/project", parent: "t1", parentCreated: 42, task: "Check Git's layout\nReturn a diff.", agent: "Codex" };
const term = (machine = "peer") => ({
  address: machine ? `${machine}/t2` : "t2", parent: machine ? `${machine}/t1` : "t1", state: "live",
  labels: { "kanso.delegation": request.id },
});
const answer = (value) => success(JSON.stringify(value));

async function database(t, host = {}) {
  const dir = await temporary(t);
  const context = { exec, appHome: () => dir, ...host };
  const { Kdb } = await load(path("kdb"), ["Kdb"], context);
  const db = () => new Kdb(databaseTimer, join(dir, "kanso"));
  const data = await load(path("delegation-store"), store, context);
  return { db, data, context };
}

test("delegation uses the selected machine's parent address and preserves detached launches", async () => {
  const { delegationArgs } = await load(path("delegation-model"), model);
  const { runArgs } = await load(path("clock-model"), ["runArgs"]);
  const options = { space: "sp1", cwd: request.project };
  assert.deepEqual(clone(runArgs(options)).slice(0, 4), ["run", "--bg", "--no-parent", "--outlive-parent"]);
  const remote = { ...options, ...request, machine: "peer", address: "peer/t1", space: "peer/sp1", argv: ["agent", request.task] };
  assert.deepEqual(clone(delegationArgs(remote)), [
    "run", "--json", "--bg", "--parent", "t1", "--outlive-parent", "--on", "peer", "--cwd", "/project", "--label", "herdr.space=sp1",
    "--label", "herdr.seen=0", "--label", "kanso.delegation=task1", "--label", "kanso.delegation.task=Check Git's layout", "--", "agent", request.task,
  ]);
  assert.throws(() => delegationArgs({ ...remote, address: "other/t1" }), /project’s computer/);
  assert.throws(() => delegationArgs({ ...remote, address: "t1" }), /project’s computer/);
  assert.deepEqual(clone(delegationArgs({ ...remote, machine: null, address: "t1", space: "sp1" })).slice(0, 6),
    ["run", "--json", "--bg", "--parent", "t1", "--outlive-parent"]);
});

test("a compact CLI reply confirms the child and an explicit first-message failure remains visible", async () => {
  const { launchReply, parentOfDelegation, delegationStatus } = await load(path("delegation-model"), model);
  const { labels: _labels, ...compact } = term();
  assert.deepEqual(clone(launchReply(answer(compact), request, "peer")), { child: "t2", state: "active" });
  assert.equal(launchReply(answer(compact), request, null), null);
  assert.equal(launchReply(answer({ ...compact, parent: "peer/t3" }), request, "peer"), null);
  const failed = answer({ ...compact, first_message: { sent: false, reason: "Exited", turn: 0 } });
  const task = launchReply(failed, request, "peer");
  assert.deepEqual(clone(task), { child: "t2", state: "needs-task", detail: "Exited" });
  assert.equal(delegationStatus(task, compact), "Task not delivered");
  assert.equal(delegationStatus({ state: "active" }, { state: "finished" }), "Agent exited");
  assert.equal(delegationStatus({ state: "review" }, { state: "finished" }), "Ready for review");
  const parent = { address: "peer/t1", created_ms: 42, state: "live" };
  const saved = { parent: "t1", parent_created: 42 };
  assert.ok(parentOfDelegation(parent, saved, "peer"));
  assert.ok(!parentOfDelegation({ ...parent, created_ms: 43 }, saved, "peer"));
});

test("a lost launch reply reconciles one labeled child after the link comes back", async (t) => {
  const calls = [];
  let connected = false, ambiguous = false;
  const { db, data, context } = await database(t, { hc: async (args) => {
    calls.push([...args]);
    if (args[0] === "get") return answer(term());
    const compact = { address: "peer/t2", parent: "peer/t1", state: "live" };
    return answer({ terminals: connected ? [compact, ...(ambiguous ? [{ ...compact, address: "peer/t3" }] : [])] : [],
      machines: [{ name: "peer", state: connected ? "connected" : "unreachable" }] });
  } });
  const { checkDelegation } = await load(path("delegation-launch"), ["checkDelegation"], context);
  const saved = db();
  assert.equal(await data.reserveDelegation(saved, request), true);
  assert.equal(await data.reserveDelegation(db(), request), false);
  await data.recordLaunch(saved, request.id, { state: "unconfirmed" });
  let task = await data.delegatedTask(db(), request.id);
  for ([connected, ambiguous] of [[false, false], [true, true]]) {
    await checkDelegation(databaseTimer, saved, task, "peer");
    assert.equal((await data.delegatedTask(db(), request.id)).state, "unconfirmed");
  }
  ambiguous = false;
  await checkDelegation(databaseTimer, saved, task, "peer");
  task = await data.delegatedTask(db(), request.id);
  assert.equal(task.state, "active");
  assert.equal(task.child, "t2");
  assert.deepEqual(calls.map((args) => args[0]), ["ls", "ls", "ls", "get"]);
  assert.deepEqual(calls.at(-1), ["get", "--json", "peer/t2"]);
});

test("review survives reopening and a stale review cannot accept a newer result", async (t) => {
  const { db, data } = await database(t);
  await data.reserveDelegation(db(), request, 1);
  await data.recordLaunch(db(), request.id, { state: "active", child: "t2" }, 2);
  let task = await data.delegatedTask(db(), request.id);
  assert.ok(await data.recordResult(db(), task, { result: "One file changed.", reference: "kanso/first" }, 3));
  task = await data.delegatedTask(db(), request.id);
  assert.equal(task.state, "review");
  assert.equal(task.reference, "kanso/first");
  const claim = await data.claimDelivery(db(), task, "changes");
  assert.ok(await data.finishDelivery(db(), claim, true));
  const changes = await data.delegatedTask(db(), request.id);
  assert.ok(await data.recordResult(db(), changes, { result: "Two files changed.", reference: "kanso/second" }, 5));
  assert.equal(await data.acceptResult(db(), task, 6), false);
  const [latest] = await data.delegatedTasks(db(), request.project);
  assert.equal(latest.state, "review");
  assert.equal(latest.task, request.task);
  assert.equal(latest.reference, "kanso/second");
  assert.ok(await data.acceptResult(db(), latest, 7));
  assert.equal((await data.delegatedTask(db(), request.id)).state, "accepted");
});

async function reviewDialogs(t, send) {
  const child = { ...term(null), status: { state: "idle" } };
  const { db, data, context } = await database(t, {
    terminals: () => [], machines: () => [],
    hc: async ([command, address, message]) => {
      if (command === "get") return answer(child);
      if (command === "send") {
        assert.equal(address, child.address);
        return send(message);
      }
      return success("");
    },
  });
  const { DelegationDialog } = await load(path("delegation-dialog"), ["DelegationDialog"], context);
  await data.reserveDelegation(db(), request);
  await data.recordLaunch(db(), request.id, { state: "active", child: child.address });
  const latest = () => data.delegatedTask(db(), request.id);
  await data.recordResult(db(), await latest(), { result: "Initial result", reference: "README.md" });
  const task = await latest();
  const open = (text) => {
    const dialog = Object.assign(Object.create(DelegationDialog.prototype), {
      task, db: db(), machine: null, edit: "changes", message: { value: () => text },
    });
    let done;
    const cx = { timer: databaseTimer, notify() {}, spawn(action) { done = action(cx); } };
    return { dialog, send() { dialog.send(cx); return done; }, accept() { dialog.accept(cx); return done; } };
  };
  return { db, data, latest, open };
}

test("two windows cannot send corrections for the same result or accept it during delivery", async (t) => {
  const messages = [];
  let entered, release;
  const started = new Promise((resolve) => { entered = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  const { latest, open } = await reviewDialogs(t, async (message) => {
    messages.push(message);
    if (message === "First correction") { entered(); await held; }
    return success("");
  });
  const first = open("First correction");
  const send = first.send();
  try {
    await started;
    const racing = open("Second correction"), reviewer = open("");
    await Promise.all([racing.send(), reviewer.accept()]);
    assert.deepEqual(messages, ["First correction"]);
    assert.match(racing.dialog.error, /task changed/i);
    assert.match(reviewer.dialog.error, /task changed/i);
    assert.equal((await latest()).state, "sending-changes");
  } finally { release(); await send; }
  assert.equal((await latest()).state, "changes");
});

test("a refused send frees the review and uncertainty survives reopening until explicitly resolved", async (t) => {
  let kind = "blocked";
  const { db, data, latest, open } = await reviewDialogs(t, async () => failure(JSON.stringify({ error: { kind } })));
  const refused = open("Check the spelling");
  await refused.send();
  const review = await latest();
  assert.equal(review.state, "review");
  assert.match(refused.dialog.error, /blocked/);

  kind = "unavailable";
  const unsure = open("Check the spelling");
  unsure.dialog.task = review;
  await unsure.send();
  const sending = await latest();
  assert.match(unsure.dialog.error, /delivery was not confirmed/i);
  assert.equal(sending.state, "sending-changes");
  assert.equal(sending.delivery_waiting, 1);
  assert.equal(await data.finishDelivery(db(), sending, false, true), false);
  await db().run("UPDATE delegations SET updated=0;");
  const interrupted = await latest();
  assert.equal(interrupted.delivery_waiting, 0);
  assert.equal(await data.finishDelivery(db(), interrupted, true, true), true);
  const result = await latest();
  assert.equal(result.state, "changes");
  assert.equal(result.result, "Initial result");
  assert.equal(result.reference, "README.md");
});
