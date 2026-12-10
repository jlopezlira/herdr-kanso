import test from "node:test";
import assert from "node:assert/strict";
import { load, themed, KIT_NIGHT, drawingHost, gpuiHost, tipsOf } from "./helpers.mjs";

const RECAP = "Review complete; waiting for the lead.";
const SPACE = { id: "sp1", name: "Project", tabs: [{ id: "tb1" }] };
const rowTip = (el) => el.calls.filter((call) => call[0] === "tooltip").map((call) => call[1]);

const sidebar = async () => {
  const host = { ...drawingHost(), theme: () => KIT_NIGHT, spaces: () => [SPACE] };
  const kit = themed({
    ...await load("kanso-spaces/agents.js", ["nest", "agentSession"], host),
    ...await load("kanso-spaces/ui.js", ["tokens"], host),
  }, KIT_NIGHT);
  const { Spaces } = await load("kanso-spaces/main.js", ["Spaces"], host);
  const { sleepingNow } = await load("kanso-spaces/roster.js", ["sleepingNow"], host);
  const { waitingQueue } = await load("kanso-spaces/needs-you.js", ["waitingQueue"], host);
  const view = (terms, showRecap = true) => Object.assign(new Spaces(), {
    showRecap, tasks: {}, termBy: new Map(terms.map((k) => [k.address, k])),
    navRow: (_a, row) => row, rowFor: () => ({ menu() {} }), navMark: () => false,
  });
  return { ...kit, view, sleepingNow, waitingQueue };
};

test("A session's recap is its kanso.recap label, and there is none without the label or with Where each session stands hidden", async () => {
  const { recapOf } = await load("kanso-spaces/recap.js", ["recapOf"], gpuiHost());
  const { shown } = await load("kanso-spaces/pieces.js", ["shown"], gpuiHost());
  const labels = { "kanso.recap": `  ${RECAP}  ` };
  assert.equal(recapOf(labels, shown("sidebar.recap", true, {})), RECAP, "on by default");
  assert.equal(recapOf({}, shown("sidebar.recap", true, {})), null);
  assert.equal(recapOf({ "kanso.recap": " " }, true), null);
  assert.equal(recapOf(labels, shown("sidebar.recap", true, { "sidebar.recap": "hide" })), null);
});

test("Hovering a session row shows its recap as the row's tooltip, and a row without a recap has none", async () => {
  const { agentSession, view, c } = await sidebar();
  const atlas = { address: "light/t1", pane: "p1", status: "done", labels: {} };
  const more = (terms) => view(terms).extras(atlas, { now: 0 });
  assert.deepEqual(rowTip(agentSession(atlas, 1, c, null, more([{ address: "light/t1", labels: { "kanso.recap": RECAP } }]))), [RECAP]);
  assert.deepEqual(rowTip(agentSession(atlas, 1, c, null, more([{ address: "light/t1", labels: {} }]))), []);
});

test("A sub-agent nested under its parent shows its own terminal's recap, and none with the piece hidden", async () => {
  const { nest, agentSession, view, c } = await sidebar();
  const child = { address: "t2", parent: "t1", state: "live", status: "idle", labels: { "kanso.recap": RECAP } };
  const { a } = nest([{ address: "t1", status: "working" }], [child]).find((e) => e.a.address === child.address);
  const drawn = (on) => agentSession(a, 1, c, null, view([child], on).extras(a, { now: 0 }));
  assert.deepEqual(rowTip(drawn(true)), [RECAP]);
  assert.deepEqual(rowTip(drawn(false)), []);
});

test("A sleeping session shows the recap its terminal still holds, and none with the piece hidden", async () => {
  const { sleepingNow, view } = await sidebar();
  const terminal = { address: "t3", state: "live", program: { shell: true }, labels: { "kanso.resume": "00000000-0000-4000-8000-000000000001", "kanso.recap": RECAP } };
  const [row] = sleepingNow([SPACE], [{ pane: "p1", terminal: "t3", tab: "tb1" }], [terminal]).rows;
  assert.equal(row.address, "zz:t3");
  assert.ok(tipsOf(view([terminal]).asleepLine(row, KIT_NIGHT)).includes(RECAP));
  assert.equal(tipsOf(view([terminal], false).asleepLine(row, KIT_NIGHT)).includes(RECAP), false);
});

test("A session waiting in Needs you shows its recap", async () => {
  const { waitingQueue, view } = await sidebar();
  const terminal = { address: "t5", state: "live", labels: { "kanso.recap": RECAP } };
  const rows = waitingQueue([{ address: "t5", pane: "p5", status: "blocked", name: "Atlas" }], [terminal]);
  assert.ok(tipsOf(view([terminal]).needsList(KIT_NIGHT, { state: "ready", rows }, 0)).includes(RECAP));
});
