import test from "node:test";
import assert from "node:assert/strict";
import { load, clone, success, failure, texts, storeShared } from "./helpers.mjs";
import { loadSleep, temporaryKdbFile } from "./mod-fixtures.mjs";

const id = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const bar = "─".repeat(20);
const screen = {
  pi: `pi v1.9.1\n${bar}\n \n${bar}\n/work\n12%/200k`,
  codex: "OpenAI Codex (v0.174.0)\n› \n\n  ? for shortcuts    89% context left",
  claude: `${bar}\n❯ \n${bar}`,
};
const agent = { scope: "agent", space: "sp", tab: "a", pane: "p" };
const cx = { notify() {}, sleep: async () => {}, timer: { after() {} } };
const body = (x) => success(JSON.stringify(x));
const sent = (calls) => calls.filter(([cmd]) => ["keys", "send", "interrupt"].includes(cmd));
const sleepModules = async (host) => ({ ...await loadSleep(host), ...await load("kanso-sleep/sleep-worker.js", ["executeSleep"], host) });
const sleeps = async (app = "claude", { on = null, order = agent, ...options } = {}) => {
  const terminal = on ? `${on}/t1` : "t1";
  const root = "/home/me", cwd = "/work";
  const file = app === "codex" ? `${root}/.codex/sessions/2026/rollout-2026-01-01-${id}.jsonl` : `${root}/.pi/agent/sessions/work/2026_${id}.jsonl`;
  const argv = app === "pi" ? [app, "--session", file] : [app, "--model", "large"];
  const fg = { pid: 9, argv, cwd };
  const x = { pid: 1, created_ms: 123, argv: ["/bin/zsh"], status: { state: "idle" }, address: terminal, state: "live", foreground: fg, labels: { "kanso.name": "Rey" } };
  const space = { id: "sp", machine: on, active: true, tabs: [{ id: "a", active: true }, { id: "b" }] };
  const panes = [{ terminal, tab: "a", pane: "p" }];
  const calls = [], runs = [], routes = [];
  const state = { start: 20000, sid: id, prompt: screen[app], version: "0.174.0", files: [file], ...options };
  const proc = {
    identity: async () => ({ start: state.start, comm: app }), cwd: async () => ({ values: new Map([[1, state.shellCwd ?? cwd]]) }),
    openFiles: async ([pid]) => ({ state: "ok", values: state.files.map((path) => ({ path, pid })) }),
  };
  const fs = {
    test: async () => !state.missing,
    read: async () => JSON.stringify(app === "claude" ? { pid: x.foreground.pid, startedAt: 20000, sessionId: state.sid, status: "idle", cwd }
      : app === "pi" ? { type: "session", id: state.sid, cwd } : { type: "session_meta", payload: { id: state.sid, cli_version: state.version, cwd } }),
  };
  const serviceOn = async (api, machine) => {
    routes.push(machine);
    return api.name === "processApi" ? proc : fs;
  };
  const hc = async (args) => {
    calls.push(clone(args));
    const [cmd, address, text] = args;
    const override = state.before?.(cmd, text, x);
    if (override) return override;
    if (address !== terminal) return failure("wrong terminal");
    if (cmd === "get") return body(x);
    if (cmd === "read") return text === "--json" ? body({ complete: true, how: "screen", text: state.shellPrompt ?? "$ " }) : success(state.prompt);
    if (cmd === "label") for (const pair of args.slice(2)) {
      const i = pair.indexOf("=");
      x.labels[pair.slice(0, i)] = pair.slice(i + 1);
    }
    if (cmd === "send") {
      if (text.startsWith("/")) { x.foreground = { pid: 1, argv: ["zsh"], cwd }; x.status = null; }
      else x.foreground = { pid: 12, argv: text.split(" "), cwd };
    }
    return success("");
  };
  const store = {};
  const host = { ...storeShared(store), hc, spaces: () => [space], panes: () => panes, terminals: () => [{ ...x, program: { shell: x.foreground?.pid === 1 } }],
    run: (...args) => { runs.push(clone(args)); }, serviceOn, homeOn: async () => root };
  const { Sleep, executeSleep } = await sleepModules(host);
  const view = Object.assign(new Sleep(), { order, space, handle: {} });
  const perform = async (task = cx) => clone(await executeSleep(task, view.job()));
  const read = (ask = order) => view.read(cx, ask);
  const wake = async (task = cx) => { await read({ ...agent, wake: true, terminal }); return perform(task); };
  await read();
  return { read, view, perform, wake, x, fg, terminal, calls, runs, space, routes, state, panes, host, store, ui: () => texts(view.render()).join(" ") };
};

