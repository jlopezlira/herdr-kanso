import test from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setImmediate as nextTurn } from "node:timers/promises";
import {
  all, arg, calls, databaseTimer, drawingHost, exec, failure, find, KIT_NIGHT, load,
  nativePlatform, nativeWindow, one, same, success, svgsOf, temporary, texts, timedContext,
} from "./helpers.mjs";
import { temporaryKdb } from "./mod-fixtures.mjs";
import { agentFile, claudeRuleLeft, codexScript, jsonLines } from "./agent-plans.mjs";

const REAL_TODO = fileURLToPath(new URL("../kanso/mods/kanso-panel/kanso-todo", import.meta.url));
const unixOnly = { skip: process.platform === "win32" && "The agents' plans are read with POSIX sh" };
const shop = { id: "shop", name: "Shop", folder: "/work/shop", machine: null };
const acme = { id: "acme", name: "Acme", folder: "/work/acme", machine: null };
const remoteShop = { ...shop, machine: "light" };
const remoteShopWithSlash = { ...remoteShop, folder: `${remoteShop.folder}/` };
const TURN_ON = "Show agents' plans";
const TODO_APP_HOME = "/app";
const TODO_SCRIPT = `${TODO_APP_HOME}/mods/kanso-panel/kanso-todo`;
const TODO_WORDS = "Pack the release notes";
const FOLLOW_MS = 300;
const terminalId = "t42";
const EARLIER = "tasks-earlier";
const GO_TO_AGENT = "Go to agent";

const saveProject = async (db, { name, folder, machine }) => (await db.addProject({ name, folder, machine: machine ?? undefined })).row;
const activeSpace = (project) => () => [{ ...project, active: true }];
const selectProject = (project) => () => [shop, acme].map((p) => ({ ...p, active: p === project }));

const control = (panel, id) => find(panel, (el) => el.tag === id || arg(el, "id") === id);
const wordsAt = (panel, id) => {
  const element = control(panel, id);
  return element ? texts(element) : [];
};
const startTasks = async (
  db, { exec: hostExec, todoExec = async () => success("off\n"), ...host } = {}, { every, ...context } = {},
) => {
  const { Tasks } = await load("kanso-panel/tasks.js", ["Tasks"], {
    ...drawingHost(),
    theme: () => KIT_NIGHT,
    spaces: () => [],
    home: () => "/Users/jj",
    appHome: () => TODO_APP_HOME,
    exec: (program, args, options) => program === "sh" && args[0] === TODO_SCRIPT
      ? todoExec(args[1], args.slice(2))
      : hostExec?.(program, args, options) ?? Promise.resolve(failure("Unexpected command")),
    ...host,
  });
  const { cx, drain, pending } = timedContext([], { stop_propagation() {}, ...context });
  const view = new Tasks(db);
  view.init(every ? { ...cx, timer: { ...cx.timer, every } } : cx);
  await drain();
  const page = () => view.render();
  const click = (id) => {
    const target = control(page(), id);
    assert.ok(target, id);
    one(target, "on_click")(null, cx);
  };
  return { view, cx, drain, pending, page, click };
};

const shopTasks = (db) => startTasks(db, { spaces: activeSpace(shop) });

const storedTodo = (project, extra = {}) => ({ id: project, project, text: TODO_WORDS, created: 1000, ...extra });
const writeTodo = async (db, step, columns = ["id", "project", "text", "created", "by", "detail", "started_at", "done_at", "by_name"]
  .concat(["by_since", "folder"].filter((key) => step[key] != null))) => {
  const { q } = await load("kanso-panel/kdb.js", ["q"]);
  const values = columns.map((key) => q(step[key])).join(",");
  await db.run(`INSERT INTO todos(${columns.join(",")}) VALUES(${values});`);
};
const todoNames = (db) => db.read("SELECT id, by_name FROM todos ORDER BY created;");
const NAME_UPDATE = "UPDATE todos SET by_name=";
const interceptSql = (t, db, intercept) => {
  const sql = db.sql.bind(db);
  t.mock.method(db, "sql", (statement) => intercept(String(statement), (next = statement) => sql(next)));
};
const stepId = ({ id }) => `tasks-step-${id}`;
const followWithin = (every, cx) => {
  for (const { arguments: [ms, tick] } of every.mock.calls) if (ms <= FOLLOW_MS) tick(cx);
};
const polledTasks = async (t, db, host = {}) => {
  const every = t.mock.fn(() => ({ cancel() {} }));
  const notify = t.mock.fn();
  const tasks = await startTasks(db, host, { every, notify });
  const tick = every.mock.calls.find(({ arguments: [ms] }) => ms === 4000)?.arguments[1];
  assert.equal(typeof tick, "function", "Tasks schedules the to-do poll every four seconds");
  return {
    ...tasks, notify,
    follow: () => followWithin(every, tasks.cx),
    poll: async () => { tick(tasks.cx); await tasks.drain(); },
  };
};

const shopKdb = async (t) => {
  const { db } = await temporaryKdb(t);
  return { db, ...(await saveProject(db, shop)) };
};

const shopAgentTodo = async (t, extra = {}) => {
  const { db, id } = await shopKdb(t);
  const step = storedTodo(id, { by: terminalId, ...extra });
  await writeTodo(db, step);
  return { db, step };
};
const namedAgentInShop = (name, terminal = {}) => ({
  spaces: activeSpace(shop),
  terminals: () => [{ address: terminalId, labels: { "kanso.shown": name }, ...terminal }],
});

test("The to-do poll redraws when an agent changes the list but keeps the same rows when nothing changed.", async (t) => {
  const { db, id } = await shopKdb(t);
  const { view, page, notify, poll } = await polledTasks(t, db, { spaces: activeSpace(shop) });
  const redraws = notify.mock.callCount();
  const before = view.todos;
  await writeTodo(db, storedTodo(id));
  await poll();
  assert.notEqual(view.todos, before);
  assert.ok(texts(page()).includes(TODO_WORDS));
  assert.equal(notify.mock.callCount(), redraws + 1);
  const after = view.todos;
  await poll();
  assert.equal(view.todos, after);
  assert.equal(notify.mock.callCount(), redraws + 1);
});

test("The to-do poll finds an agent's first item in a newly saved project.", async (t) => {
  const { db } = await temporaryKdb(t);
  const { page, poll } = await polledTasks(t, db, { spaces: activeSpace(acme) });
  assert.ok(control(page(), "tasks-none"));
  const { id } = await saveProject(db, acme);
  const step = storedTodo(id);
  await writeTodo(db, step);
  await poll();
  assert.ok(wordsAt(page(), stepId(step)).includes(step.text));
});

test("Tasks follows a newly opened unsaved project and shows its empty state within 300 ms.", async (t) => {
  const { db } = await temporaryKdb(t);
  const spaces = t.mock.fn(activeSpace(shop));
  const { view, page, follow } = await polledTasks(t, db, { spaces });
  assert.equal(view.frontProject(), `:${shop.folder}`);
  spaces.mock.mockImplementation(activeSpace(acme));
  follow();

  assert.equal(view.frontProject(), `:${acme.folder}`);
  assert.ok(control(page(), "tasks-none"));
  same(await db.projects(), []);
});

test("Tasks shows the saved repository's to-do from an unsaved space in a subfolder.", async (t) => {
  const { db } = await temporaryKdb(t);
  const repo = { ...shop, folder: "/work/repo" };
  const mobile = { id: "mobile", name: "Mobile", folder: `${repo.folder}/mobile` };
  const { id } = await saveProject(db, repo);
  const todo = storedTodo(id);
  await writeTodo(db, todo);

  const { page } = await startTasks(db, { spaces: activeSpace(mobile) });
  assert.ok(wordsAt(page(), stepId(todo)).includes(TODO_WORDS), "The repository's to-do is visible in Mobile");
});

test("Tasks shows an agent's steps from a folder that is not a project, in that folder's space and in a subfolder's.", async (t) => {
  const { db } = await temporaryKdb(t);
  const todo = storedTodo("loose", { project: "", folder: shop.folder });
  await writeTodo(db, todo);
  for (const space of [shop, { ...shop, id: "src", folder: `${shop.folder}/src` }]) {
    const { page } = await startTasks(db, { spaces: activeSpace(space) });
    assert.ok(wordsAt(page(), stepId(todo)).includes(TODO_WORDS), space.folder);
  }
  same(await db.projects(), []);
});

