import assert from "node:assert/strict";
import test from "node:test";
import {
  arg, chain, databaseTimer, drawingHost, failure, find, KIT_NIGHT, load, one, same, success, texts, timedContext,
} from "./helpers.mjs";
import { temporaryKdb } from "./mod-fixtures.mjs";

const space = { id: "work", active: true };
const terminal = "term-1";
const home = "/home/snippets";
const clean = { name: "Clean up", body: "git status --short" };
const check = { name: "Check the work", body: "git diff --stat" };
const inspect = { name: "Read the log", body: "git log -1" };
const review = { name: "Review the work", body: "Review the diff.\nSummarize the findings." };
const saved = ({ name, body }, id, options = {}) => ({
  id, name, body, kind: "command", place: "current", folder: "", ...options,
});

const textState = ({ value }) => {
  const field = { value, events: new Map() };
  return {
    value: () => field.value,
    on: (event, handler) => field.events.set(event, handler),
    set_auto_grow() {},
    type(next, cx) {
      field.value = next;
      field.events.get("change")(null, cx);
    },
  };
};

const textEditor = { new: (state) => chain("snippet-input").state(state) };

const drawSnippets = async (db, host = {}, context = {}) => {
  const { Snippets } = await load("kanso-panel/snippets.js", ["Snippets"], {
    ...drawingHost(),
    Input: textEditor, Textarea: textEditor,
    InputState: { new: textState }, TextareaState: { new: textState },
    theme: () => KIT_NIGHT, spaces: () => [space], home: () => home,
    window: () => ({ platform: "linux" }),
    ...host,
  });
  const scheduled = [];
  const { cx, drain } = timedContext(scheduled, { stop_propagation() {}, ...context });
  const view = new Snippets(db);
  view.init(cx);
  scheduled.shift()[1](cx);
  await drain();
  const page = () => view.render();
  const control = (id) => {
    const node = find(page(), (el) => (el.tag === id || arg(el, "id") === id));
    assert.ok(node, id);
    return node;
  };
  const input = (name) => {
    const editor = find(control("snippet-" + name), (el) => el.tag === "snippet-input");
    assert.ok(editor, name);
    return one(editor, "state");
  };
  return {
    words: () => texts(page()),
    click: (id) => one(control(id), "on_click")(null, cx),
    hover: (id) => one(control(id), "on_hover")(true, cx),
    type: (name, value) => input(name).type(value, cx),
    value: (name) => input(name).value(),
    drain,
  };
};

const emptyPanel = async (t) => {
  const kdb = await temporaryKdb(t);
  return { ...kdb, panel: await drawSnippets(kdb.db) };
};

const createSnippet = async (panel, { name, body }) => {
  panel.click("snippet-new");
  for (const [field, value] of Object.entries({ name, body })) panel.type(field, value);
  panel.click("snippet-save");
  await panel.drain();
};

const startSnippet = async (panel, id) => {
  panel.click("snippet-" + id + "-action");
  await panel.drain();
};

const snippetNames = (panel, ...entries) => panel.words().filter((word) => entries.some(({ name }) => word === name));

test("I can create a snippet, edit its name and command, and see my changes after reopening Snippets.", async (t) => {
  const { db, Kdb, panel } = await emptyPanel(t);
  await createSnippet(panel, clean);
  assert.deepEqual(snippetNames(panel, clean, check), [clean.name]);

  const [{ id }] = await db.snippets();
  panel.click("snippet-" + id);
  assert.equal(panel.value("body"), clean.body);
  panel.type("name", check.name);
  panel.type("body", check.body);
  panel.click("snippet-save");
  await panel.drain();

  const reopened = await drawSnippets(new Kdb(databaseTimer));
  assert.deepEqual(snippetNames(reopened, clean, check), [check.name]);
  reopened.click("snippet-" + id);
  assert.equal(reopened.value("body"), check.body);
});

test("I can delete a snippet and Undo puts it back in the same place, even after reopening Snippets.", async (t) => {
  const { db, Kdb, panel } = await emptyPanel(t);
  for (const entry of [clean, check, inspect]) await createSnippet(panel, entry);
  const expected = [clean.name, check.name, inspect.name];
  const names = (view) => snippetNames(view, clean, check, inspect);
  assert.deepEqual(names(panel), expected);

  const middle = (await db.snippets()).find((entry) => entry.name === check.name);
  const row = "snippet-" + middle.id;
  panel.hover(row);
  panel.click(row + "-tool-1");
  await panel.drain();
  assert.deepEqual(names(panel), [clean.name, inspect.name]);
  same((await db.snippets()).map(({ name }) => name), [clean.name, inspect.name]);

  panel.click("snippet-removed-undo");
  await panel.drain();
  assert.deepEqual(names(panel), expected);
  assert.deepEqual(names(await drawSnippets(new Kdb(databaseTimer))), expected);
});

test("A snippet I could not delete comes back and says so.", async (t) => {
  const { db } = await temporaryKdb(t);
  await db.saveSnippet(saved(clean, "kept"));
  t.mock.method(db, "deleteSnippet", async () => { throw new Error("database is locked"); });
  const panel = await drawSnippets(db);
  panel.hover("snippet-kept");
  panel.click("snippet-kept-tool-1");
  assert.deepEqual(snippetNames(panel, clean), [], "It leaves the list at once");
  await panel.drain();
  assert.deepEqual(snippetNames(panel, clean), [clean.name]);
  assert.ok(panel.words().includes("Could not delete Clean up"));
});

