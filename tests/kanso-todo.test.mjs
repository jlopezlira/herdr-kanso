import test from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdir, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { basename, delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { clone, exec, fileExists, git, load, same, stdoutOf, temporary } from "./helpers.mjs";
import { CASE_PAIRS } from "./case-keys.mjs";
import { temporaryKdb, temporaryKdbFile } from "./mod-fixtures.mjs";
import { agentFile, claudeRuleLeft, codexScript, jsonLines } from "./agent-plans.mjs";

const todoScript = fileURLToPath(new URL("../kanso/mods/kanso-panel/kanso-todo", import.meta.url));
const unixTodo = { skip: process.platform === "win32" && "The agent's command uses POSIX sh" };
const terminalId = "t42";
const addUsage = 'add "<step>" "<detail>"';
const startUsage = "start <id>";
const doneUsage = "done <id>";

const commandText = async (result) => {
  const { code, stdout, stderr } = await result;
  assert.equal(code, 0, stderr);
  return stdout.trim();
};

const agentTodo = async (t, cwd, { script = todoScript, database = temporaryKdb } = {}) => {
  const HOME = await temporary(t);
  const { db, dir } = await database(t);
  const options = { cwd: cwd ?? HOME, env: { ...process.env, HOME, HERDR_APP_HOME: dir, HC_TERMINAL_ID: terminalId } };
  const at = (cwd, by = terminalId) => (...args) =>
    exec("sh", ["-c", 'umask 022; exec sh "$@"', "sh", script, ...args], { ...options, cwd, env: { ...options.env, HC_TERMINAL_ID: by ?? undefined } });
  const result = at(options.cwd);
  const run = (...args) => commandText(result(...args));
  return { db, HOME, run, at, result, options };
};

const restrictedPath = async (t, programs) => {
  const bin = await temporary(t);
  for (const program of programs) {
    const path = await stdoutOf("sh", ["-c", 'command -v "$1"', "sh", program]);
    await symlink(path.trim(), join(bin, program));
  }
  return bin;
};

const todoAddPath = (t) => restrictedPath(t, [
  "basename", "date", "dirname", "git", "od", "sed", "sh", "sqlite3", "tr",
]);

const readTodoIdentity = async (dir) => JSON.parse(await stdoutOf("sqlite3", [
  "-json", join(dir, "data", "kanso", "kanso.db"), "SELECT id, by, by_name, by_since FROM todos ORDER BY rowid;",
]));

const listLine = (...parts) => parts.join("\t");
const expectCommand = ({ code, stdout, stderr }, expected) => {
  assert.equal(code, 0, stderr);
  assert.equal(stdout.trim(), expected);
};

test("An agent in a subfolder can add detailed steps, start and finish them, and list only its own plan.", unixTodo, async (t) => {
  const folder = await realpath(await temporary(t));
  const init = await git(folder, "init");
  assert.equal(init.code, 0, init.stderr);
  const nested = join(folder, "src");
  await mkdir(nested);
  const { db, run, at, result } = await agentTodo(t, nested);
  const text = "Pack the user's release notes";
  const detail = "Use the PR's changelog";
  const id = await run("add", `  ${text}  `, "  Use the PR's\n\tchangelog  ");
  assert.ok(id, "Add returns a step ID");
  same(await db.projects(), [], "a step adds no project");

  const saved = async () => (await db.read("SELECT id, project, folder, text, by, detail, started_at, done_at FROM todos;"))[0];
  const step = { id, project: "", folder, text, by: terminalId, detail, started_at: null, done_at: null };
  same(await saved(), step);
  expectCommand(await at(folder)("list"), listLine(id, "next", text));

  const unknown = await result("done", "no-such-id");
  assert.equal(unknown.code, 1);
  assert.match(unknown.stderr, /no open step no-such-id/);
  same(await saved(), step);

  await run("start", id);
  const { started_at } = await saved();
  assert.ok(Number.isInteger(started_at) && started_at > 0);
  assert.equal(await run("list"), listLine(id, "doing", text));

  await run("done", id);
  const { done_at } = await saved();
  assert.ok(Number.isInteger(done_at) && done_at >= started_at);
  same(await saved(), { ...step, started_at, done_at });

  const next = "Publish the beta";
  const doing = "Review the summary";
  const nextId = await run("add", next, "Wait for all checks");
  const doingId = await run("add", doing, "Verify the upgrade note");
  await run("start", doingId);
  const other = at(nested, "t8");
  const otherText = "Check the Linux build";
  const added = await other("add", otherText, "Read the package log");
  assert.equal(added.code, 0, added.stderr);
  expectCommand(await other("list"), listLine(added.stdout.trim(), "next", otherText));
  assert.deepEqual((await run("list")).split("\n").sort(), [
    listLine(id, "done", text),
    listLine(doingId, "doing", doing),
    listLine(nextId, "next", next),
  ].sort());
});

const unameSaying = async (t, system) => {
  const bin = await temporary(t);
  await writeFile(join(bin, "uname"), `#!/bin/sh\necho ${system}\n`);
  await chmod(join(bin, "uname"), 0o755);
  return { PATH: `${bin}${delimiter}${process.env.PATH}` };
};
const todoWith = (options) => (env, cwd, ...args) => commandText(exec("sh", [todoScript, ...args], { ...options, cwd, env: { ...options.env, ...env } }));
const onMacAndLinux = async (t, options) => {
  const [mac, linux] = await macAndLinux(t);
  return { todo: todoWith(options), mac, linux };
};
const macAndLinux = (t) => Promise.all(["Darwin", "Linux"].map((system) => unameSaying(t, system)));
const storedSteps = async (db, project, steps) => {
  same(await db.projects(), [clone(project)]);
  same(await db.read("SELECT id, project, folder FROM todos ORDER BY rowid;"), steps);
};

test("On macOS a step from a saved project's folder typed in another case joins that project, and on Linux it adds no project either.", unixTodo, async (t) => {
  const root = await realpath(await temporary(t));
  const typed = join(root, "apps", "demo");
  await mkdir(typed, { recursive: true });
  const { db, options } = await agentTodo(t, typed);
  const { row: project } = await db.addProject({ name: "demo", folder: join(root, "Apps", "demo") });
  const todo = (env, ...args) => commandText(exec("sh", [todoScript, ...args], { ...options, cwd: typed, env: { ...options.env, ...env } }));
  const [mac, linux] = await macAndLinux(t);
  const onMac = await todo(mac, "add", "Pack the notes", "From the folder typed in lower case");
  await todo(mac, "start", onMac);
  assert.equal(await todo(mac, "list"), listLine(onMac, "doing", "Pack the notes"));
  const onLinux = await todo(linux, "add", "Check the build", "From the same typed folder");
  await storedSteps(db, project, [{ id: onMac, project: project.id, folder: typed }, { id: onLinux, project: "", folder: typed }]);
});

test("On macOS a step joins its project and finds the agent's other steps when the folder differs in a non-ASCII letter's case or its Unicode form; on Linux they stay apart.", unixTodo, async (t) => {
  const root = await realpath(await temporary(t));
  const composed = join(root, "Caf\u{e9}"), team = join(root, "équipe");
  for (const dir of [team, join(root, "cafe\u{301}")]) await mkdir(dir);
  const decomposed = await stdoutOf("sh", ["-c", "pwd -P"], { cwd: join(root, "cafe\u{301}") });
  const { db, options } = await agentTodo(t, team);
  const { row: project } = await db.addProject({ name: "Équipe", folder: join(root, "Équipe") });
  await db.run(`INSERT INTO todos(id,project,folder,text,created,by) VALUES('first','','${composed}','Pack the notes',1,'${terminalId}');`);
  const { todo, mac, linux } = await onMacAndLinux(t, options);
  const inTeam = await todo(mac, team, "add", "Plan the week", "From the project's folder typed in lower case");
  const second = await todo(mac, decomposed, "add", "Ship the notes", "From the decomposed folder in lower case");
  await todo(mac, decomposed, "start", "first");
  assert.equal(await todo(mac, decomposed, "list"), [listLine("first", "doing", "Pack the notes"), listLine(second, "next", "Ship the notes")].join("\n"));
  const onLinux = await todo(linux, decomposed, "add", "Check the build", "On Linux");
  assert.equal(await todo(linux, decomposed, "list"), listLine(onLinux, "next", "Check the build"));
  await storedSteps(db, project, [
    { id: "first", project: "", folder: composed }, { id: inTeam, project: project.id, folder: team },
    { id: second, project: "", folder: composed }, { id: onLinux, project: "", folder: decomposed },
  ]);
});

test("kanso-todo and the sidebar give one key: a step from each folder of the shared case table joins the saved project exactly when the sidebar calls the two one place, on macOS and Windows.", unixTodo, async (t) => {
  const root = await realpath(await temporary(t));
  const { db, options } = await agentTodo(t, root);
  const pairs = [];
  for (const [i, pair] of CASE_PAIRS.entries()) {
    await mkdir(join(root, String(i), pair.b), { recursive: true });
    const { row } = await db.addProject({ name: `p${i}`, folder: join(root, String(i), pair.a) });
    pairs.push({ ...pair, cwd: join(root, String(i), pair.b), project: row.id });
  }
  for (const [system, platform] of [["Darwin", "macos"], ["MINGW64_NT-10.0", "windows"]]) {
    const env = await unameSaying(t, system);
    const { samePlace } = await load("kanso-spaces/projects.js", ["samePlace"], { exec, window: () => ({ platform }) });
    for (const pair of pairs) {
      const id = await commandText(exec("sh", [todoScript, "add", "Plan", "Check the folder"], { ...options, cwd: pair.cwd, env: { ...options.env, ...env } }));
      const [step] = await db.read(`SELECT project FROM todos WHERE id='${id}';`);
      const sidebar = samePlace(`:${join(root, "x", pair.a)}`, `:${join(root, "x", pair.b)}`);
      assert.equal(sidebar, pair[platform], `sidebar ${platform} ${pair.a} ${pair.b}`);
      assert.equal(step.project === pair.project, sidebar, `script ${platform} ${pair.a} ${pair.b}`);
    }
  }
});

test("A project at / holds every folder: on Linux and macOS list, start and done find its steps, a step added under it joins it, and a deeper project still wins.", unixTodo, async (t) => {
  const root = await realpath(await temporary(t));
  const work = join(root, "work"), deep = join(root, "deep");
  for (const dir of [work, deep]) await mkdir(dir);
  const { db, options } = await agentTodo(t, work);
  const { row: top } = await db.addProject({ name: "Root", folder: "/" });
  const { row: inner } = await db.addProject({ name: "Deep", folder: deep });
  await db.run(`INSERT INTO todos(id,project,folder,text,created,by) VALUES('rootstep','${top.id}','/','Root plan',1,'${terminalId}');`);
  const { todo, mac, linux } = await onMacAndLinux(t, options);
  assert.equal(await todo(linux, work, "list"), listLine("rootstep", "next", "Root plan"));
  await todo(linux, work, "start", "rootstep");
  assert.equal(await todo(mac, work, "list"), listLine("rootstep", "doing", "Root plan"));
  await todo(mac, work, "done", "rootstep");
  for (const env of [linux, mac]) {
    const underRoot = await todo(env, work, "add", "Pack the notes", "From a folder only / holds");
    const underDeep = await todo(env, deep, "add", "Check the build", "From the deeper project");
    same(await db.read(`SELECT project FROM todos WHERE id IN ('${underRoot}','${underDeep}') ORDER BY id='${underDeep}';`), [{ project: top.id }, { project: inner.id }]);
  }
});

test("The agent command shows how to add, start, finish and list steps.", unixTodo, async (t) => {
  const { result } = await agentTodo(t);
  const usage = [addUsage, startUsage, doneUsage, "list", "plans"].join(" | ");
  for (const [args, expected] of [[["help"], usage], [["add"], addUsage], [["start"], startUsage], [["done"], doneUsage]]) {
    const { code, stderr } = await result(...args);
    assert.equal(code, 1);
    assert.equal(stderr.trim(), `kanso-todo: usage: kanso-todo ${expected}`);
  }
});

const planState = (db) => Promise.all([
  db.read("SELECT * FROM projects ORDER BY id;"),
  db.read("SELECT * FROM todos ORDER BY id;"),
]);

const refuseWithoutChanges = async (db, command, ...args) => {
  const before = clone(await planState(db));
  const { code, stdout, stderr } = await command(...args);
  same(await planState(db), before);
  assert.equal(code, 1, stderr);
  assert.equal(stdout, "");
  return stderr;
};

const ownedPlan = async (t) => {
  const { db, at, HOME } = await agentTodo(t);
  const as = (by) => at(HOME, by);
  const id = await commandText(as("t1")("add", "Prepare the release", "Read the upgrade notes"));
  return { db, as, id };
};

for (const [verb, args] of [["add", ["Publish the release", "Wait for the checks"]], ["list", []], ["start"], ["done"]]) {
  test(`Without a terminal ID, ${verb} exits 1 without changing the plan.`, unixTodo, async (t) => {
    const { db, as, id } = await ownedPlan(t);
    const stderr = await refuseWithoutChanges(db, as(null), verb, ...(args ?? [id]));
    assert.match(stderr, /HC_TERMINAL_ID/);
  });
}

for (const verb of ["start", "done"]) {
  test(`Terminal t2 cannot use ${verb} on a step from terminal t1.`, unixTodo, async (t) => {
    const { db, as, id } = await ownedPlan(t);
    await refuseWithoutChanges(db, as("t2"), verb, id);
  });
}

for (const [shape, args] of [
  ["only a step", ["Fix the blue widget"]],
  ["three arguments", ["fix", "the", "widget"]],
  ["four arguments", ["fix", "the", "blue", "widget"]],
  ["a blank detail", ["Fix the blue widget", " \t\n "]],
]) {
  test(`Add with ${shape} exits 1 without saving a project or step.`, unixTodo, async (t) => {
    const { db, result } = await agentTodo(t);
    const stderr = await refuseWithoutChanges(db, result, "add", ...args);
    assert.ok(stderr.includes(addUsage));
  });
}

test("A saved repository with a trailing slash keeps the step and its apostrophes.", unixTodo, async (t) => {
  const folder = join(await realpath(await temporary(t)), "repo");
  await mkdir(folder);
  const { db, run } = await agentTodo(t, folder);
  const savedFolder = `${folder}/`;
  const { row: project } = await db.addProject({ name: "Repo", folder: savedFolder });
  const text = "Check the user's plan";
  const detail = "Read the agent's notes";
  const id = await run("add", text, detail);

  assert.equal(await run("list"), listLine(id, "next", text));
  same(await db.read("SELECT id, project, text, detail FROM todos;"), [{ id, project: project.id, text, detail }]);
  same(await db.projects(), [clone(project)]);
});

const legacyTodoDb = async (t) => {
  const { dir, SCHEMA } = await temporaryKdbFile(t, ["SCHEMA"]);
  const data = join(dir, "data", "kanso");
  await mkdir(data, { recursive: true });
  const legacy = "CREATE TABLE todos(id TEXT PRIMARY KEY, project TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL, done_at INTEGER, by TEXT);";
  await stdoutOf("sqlite3", [join(data, "kanso.db"), legacy, SCHEMA]);
  return { dir };
};

test("An agent can add, list and start a step before kansō migrates an old plan database.", unixTodo, async (t) => {
  const { run } = await agentTodo(t, undefined, { database: legacyTodoDb });
  const text = "Check the migration";
  const id = await run("add", text, "Keep the existing plan");
  assert.equal(await run("list"), listLine(id, "next", text));
  await run("start", id);
  assert.equal(await run("list"), listLine(id, "doing", text));
});

test("An agent's to-do records its terminal's start time and displayed name before Tasks opens.", unixTodo, async (t) => {
  const { run, options } = await agentTodo(t);
  const bin = await todoAddPath(t);
  await writeFile(join(bin, "hc"), [
    "#!/bin/sh",
    '[ "$#" -eq 2 ] && [ "$1" = get ] && [ "$2" = "$HC_TERMINAL_ID" ] || exit 1',
    'printf "%s\\n" "$TODO_TERMINAL_CARD"',
  ].join("\n"), { mode: 0o755 });
  options.env.PATH = bin;
  const created_ms = 1_800_000_000_321;
  const title = "Release terminal";
  const name = "Builder";
  const shown = "O'Connor";
  const cards = [
    [{ created_ms, title, name, labels: { "kanso.shown": shown } }, shown],
    [{ created_ms, title, name }, name],
    [{ created_ms, title }, title],
    [null, null],
  ];

  const expected = [];
  for (const [card, by_name] of cards) {
    options.env.TODO_TERMINAL_CARD = card ? JSON.stringify(card) : "";
    const id = await run("add", "Check the build", "Read the package log");
    expected.push({ id, by: terminalId, by_name, by_since: card?.created_ms ?? null });
  }
  assert.deepEqual(await readTodoIdentity(options.env.HERDR_APP_HOME), expected);
});

test("Without hc, an agent can add a step to an older list and leave its session identity unknown.", unixTodo, async (t) => {
  const { run, options } = await agentTodo(t, undefined, { database: legacyTodoDb });
  options.env.PATH = await todoAddPath(t);
  const hc = await exec("sh", ["-c", "command -v hc"], options);
  assert.notEqual(hc.code, 0, "The agent cannot find hc in this fixture");
  const id = await run("add", "Read the notes", "Check the signed build");
  assert.deepEqual(await readTodoIdentity(options.env.HERDR_APP_HOME), [
    { id, by: terminalId, by_name: null, by_since: null },
  ]);
});

test("The steps command reports the four plan commands without a terminal ID.", unixTodo, async (t) => {
  const { at, HOME } = await agentTodo(t);
  expectCommand(await at(HOME, null)("steps"), "add start done list");
});

for (const [verb, args, exit] of [["list", [], 0], ["done", ["nonexistent"], 1]]) {
  test(`Running ${verb} in an unsaved folder does not create a project.`, unixTodo, async (t) => {
    const { db, result } = await agentTodo(t);
    const ran = await result(verb, ...args);
    same(await db.projects(), []);
    assert.equal(ran.code, exit, ran.stderr);
    assert.equal(ran.stdout, "");
  });
}

const OLD_RULE = "## To-do in kansō\nShow your plan in kansō while you work: `sh '/app/mods/kanso-panel/kanso-todo' add \"<step>\" \"<detail>\"`.";
const CODEX_TABLE = '[profiles.work]\nmodel = "work-model"\n';
const OWN_PI = "Keep my own Pi instructions.\n";
const CODEX_PLAN = "# kanso-plans\n[tools.update_plan]\nenabled = true\n# /kanso-plans\n";
const oldRules = {
  claude: `<!-- kanso-todo -->\n${OLD_RULE}\n`,
  pi: `${OWN_PI}# kanso-todo\n${OLD_RULE}\n# /kanso-todo\n`,
  codex: `# kanso-todo\ndeveloper_instructions = '''\n${OLD_RULE}\n'''\n# /kanso-todo\n${CODEX_TABLE}`,
};
const CLAUDE_SETTINGS = '{\n  "model": "opus",\n  "env": {\n    "DISABLE_TELEMETRY": "1"\n  },\n  "hooks": {\n    "Stop": [\n      {\n        "env": {}\n      }\n    ]\n  }\n}';
const PI_SETTINGS = '{\n  "defaultModel": "grok",\n  "extensions": [],\n  "theme": "dark"\n}\n';

const codexPlanOn = async (text, home) => (await text(join(home, ".codex", "config.toml"))).endsWith(CODEX_PLAN);

const agentSettings = async (t, seeded = oldRules) => {
  const command = await agentTodo(t);
  const { HOME } = command;
  const files = {
    claude: join(HOME, ".claude", "rules", "kanso-todo.md"),
    pi: join(HOME, ".pi", "agent", "APPEND_SYSTEM.md"),
    codex: join(HOME, ".codex", "config.toml"),
  };
  const settings = { claude: join(HOME, ".claude", "settings.json"), pi: join(HOME, ".pi", "agent", "settings.json") };
  const piTodo = await agentFile(HOME, ["pi-1.9.0", "examples", "extensions", "todo.ts"], "export default () => {};\n");
  await agentFile(HOME, ["pi-1.9.0", "pi"], "#!/bin/sh\n");
  await chmod(join(HOME, "pi-1.9.0", "pi"), 0o755);
  command.options.env.PATH = `${join(HOME, "pi-1.9.0")}${delimiter}${process.env.PATH}`;
  const seed = (texts) => Promise.all(Object.entries(texts).map(async ([agent, text]) => {
    await mkdir(dirname(files[agent]), { recursive: true });
    await writeFile(files[agent], text);
  }));
  await seed(seeded);
  const text = async (path) => (await fileExists(path) ? readFile(path, "utf8") : null);
  const read = () => Promise.all(Object.values(files).map(text));
  return { ...command, files, settings, piTodo: await realpath(piTodo), seed, read, text };
};

test("Starting kansō removes, once, the to-do rule an older kansō wrote for Claude Code, Codex and Pi, keeps my own text, and turns on agents' plans in its place.", unixTodo, async (t) => {
  const { run, seed, read } = await agentSettings(t);
  await run("refresh");
  assert.deepEqual(await read(), [null, OWN_PI, CODEX_TABLE + CODEX_PLAN]);
  assert.equal(await run("status"), "on", "The rule that was on becomes agents' plans");

  await seed(oldRules);
  await run("refresh");
  assert.deepEqual(await read(), [oldRules.claude, oldRules.pi, oldRules.codex], "The rule is removed once, not at every start");
});

test("Starting kansō with no older rule leaves agents' plans off and every agent's settings alone.", unixTodo, async (t) => {
  const { run, read } = await agentSettings(t, { pi: OWN_PI, codex: CODEX_TABLE });
  await run("refresh");
  assert.equal(await run("status"), "off");
  assert.deepEqual(await read(), [null, OWN_PI, CODEX_TABLE]);
});

test("Turning agents' plans on adds each agent's own plan tool to its settings, and turning them off removes exactly that and the old rule.", unixTodo, async (t) => {
  const { run, read, text, settings, piTodo, HOME } = await agentSettings(t);
  await writeFile(settings.claude, CLAUDE_SETTINGS);
  assert.equal(await claudeRuleLeft(HOME), true);
  await writeFile(settings.pi, PI_SETTINGS);
  assert.equal(await run("status"), "off");
  assert.equal(await run("install"), "on");
  assert.equal(await run("status"), "on");
  const claude = JSON.parse(await text(settings.claude));
  same(claude.env, { CLAUDE_CODE_ENABLE_TODO_TOOLS: "1", DISABLE_TELEMETRY: "1" });
  same(claude.hooks, { Stop: [{ env: {} }] });
  same(JSON.parse(await text(settings.pi)).extensions, [piTodo]);
  assert.ok(await codexPlanOn(text, HOME));
  assert.equal(await run("install"), "on");

  assert.equal(await run("uninstall"), "off");
  assert.deepEqual(await Promise.all([text(settings.claude), text(settings.pi)]), [CLAUDE_SETTINGS, PI_SETTINGS]);
  assert.deepEqual(await read(), [null, OWN_PI, CODEX_TABLE]);
});

test("Turning agents' plans on adds the settings key or file each agent lacks, leaves a plan tool I turned on myself, and off restores every file.", unixTodo, async (t) => {
  const { run, text, settings, piTodo, HOME } = await agentSettings(t, {});
  const codex = join(HOME, ".codex", "config.toml");
  const mine = { claude: '{\n  "model": "opus"\n}\n', codex: '[tools.update_plan]\nenabled = false\n' };
  await agentFile(HOME, [".claude", "settings.json"], mine.claude);
  await agentFile(HOME, [".codex", "config.toml"], mine.codex);
  await mkdir(join(HOME, ".pi", "agent"), { recursive: true });
  await run("install");
  same(JSON.parse(await text(settings.claude)), { env: { CLAUDE_CODE_ENABLE_TODO_TOOLS: "1" }, model: "opus" });
  same(JSON.parse(await text(settings.pi)), { extensions: [piTodo] });
  assert.equal(await text(codex), mine.codex, "My own Codex plan setting stays as I left it");
  await run("uninstall");
  assert.deepEqual([await text(settings.claude), await text(settings.pi), await text(codex)], [mine.claude, null, mine.codex]);
});

test("Turning agents' plans on says which agent it could not change, and still changes the others.", unixTodo, async (t) => {
  const { result, text, settings, HOME, options } = await agentSettings(t, { codex: CODEX_TABLE });
  await rm(join(HOME, "pi-1.9.0"), { recursive: true });
  options.env.PATH = await restrictedPath(t, ["awk", "basename", "cat", "dirname", "grep", "head", "mkdir", "mv", "readlink", "rm", "sed", "sh", "tail"]);
  const odd = '{"env": {"A": "1"}}';
  await agentFile(HOME, [".claude", "settings.json"], odd);
  await mkdir(join(HOME, ".pi", "agent"), { recursive: true });
  const ran = await result("install");
  assert.equal(ran.code, 1);
  assert.match(ran.stderr, /add CLAUDE_CODE_ENABLE_TODO_TOOLS=1 to env in .*settings\.json yourself/);
  assert.match(ran.stderr, /Pi's todo extension was not found/);
  assert.equal(await text(settings.claude), odd);
  assert.ok(await codexPlanOn(text, HOME));
});

test("After Pi updates, starting kansō points Pi's settings at the todo extension of the new version.", unixTodo, async (t) => {
  const { run, text, settings, piTodo, HOME, options } = await agentSettings(t, {});
  await mkdir(dirname(settings.pi), { recursive: true });
  await writeFile(settings.pi, PI_SETTINGS);
  await run("install");
  await rename(join(HOME, "pi-1.9.0"), join(HOME, "pi-1.10.0"));
  const env = { PATH: `${join(HOME, "pi-1.10.0")}${delimiter}${process.env.PATH}` };
  const moved = await realpath(join(HOME, "pi-1.10.0", "examples", "extensions", "todo.ts"));
  assert.notEqual(moved, piTodo);
  const refreshed = await exec("sh", [todoScript, "refresh"], { ...options, env: { ...options.env, ...env } });
  assert.equal(refreshed.code, 0, refreshed.stderr);
  same(JSON.parse(await text(settings.pi)).extensions, [moved]);
});

test("Removing the old rule leaves text that only looks like it: Codex notes, a marker pair with no rule, Pi notes without the heading or the closing marker, and my unmarked Claude rule.", unixTodo, async (t) => {
  const mine = {
    claude: "# My Claude rule\n<!-- kanso-todo -->\nKeep this file.\n",
    pi: "# kanso-todo\n## To-do in kansō\nKeep these user notes.\n# kanso-todo\nKeep my Pi notes.\n# /kanso-todo\n",
    codex: ['notes = """', "# kanso-todo", "developer_instructions = '''", "Keep my notes.", "'''", "# /kanso-todo", '"""', '# kanso-todo', 'model = "mine"', "# /kanso-todo", ""].join("\n"),
  };
  const { run, read } = await agentSettings(t, mine);
  await run("uninstall");
  assert.deepEqual(await read(), [mine.claude, mine.pi, mine.codex]);
});

const PLAN_PID = "4242421";
const planFiles = async (t) => {
  const command = await agentTodo(t);
  const folder = await realpath(await temporary(t));
  const put = (path, text) => agentFile(command.HOME, path, text);
  const { readPlans } = await load("kanso-panel/todo-plans.js", ["readPlans"]);
  const plans = async (...args) => readPlans(await command.run("plans", ...args));
  const since = String(Math.floor(Date.now() / 1000) - 60);
  return { ...command, folder, put, plans, since };
};
const stepsOf = (plan) => plan.steps.map(({ text, state, detail }) => [text, state, detail]);

test("plans reads a Claude Code agent's task list through its terminal's process.", unixTodo, async (t) => {
  const { put, plans, folder, since } = await planFiles(t);
  const session = "11111111-2222-3333-4444-555555555555";
  await put([".claude", "sessions", `${PLAN_PID}.json`], JSON.stringify({ pid: Number(PLAN_PID), sessionId: session, cwd: folder }));
  const task = (id, subject, status, description) => put([".claude", "tasks", session, `${id}.json`], JSON.stringify({ id, subject, description, status, blocks: [] }, null, 2));
  await Promise.all([task("1", "Read the ticket", "completed", "Every link it names"), task("2", "Write the reader", "in_progress", "One script"), task("10", "Open the PR", "pending", "")]);

  const [plan, ...rest] = await plans("claude", "t42", PLAN_PID, since, folder);
  same(rest, []);
  same({ who: plan.who, engine: plan.engine, session: plan.session, folder: plan.folder }, { who: "t42", engine: "claude", session, folder });
  same(stepsOf(plan), [["Read the ticket", "done", "Every link it names"], ["Write the reader", "doing", "One script"], ["Open the PR", "next", null]]);
  same(await plans("claude", "t42", "4242422", since, folder), [], "Another process has no plan");
});

test("plans reads the newest Codex rollout of the agent's folder, from update_plan as a tool and inside a script, skips a helper's rollout, and reads only the end of a long one.", unixTodo, async (t) => {
  const { put, plans, folder, since } = await planFiles(t);
  const meta = (extra = {}) => ({ type: "session_meta", payload: { id: "a", cwd: folder, source: "cli", ...extra } });
  const call = (plan) => ({ type: "response_item", payload: { type: "function_call", name: "update_plan", arguments: JSON.stringify({ plan }) } });
  const day = [".codex", "sessions", "2026", "12", "11"];
  await put([...day, "rollout-2026-12-11T10-00-00-older.jsonl"], jsonLines(meta(), call([{ step: "Older plan", status: "pending" }])));
  await new Promise((resolve) => setTimeout(resolve, 20));
  const script = [
    "const p = await tools.update_plan({plan:[",
    '  {step:"Read the skill",status:"completed"},',
    "  {step:'Inspect the \\'core\\' file', status:'in_progress'},",
    '  {"status":"pending","step":"Report the cause"}',
    "]}); text(p);",
  ].join("\n");
  const newer = await put([...day, "rollout-2026-12-11T10-05-00-newer.jsonl"], jsonLines(meta(), call([{ step: "First draft", status: "pending" }]), codexScript(script)));
  await put([...day, "rollout-2026-12-11T10-06-00-helper.jsonl"], jsonLines(meta({ source: { subagent: { other: "guardian" } } }), call([{ step: "Helper", status: "pending" }])));
  await put([...day, "rollout-2026-12-11T10-07-00-elsewhere.jsonl"], jsonLines(meta({ cwd: `${folder}/other` }), call([{ step: "Elsewhere", status: "pending" }])));

  const [plan] = await plans("codex", "t43", "", since, folder);
  same({ session: plan.session, engine: plan.engine }, { session: "rollout-2026-12-11T10-05-00-newer", engine: "codex" });
  same(stepsOf(plan), [["Read the skill", "done", null], ["Inspect the 'core' file", "doing", null], ["Report the cause", "next", null]]);

  const filler = jsonLines({ type: "event_msg", payload: { type: "token_count", note: "x".repeat(1000) } }).repeat(2100);
  await writeFile(newer, (await readFile(newer, "utf8")) + filler);
  same(await plans("codex", "t43", "", since, folder), [], "A plan older than the last two megabytes is not read");
});

test("plans reads a Pi agent's todo list from its newest session in the agent's folder, also when Pi calls the tool from code mode.", unixTodo, async (t) => {
  const { put, plans, folder, since } = await planFiles(t);
  const todo = (todos) => ({ type: "message", message: { role: "toolResult", toolName: "todo", details: { action: "toggle", todos, nextId: todos.length + 1 } } });
  const codemode = (...calls) => ({ type: "message", message: { role: "toolResult", toolName: "codemode", details: { calls: calls.map(([args, status = "ok"], i) => ({ id: `c${i}`, name: "todo", args: JSON.stringify(args), status })) } } });
  const session = (...entries) => put([".pi", "agent", "sessions", "--work--", "2026-12-11T10-00-00-000Z_01.jsonl"], jsonLines({ type: "session", version: 3, id: "01", cwd: folder }, ...entries));
  await session(
    todo([{ id: 1, text: "Sketch", done: false }]),
    todo([{ id: 1, text: "Sketch", done: true }, { id: 2, text: "Build", done: false }]),
  );
  same(stepsOf((await plans("pi", "t44", "", since, folder))[0]), [["Sketch", "done", null], ["Build", "next", null]]);

  await session(
    codemode([{ action: "add", text: "Old" }], [{ action: "clear" }], [{ action: "add", text: "Read the folder" }], [{ action: "add", text: "Write a summary" }], [{ action: "list" }]),
    codemode([{ action: "toggle", id: 1 }], [{ action: "add", text: "Refused" }, "error"]),
  );
  same(stepsOf((await plans("pi", "t44", "", since, folder))[0]), [["Read the folder", "done", null], ["Write a summary", "next", null]]);
});

test("plans explains its usage when an agent is missing a field.", unixTodo, async (t) => {
  const { result } = await agentTodo(t);
  const ran = await result("plans", "claude", "t42");
  assert.equal(ran.code, 1);
  assert.match(ran.stderr, /usage: kanso-todo plans/);
});