test("On macOS and Windows Tasks shows a step whose folder differs from the space's only in case, and on Linux it does not.", async (t) => {
  const { db } = await temporaryKdb(t);
  const todo = storedTodo("cased", { project: "", folder: shop.folder.toUpperCase() });
  await writeTodo(db, todo);
  for (const [platform, shown] of [["macos", true], ["windows", true], ["linux", false]]) {
    const { page } = await startTasks(db, { spaces: activeSpace(shop), window: () => ({ platform }) });
    assert.equal(wordsAt(page(), stepId(todo)).includes(TODO_WORDS), shown, platform);
  }
});

test("Tasks redraws for the sidebar's active project within 300 ms even when no to-dos change.", async (t) => {
  const { db } = await temporaryKdb(t);
  const textsByProject = [TODO_WORDS, "Review the migration"];
  for (const [index, project] of [shop, acme].entries()) {
    const { id } = await saveProject(db, project);
    await writeTodo(db, storedTodo(id, { text: textsByProject[index] }));
  }
  const reads = t.mock.method(db, "read");
  const spaces = t.mock.fn(selectProject(shop));
  const { page, follow, drain, notify } = await polledTasks(t, db, { spaces });
  const visibleSteps = () => texts(page()).filter((word) => textsByProject.includes(word));

  assert.deepEqual(visibleSteps(), [textsByProject[0]]);
  const before = { redraws: notify.mock.callCount(), reads: reads.mock.callCount() };
  spaces.mock.mockImplementation(selectProject(acme));
  follow();
  assert.ok(notify.mock.callCount() > before.redraws, "Switching spaces requests a redraw without waiting on I/O");
  await drain();
  assert.equal(reads.mock.callCount(), before.reads, "Following the active space does not reread to-dos");
  assert.deepEqual(visibleSteps(), [textsByProject[1]]);
});

test("Tasks shows to-dos for saved projects but not for removed projects.", async (t) => {
  const { db } = await temporaryKdb(t);
  const current = await saveProject(db, shop);
  const removed = await saveProject(db, acme);
  await writeTodo(db, storedTodo(current.id));
  await writeTodo(db, storedTodo(removed.id, { text: "An item from a removed project" }));
  await db.removeProject(removed.id);

  const { page, view } = await startTasks(db, { spaces: activeSpace(shop) });
  assert.ok(texts(page()).includes(TODO_WORDS));
  assert.equal(view.todos.some((todo) => todo.project === removed.id), false);
});

test("Tasks shows only the viewed project even when another project has an open to-do.", async (t) => {
  const { db } = await temporaryKdb(t);
  const other = await saveProject(db, acme);
  await writeTodo(db, storedTodo(other.id));
  const { page } = await startTasks(db, { spaces: activeSpace(shop) });
  const panel = page();
  assert.ok(!texts(panel).includes(TODO_WORDS));
  assert.deepEqual(wordsAt(panel, "tasks-none-action"), [TURN_ON]);
});

test("Open spaces count once per project, preferring saved projects and skipping the local home.", async () => {
  const { withSpaces } = await load("kanso-panel/todo.js", ["withSpaces"]);
  const home = "/Users/jj";
  const remoteHome = { name: "Remote home", folder: home, machine: "light" };
  const open = [remoteShop, remoteShopWithSlash, shop, { name: "Home", folder: home }, remoteHome];
  const projects = withSpaces([shop], open, home);
  same(projects.map(({ name, folder, machine, auto }) => [name, folder, machine, Boolean(auto)]), [
    [shop.name, shop.folder, shop.machine, false],
    [remoteShop.name, remoteShop.folder, remoteShop.machine, true],
    [remoteHome.name, remoteHome.folder, remoteHome.machine, true],
  ]);
});

const NO_PLAN = "No agent has a plan for this project yet";
const noPlanShown = (panel) => {
  assert.deepEqual(wordsAt(panel, "tasks-none-action"), []);
  assert.ok(wordsAt(panel, "tasks-none").includes(NO_PLAN));
};
const pressShow = async ({ page, click, drain }) => {
  const action = "tasks-none-action";
  assert.deepEqual(wordsAt(page(), action), [TURN_ON]);
  click(action);
  await drain();
};

test("Empty Tasks turns on agents' plans with one press, then offers nothing more to press and sends no agent anything.", async (t) => {
  let on = false;
  const todoExec = t.mock.fn(async (verb) => {
    if (verb === "install") on = true;
    return success(verb === "plans" ? "" : on ? "on\n" : "off\n");
  });
  const hc = t.mock.fn(async () => success(""));
  const { page, click, drain } = await todoTasks(t, { todoExec, hc, agents: () => [{ address: terminalId, status: "working" }] });
  await pressShow({ page, click, drain });
  noPlanShown(page());
  assert.deepEqual(todoVerbs(todoExec), ["status", "plans", "install", "status"]);
  assert.equal(hc.mock.callCount(), 0);
});

test("Tasks shows why agents' plans could not be turned on and keeps the button.", async (t) => {
  const refused = "kansō could not write the plans setting";
  const todoExec = async (verb) => (verb === "install" ? failure(refused) : success(verb === "plans" ? "" : "off\n"));
  const { page, click, drain } = await todoTasks(t, { todoExec });
  click("tasks-none-action");
  await drain();
  assert.ok(wordsAt(page(), "tasks-turned").includes(refused));
  assert.deepEqual(wordsAt(page(), "tasks-none-action"), [TURN_ON]);
});

const AGENT_PID = 4242431;
const CLAUDE_SESSION = "11111111-2222-3333-4444-555555555555";
const claudeTask = (HOME, id, subject, status) =>
  agentFile(HOME, [".claude", "tasks", CLAUDE_SESSION, `${id}.json`], JSON.stringify({ id, subject, description: `Why: ${subject}`, status }, null, 2));
const keptPlans = async (HOME, folder) => {
  await agentFile(HOME, [".claude", "sessions", `${AGENT_PID}.json`], JSON.stringify({ pid: AGENT_PID, sessionId: CLAUDE_SESSION, cwd: folder }));
  await claudeTask(HOME, "1", "Claude reads the ticket", "completed");
  await claudeTask(HOME, "2", "Claude writes the reader", "in_progress");
  await claudeTask(HOME, "3", "Claude opens the PR", "pending");
  const script = 'await tools.update_plan({plan:[{step:"Codex checks the logs",status:"completed"},{step:"Codex fixes the cause",status:"in_progress"}]});';
  await agentFile(HOME, [".codex", "sessions", "2026", "12", "11", "rollout-2026-12-11T10-00-00-01a.jsonl"], jsonLines(
    { type: "session_meta", payload: { id: "01a", cwd: folder, source: "cli" } },
    codexScript(script),
  ));
  await agentFile(HOME, [".pi", "agent", "sessions", "--work--", "2026-12-11T10-00-00-000Z_01b.jsonl"], jsonLines(
    { type: "session", version: 3, id: "01b", cwd: folder },
    { type: "message", message: { role: "toolResult", toolName: "todo", details: { action: "add", todos: [{ id: 1, text: "Pi sketches the page", done: false }], nextId: 2 } } },
  ));
};
const planTerminals = (machine, folder, since) => [["claude-code", "t51", AGENT_PID], ["codex", "t52", 1], ["pi", "t53", 1]].map(([app, id, pid]) =>
  ({ address: machine ? `${machine}/${id}` : id, report: { app }, foreground: { pid, cwd: folder }, created_ms: since, state: "live" }));
const realTodo = (verb, rest, { home, app }) => exec("sh", [REAL_TODO, verb, ...rest], { env: { ...process.env, HOME: home, HERDR_APP_HOME: app } });
const PLAN_WORDS = ["Claude writes the reader", "Claude opens the PR", "Codex fixes the cause", "Pi sketches the page"];
const planProgress = ["1 of 3 done", "1 of 2 done", "0 of 1 done"];
const agentPlanRows = (db) => db.read("SELECT id, \"by\", text, started_at IS NOT NULL AS started, done_at IS NOT NULL AS done FROM todos ORDER BY \"by\", created;");
const STARTED_MS = Date.now() - 60_000;
const showsEveryPlan = async (tasks) => {
  await tasks.poll();
  const words = texts(tasks.page());
  for (const step of [...PLAN_WORDS, ...planProgress]) assert.ok(words.includes(step), step);
};