for (const app of ["claude", "pi", "codex"]) {
  test(`A verified ${app} exits once and wakes on its exact conversation on the original computer`, async () => {
    const s = await sleeps(app, { on: app === "claude" ? null : "studio" });
    assert.match(s.ui(), /Sleep Rey.*Exits and resumes on Wake.*pane stays open/);
    assert.equal((await s.perform()).state, "saved");
    assert.equal(s.x.labels["kanso.resume"], id);
    assert.deepEqual(s.runs, []);
    assert.equal((await s.wake()).state, "done");
    const back = app === "pi" ? `pi --session ${s.state.files[0]}` : `${app} --model large ${app === "claude" ? "--resume" : "resume"} ${id}`;
    assert.deepEqual(sent(s.calls), [["send", s.terminal, app === "pi" ? "/quit" : "/exit", "--if", "idle"], ["send", s.terminal, back]]);
    assert.ok(s.routes.length && s.routes.every((on) => on === s.space.machine));
    assert.equal(s.x.labels["kanso.resume"], "");
  });
}

test("A different foreground, process start, session, tab membership, shell directory or idle spell invalidates review before any input", async () => {
  const cases = [
    (s) => { s.x.foreground.pid += 1; }, (s) => { s.x.foreground = null; }, (s) => { s.state.start += 4000; },
    (s) => { s.x.status.state = "blocked"; }, (s) => { s.x.turn = 10; }, (s) => { s.state.sid = other; },
    (s) => { s.panes.push({ pane: "new", tab: "a" }); }, (s) => { s.state.shellCwd = "/other"; }, (s) => { s.x.created_ms += 1; },
  ];
  const s = await sleeps();
  for (const change of cases) {
    const snapshot = clone({ x: s.x, state: s.state, panes: s.panes });
    change(s);
    assert.equal((await s.perform()).state, "changed", String(change));
    Object.assign(s.x, snapshot.x, { turn: undefined });
    Object.assign(s.state, snapshot.state, { shellCwd: undefined });
    s.panes.splice(0, s.panes.length, ...snapshot.panes);
  }
  assert.deepEqual(sent(s.calls), []);
  assert.deepEqual(s.runs, []);
});

test("Busy work, drafts, prompt lookalikes, pickers, unsupported command lines and version mismatches stay running", async () => {
  for (const app of Object.keys(screen)) {
    const s = await sleeps(app);
    for (const prompt of ["", "? ", screen[app] + "\nAllow this action?", "pending\n" + screen[app], screen[app].replace(/❯|›|\n \n/, "draft"),
      ...(app === "claude" ? [] : [screen[app].replace(/v[\d.]+/, "v9.9.9")])]) {
      s.state.prompt = prompt;
      await s.read();
      assert.match(s.ui(), /Keeps running/, prompt);
    }
    s.state.prompt = screen[app];
    for (const state of ["working", "blocked", "unknown", "done"]) {
      s.x.status.state = state;
      await keepsRunning(s);
    }
    s.x.status.state = "idle";
    for (const argv of [[app, "--print"], [app, "--model", "bad; echo no"], [`/tmp/${app}`], [app, "--name", "one"]]) {
      s.fg.argv = argv;
      await keepsRunning(s);
    }
    assert.deepEqual(sent(s.calls), []);
  }
});

test("Neither an explicit Pi file nor a plausible Codex rollout by itself proves the process owns the conversation", async () => {
  for (const app of ["pi", "codex"]) {
    const s = await sleeps(app);
    const [file] = s.state.files;
    for (const files of [[], [file, file.replace(id, other)], [file.replace(id, other)]]) {
      s.state.files = files;
      await keepsRunning(s);
    }
    if (app === "codex") {
      s.state.files = [file];
      s.state.version = "0.173.0";
      await keepsRunning(s);
    }
  }
});

test("Changing while the label is saved prevents even a first keystroke and takes the mark back", async () => {
  const s = await sleeps();
  s.state.before = (cmd) => { if (cmd === "label") s.x.status.state = "working"; };
  assert.equal((await s.perform()).state, "changed");
  assert.deepEqual(sent(s.calls), []);
  assert.equal(s.x.labels["kanso.resume"], "");
});

