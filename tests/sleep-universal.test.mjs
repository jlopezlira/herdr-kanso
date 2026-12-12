import test from "node:test";
import assert from "node:assert/strict";
import { loadSleep, loadSleepingNow, temporaryKdbFile } from "./mod-fixtures.mjs";
import { texts, success, clone, load } from "./helpers.mjs";

const sp = { id: "s", folder: "", active: true, name: "Orchard", tabs: [{ id: "a", active: true }, { id: "b", settled: true }] };
const pane = (terminal, tab = "a") => ({ terminal, tab, pane: "p" + terminal });
const pi = { state: "live", address: "t1", created_ms: 12, argv: ["zsh"], pid: 1, title: "Lyra", foreground: { pid: 2, argv: ["pi", "--provider", "openai", "--name", "Lyra"], cwd: "/work" }, status: { state: "working" } };
const custom = { ...pi, address: "studio/t2", title: "Atlas", foreground: { pid: 3, argv: ["custom"] } };
const cx = { notify() {}, sleep: async () => {}, timer: { after() {} } };
const get = (x) => success(JSON.stringify(x));
const sleepWorker = (host) => load("kanso-sleep/sleep-worker.js", ["executeSleep"], host);
const tab = { scope: "tab", space: "s", tab: "a" };
async function fixture(terms, order = tab) {
  const calls = [], commands = [], store = {};
  const host = { spaces: () => [sp], panes: () => terms.map((k) => pane(k.address)), terminals: () => terms,
    props: () => ({ sleep: order }), run: (...args) => commands.push(args), shared: (key) => store[key], setShared: (key, value) => { store[key] = value; },
    hc: async (args) => {
      calls.push(clone(args));
      const [cmd, address, ...rest] = args;
      const term = terms.find((k) => k.address === address);
      if (cmd === "get") return get(term);
      if (cmd === "label") for (const arg of rest) {
        const i = arg.indexOf("=");
        term.labels = { ...term.labels, [arg.slice(0, i)]: arg.slice(i + 1) };
      }
      return success("");
    } };
  const { Sleep } = await loadSleep(host);
  const view = Object.assign(new Sleep(), { order, space: sp, handle: {} });
  await view.read(cx);
  return { view, host, calls, commands, store, drawn: () => texts(view.render()).join(" ") };
}

test("The reported Pi tab can be put away after a resource warning, without sending any input", async () => {
  const app = await fixture([pi]);
  assert.match(app.drawn(), /Put away this tab[?]/);
  assert.match(app.drawn(), /Lyra.*Pi.*Keeps running/);
  assert.match(app.drawn(), /can still work and use resources in the background/);
  assert.deepEqual(app.calls.map(([cmd]) => cmd), ["get"]);
});

test("A shared pane offers Review tab instead of hiding its neighbours", async () => {
  const app = await fixture([pi, custom], { ...tab, scope: "agent", pane: "pt1" });
  assert.match(app.drawn(), /Keep Lyra running.*Review tab/);
  assert.doesNotMatch(app.drawn(), /Atlas/);
});

test("A mixed local and remote project never interrupts unverified agents or claims a manual settlement", async () => {
  const terms = clone([pi, custom]);
  const app = await fixture(terms, { scope: "project", space: "s" });
  assert.match(app.drawn(), /Sleep Orchard[?].*Lyra.*Atlas.*use resources/);
  const { executeSleep } = await sleepWorker(app.host);
  const result = await executeSleep(cx, app.view.job());
  assert.equal(result.state, "saved");
  assert.deepEqual(clone(app.commands), [["tab.settle", { id: "a" }]]);
  const { sleepingNow } = await loadSleepingNow();
  const asleep = sleepingNow([{ ...sp, tabs: sp.tabs.map((t) => ({ ...t, settled: true })) }], app.host.panes(), terms);
  assert.deepEqual(clone(asleep.rows.map((r) => r.asleep.terminal)), ["t1", "studio/t2"]);
  assert.ok(app.calls.every(([cmd]) => ["get", "label"].includes(cmd)));
});