test("A Claude Code, a Codex and a Pi agent show their own plan steps and states in Tasks, keep it when Claude Code clears its finished list, with no kanso-todo call and no message to them.", unixOnly, async (t) => {
  const { db, dir } = await temporaryKdb(t);
  const HOME = await temporary(t);
  const folder = await temporary(t);
  await keptPlans(HOME, folder);
  await agentFile(dir, ["data", "kanso", "plan-tools"], "");
  const verbs = [];
  const hc = t.mock.fn(async () => success(""));
  const tasks = await polledTasks(t, db, {
    spaces: activeSpace({ ...shop, folder }),
    terminals: () => planTerminals(null, folder, STARTED_MS),
    todoExec: (verb, rest) => { verbs.push(verb); return realTodo(verb, rest, { home: HOME, app: dir }); },
    hc,
  });
  await showsEveryPlan(tasks);
  same((await agentPlanRows(db)).map(({ by, text, started, done }) => [by, text, started, done]), [
    ["t51", "Claude reads the ticket", 0, 1], ["t51", "Claude writes the reader", 1, 0], ["t51", "Claude opens the PR", 0, 0],
    ["t52", "Codex checks the logs", 0, 1], ["t52", "Codex fixes the cause", 1, 0],
    ["t53", "Pi sketches the page", 0, 0],
  ]);

  await claudeTask(HOME, "2", "Claude writes the reader", "completed");
  await rm(join(HOME, ".claude", "tasks", CLAUDE_SESSION, "3.json"));
  await tasks.poll();
  const claude = (await agentPlanRows(db)).filter((row) => row.by === "t51").map(({ text, done }) => [text, done]);
  same(claude, [["Claude reads the ticket", 1], ["Claude writes the reader", 1]]);
  assert.ok(texts(tasks.page()).includes("2 of 2 done"));
  await rm(join(HOME, ".claude", "tasks", CLAUDE_SESSION), { recursive: true });
  await tasks.poll();
  same((await agentPlanRows(db)).filter((row) => row.by === "t51").map(({ text, done }) => [text, done]), [["Claude reads the ticket", 1], ["Claude writes the reader", 1]]);
  assert.ok(texts(tasks.page()).includes("2 of 2 done"));
  assert.deepEqual([...new Set(verbs)], ["status", "plans"]);
  assert.equal(hc.mock.callCount(), 0);
  assert.equal(await claudeRuleLeft(HOME), false);
});

test("Agents on light show their own plans in Tasks, read and kept on light.", unixOnly, async (t) => {
  const { db, remote } = await tasksDatabases(t, { todoExec: realTodo });
  const lightFolder = remoteShop.folder;
  await keptPlans(remote.home, lightFolder);
  await agentFile(remote.app, ["data", "kanso", "plan-tools"], "");
  const tasks = await polledTasks(t, db, {
    ...remote.host, window: () => ({ platform: "macos" }),
    spaces: activeSpace(remoteShop),
    terminals: () => planTerminals(remoteShop.machine, lightFolder, STARTED_MS),
  });
  await showsEveryPlan(tasks);
  same((await agentPlanRows(remote.db)).map(({ by }) => by), ["t51", "t51", "t51", "t52", "t52", "t53"]);
  same(await agentPlanRows(db), [], "This computer keeps none of light's steps");
});

test("Tasks tells me to update light's older kansō when it cannot read its agents' plans.", async (t) => {
  const unsupported = failure('kanso-todo: usage: kanso-todo add "<step>" "<detail>" | start <id> | done <id> | list | rule');
  const remote = async (verb) => (verb === "plans" ? unsupported : success("on\n"));
  const tasks = await tasksOnLight(t, remote, { terminals: () => planTerminals(remoteShop.machine, remoteShop.folder, 1) });
  await tasks.poll();
  assert.ok(wordsAt(tasks.page(), "tasks-turned").includes("light has an older kansō: update it there to see its agents' plans."));
});

test("Empty Tasks on Windows tells me where to-dos appear without offering an unavailable switch.", async (t) => {
  const { page } = await todoTasks(t, { window: () => ({ platform: "windows" }) });
  const panel = page();
  const empty = "tasks-none";
  assert.ok(wordsAt(panel, empty).length, "Windows still shows an empty-state message");
  assert.ok(!control(panel, `${empty}-action`), "Windows does not offer the agent switch");
});

const remoteTodoHost = async (t, Kdb, machine, {
  todoExec = async () => success("off\n"), readPlans = () => undefined,
} = {}) => {
  const home = await temporary(t);
  const config = nativePlatform === "windows" ? ["AppData", "Roaming"] : [".config"];
  const app = join(home, ...config, "herdr-app");
  const script = join(app, "mods", "kanso-panel", "kanso-todo");
  const db = new Kdb(databaseTimer, join(app, "data", "kanso"));
  await db.open();
  const run = async (command, args, options) => {
    assert.equal(options?.on, machine);
    if (args.at(-1)?.includes("OSVersion.Platform")) {
      return nativePlatform === "windows" ? success("Win32NT\n") : failure("Command not found", 127);
    }
    if (args.at(-1)?.endsWith("$HOME") || args.at(-1) === 'printf %s "$HOME"') return success(home);
    if (command === "sh" && args[0] === script) return todoExec(args[1], args.slice(2), { home, app });
    if (command === "sqlite3" && args.some((arg) => arg.includes("SELECT todos.*"))) {
      const reply = readPlans();
      if (reply) return reply;
    }
    return exec(command, args, options);
  };
  return { db, home, app, host: { exec: run, window: nativeWindow } };
};

const todoTasks = async (t, host = {}) => {
  const { db } = await temporaryKdb(t);
  return startTasks(db, { spaces: activeSpace(shop), ...host });
};

const tasksDatabases = async (t, options) => {
  const { db, Kdb } = await temporaryKdb(t);
  const remote = await remoteTodoHost(t, Kdb, remoteShop.machine, options);
  return { db, remote };
};

const tasksOnLight = async (t, remoteExec, { todoExec, heldProject, readPlans, ...host } = {}) => {
  const { db, remote } = await tasksDatabases(t, { todoExec: remoteExec, readPlans });
  if (heldProject) {
    const { id } = await saveProject(remote.db, heldProject);
    await writeTodo(remote.db, storedTodo(id));
  }
  return polledTasks(t, db, {
    ...remote.host, window: () => ({ platform: "macos" }),
    spaces: activeSpace(remoteShop), todoExec, ...host,
  });
};
const todoVerbs = (mock) => mock.mock.calls.map(({ arguments: [verb] }) => verb);
const switchScript = (installed = false) => {
  const script = (verb) => {
    if (verb === "install") installed = true;
    return success(verb === "plans" ? "" : installed ? "on\n" : "off\n");
  };
  script.turnOff = () => { installed = false; };
  return script;
};

const lightTodoSwitch = async (t, { initiallyOn = false, ...host } = {}) => {
  const remote = t.mock.fn(async (verb) => script(verb));
  const script = switchScript(initiallyOn);
  const tasks = await tasksOnLight(t, remote, host);
  const installFrom = async (action, label) => {
    assert.deepEqual(wordsAt(tasks.page(), action), [label]);
    const before = remote.mock.callCount();
    tasks.click(action);
    await tasks.drain();
    assert.deepEqual(todoVerbs(remote).slice(before), ["plans", "install", "status"]);
  };
  return { ...tasks, remote, installFrom, turnOff: script.turnOff };
};

test("Tasks can turn on agents on light when the project already has a to-do.", async (t) => {
  const { page, installFrom } = await lightTodoSwitch(t, { heldProject: shop });
  assert.ok(texts(page()).includes(TODO_WORDS), "The project already shows a to-do");
  await installFrom("tasks-switch", TURN_ON);
});

test("Tasks on Windows can turn on agents for the active project on light.", async (t) => {
  const { installFrom } = await lightTodoSwitch(t, { window: () => ({ platform: "windows" }) });
  await installFrom("tasks-none-action", TURN_ON);
});

test("One press in Tasks shows agents' plans on light, changes nothing on this computer and sends no agent anything.", async (t) => {
  const local = t.mock.fn(async () => success("off\n"));
  const agents = () => [terminalId, "grey/t2", `${remoteShop.machine}/t3`].map((address) => ({ address, status: "working" }));
  const hc = t.mock.fn(async () => success(""));
  const { click, drain, remote } = await lightTodoSwitch(t, { todoExec: local, agents, hc });
  click("tasks-none-action");
  await drain();

  same(
    { light: todoVerbs(remote), local: todoVerbs(local), sent: hc.mock.callCount() },
    { light: ["status", "plans", "install", "status"], local: [], sent: 0 },
  );
});

test("Empty Tasks reads light's switch rather than this computer's switch.", async (t) => {
  const { page } = await tasksOnLight(t, async () => success("on\n"), {
    todoExec: async () => success("off\n"),
  });
  noPlanShown(page());
});