async function keepsRunning(s) {
  await s.read();
  assert.match(s.ui(), /Keeps running/);
}

const tab = { ...agent, scope: "tab" };
const refused = (cmd) => cmd === "send" ? failure("not delivered") : null;
const never = (cmd) => cmd === "send" ? new Promise(() => {}) : null;
const deadline = { ...cx, timer: { after(_ms, fn) { setTimeout(fn, 10); } } };

test("A refused exit clears the label; unconfirmed sends, changed foregrounds and exit questions retain it and never settle or resend", async () => {
  for (const answer of [refused, never, () => success(""), () => { throw new Error("lost"); }]) {
    const s = await sleeps("claude", { order: tab });
    s.state.before = (cmd) => {
      if (cmd === "send") { s.state.prompt = "Exit and stop tasks?"; return answer(cmd); }
    };
    assert.equal((await s.perform(deadline)).state, "failed");
    assert.equal(sent(s.calls).length, 1);
    assert.equal(s.x.labels["kanso.resume"], answer === refused ? "" : id);
    assert.deepEqual(s.runs, []);
  }
});

test("A refused resume can retry but an unanswered one never starts a second copy", async () => {
  for (const answer of [refused, never]) {
    const s = await sleeps();
    await s.perform();
    s.state.before = answer;
    assert.equal((await s.wake(deadline)).state, "partial");
    assert.equal(s.x.labels["kanso.resume"], id);
    s.state.before = null;
    assert.equal((await s.wake()).state, answer === refused ? "done" : "partial");
    assert.equal(sent(s.calls).length, answer === refused ? 3 : 2);
  }
});

test("Wake waits for the right session before clearing and a failed clear only retries verification", async () => {
  const s = await sleeps();
  await s.perform();
  s.state.sid = other;
  assert.equal((await s.wake()).state, "partial");
  assert.equal(s.x.labels["kanso.resume"], id);
  s.state.sid = id;
  s.state.before = (cmd) => cmd === "label" ? failure("kept") : null;
  assert.equal((await s.wake()).state, "partial");
  s.state.before = null;
  assert.equal((await s.wake()).state, "done");
  assert.equal(sent(s.calls).length, 2);
});

test("A changed shell or unreadable terminal is never sent a resume command", async () => {
  const s = await sleeps();
  await s.perform();
  s.state.before = (cmd) => cmd === "get" ? failure("offline") : null;
  await s.read({ ...agent, wake: true, terminal: "t1" });
  assert.match(s.ui(), /get was refused/);
  s.state.before = null;
  s.x.foreground.pid = 22;
  await s.wake();
  assert.equal(sent(s.calls).length, 1);
});

test("A forged mark is never a command", async () => {
  const { resumeCommand } = await load("kanso-sleep/sleep-model.js", ["resumeCommand"]);
  const good = { app: "claude", id, options: [] };
  for (const bad of [{ id: "-".repeat(36) }, { app: "bash" }, { options: ["--model", "x;echo"] }, { app: "pi", file: `/tmp/bad'${id}.jsonl` }]) {
    assert.equal(resumeCommand({ ...good, ...bad }), null);
  }
});

test("A tab settles without taking focus when it is not shown, and a project selects its neighbour", async () => {
  const { hideCommands } = await load("kanso-sleep/sleep-model.js", ["hideCommands"]);
  const sp = { id: "s", active: true, tabs: [{ id: "a", active: true }, { id: "b" }] };
  assert.deepEqual(clone(hideCommands(sp, ["b"], [])), [["tab.settle", { id: "b" }]]);
  assert.deepEqual(clone(hideCommands(sp, ["a"], [])), [["tab.settle", { id: "a" }], ["tab.select", { id: "b" }]]);
  assert.deepEqual(clone(hideCommands(sp, ["a", "b"], [sp, { id: "other" }])).at(-1), ["space.select", { id: "other" }]);
});