const worker = async (mod, app, db) => {
  const { watchSleep } = await load("kanso-" + mod + "/sleep-worker.js", ["watchSleep"], app.host);
  const clock = {};
  watchSleep({ timer: { every(_ms, fn) { clock.tick = fn; } } }, db);
  return async () => {
    const task = { ...cx, spawn(work) { this.pending = work(this); } };
    clock.tick(task);
    await task.pending;
  };
};

test("After Close, the always-mounted bar finishes a named Pi tab with the sidebar hidden; Wake returns the same process", async (t) => {
  const { fresh } = await temporaryKdbFile(t);
  const db = fresh(), terms = clone([pi]);
  const app = await fixture(terms);
  const tick = await worker("tabs", app, db);
  app.view.submit(cx);
  const id = app.view.pending;
  assert.ok(id);
  await tick();
  assert.equal(app.store["kanso.sleep.result"].state, "saved");
  assert.equal((await db.read("SELECT state FROM sleep_jobs"))[0].state, "finished");
  const away = { ...sp, tabs: sp.tabs.map((tab) => ({ ...tab, settled: true })) };
  app.host.spaces = () => [away];
  const { Sleep } = await loadSleep(app.host);
  const wake = Object.assign(new Sleep(), { space: away, order: { space: "s", scope: "project", wake: true } });
  await wake.read(cx);
  assert.match(texts(wake.render()).join(" "), /Lyra.*Still running/);
  wake.submit(cx);
  await (await worker("spaces", app, db))();
  wake.receive(cx);
  assert.match(texts(wake.render()).join(" "), /Lyra.*Already running/);
  assert.equal(terms[0].foreground.pid, 2);
  assert.deepEqual(clone(app.commands), [["tab.settle", { id: "a" }], ["tab.unsettle", { id: "a" }], ["tab.select", { id: "a" }]]);
  assert.ok(app.calls.every(([cmd]) => ["get", "label"].includes(cmd)));
});

test("Sidebar and bar competing on the same durable order claim it once, and replays do nothing", async (t) => {
  const { fresh } = await temporaryKdbFile(t);
  const app = await fixture(clone([pi]));
  const db = fresh(), other = fresh();
  await db.open();
  await other.open();
  const [side, bar] = await Promise.all([worker("spaces", app, db), worker("tabs", app, other)]);
  app.view.submit(cx);
  const job = app.store["kanso.sleep.request"];
  await Promise.all([side(), bar()]);
  assert.equal(app.store["kanso.sleep.result"].state, "saved");
  app.store["kanso.sleep.request"] = job;
  await side();
  assert.equal(app.commands.length, 1);
  assert.equal(app.calls.filter(([cmd]) => cmd === "label").length, 1);
});

test("Remote orders use their own database only while requested, and a failed worker publishes Undo", async (t) => {
  const { fresh } = await temporaryKdbFile(t);
  const app = await fixture(clone([custom])), db = fresh(), routes = [];
  app.host.kdbOn = async (_timer, on) => { routes.push(on); return db; };
  const tick = await worker("tabs", app, null);
  await tick();
  assert.deepEqual(routes, []);
  app.view.submit(cx);
  app.host.terminals()[0].foreground.pid += 1;
  await tick();
  assert.deepEqual(routes, ["studio"]);
  assert.equal(app.store["kanso.sleep.pending"], null);
  assert.equal(app.store["kanso.sleep.failed"].text, "could not sleep");
  assert.deepEqual(clone(app.store["kanso.sleep.failed"].terminals), ["studio/t2"]);
  assert.equal(app.commands.length, 0);
});

async function putAway(terms) {
  const app = await fixture(terms);
  await (await sleepWorker(app.host)).executeSleep(cx, app.view.job());
  return app;
}

async function openWake(host, space, order) {
  const { Sleep } = await loadSleep(host);
  const view = Object.assign(new Sleep(), { space, order });
  await view.read(cx);
  return view;
}

