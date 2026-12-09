import test from "node:test";
import assert from "node:assert/strict";
import { KIT_NIGHT, arg, drawingHost, inlineCx, load, nodes, repoText, same, texts } from "./helpers.mjs";

const program = (name, agent = true) => ({ key: name, name, icon: null, tint: false, agent, shell: !agent });
const pane = (id, terminal, tab, extra = {}) => ({ pane: id, terminal, tab, title: "", name: null, program: program("Claude Code"), status: "idle", focused: false, ...extra });
const tab = (id, name, extra = {}) => ({ id, name, active: false, status: "idle", ...extra });
const PLACE = {
  spaces: [
    { id: "s1", name: "kanso", machine: null, active: true, status: "working", tabs: [tab("t1", "1", { active: true, status: "working" })] },
    { id: "desk/s2", name: "site", machine: "desk", active: false, status: "idle", tabs: [tab("desk/t2", "1"), tab("desk/t3", "2")] },
  ],
  panes: [
    pane("p1", "a1", "t1", { status: "working", focused: true }),
    pane("p2", "a2", "t1"),
    pane("p3", "a3", "t1", { program: program("zsh", false), status: null }),
    pane("desk/p4", "desk/a4", "desk/t2"),
    pane("desk/p5", "desk/a5", "desk/t3"),
  ],
  helpers: [{ address: "h1", parent: "a1", name: "reviewer", state: "live", status: "error", program: program("Claude Code") }],
  shown: { a1: "api", a2: "web", a3: "server", "desk/a4": "landing", "desk/a5": "docs", h1: "Claude Code" },
};

const field = () => {
  const state = { value: "", on: {} };
  return { state, on: (event, handler) => { state.on[event] = handler; }, value: () => state.value, focus() {}, set_value() {}, set_selected_range() {}, release() {} };
};

const goTo = async () => {
  const ran = [];
  const fields = [];
  const scrolled = [];
  const { GoTo, tokens } = await load("kanso-goto/main.js", ["GoTo", "tokens"], {
    ...drawingHost(),
    ScrollHandle: { new: () => ({ scroll_to_item: (at) => { scrolled.push(at); } }) },
    InputState: { new: () => { const made = field(); fields.push(made); return made; } },
    spaces: () => PLACE.spaces,
    panes: () => PLACE.panes,
    terminals: () => [...PLACE.panes.map((p) => ({ address: p.terminal, state: "live" })), ...PLACE.helpers].map((k) => ({ ...k, labels: { "kanso.shown": PLACE.shown[k.address] } })),
    hc: async () => ({ code: 0, stdout: JSON.stringify({ machines: [{ name: "desk", state: "connected" }] }) }),
    theme: () => KIT_NIGHT,
    props: () => ({ overlay: "go-to" }),
    closeOverlay() {},
    run: (command, args) => { ran.push([command, args ?? null]); },
  });
  const view = new GoTo();
  const cx = inlineCx();
  view.init({}, cx);
  const typed = (text) => { fields[0].state.value = text; fields[0].state.on.change({}, cx); };
  const names = () => nodes(view.render()).map((el) => arg(el, "accessibility_label")).filter(Boolean);
  const key = (name) => arg(view.render(), "on_key_down")({ key: name, modifiers: {} }, cx);
  return { view, cx, ran, scrolled, typed, key, names, enter: () => fields[0].state.on.submit({}, cx), tokens };
};

test("Go to lists each agent and terminal by the name the sidebar shows, under its project, not by its tab's name", async () => {
  const { names } = await goTo();
  const listed = names();
  for (const name of ["api", "web", "server", "landing", "docs"]) assert.ok(listed.includes(name), `${name} is not listed: ${listed.join(", ")}`);
  assert.ok(!listed.includes("1"), "a row is named by its tab");
});

test("Typing an agent's sidebar name finds it, and Enter focuses its pane", async () => {
  const { typed, names, enter, ran } = await goTo();
  typed("web");
  assert.ok(names().includes("web"));
  assert.ok(!names().includes("api"));
  enter();
  same(ran, [["pane.focus", { pane: "p2" }]]);
});

test("Projects, tabs and agents on another computer are found by name and opened", async () => {
  const { typed, names, enter, ran } = await goTo();
  typed("site");
  assert.ok(names().includes("landing") && names().includes("docs"));
  typed("docs");
  enter();
  same(ran, [["pane.focus", { pane: "desk/p5" }]]);
});

test("A helper is its own row under the agent that started it, by its sidebar name, and Enter opens it as the sidebar does", async () => {
  const { view, typed, names, enter, ran } = await goTo();
  const listed = names();
  assert.equal(listed.indexOf("reviewer"), listed.indexOf("api") + 1, listed.join(", "));
  assert.ok(!texts(view.render()).some((text) => text.startsWith("+")), "the helper is also counted as a hint");
  typed("reviewer");
  const found = names();
  assert.equal(found.indexOf("reviewer"), found.indexOf("api") + 1, `a found helper is listed without its agent: ${found.join(", ")}`);
  enter();
  same(ran, [["terminal.peek", { terminal: "h1" }]]);
});

test("A project is a row of its own: Enter or a click on it goes to its space", async () => {
  const { view, cx, typed, enter, ran } = await goTo();
  typed("kanso");
  enter();
  typed("");
  const row = nodes(view.render()).find((el) => arg(el, "accessibility_label") === "site");
  assert.ok(row, "the project on another computer is not a row");
  arg(row, "on_click")({}, cx);
  same(ran, [["space.select", { id: "s1" }], ["space.select", { id: "desk/s2" }]]);
});

test("Agents and terminals sit one step in under their project, and a helper one step deeper under its agent", async () => {
  const { view } = await goTo();
  const step = (name) => arg(nodes(view.render()).find((el) => arg(el, "accessibility_label") === name), "pl");
  const [project, agent, terminal, helper] = ["kanso", "api", "server", "reviewer"].map(step);
  assert.ok(project < agent, `the agent is not in from its project: ${project}, ${agent}`);
  assert.equal(terminal, agent);
  assert.ok(agent < helper, `the helper is not in from its agent: ${agent}, ${helper}`);
});

test("Go to moves the list only when the person moves the selection or the search, never on a refresh they did not cause", async () => {
  const { view, scrolled, typed, key } = await goTo();
  view.render();
  const opened = scrolled.length;
  assert.equal(opened, 1, "opening does not show the row Go to starts on");
  view.render();
  PLACE.panes[1].status = "working";
  try { view.render(); } finally { PLACE.panes[1].status = "idle"; }
  assert.equal(scrolled.length, opened, "a refresh moved the list back to the selection");
  key("down");
  assert.equal(scrolled.length, opened + 1, "the arrow did not show the row it moved to");
  typed("web");
  assert.equal(scrolled.length, opened + 2, "a new search did not show its first row");
});

test("Go to opens on the key Herdr's own Go to uses on macOS, Windows and Linux", () => {
  const herdr = { mac: JSON.parse(repoText("tests/herdr-keys.macos.json")).global, other: JSON.parse(repoText("tests/herdr-keys.json")).global };
  const chord = (keys) => Object.keys(keys).find((key) => keys[key] === "mod.open:picker");
  const ours = (file) => JSON.parse(repoText(file))["layout:kanso"];
  assert.equal(ours("kanso/keys.json")[chord(herdr.mac)], "mod.open:kanso-goto");
  assert.equal(ours("kanso/keys.windows.json")[chord(herdr.other)], "mod.open:kanso-goto");
  assert.equal(ours("kanso/keys.linux.json")[chord(herdr.other)], "mod.open:kanso-goto");
});