test("A durable remote worker exits a verified Codex and Wake checks the same conversation before clearing", async (t) => {
  const s = await sleeps("codex", { on: "studio" }), db = (await temporaryKdbFile(t)).fresh();
  const ticks = [], routes = [];
  const { watchSleep } = await load("kanso-tabs/sleep-worker.js", ["watchSleep"], { ...s.host, kdbOn: async (_timer, machine) => { routes.push(machine); return db; } });
  watchSleep({ timer: { every(_ms, fn) { ticks.push(fn); } } }, null);
  const go = async () => {
    s.view.submit(cx);
    const task = { ...cx, spawn(work) { this.done = work(this); } };
    ticks[0](task);
    await task.done;
    s.view.receive(cx);
  };
  await go();
  assert.match(s.ui(), /Rey is asleep/);
  await s.read({ ...agent, wake: true, terminal: s.terminal });
  await go();
  assert.match(s.ui(), /Rey is back.*Conversation resumed/);
  assert.deepEqual(sent(s.calls), [["send", "studio/t1", "/exit", "--if", "idle"], ["send", "studio/t1", "codex --model large resume " + id]]);
  assert.deepEqual(routes, ["studio", "studio"]);
  assert.equal((await db.read("SELECT id FROM sleep_jobs WHERE state='finished'")).length, 2);
  assert.equal(s.x.labels["kanso.resume"], "");
});

test("Mixed Wake shows a remote running agent once and retries just the refused local conversation", async () => {
  const s = await sleeps(), remote = { pid: 11, created_ms: 77, address: "studio/t2", argv: ["zsh"], state: "live", labels: {},
    foreground: { pid: 12, argv: ["pi", "--name", "Lyra"] }, status: { state: "working" }, title: "Lyra" };
  const remoteCalls = [];
  s.panes.push({ tab: "a", pane: "second", terminal: remote.address });
  const host = { ...s.host, terminals: () => [...s.host.terminals(), remote], hc: async (args) => {
    if (args[1] !== remote.address) return s.host.hc(args);
    remoteCalls.push(clone(args));
    if (args[0] === "get") return body(remote);
    if (args[0] !== "label") throw new Error("unexpected input");
    remote.labels["kanso.away"] = args[2].slice("kanso.away=".length);
    return success("");
  } };
  const { Sleep, executeSleep } = await sleepModules(host);
  const view = Object.assign(new Sleep(), { space: s.space, order: tab });
  const perform = async (order) => {
    await view.read(cx, order);
    return executeSleep(cx, view.job());
  };
  assert.equal((await perform(tab)).state, "saved");
  s.space.tabs[0].settled = true;
  s.space.tabs[1].settled = true;
  s.state.before = refused;
  const wake = { space: "sp", scope: "project", wake: true };
  const partial = await perform(wake);
  assert.deepEqual(clone(partial.rows.map((r) => r.outcome)), ["failed", "running"]);
  assert.deepEqual(s.runs.filter(([cmd]) => cmd === "tab.unsettle"), [["tab.unsettle", { id: "a" }]]);
  const count = remoteCalls.length;
  s.space.tabs[0].settled = false;
  s.state.before = null;
  assert.equal((await perform({ ...wake, only: ["t1"] })).state, "done");
  assert.equal(count, remoteCalls.length);
  assert.deepEqual(sent(remoteCalls), []);
  assert.equal(sent(s.calls).length, 3);
});

test("Old Claude labels still wake, but an agent replacing its shell at the same PID never receives the command", async () => {
  const s = await sleeps();
  s.x.labels["kanso.resume"] = id;
  s.x.status = null;
  s.x.foreground = { pid: 1, argv: ["pi"] };
  await s.wake();
  assert.deepEqual(sent(s.calls), []);
  s.x.foreground = { pid: 1, argv: ["zsh"] };
  assert.equal((await s.wake()).state, "done");
  assert.deepEqual(sent(s.calls), [["send", "t1", "claude --resume " + id]]);
});

test("Wake refuses drafts, continuations, unknown or busy prompts; a silent zsh at its empty prompt resumes", async () => {
  const s = await sleeps();
  await s.perform();
  s.x.argv = ["/usr/bin/zsh"];
  s.x.foreground.argv = ["/usr/bin/zsh"];
  const bar = "\ue0b6work \ue0b0 /src \ue0b0 main \ue0b0";
  for (const prompt of ["$ echo hi", "$ echo\n> more", "$ unfinished\n$ ", "unrecognized $", "?", bar + " echo", ""]) {
    s.state.shellPrompt = prompt;
    const result = await s.wake();
    assert.equal(result.state, "partial");
    assert.match(result.rows[0].why, /Leave the prompt empty/);
  }
  s.state.shellPrompt = bar;
  s.x.status = { state: "working" };
  assert.equal((await s.wake()).state, "partial");
  assert.equal(sent(s.calls).length, 1);
  s.x.status = null;
  const resumed = await s.wake();
  assert.equal(resumed.state, "done");
  assert.equal(sent(s.calls).length, 2);
});
