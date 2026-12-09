import test from "node:test";
import assert from "node:assert/strict";
import { load, themed, KIT_NIGHT, drawingHost, gpuiHost } from "./helpers.mjs";

const rowTip = (el) => el.calls.filter((call) => call[0] === "tooltip").map((call) => call[1]);

test("A session's recap is its kanso.recap label, and there is none without the label or with Where each session stands hidden", async () => {
  const { recapOf } = await load("kanso-spaces/recap.js", ["recapOf"], gpuiHost());
  const { shown } = await load("kanso-spaces/pieces.js", ["shown"], gpuiHost());
  const labels = { "kanso.recap": "  Sent to the lead; waiting for review.  " };
  assert.equal(recapOf(labels, shown("sidebar.recap", true, {})), "Sent to the lead; waiting for review.", "on by default");
  assert.equal(recapOf({}, shown("sidebar.recap", true, {})), null);
  assert.equal(recapOf({ "kanso.recap": " " }, true), null);
  assert.equal(recapOf(labels, shown("sidebar.recap", true, { "sidebar.recap": "hide" })), null);
});

test("Hovering a session row shows its recap as the row's tooltip, and a row without a recap has none", async () => {
  const host = drawingHost();
  const { agentSession, c } = themed({ ...await load("kanso-spaces/agents.js", ["agentSession"], host), ...await load("kanso-spaces/ui.js", ["tokens"], host) }, KIT_NIGHT);
  const atlas = { address: "light/t1", pane: "p1", status: "done" };
  const recap = "Sent to the lead; waiting for review.";
  assert.deepEqual(rowTip(agentSession(atlas, 1, c, null, { label: "Atlas", recap })), [recap]);
  assert.deepEqual(rowTip(agentSession(atlas, 1, c, null, { label: "Atlas" })), []);
});
