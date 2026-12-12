import test from "node:test";
import assert from "node:assert/strict";
import { arg, find, texts, storeShared } from "./helpers.mjs";
import { loadSleep } from "./mod-fixtures.mjs";

const reads = [{ terminal: "t1", name: "Vega", app: "codex", running: true, resume: "session" }];
async function dialog(state, scope, rows = reads) {
  const closed = [], store = {};
  const { Sleep } = await loadSleep({
    props: () => ({ overlay: "sleep-overlay" }), closeOverlay: (id) => closed.push(id),
    ...storeShared(store),
  });
  const view = Object.assign(new Sleep(), { handle: {}, order: { scope, wake: state === "wake" }, state,
    reads: rows, space: { name: "Orchard", folder: "" } });
  const key = (key) => arg(view.render(), "on_key_down")({ key, modifiers: {} }, { stop_propagation() {}, notify() {} });
  const secondary = () => find(view.render(), (node) => node.tag === "kanso-sleep-secondary");
  return { view, closed, store, key, secondary, shown: () => texts(view.render()).join(" ") };
}

test("Every scope asks for consent, Escape cancels and Enter queues just once", async () => {
  for (const scope of ["agent", "tab", "project"]) {
    const ask = await dialog("review", scope);
    assert.match(ask.shown(), /Cancel Sleep/);
    ask.key("escape");
    assert.deepEqual(ask.closed, ["sleep-overlay"]);
    assert.deepEqual(ask.store, {});
    const go = await dialog("review", scope);
    go.key("enter");
    const job = go.view.pending;
    assert.ok(job);
    go.key("enter");
    assert.equal(go.view.pending, job);
    assert.match(go.shown(), /You can close this window/);
    assert.equal(arg(go.secondary(), "accessibility_label"), "Close");
    arg(go.secondary(), "on_click")({}, { stop_propagation() {} });
    assert.deepEqual(go.closed, ["sleep-overlay"]);
    assert.equal(go.store["kanso.sleep.request"].id, job);
  }
});

test("Wake names running and stopped agents, progress, a partial retry, offline recovery and an ended pane", async () => {
  const rows = [...reads, { terminal: "studio/t2", name: "Lyra", app: "pi" }];
  const d = await dialog("wake", "project", rows);
  assert.match(d.shown(), /Wake Orchard.*Asleep.*Still running.*without restarting them.*Cancel Wake/);
  d.key("enter");
  assert.match(d.shown(), /Waking Orchard.*Close/);
  const set = (state, more = {}) => Object.assign(d.view, { state, ...more });
  set("offline", { machine: "Studio" });
  assert.match(d.shown(), /Studio is offline.*Try again/);
  set("partial", { reads: [{ ...reads[0], outcome: "failed" }, { ...rows[1], outcome: "running" }] });
  assert.match(d.shown(), /One conversation is still asleep.*Already running.*Retry Vega/);
  set("ended", { reads: [{ ...rows[1], ended: true }] });
  assert.match(d.shown(), /Lyra has stopped.*can’t restore.*Show pane/);
  set("saved", { reads: rows });
  assert.match(d.shown(), /Orchard put away.*Close Wake/);
  set("changed");
  assert.match(d.shown(), /The session changed.*Review again/);
  set("empty");
  assert.match(d.shown(), /no longer asleep/);
});