test("A folder I write without a slash is read from my home.", async () => {
  const { folderAt } = await load("kanso-panel/snippets-model.js", ["folderAt"]);
  const folders = { "Projects/app": `${home}/Projects/app`, "~/app": `${home}/app`, "~": home, "/srv/app": "/srv/app", "./app": `${home}/app`, ".config": `${home}/.config` };
  for (const [typed, there] of Object.entries(folders)) assert.equal(folderAt(typed, home), there);
});

test("I can run a command in the focused terminal, but not while an agent is in it.", async (t) => {
  const { db } = await temporaryKdb(t);
  await db.saveSnippet(saved(clean, "current"));
  const hc = t.mock.fn(async () => success(""));
  const active = { address: terminal, program: { shell: "zsh" } };
  const panel = await drawSnippets(db, { hc, focused: () => ({ terminal }), terminals: () => [active] });
  await startSnippet(panel, "current");
  same(hc.mock.calls.map(({ arguments: args }) => args), [[["send", terminal, "--", clean.body]]]);

  active.program = { agent: "claude" };
  await startSnippet(panel, "current");
  assert.equal(hc.mock.callCount(), 1);
  assert.match(panel.words().join(" "), /An agent is in the focused terminal/);
});

test("I can run a command in a new tab, and a missing folder opens nothing and tells me why.", async (t) => {
  const { db } = await temporaryKdb(t);
  const folder = home + "/work tree";
  const missing = home + "/missing";
  await db.saveSnippet(saved(check, "new", { place: "new", folder }));
  await db.saveSnippet(saved(inspect, "missing", { place: "new", folder: missing }));
  const opened = [];
  const panel = await drawSnippets(db, {
    run: (...args) => opened.push(args),
    exec: async (program, args) => {
      assert.equal(program, "test");
      assert.equal(args[0], "-d");
      return args[1] === folder ? success("") : failure("Missing folder");
    },
  });
  await startSnippet(panel, "new");
  assert.equal(opened.length, 1);
  const [[action, { argv, ...target }]] = opened;
  assert.equal(action, "tab.new");
  same(target, { name: check.name, space: space.id, folder });
  assert.equal(argv.at(-1), check.body);
  await startSnippet(panel, "missing");
  assert.equal(opened.length, 1);
  assert.ok(panel.words().includes(missing + " is not a folder on this computer"));
});

test("I can choose Copilot and a folder for a saved prompt and run it in a new tab in prompt mode.", async (t) => {
  const { db } = await temporaryKdb(t);
  const agents = [
    { key: "claude", name: "Claude Code", installed: true, run: ["claude"] },
    { key: "copilot", name: "Copilot", installed: true, run: ["copilot", "-i"] },
  ];
  const tabs = [];
  const localHome = "C:\\Users\\snippets";
  const location = "~\\project";
  const folder = localHome + "\\project";
  const drawn = await drawSnippets(db, {
    knownAgents: async () => agents, home: () => localHome, window: () => ({ platform: "windows" }),
    run: (...args) => tabs.push(args), exec: async () => success(""),
  });
  drawn.click("snippet-new");
  drawn.click("snippet-kind-prompt");
  await drawn.drain();
  drawn.click("snippet-agent-copilot");
  for (const [field, value] of Object.entries({ ...review, folder: location })) drawn.type(field, value);
  drawn.click("snippet-save");
  await drawn.drain();

  const [stored] = await db.snippets();
  await startSnippet(drawn, stored.id);
  same(tabs, [["tab.new", { name: review.name, space: space.id, folder, argv: ["copilot", "-p"], task: review.body }]]);
});

test("I can copy a saved snippet with its line breaks intact.", async (t) => {
  const { db } = await temporaryKdb(t);
  await db.saveSnippet(saved(review, "copy", { kind: "prompt", agent: "claude", place: "new" }));
  const copied = [];
  const panel = await drawSnippets(db, {}, { write_to_clipboard: (body) => copied.push(body) });
  panel.hover("snippet-copy");
  panel.click("snippet-copy-tool-0");
  assert.deepEqual(copied, [review.body]);
});

test("I can open folders and run commands using the Windows and POSIX forms.", async () => {
  const { snippetApi } = await load("kanso-panel/platform-snippets.js", ["snippetApi"]);
  const path = "C:\\Sam's files\\work";
  const command = "echo 'two words'\necho done";
  const probes = [];
  const run = async (...call) => { probes.push(call); return success(""); };
  const windows = snippetApi("windows", run);
  const posix = snippetApi("linux", run);
  assert.equal(await windows.folderThere(path), true);
  assert.equal(await posix.folderThere("/tmp/two words"), true);
  const [[program, flags], actualPosix] = probes;
  assert.equal(program, "pwsh");
  same(flags.slice(0, 3), ["-NoProfile", "-NonInteractive", "-Command"]);
  assert.ok(flags[3].includes("Test-Path -LiteralPath 'C:\\Sam''s files\\work' -PathType Container"));
  same(actualPosix, ["test", ["-d", "/tmp/two words"]]);
  same(windows.shell(command), ["powershell", "-NoExit", "-Command", command]);
  const [launcher, option, script, arg0, argument] = posix.shell(command);
  same([launcher, option, arg0, argument], ["sh", "-c", "sh", command]);
  assert.ok(script.includes('"$1"'), "The command is passed as an argument, not pasted into the launcher");
});