test("Turn on tells me to update light's older kansō without turning anything on there.", async (t) => {
  const unsupported = failure('kanso-todo: usage: kanso-todo add "<step>" "<detail>"');
  const remote = t.mock.fn(async (verb) => verb === "plans" ? unsupported : success("off\n"));
  const { click, drain, page } = await tasksOnLight(t, remote);
  await pressShow({ page, click, drain });

  const notice = "light has an older kansō: update it there, then turn this on again.";
  assert.ok(wordsAt(page(), "tasks-turned").includes(notice));
  assert.deepEqual(todoVerbs(remote), ["status", "plans"]);
});

test("Tasks offers no Turn on button when light runs Windows.", async (t) => {
  const windows = async (program, args, { on }) => {
    assert.equal(on, remoteShop.machine);
    const command = args.at(-1);
    if (command.includes("OSVersion.Platform")) return success("Win32NT");
    if (command.endsWith("$HOME")) return success("C:\\Users\\agent");
    if (program === "sqlite3") return success(args.filter((arg) => arg.startsWith(".print ")).map((arg) => arg.slice(7)).join("\n"));
    if (program === "sh") return failure("The term 'sh' is not recognized as a name of a cmdlet, function, script file, or executable program.");
    return program === "pwsh" ? success("") : failure("Command not found");
  };
  const { page } = await todoTasks(t, { spaces: activeSpace(remoteShop), exec: windows });
  const panel = page();
  assert.ok(wordsAt(panel, "tasks-none").length, "The Windows project has loaded");
  assert.equal(control(panel, "tasks-none-action"), null);
});

test("Tasks refreshes light's switch after 15 seconds without leaving the project.", async (t) => {
  let now = 1_800_000_000_000;
  const { page, poll, remote, turnOff } = await lightTodoSwitch(t, {
    initiallyOn: true,
    Date: class extends globalThis.Date { static now() { return now; } },
  });
  const label = () => wordsAt(page(), "tasks-none-action");
  assert.deepEqual(label(), []);
  turnOff();

  now += 14_999;
  await poll();
  assert.deepEqual(label(), []);
  now += 1;
  await poll();
  assert.deepEqual(label(), [TURN_ON]);
  assert.deepEqual(todoVerbs(remote), ["status", "status"]);
});

const unreachablePlans = () => failure("Connection to light failed");

test("Tasks says it cannot read light's plans and hides Turn on when it has no cached steps.", async (t) => {
  const { page } = await tasksOnLight(t, undefined, { readPlans: unreachablePlans });
  const panel = page();
  assert.ok(wordsAt(panel, "tasks-unread").includes("Could not reach light to read its plans"));
  assert.ok(!texts(panel).includes(TURN_ON));
});

test("Tasks keeps light's cached steps and warns they may be out of date after a failed read.", async (t) => {
  let reachable = true;
  const { page, poll } = await tasksOnLight(t, undefined, {
    heldProject: shop,
    readPlans: () => reachable ? undefined : unreachablePlans(),
  });
  assert.ok(texts(page()).includes(TODO_WORDS));
  assert.equal(control(page(), "tasks-unread"), null);

  reachable = false;
  await poll();
  const panel = page();
  assert.ok(texts(panel).includes(TODO_WORDS));
  assert.ok(wordsAt(panel, "tasks-unread").includes("Could not reach light; these steps may be out of date"));
});

test("Tasks shows the plan kept in light's saved repository from an unsaved subfolder on light.", async (t) => {
  const repo = { ...shop, folder: "/repo" };
  const spaces = activeSpace({ ...remoteShop, folder: `${repo.folder}/pkg` });
  const { page } = await tasksOnLight(t, undefined, { heldProject: repo, spaces });
  assert.ok(texts(page()).includes(TODO_WORDS));
});

const selectAt = (tasks, spaces) => (project) => {
  spaces.mock.mockImplementation(activeSpace(project));
  tasks.view.follow(tasks.cx);
};

test("Tasks rereads light's switch when returning from a project on this computer.", async (t) => {
  let turnedOn = true;
  const spaces = t.mock.fn(activeSpace(remoteShop));
  const tasks = await tasksOnLight(t, async () => success(turnedOn ? "on\n" : "off\n"), { spaces });
  const visit = selectAt(tasks, spaces);
  const label = () => wordsAt(tasks.page(), "tasks-none-action");
  assert.deepEqual(label(), []);

  visit(shop);
  await tasks.drain();
  turnedOn = false;
  visit(remoteShop);
  await tasks.drain();

  assert.deepEqual(label(), [TURN_ON]);
});

test("A late status reply from light cannot overwrite a successful Turn on.", { timeout: 10000 }, async (t) => {
  const stale = Promise.withResolvers();
  const reading = Promise.withResolvers();
  let held = false;
  const script = switchScript();
  const remote = async (verb) => {
    if (verb === "status" && !held) {
      held = true;
      reading.resolve();
      return stale.promise;
    }
    return script(verb);
  };
  const spaces = t.mock.fn(activeSpace(shop));
  const tasks = await tasksOnLight(t, remote, { spaces });
  const action = "tasks-none-action";
  selectAt(tasks, spaces)(remoteShop);
  await reading.promise;
  try {
    tasks.click(action);
    await tasks.pending.at(-1);
    assert.deepEqual(wordsAt(tasks.page(), action), []);
  } finally {
    stale.resolve(success("off\n"));
    await tasks.drain();
  }
  assert.deepEqual(wordsAt(tasks.page(), action), []);
});

test("Opening Tasks shows a skeleton before its first load.", async () => {
  const { Panel } = await load("kanso-panel/main.js", ["Panel"], {
    ...drawingHost(),
    props: () => ({ panel: "issues" }),
    spaces: () => [],
    appHome: () => "/app",
    theme: () => KIT_NIGHT,
  });
  const { cx } = timedContext([]);
  const panel = new Panel();
  panel.init({}, cx);
  assert.ok(control(panel.render(cx), "kanso-skeleton"));
});


test("Drawing Tasks reads the terminal list as often with many steps as with a few.", async (t) => {
  const { db } = await shopAgentTodo(t);
  const host = namedAgentInShop("Builder");
  const terminals = t.mock.fn(host.terminals);
  const { view, page } = await startTasks(db, { ...host, terminals });
  const [step] = view.todos;
  const readsFor = (count) => {
    view.todos = Array.from({ length: count }, (_, index) => ({ ...step, id: String(index) }));
    terminals.mock.resetCalls();
    assert.ok(texts(page()).includes(`0 of ${count} done`));
    return terminals.mock.callCount();
  };

  const few = readsFor(2);
  assert.equal(readsFor(1500), few);
});

const writeEndedPlans = (db, project, count, size = 1) => db.run(`
  WITH RECURSIVE plans(n) AS (VALUES(1) UNION ALL SELECT n + 1 FROM plans WHERE n < ${count}),
    steps(i) AS (VALUES(1) UNION ALL SELECT i + 1 FROM steps WHERE i < ${size})
  INSERT INTO todos(id, project, text, created, "by", by_since, detail)
  SELECT 'ended-' || n || '-' || i, '${project}', 'Earlier plan ' || n, n * 1000 + i, '${terminalId}', n * 1000, 'Saved detail'
  FROM plans CROSS JOIN steps;
`);

test("Tasks keeps only current steps and one summary per ended plan before an earlier plan opens.", async (t) => {
  const { db, id } = await shopKdb(t);
  const current = storedTodo(id, { by: terminalId, created: 200_000, by_since: 200_000 });
  await writeTodo(db, current);
  await writeEndedPlans(db, id, 110, 13);
  const { view, page, click } = await startTasks(db, namedAgentInShop("Builder", { created_ms: current.by_since }));

  assert.deepEqual(wordsAt(page(), EARLIER), ["Earlier", "110"]);
  click(EARLIER);
  same(view.todos.map((step) => step.id), [current.id]);
  same(view.past.map((plan) => plan.total), Array(110).fill(13));
  assert.ok(view.past.every((plan) => !("detail" in plan) && !("steps" in plan)));
  assert.deepEqual(Object.keys(view.steps), []);
});