test("An unavailable machine stays put and an ended agent offers only Show pane", async () => {
  const terms = clone([custom]);
  const app = await putAway(terms);
  const away = { ...sp, tabs: [{ id: "a", settled: true }] };
  const order = { space: "s", scope: "tab", tab: "a", wake: true };
  const state = { offline: true };
  const host = { ...app.host, spaces: () => [away], hc: async (args) => state.offline ? { code: 1 } : app.host.hc(args) };
  const wake = await openWake(host, away, order);
  assert.match(texts(wake.render()).join(" "), /studio is offline.*Try again/);
  state.offline = false;
  terms[0].foreground = { pid: 1, argv: ["zsh"] };
  await wake.read(cx);
  assert.match(texts(wake.render()).join(" "), /Atlas has stopped.*Show pane/);
  const worker = await sleepWorker(host);
  const result = await worker.executeSleep(cx, wake.job());
  assert.equal(result.rows[0].outcome, "ended");
  assert.ok(app.calls.every(([cmd]) => ["get", "label"].includes(cmd)));
});

const request = "kanso.sleep.request", result = "kanso.sleep.result";
const delayClaim = (db, after) => {
  const gate = Promise.withResolvers(), paused = Promise.withResolvers();
  return { gate, paused, db: { run: async (sql) => {
    if (!Array.isArray(sql)) return db.run(sql);
    const answer = after ? await db.run(sql) : null;
    paused.resolve();
    await gate.promise;
    return answer ?? db.run(sql);
  }, read: (sql) => db.read(sql) } };
};

test("A failing contender cannot report failure or clear a delayed winner’s job", async (t) => {
  const { fresh } = await temporaryKdbFile(t), app = await fixture(clone([pi]));
  const delayed = delayClaim(fresh(), true);
  const side = await worker("spaces", app, delayed.db);
  const bar = await worker("tabs", app, { run() { throw new Error("unavailable"); } });
  app.view.submit(cx);
  const winner = side();
  await delayed.paused.promise;
  await bar();
  assert.equal(app.store[result], undefined);
  assert.equal(app.store[request].id, app.view.pending);
  delayed.gate.resolve();
  await winner;
  assert.equal(app.store[result].state, "saved");
});

test("A disappearing view can pass an unclaimed job to the bar, never replay a claimed one or let its late callback act", async (t) => {
  for (const after of [false, true]) {
    const db = (await temporaryKdbFile(t)).fresh(), app = await fixture(clone([pi]));
    const delayed = delayClaim(db, after);
    const side = await worker("spaces", app, delayed.db), bar = await worker("tabs", app, db);
    app.view.submit(cx);
    const orphan = side();
    await delayed.paused.promise;
    app.store[request] = { ...app.store[request], touched: 1 };
    await bar();
    assert.equal(app.store[request], null);
    assert.equal(app.store[result].state, after ? "failed" : "saved");
    delayed.gate.resolve();
    await orphan;
    assert.equal(app.commands.length, after ? 0 : 1);
    assert.equal(app.calls.filter(([cmd]) => cmd === "label").length, after ? 0 : 1);
  }
});

test("A finished mixed order reconciles both computers in pane order and never repeats the work", async (t) => {
  const here = (await temporaryKdbFile(t)).fresh(), there = (await temporaryKdbFile(t)).fresh();
  const app = await fixture(clone([custom, pi]));
  app.host.kdbOn = async () => there;
  const tick = await worker("tabs", app, here);
  app.view.submit(cx);
  const job = app.store[request];
  await tick();
  assert.equal(app.store[result].state, "saved");
  app.store[request] = job;
  await tick();
  assert.deepEqual(clone(app.store[result].rows.map((r) => r.terminal)), ["studio/t2", "t1"]);
  assert.equal(app.commands.length, 1);
  await there.run("DELETE FROM sleep_jobs");
  app.store[request] = job;
  await tick();
  assert.equal(app.store[result].state, "failed");
  assert.equal(app.commands.length, 1);
});

test("A Pi launched directly rather than under a shell is running, not an empty tab", async () => {
  const app = await fixture([{ ...pi, pid: 2, argv: ["env", "pi"] }]);
  assert.match(app.drawn(), /Lyra.*Pi.*Keeps running/);
});