test("Tasks groups plan steps by computer and agent, in creation order, with work in progress first.", async () => {
  const { plansOf, stepState } = await load("kanso-panel/todo.js", ["plansOf", "stepState"]);
  const step = (id, created, props = {}) => ({ place: "shop", ...storedTodo(shop.id, { id, created, by: terminalId, ...props }) });
  const todos = [
    step("next", 30),
    step("remote", 90, { on: remoteShop.machine }),
    step("finished", 10, { started_at: 11, done_at: 15 }),
    step("doing", 20, { started_at: 25 }),
    step("other agent", 80, { by: "t2" }),
    step("other project", 100, { project: acme.id, place: "acme", started_at: 101 }),
  ];
  same(plansOf(todos.filter((s) => s.place === "shop")).map(({ on, by, steps }) => [on, by, steps.map((s) => [s.id, stepState(s)])]), [
    ["", terminalId, [["finished", "done"], ["doing", "doing"], ["next", "next"]]],
    [remoteShop.machine, terminalId, [["remote", "next"]]],
    ["", "t2", [["other agent", "next"]]],
  ]);
});

const iconsIn = (element) => svgsOf(element).map((path) => path.split("/").at(-1));
const endedRows = (panel) => all(panel, ({ tag }) => tag?.startsWith("tasks-ended-"));
const planWith = (panel, subject) => {
  const plan = endedRows(panel).find((row) => texts(row).includes(subject));
  assert.ok(plan, `Earlier includes a plan for ${subject}`);
  return plan;
};

test("An ended agent's step written before its session was known joins that session's plan, and older steps stay apart.", async (t) => {
  const { db, id } = await shopKdb(t);
  const step = (key, created, by_since) => storedTodo(id, { id: key, text: key, created, by_since, by: terminalId });
  const before = step("before", 1000, null);
  const first = step("first", 5000, null);
  const second = step("second", 6000, 4000);
  for (const item of [before, first, second]) await writeTodo(db, item);
  const { page, click, drain } = await shopTasks(db);

  click(EARLIER);
  const plans = endedRows(page());
  assert.deepEqual(plans.map((plan) => texts(plan)[0]), [first.text, before.text]);
  const rowId = (row) => arg(row, "id") ?? row.tag;
  for (const [plan, steps] of [[plans[0], [first, second]], [plans[1], [before]]]) {
    click(plan.tag);
    await drain();
    const rows = all(page(), (row) => rowId(row)?.startsWith("tasks-step-"));
    assert.deepEqual(rows.map(rowId), steps.map(stepId));
    click(plan.tag);
  }
});

test("Earlier shows a page of plans and turns to the next and back.", async (t) => {
  const { db, id } = await shopKdb(t);
  await writeEndedPlans(db, id, 30);
  const { page, click } = await shopTasks(db);
  const subjects = () => endedRows(page()).map((plan) => texts(plan)[0]);
  const expected = Array.from({ length: 30 }, (_, i) => `Earlier plan ${30 - i}`);
  const turn = (words) => click(find(page(), (el) => el.tag?.startsWith("tasks-turn-") && texts(el).includes(words)).tag);

  click(EARLIER);
  assert.deepEqual(subjects(), expected.slice(0, 20));
  turn("Show next 10");
  assert.deepEqual(subjects(), expected.slice(20));
  turn("Show previous 20");
  assert.deepEqual(subjects(), expected.slice(0, 20));
});

test("Opening every earlier plan draws no more rows than a page.", async (t) => {
  const { db, id } = await shopKdb(t);
  await writeEndedPlans(db, id, 20, 13);
  const tasks = await shopTasks(db);
  const { page, click } = tasks;
  click(EARLIER);
  for (const plan of endedRows(page())) if (control(page(), plan.tag)) click(plan.tag);
  await tasks.drain();
  assert.equal(all(page(), ({ tag }) => /^tasks-(step|ended)-/.test(tag ?? "")).length, 20);
});

test("Tasks puts a step created before a terminal was reused under the ended agent without the working mark.", async (t) => {
  const { db, id } = await shopKdb(t);
  const earlier = storedTodo(id, { by: terminalId, started_at: 1200 });
  const name = "Current agent";
  await writeTodo(db, earlier);
  const reused = await startTasks(db, {
    spaces: activeSpace(shop),
    terminals: () => [{ address: terminalId, created_ms: 2000, labels: { "kanso.shown": name } }],
  });
  const { page, click, drain } = reused;

  click(EARLIER);
  const plan = planWith(page(), earlier.text);
  assert.ok(!texts(plan).includes(name), "The new session does not get credit for an earlier step");
  click(plan.tag);
  await drain();
  const item = control(page(), stepId(earlier));
  assert.ok(item, "The ended agent's step shows once its plan is open");
  assert.ok(!iconsIn(item).includes("working.svg"));
});

test("Tasks saves the live agent's name on its steps and shows it after the agent ends.", async (t) => {
  const { db, id } = await shopKdb(t);
  const name = "O'Connor";
  const earlier = storedTodo(id, { id: "older-step", by: terminalId, text: "Check the installer" });
  const current = { ...earlier, id: "new-step", text: "Review the release", created: 2000 };
  for (const step of [earlier, current]) await writeTodo(db, step);

  let live = [{ address: terminalId, created_ms: current.created, labels: { "kanso.shown": name } }];
  const { page, click, poll } = await polledTasks(t, db, { spaces: activeSpace(shop), terminals: () => live });
  same(await todoNames(db), [{ id: earlier.id, by_name: null }, { id: current.id, by_name: name }]);

  const later = { ...current, id: "later-step", text: "Tag the release", created: 3000 };
  await writeTodo(db, later);
  await poll();
  await poll();
  same(await db.read(`SELECT by_name FROM todos WHERE id='${later.id}';`), [{ by_name: name }]);

  live = [];
  await poll();
  click(EARLIER);
  assert.equal(texts(planWith(page(), current.text))[0], name);
  assert.ok(!texts(planWith(page(), earlier.text)).includes(name));
});

test("A live agent's name updates on its own steps without naming a previous session's late step.", async (t) => {
  const { db, id } = await shopKdb(t);
  const earlier = storedTodo(id, { id: "previous-session", by: terminalId });
  const current = { ...earlier, id: "live-session", created: 2000 };
  await writeTodo(db, current);
  let arrived = false;
  interceptSql(t, db, async (sql, execute) => {
    if (sql.startsWith(NAME_UPDATE) && !arrived) {
      arrived = true;
      await writeTodo(db, earlier);
    }
    return execute();
  });

  const program = { name: "Claude", agent: true };
  let terminal = { address: terminalId, program };
  const { poll } = await polledTasks(t, db, { spaces: activeSpace(shop), terminals: () => [terminal] });
  const first = await todoNames(db);
  const name = "Checker";
  terminal = { ...terminal, created_ms: current.created, labels: { "kanso.shown": name } };
  await poll();

  const previous = { id: earlier.id, by_name: null };
  same({ first, renamed: await todoNames(db) }, {
    first: [previous, { id: current.id, by_name: program.name }],
    renamed: [previous, { id: current.id, by_name: name }],
  });
});

test("A live plan saves the original name again when its agent changes back to it.", async (t) => {
  const { db, step } = await shopAgentTodo(t);
  const original = "Builder";
  let name = original;
  const { poll } = await polledTasks(t, db, {
    spaces: activeSpace(shop),
    terminals: () => namedAgentInShop(name).terminals(),
  });

  for (const next of [original, "Checker", original]) {
    name = next;
    await poll();
    same(await todoNames(db), [{ id: step.id, by_name: next }]);
  }
});

test("A step written in the terminal's first second appears in the live agent's plan.", async (t) => {
  const { db, step } = await shopAgentTodo(t);
  const name = "Builder";
  const { page } = await startTasks(db, namedAgentInShop(name, { created_ms: step.created + 500 }));

  assert.ok(wordsAt(page(), stepId(step)).includes(step.text), "The live plan shows the step without opening Earlier");
  same(await todoNames(db), [{ id: step.id, by_name: name }]);
});

test("Tasks saves the agent's name on the next poll after a write fails.", async (t) => {
  const { db, step } = await shopAgentTodo(t);
  let attempts = 0;
  interceptSql(t, db, async (sql, execute) => {
    if (sql.startsWith(NAME_UPDATE) && ++attempts === 1) throw new Error("Name write failed");
    return execute();
  });
  const name = "Reviewer";
  const { poll } = await polledTasks(t, db, namedAgentInShop(name));

  same(await todoNames(db), [{ id: step.id, by_name: null }]);
  await poll();
  same(await todoNames(db), [{ id: step.id, by_name: name }]);
  assert.equal(attempts, 2);
});

test("Earlier starts folded with a count and opens named plans and their step details.", async (t) => {
  const { db, id } = await shopKdb(t);
  const finished = storedTodo(id, {
    id: "build", by: "t1", by_name: "Builder", text: "Build the beta", detail: "Use the signed binaries",
    started_at: 1100, done_at: 1200,
  });
  const waiting = { ...finished, id: "sign", text: "Sign the installer", detail: "Use the release key", created: 1300,
    started_at: 1400, done_at: null };
  const completed = storedTodo(id, {
    id: "review", by: "t2", by_name: "Reviewer", text: "Review the changes", done_at: 1500,
  });
  const steps = [finished, waiting, completed];
  for (const step of steps) await writeTodo(db, step);
  const { page, click, drain } = await shopTasks(db);

  const folded = page();
  assert.deepEqual(wordsAt(folded, EARLIER), ["Earlier", "2"]);
  assert.equal(endedRows(folded).length, 0);
  assert.ok(!texts(folded).includes(finished.text));
  click(EARLIER);
  const expanded = page();
  const stopped = planWith(expanded, finished.text);
  const done = planWith(expanded, completed.text);
  for (const [row, step, status] of [[stopped, finished, "Stopped at 1 of 2"], [done, completed, "Done"]]) {
    const words = texts(row);
    assert.equal(words[0], step.by_name, "The plan starts with the agent's name");
    assert.equal(words.at(-1), step.text, "The first step is the subject on the second line");
    assert.ok(words.includes(status));
  }
  for (const step of steps) assert.equal(control(expanded, stepId(step)), null, step.text);

  click(stopped.tag);
  await drain();
  for (const step of [finished, waiting]) {
    const key = stepId(step);
    assert.ok(wordsAt(page(), key).includes(step.text));
    assert.ok(!wordsAt(page(), key).includes(step.detail));
    click(key);
    assert.ok(wordsAt(page(), key).includes(step.detail));
  }
  assert.equal(control(page(), stepId(completed)), null);
});

test("Earlier keeps two named agents' plans separate when they used the same terminal address.", async (t) => {
  const { db, id } = await shopKdb(t);
  const first = storedTodo(id, {
    id: "pack", by: terminalId, by_name: "Packer", by_since: 800, text: "Pack the release",
  });
  const second = { ...first, id: "check", by_name: "Checker", by_since: 1800, text: "Check the release", created: 2000 };
  for (const step of [first, second]) await writeTodo(db, step);
  const { page, click, drain } = await shopTasks(db);

  assert.deepEqual(wordsAt(page(), EARLIER), ["Earlier", "2"]);
  click(EARLIER);
  for (const [mine, other] of [[first, second], [second, first]]) {
    const plan = planWith(page(), mine.text);
    assert.equal(texts(plan)[0], mine.by_name);
    click(plan.tag);
    await drain();
    assert.ok(control(page(), stepId(mine)));
    assert.equal(control(page(), stepId(other)), null);
    click(plan.tag);
  }
});

test("Earlier keeps an ended agent's named and unnamed steps in one plan.", async (t) => {
  const { db, step } = await shopAgentTodo(t, { by_name: "Builder", by_since: 800 });
  const later = { ...step, id: "sign", by_name: null, text: "Sign the installer", created: 2000 };
  await writeTodo(db, later);
  const { page, click, drain } = await shopTasks(db);

  assert.deepEqual(wordsAt(page(), EARLIER), ["Earlier", "1"]);
  click(EARLIER);
  const plan = planWith(page(), step.text);
  assert.equal(texts(plan)[0], step.by_name);
  click(plan.tag);
  await drain();
  for (const item of [step, later]) assert.ok(wordsAt(page(), stepId(item)).includes(item.text));
});

test("A Tasks step wraps its detail instead of truncating it.", async (t) => {
  const { db, id } = await shopKdb(t);
  const detail = "Read the upgrade guide and check that each supported version can still open the project.";
  const step = storedTodo(id, { detail });
  await writeTodo(db, step);
  const { page } = await startTasks(db, { spaces: activeSpace(shop) });

  const item = control(page(), stepId(step));
  assert.ok(item, "The step is visible");
  const second = find(item, (element) => arg(element, "child") === detail);
  assert.ok(second, "The row shows the entire detail");
  assert.equal(calls(second, "truncate").length, 0);
});

test("Tasks shows each agent's read-only plan with detail, progress, and finished steps under Done.", async (t) => {
  const { db, id } = await shopKdb(t);
  const name = "Release agent";
  const now = 1_800_000_000_000;
  const ago = (minutes) => now - minutes * 60_000;
  const makeStep = (key, text, detail, props) =>
    storedTodo(id, { id: key, text, detail, by: terminalId, created: ago(15), ...props });
  const finished = makeStep("finished", "Read the notes", "Find any breaking changes", { started_at: ago(9), done_at: ago(7) });
  const doing = makeStep("doing", "Write the summary", "Call out user-facing changes", { started_at: ago(3) });
  const next = makeStep("next", "Publish the beta", "Wait for the macOS checks", { created: ago(10) });
  const ended = makeStep("ended", "Check Linux", "Read the last build log", { by: "t8", created: ago(14) });
  const anonymous = makeStep("anonymous", "Check Windows", "Confirm the installer signed", { by: null });
  for (const step of [finished, doing, next, ended, anonymous]) await writeTodo(db, step);

  const makeInput = t.mock.fn();
  const makeCheckbox = t.mock.fn();
  const { page, click, drain } = await startTasks(db, {
    ...namedAgentInShop(name),
    Date: class extends globalThis.Date { static now() { return now; } },
    Input: { new: makeInput }, InputState: { new: makeInput }, Checkbox: { new: makeCheckbox },
  });

  const panel = page();
  const liveHeading = control(panel, `tasks-agent-:${terminalId}`);
  const anonymousHeading = find(panel, ({ kids }) =>
    kids.length === 2 && arg(kids[0], "child") === "Steps without an agent");
  assert.ok(liveHeading && anonymousHeading);
  assert.deepEqual(texts(liveHeading), [name, "1 of 3 done", GO_TO_AGENT]);
  assert.deepEqual(texts(anonymousHeading), ["Steps without an agent", "0 of 1 done"]);
  const { parent: livePlan } = liveHeading;
  const { parent: anonymousPlan } = anonymousHeading;
  const stepIn = (plan, step) => {
    const item = control(plan, stepId(step));
    assert.ok(item, step.text);
    return item;
  };
  const checkStep = (plan, step, time, icon) => {
    const item = stepIn(plan, step);
    const [first, second] = item.kids[0].kids;
    assert.deepEqual(texts(first), [step.text, time]);
    assert.deepEqual(texts(second), [step.detail]);
    assert.deepEqual(iconsIn(item), [icon]);
    assert.equal(arg(item, "on_click"), undefined, "The step in progress is not a toggle");
  };
  const checkShort = (plan, step, time, icon) => {
    const item = stepIn(plan, step);
    assert.deepEqual(texts(item), [step.text, time]);
    assert.deepEqual(iconsIn(item), [icon]);
  };
  checkStep(livePlan, doing, "3m", "working.svg");
  checkStep(anonymousPlan, anonymous, "15m", "circle.svg");
  checkShort(livePlan, next, "10m", "circle.svg");
  click(stepId(next));
  assert.ok(wordsAt(page(), stepId(next)).includes(next.detail), "A later step opens its detail on a press");

  assert.equal(control(panel, stepId(ended)), null, "An ended agent's plan starts folded");
  click(EARLIER);
  const plan = planWith(page(), ended.text);
  assert.deepEqual(texts(plan), [ended.text, "14m", "Stopped at 0 of 1"]);
  const endedStep = stepId(ended);
  click(plan.tag);
  await drain();
  checkShort(page(), ended, "14m", "circle.svg");
  click(endedStep);
  const item = stepIn(page(), ended);
  assert.deepEqual(texts(item), [ended.text, "14m", ended.detail]);
  assert.deepEqual(iconsIn(item), ["circle.svg"]);
  click(endedStep);
  checkShort(page(), ended, "14m", "circle.svg");

  const done = `tasks-done-:${terminalId}:`;
  assert.deepEqual(wordsAt(livePlan, done), ["Done", "1"]);
  assert.equal(control(panel, stepId(finished)), null);

  click(done);
  const expanded = page();
  checkShort(expanded, finished, "7m", "check.svg");
  click(done);
  assert.equal(control(page(), stepId(finished)), null);

  assert.equal(makeInput.mock.callCount(), 0);
  assert.equal(makeCheckbox.mock.callCount(), 0);
  assert.ok(!iconsIn(expanded).includes("square.svg"), "The plan does not draw a checkbox");
});