test("One-row Wake clears every running sibling before showing the tab, never waking an unrelated sleeping conversation", async () => {
  for (const fail of [false, true]) {
    const terms = clone([pi, custom]);
    const app = await putAway(terms);
    const saved = "00000000-0000-4000-8000-000000000099";
    terms.push({ address: "t3", state: "live", program: { shell: true }, labels: { "kanso.resume": saved } });
    const away = { ...sp, tabs: [{ id: "a", settled: true }] };
    const host = { ...app.host, spaces: () => [away], hc: async (args) => fail && args[0] === "label" && args[1] === "studio/t2" ? { code: 1 } : app.host.hc(args) };
    const order = { space: "s", scope: "agent", terminal: "t1", wake: true };
    const wake = await openWake(host, away, order);
    const run = await sleepWorker(host);
    const outcome = await run.executeSleep(cx, wake.job());
    assert.equal(outcome.state, fail ? "partial" : "done");
    assert.equal(app.commands.some(([cmd]) => cmd === "tab.unsettle"), !fail);
    if (fail) {
      const retry = { ...host, hc: app.host.hc };
      const view = await openWake(retry, away, { ...order, only: ["studio/t2"] });
      assert.equal((await (await sleepWorker(retry)).executeSleep(cx, view.job())).state, "done");
    }
    const { sleepingNow } = await loadSleepingNow();
    const settledAgain = sleepingNow([away], host.panes(), terms);
    assert.deepEqual(clone(settledAgain.rows.map((r) => r.asleep.terminal)), ["t3"]);
    assert.equal(terms[2].labels["kanso.resume"], saved);
    assert.ok(app.calls.every((args) => args[1] !== "t3"));
  }
});

test("A reported agent without a foreground PID survives mark, roster and Wake without a process claim", async () => {
  const terms = clone([{ ...pi, foreground: null, status: { state: "idle", app: "pi" } }]);
  const app = await fixture(terms);
  assert.match(app.drawn(), /Lyra.*Pi.*Keeps running.*use resources/);
  const { executeSleep } = await sleepWorker(app.host);
  assert.equal((await executeSleep(cx, app.view.job())).state, "saved");
  const { awayOf } = await load("kanso-sleep/resume.js", ["awayOf"]);
  const mark = awayOf(terms[0]);
  assert.equal(mark.keep, true);
  assert.equal(mark.pid, undefined);
  const away = { ...sp, tabs: [{ id: "a", settled: true }] };
  const { sleepingNow } = await loadSleepingNow();
  assert.equal(sleepingNow([away], app.host.panes(), terms).rows[0].asleep.keep, true);
  const host = { ...app.host, spaces: () => [away] };
  terms[0].status = null;
  const view = await openWake(host, away, { ...tab, wake: true });
  assert.doesNotMatch(texts(view.render()).join(" "), /Still running|stopped|Already running/);
  const opened = await (await sleepWorker(host)).executeSleep(cx, view.job());
  assert.equal(opened.rows[0].outcome, "shown");
  assert.equal(awayOf(terms[0]), null);
  assert.equal(app.commands.filter(([cmd]) => cmd === "tab.unsettle").length, 1);
  assert.ok(app.calls.every(([cmd]) => ["get", "label"].includes(cmd)));
});

test("Missing or unreadable signals and ordinary shells are not agents; a reviewed PID cannot disappear", async () => {
  for (const foreground of [null, { pid: 1, argv: ["zsh"] }]) {
    const app = await fixture([{ ...pi, foreground, status: null }]);
    assert.equal(app.view.state, "empty");
  }
  const unreadable = await fixture([{ ...pi, state: null, foreground: null }]);
  assert.equal(unreadable.view.state, "failed");
  const terms = clone([pi]);
  const app = await fixture(terms);
  terms[0].foreground = null;
  const result = await (await sleepWorker(app.host)).executeSleep(cx, app.view.job());
  assert.equal(result.state, "changed");
  assert.ok(app.calls.every(([cmd]) => cmd === "get"));
  assert.equal(app.commands.length, 0);
});