test("Tasks follows a project on light by folder, and names the agent from light's live terminal.", async (t) => {
  const { db, remote } = await tasksDatabases(t);
  const home = await saveProject(remote.db, shop);
  const saved = await saveProject(db, remoteShopWithSlash);
  assert.notEqual(home.id, saved.id);

  const name = "Release agent on light";
  const terminals = () => [
    { address: terminalId, labels: { "kanso.shown": "Local agent" } },
    { address: `${remoteShop.machine}/${terminalId}`, labels: { "kanso.shown": name } },
  ];
  const spaces = () => [{ ...remoteShopWithSlash, active: true }];
  const { page, poll } = await polledTasks(t, db, { ...remote.host, terminals, spaces });
  assert.ok(control(page(), "tasks-none"));

  const step = storedTodo(home.id, { by: terminalId, detail: "Assemble the tested changes" });
  await writeTodo(remote.db, step);
  await poll();
  const panel = page();
  const words = texts(panel);
  assert.ok(words.includes(name));
  assert.ok(!words.includes("Local agent"));
  for (const word of [step.text, step.detail]) assert.ok(wordsAt(panel, stepId(step)).includes(word), word);
  same(await db.read("SELECT * FROM todos;"), []);
  same(await remote.db.read("SELECT by_name FROM todos;"), [{ by_name: name }]);
});

for (const [description, pane] of [["focuses the live agent's pane", "p7"], ["opens a background helper", null]]) {
  test(`Go to agent ${description} on its computer.`, async (t) => {
    const { db, remote } = await tasksDatabases(t);
    const { id } = await saveProject(remote.db, shop);
    await writeTodo(remote.db, storedTodo(id, { by: terminalId }));

    const address = `${remoteShop.machine}/${terminalId}`;
    const run = t.mock.fn();
    const agent = pane ? { address, pane } : { address };
    const { page, click } = await startTasks(db, {
      ...remote.host, spaces: activeSpace(remoteShop), terminals: () => [{ address }], agents: () => [agent], run,
    });

    const action = `tasks-agent-${remoteShop.machine}:${terminalId}-action`;
    assert.deepEqual(wordsAt(page(), action), [GO_TO_AGENT]);
    click(action);
    const expected = pane ? ["pane.focus", { pane }] : ["terminal.peek", { terminal: address }];
    same(run.mock.calls.map(({ arguments: args }) => args), [expected]);
  });
}

test("Clear removes only the viewed earlier plan on its computer, and Undo restores every column.", async (t) => {
  const { db, remote } = await tasksDatabases(t);
  const remoteProject = await saveProject(remote.db, shop);
  const localProject = await saveProject(db, acme);
  const finished = storedTodo(remoteProject.id, {
    id: "release", by: terminalId, by_name: "O'Connor", by_since: 800, text: "Pack the release",
    detail: "Include the user's guide", started_at: 1100, done_at: 1200,
  });
  const next = storedTodo(remoteProject.id, {
    id: "notes", by: terminalId, by_name: finished.by_name, by_since: finished.by_since, created: 1300,
  });
  const current = storedTodo(remoteProject.id, { id: "current", text: "Check the current build", created: 1400 });
  for (const step of [finished, next, current]) await writeTodo(remote.db, step);
  await writeTodo(db, { ...finished, project: localProject.id, text: "Keep the local step with the same ID" });
  const readBoth = () => Promise.all([db, remote.db].map((database) => database.read("SELECT * FROM todos ORDER BY created;")));
  const before = await readBoth();
  const { page, click, drain } = await startTasks(db, { ...remote.host, spaces: activeSpace(remoteShop) });

  const clear = `${EARLIER}-action`;
  assert.equal(control(page(), clear), null, "Clear is hidden until Earlier opens");
  click(EARLIER);
  assert.deepEqual(wordsAt(page(), clear), ["Clear"]);
  click(clear);
  assert.equal(control(page(), EARLIER), null, "The cleared plan disappears immediately");
  const undo = "tasks-cleared-action";
  assert.deepEqual(wordsAt(page(), "tasks-cleared"), ["Cleared 1 earlier plan", "Undo"]);
  await drain();
  const [localRows, remoteRows] = before;
  assert.deepEqual(await readBoth(), [localRows, remoteRows.filter((s) => s.id === current.id)]);
  assert.ok(control(page(), stepId(current)));

  click(undo);
  await drain();
  assert.deepEqual(await readBoth(), before);
  assert.equal(control(page(), undo), null);
  assert.equal(texts(planWith(page(), finished.text))[0], finished.by_name);
});

const projectAndLoose = async (t, project, looseFolder) => {
  const { db } = await temporaryKdb(t);
  const saved = await saveProject(db, { ...shop, ...project });
  const planned = storedTodo(saved.id, { id: "planned", text: "Plan the week" });
  const loose = storedTodo("loose", { project: "", folder: looseFolder, text: "Pack the notes" });
  for (const step of [planned, loose]) await writeTodo(db, step);
  return { db, planned, loose };
};
const shownFrom = async (db, cases) => {
  for (const [folder, step] of cases) {
    const { page } = await startTasks(db, { spaces: activeSpace({ ...shop, folder }) });
    assert.ok(texts(page()).includes(step.text), folder);
  }
};

test("On macOS Tasks shows a project's steps and a loose folder's steps in a space whose folder differs in a non-ASCII letter's case or Unicode form, and keeps saved open lists.", async (t) => {
  const { db, planned, loose } = await projectAndLoose(t, { name: "Équipe", folder: "/work/Équipe" }, "/work/Caf\u{e9}");
  await shownFrom(db, [["/work/équipe", planned], ["/work/CAFE\u{301}", loose]]);
  const { view } = await startTasks(db, { spaces: activeSpace({ ...shop, folder: "/work/équipe" }) });
  view.restoreState({ ended: { [`:/work/Équipe|earlier`]: true }, folds: {}, more: {} });
  assert.equal(view.ended[`${view.frontPlace()}|earlier`], true);
});

test("On macOS Tasks shows a project's steps in a space spelled with the other Greek sigma, and a loose folder's steps in a space spelled with SS for ß.", async (t) => {
  const { db, planned, loose } = await projectAndLoose(t, { name: "ΟΣ", folder: "/work/ΟΣ" }, "/work/Straße");
  await shownFrom(db, [["/work/οσ", planned], ["/work/ος", planned], ["/work/STRASSE", loose]]);
});

const clearEarlier = (click) => {
  click(EARLIER);
  click(`${EARLIER}-action`);
};
const RESTORE_STEPS = "INSERT OR IGNORE INTO todos";

test("Undo brings back every column of a cleared step, a step with no project and a column added later included.", async (t) => {
  const { db } = await temporaryKdb(t);
  await db.run("ALTER TABLE todos ADD COLUMN later TEXT;");
  const columns = await db.read("SELECT name, type FROM pragma_table_info('todos');");
  const fixed = { id: "loose", project: "", folder: shop.folder, by: terminalId, created: 1000, started_at: 1100, done_at: 1200 };
  const step = Object.fromEntries(columns.map(({ name, type }, i) => [name, fixed[name] ?? (type === "INTEGER" ? 900 + i : `${name} ${i}`)]));
  await writeTodo(db, step, columns.map((c) => c.name));
  const before = await db.read("SELECT * FROM todos;");
  assert.ok(Object.values(before[0]).every((value) => value != null), "every column holds a value");
  const { page, click, drain } = await startTasks(db, { spaces: activeSpace(shop) });
  clearEarlier(click);
  await drain();
  same(await db.read("SELECT * FROM todos;"), []);
  click("tasks-cleared-action");
  await drain();
  assert.equal(JSON.stringify(await db.read("SELECT * FROM todos;")), JSON.stringify(before));
  assert.ok(control(page(), EARLIER), "the restored plan is in Earlier again");
});

test("Undo restores earlier steps even when pressed before Clear finishes deleting them.", { timeout: 10000 }, async (t) => {
  const { db, step } = await shopAgentTodo(t, { by_name: "Packer" });
  const deletion = Promise.withResolvers();
  const deleting = Promise.withResolvers();
  const restoring = t.mock.fn();
  interceptSql(t, db, (sql, execute) => {
    if (sql.startsWith("DELETE FROM todos")) {
      deleting.resolve();
      return deletion.promise.then(execute);
    }
    if (sql.startsWith(RESTORE_STEPS)) restoring();
    return execute();
  });
  const tasks = await startTasks(db, { spaces: activeSpace(shop) });

  try {
    clearEarlier(tasks.click);
    await deleting.promise;
    tasks.click("tasks-cleared-action");
    await nextTurn();
    assert.equal(restoring.mock.callCount(), 0, "Undo waits for Clear to finish deleting");
  } finally {
    deletion.resolve();
    await tasks.drain();
  }
  same(await todoNames(db), [{ id: step.id, by_name: step.by_name }]);
});

test("Undo keeps the cleared plan for a retry when SQLite refuses to restore it.", async (t) => {
  const { db, step } = await shopAgentTodo(t, { by_name: "Packer" });
  const saved = () => db.read("SELECT * FROM todos;");
  const before = await saved();
  let refused = false;
  interceptSql(t, db, (sql, execute) => {
    if (refused || !sql.startsWith(RESTORE_STEPS)) return execute();
    refused = true;
    return execute(`PRAGMA query_only=ON;${sql}`);
  });
  const notify = t.mock.fn();
  const tasks = await startTasks(db, { spaces: activeSpace(shop) }, { notify });
  const cleared = "tasks-cleared";
  const undo = `${cleared}-action`;

  clearEarlier(tasks.click);
  await tasks.drain();
  tasks.click(undo);
  const pendingPaints = notify.mock.callCount();
  await tasks.drain();
  const notificationAfterFailure = notify.mock.callCount() > pendingPaints;
  assert.ok(refused, "Undo attempted to write to SQLite");
  same(await saved(), []);
  assert.deepEqual(wordsAt(tasks.page(), cleared), ["Undo did not reach the to-do list", "Try again"]);

  tasks.click(undo);
  await tasks.drain();
  assert.deepEqual(await saved(), before);
  assert.equal(control(tasks.page(), cleared), null);
  assert.equal(texts(planWith(tasks.page(), step.text))[0], step.by_name);
  assert.ok(notificationAfterFailure, "The failed Undo asks the panel to show Try again");
});

const shopAndAcme = async (t) => {
  const { db, id } = await shopKdb(t);
  return { db, id, other: await saveProject(db, acme) };
};

test("An Undo that finishes after another Clear leaves the newer Undo in place.", { timeout: 10000 }, async (t) => {
  const { db, id, other } = await shopAndAcme(t);
  const older = storedTodo(id, { by: terminalId });
  const newer = storedTodo(other.id, { by: terminalId, created: 2000 });
  for (const step of [older, newer]) await writeTodo(db, step);
  const before = await todoNames(db);
  const restoring = Promise.withResolvers();
  const finish = Promise.withResolvers();
  const hold = t.mock.fn(() => { restoring.resolve(); return finish.promise; });
  interceptSql(t, db, async (sql, execute) => {
    if (sql.startsWith(RESTORE_STEPS) && !hold.mock.callCount()) await hold();
    return execute();
  });
  const spaces = t.mock.fn(activeSpace(shop));
  const tasks = await startTasks(db, { spaces });
  const undo = "tasks-cleared-action";

  clearEarlier(tasks.click);
  await tasks.drain();
  try {
    tasks.click(undo);
    await restoring.promise;
    selectAt(tasks, spaces)(acme);
    clearEarlier(tasks.click);
  } finally {
    finish.resolve();
    await tasks.drain();
  }

  same(await todoNames(db), [{ id: older.id, by_name: null }]);
  assert.deepEqual(wordsAt(tasks.page(), undo), ["Undo"]);
  tasks.click(undo);
  await tasks.drain();
  assert.deepEqual(await todoNames(db), before);
});

test("Tasks shows, per agent, the plans of the agents in a space that has no folder, and of their helpers.", async (t) => {
  const { db, id, other } = await shopAndAcme(t);
  const steps = [
    storedTodo(id, { id: "lead", text: "Plan the release", detail: "Order the work", by: "t1", created: 10 }),
    storedTodo(id, { id: "helper", text: "Write the tests", detail: "One per fix", by: "t2", created: 20 }),
    storedTodo(id, { id: "earlier", text: "Earlier work", detail: "From a session that ended", by: "t9", created: 5 }),
    storedTodo(other.id, { id: "elsewhere", text: "Another project", detail: "Not in this space", by: "t7", created: 30 }),
    storedTodo(other.id, { id: "lead-elsewhere", text: "Old acme step", detail: "Another project of the same agent", by: "t1", created: 1 }),
    storedTodo(id, { id: "deep", text: "Check one fix", detail: "A helper's helper", by: "t3", created: 25 }),
  ];
  for (const step of steps) await writeTodo(db, step);
  const { page, click, drain } = await startTasks(db, {
    spaces: () => [{ id: "kanso", name: "herdr-kanso", folder: "", machine: null, active: true }, { id: "acme", name: "Acme", folder: "", machine: null, active: false }],
    agents: () => [{ address: "t1", space: "kanso", status: "working" }, { address: "t7", space: "acme", status: "working" }],
    terminals: () => [
      { address: "t1", labels: { "kanso.shown": "Lead" } },
      { address: "t2", parent: "t1", labels: { "kanso.shown": "Tester" } },
      { address: "t3", parent: "t2", labels: { "kanso.shown": "Checker" } },
      { address: "t7", labels: { "kanso.shown": "Other" } },
    ],
  });
  const panel = page();
  for (const step of [steps[0], steps[1], steps[5]]) assert.ok(control(panel, stepId(step)), step.text);
  for (const step of steps.slice(2, 5)) assert.equal(control(panel, stepId(step)), null, step.text);
  const words = texts(panel);
  for (const name of ["Lead", "Tester", "Checker"]) assert.ok(words.includes(name), name);
  assert.ok(!words.includes("Other"));
  assert.deepEqual(wordsAt(panel, EARLIER), ["Earlier", "1"]);
  click(EARLIER);
  const plan = planWith(page(), steps[2].text);
  assert.equal(control(page(), stepId(steps[2])), null, "The earlier plan is still folded");
  click(plan.tag);
  await drain();
  assert.ok(control(page(), stepId(steps[2])));
  for (const step of steps.slice(3, 5)) assert.equal(control(page(), stepId(step)), null, step.text);
});

test("Tasks for a space with a folder leaves out its agents' steps in other projects.", async (t) => {
  const { db, id, other } = await shopAndAcme(t);
  const here = storedTodo(id, { id: "here", text: "Shop plan", detail: "In this project", by: "t1", created: 10 });
  const away = storedTodo(other.id, { id: "away", text: "Old acme step", detail: "Another project", by: "t1", created: 20 });
  for (const step of [here, away]) await writeTodo(db, step);
  const { page } = await startTasks(db, {
    spaces: () => [{ ...shop, id: "shop-space", active: true }],
    agents: () => [{ address: "t1", space: "shop-space", status: "working" }],
    terminals: () => [{ address: "t1", labels: { "kanso.shown": "Lead" } }],
  });
  assert.ok(control(page(), stepId(here)));
  assert.equal(control(page(), stepId(away)), null);
});

test("Tasks shows three later steps, opens and closes the rest, opens a finished step's detail, and keeps that after a remount.", async (t) => {
  const { db, id } = await shopKdb(t);
  const step = (key, created, props = {}) => storedTodo(id, { id: key, text: `Step ${key}`, detail: `Why ${key}`, by: terminalId, created, ...props });
  const steps = [step("a", 1, { started_at: 2 }), step("b", 3), step("c", 4), step("d", 5), step("e", 6), step("f", 7, { done_at: 8 })];
  for (const s of steps) await writeTodo(db, s);
  const host = { spaces: activeSpace(shop), terminals: () => [{ address: terminalId, labels: { "kanso.shown": "Lead" } }] };
  const { view, page, click } = await startTasks(db, host);
  const more = `tasks-more-:${terminalId}:`;
  assert.equal(control(page(), stepId(steps[4])), null);
  assert.deepEqual(wordsAt(page(), more), ["1 more step"]);
  click(more);
  assert.ok(control(page(), stepId(steps[4])));
  assert.deepEqual(wordsAt(page(), more), ["Fewer steps"]);
  click(more);
  assert.equal(control(page(), stepId(steps[4])), null);
  click(more);
  click(`tasks-done-:${terminalId}:`);
  click(stepId(steps[5]));
  assert.ok(wordsAt(page(), stepId(steps[5])).includes("Why f"));

  const again = await startTasks(db, host);
  again.view.restoreState(view.saveState());
  assert.ok(control(again.page(), stepId(steps[4])), "More stays open");
  assert.ok(wordsAt(again.page(), stepId(steps[5])).includes("Why f"), "The opened detail stays open");
});
