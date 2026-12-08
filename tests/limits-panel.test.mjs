import assert from "node:assert/strict";
import { chmod, writeFile } from "node:fs/promises";
import { delimiter, dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { drawingHost, exec, failure, find, KIT_NIGHT, load, press, same, success, temporary, texts, timedContext } from "./helpers.mjs";

const { PLANS, SIGNED_OUT, FRESH_MS, isDue, keepWindows, roomOf } = await load("kanso-limits/plans.js", ["PLANS", "SIGNED_OUT", "FRESH_MS", "isDue", "keepWindows", "roomOf"]);
const reader = fileURLToPath(new URL("../kanso/mods/kanso-limits/read.mjs", import.meta.url));

const RESET = "2030-03-07T18:00:00.000Z";
const until = Date.parse(RESET);
const noWindows = (trouble) => ({ plan: "", windows: [], credits: null, trouble });
const claudeSays = (response) => ({ type: "control_response", response: { subtype: "success", request_id: "kanso-limits", response } });
const codexSays = (said) => ({ id: "kanso-limits", ...said });
const claudeMax = claudeSays({ subscription_type: "max", rate_limits: {
  five_hour: { utilization: 42, resets_at: RESET }, seven_day: { utilization: 91, resets_at: RESET },
  model_scoped: [{ display_name: "Opus", utilization: 7, resets_at: RESET }],
} });
const bucket = { limitId: "codex", limitName: null, planType: "plus", primary: { usedPercent: 12, windowDurationMins: 300, resetsAt: until / 1000 }, secondary: { usedPercent: 100, windowDurationMins: 10080, resetsAt: until / 1000 } };
const codexPlus = codexSays({ result: { rateLimits: bucket, rateLimitsByLimitId: { codex: bucket } } });
const codexWindows = [{ name: "5 hours", used: 12, until, oneModel: false }, { name: "Week", used: 100, until, oneModel: false }];

test("Claude Code's answer shows the 5-hour, weekly and one-model limits, each with its use and reset", () => {
  same(PLANS.claude.reply(claudeMax), { plan: "Max", trouble: null, credits: null, windows: [{ name: "5 hours", used: 42, until, oneModel: false }, { name: "Week", used: 91, until, oneModel: false }, { name: "Opus week", used: 7, until, oneModel: true }] });
});

test("A Claude plan without a 5-hour limit shows only the limits it has", () => {
  const { windows } = PLANS.claude.reply(claudeSays({ subscription_type: "max", rate_limits: { five_hour: null, seven_day: { utilization: 0, resets_at: null } } }));
  same(windows, [{ name: "Week", used: 0, until: null, oneModel: false }]);
});

test("Codex's answer shows each limit once, named by how long it lasts", () => {
  same(PLANS.codex.reply(codexPlus), { plan: "Plus", trouble: null, credits: null, windows: codexWindows });
  const spark = { ...bucket, limitId: "spark", limitName: "Spark", secondary: null };
  const { windows } = PLANS.codex.reply(codexSays({ result: { rateLimits: bucket, rateLimitsByLimitId: { spark, codex: bucket } } }));
  same(windows, [...codexWindows, { name: "Spark 5 hours", used: 12, until, oneModel: true }]);
});

test("Codex's credits are read while there are any left", () => {
  const credited = (credits) => PLANS.codex.reply(codexSays({ result: { rateLimits: { ...bucket, credits } } })).credits;
  assert.equal(credited({ hasCredits: true, unlimited: false, balance: "18134.73" }), "18134 left");
  assert.equal(credited({ hasCredits: true, unlimited: true, balance: null }), "Unlimited");
  for (const none of [null, { hasCredits: false, unlimited: false, balance: "0" }, { hasCredits: true, unlimited: false, balance: "0.4" }, { hasCredits: true, unlimited: false, balance: null }]) assert.equal(credited(none), null);
});

test("A Codex plan with only credits or a spend limit shows them, and a limit without a name shows its id", () => {
  const says = (result) => PLANS.codex.reply(codexSays({ result })), bare = { ...bucket, primary: null, secondary: null };
  same(says({ rateLimits: { ...bare, individualLimit: { limit: "100", used: "42", resetsAt: until / 1000 } } }).windows, [{ name: "Spend limit", used: 42, until, oneModel: false }]);
  same(says({ rateLimits: { ...bare, credits: { hasCredits: true, balance: "2.5" } } }), { plan: "Plus", windows: [], credits: "2 left", trouble: null });
  const spark = { ...bucket, limitId: "spark", secondary: null };
  same(says({ rateLimitsByLimitId: { codex: bucket, spark } }).windows.at(-1), { name: "spark 5 hours", used: 12, until, oneModel: true });
});

test("One model's used-up limit does not use up the plan, as other models still work", () => {
  const { windows: claude } = PLANS.claude.reply(claudeSays({ subscription_type: "max", rate_limits: { seven_day: { utilization: 30, resets_at: RESET }, model_scoped: [{ display_name: "Opus", utilization: 100, resets_at: RESET }] } }));
  const general = { ...bucket, secondary: null }, spark = { ...general, limitId: "spark", primary: { ...bucket.primary, usedPercent: 100 } };
  const { windows: codex } = PLANS.codex.reply(codexSays({ result: { rateLimitsByLimitId: { codex: general, spark } } }));
  same(roomOf([{ windows: claude }, { windows: codex }]), { of: 2, room: 2 });
});

test("A read that fails for every plan keeps the rows and drops the room left, which is no longer known", async () => {
  const state = { "kanso.limits": { "": { at: 0, plans: [{ key: "codex", name: "Codex", ...okPlan }] } } };
  const { words } = await openLimits({ answer: failure("Reader gone"), agents: [AGENTS[0]], state });
  const shown = words();
  assert.ok(shown.includes("Could not read your limits"));
  assert.ok(shown.includes("12% used"));
  assert.equal(shown.includes("With room left"), false);
});

test("A plan whose last read failed is not counted as having room", () => {
  same(roomOf([{ windows: [{ used: 10 }], trouble: "offline" }, { windows: [{ used: 10 }], trouble: null }]), { of: 1, room: 1 });
});

test("A plan with a used-up limit still has room while it has credits, and shows them", async () => {
  const paid = { ...okPlan, credits: "18134 left" };
  same(roomOf([paid]), { of: 1, room: 1 });
  same(keepWindows([{ key: "codex", ...noWindows("offline") }], [{ key: "codex", ...paid }])[0].credits, "18134 left");
  const { words } = await openLimits({ answer: success(JSON.stringify({ codex: paid })), agents: [AGENTS[0]] });
  const shown = words();
  for (const word of ["1", "of 1 plan", "100% used", "Credits", "18134 left"]) assert.ok(shown.includes(word), word);
});

test("An agent not signed in says so, and one that refuses gives its reason", () => {
  same(PLANS.claude.reply(claudeSays({ subscription_type: null, rate_limits_available: false, rate_limits: null })), noWindows(SIGNED_OUT));
  same(PLANS.codex.reply(codexSays({ error: { message: "codex account authentication required to read rate limits" } })), noWindows(SIGNED_OUT));
  same(PLANS.claude.reply({ type: "control_response", response: { subtype: "error", request_id: "kanso-limits", error: "Unknown request" } }), noWindows("Unknown request"));
  same(PLANS.codex.reply(codexSays({ error: { message: "offline" } })), noWindows("offline"));
  same(PLANS.claude.reply(claudeSays({ subscription_type: "max", rate_limits: null })), noWindows("It gave no limits."));
  for (const { reply } of Object.values(PLANS)) for (const other of [null, {}, { id: "start", result: {} }, { type: "system" }]) assert.equal(reply(other), null);
});

test("Limits are read again after five minutes, once one resets, and while an agent is not signed in", () => {
  const kept = (plan, at = 1000) => ({ at, plans: [{ windows: [], trouble: null, ...plan }] });
  assert.equal(isDue(null, 1000), true);
  assert.equal(isDue(kept({}), 1000 + FRESH_MS - 1), false);
  assert.equal(isDue(kept({}), 1000 + FRESH_MS), true);
  assert.equal(isDue(kept({ windows: [{ used: 5, until: 2000 }] }), 1999), false);
  assert.equal(isDue(kept({ windows: [{ used: 5, until: 2000 }] }), 2000), true);
  assert.equal(isDue(kept({ trouble: SIGNED_OUT }), 1001), true);
});

test("A read that fails keeps the limits read before it, and signing out drops them", () => {
  const before = [{ key: "codex", plan: "Plus", windows: codexWindows, credits: null, trouble: null }];
  same(keepWindows([{ key: "codex", ...noWindows("offline") }], before), [{ ...before[0], trouble: "offline" }]);
  same(keepWindows([{ key: "codex", ...noWindows(SIGNED_OUT) }], before), [{ key: "codex", ...noWindows(SIGNED_OUT) }]);
});

test("A plan has room left only while none of its general limits is used up", () => {
  same(roomOf([{ windows: codexWindows }, { windows: [{ used: 99.9 }] }, { windows: [] }]), { of: 2, room: 1 });
});

test("The reader asks each agent itself and says which one did not answer", { skip: process.platform === "win32" && "The stand-in agents are shell scripts" }, async (t) => {
  const bin = await temporary(t);
  const standIn = async (name, body) => {
    await writeFile(join(bin, name), `#!/bin/sh\n${body}\n`);
    await chmod(join(bin, name), 0o755);
  };
  await standIn("claude", "exit 3");
  await standIn("codex", `while read -r line; do case "$line" in *rateLimits*) echo noise; echo '${JSON.stringify(codexPlus)}';; esac; done`);
  const env = { ...process.env, PATH: [bin, dirname(process.execPath), process.env.PATH].join(delimiter) };
  const { code, stdout, stderr } = await exec(process.execPath, [reader, "claude", "codex", "unknown"], { env });
  assert.equal(code, 0, stderr);
  same(JSON.parse(stdout), { claude: noWindows("It closed without an answer."), codex: { plan: "Plus", windows: codexWindows, credits: null, trouble: null } });
});

const agent = (key, name, installed = true) => ({ key, name, installed });
const AGENTS = [agent("codex", "Codex"), agent("claude", "Claude Code"), agent("pi", "Pi")];
const okPlan = { plan: "Plus", windows: codexWindows, trouble: null };
const space = { id: "work", active: true, machine: null };

async function openLimits({ answer, agents = AGENTS, spaces = [space], active = true, state = {}, reply = () => answer }) {
  const asked = [], ran = [], timers = [];
  const { Limits } = await load("kanso-limits/main.js", ["Limits"], {
    ...drawingHost(), theme: () => KIT_NIGHT, appHome: () => "/app", spaces: () => spaces,
    window: () => ({ platform: "linux", active }),
    shared: (key) => state[key] ?? null, setShared: (key, value) => { state[key] = value; },
    knownAgents: async () => agents, run: (...call) => ran.push(call),
    exec: async (command, args, { on }) => { asked.push({ command, args, on }); return reply(command, on); },
  });
  const { cx, drain } = timedContext(timers);
  const view = new Limits();
  view.init({}, cx);
  const before = texts(view.render(cx));
  timers.shift()[1](cx);
  await drain();
  return { view, cx, asked, ran, before, page: () => view.render(cx), words: () => texts(view.render(cx)), drain };
}

test("The panel lists each plan's limits with how much is used and when they reset", async () => {
  const claude = { plan: "Max", windows: [{ name: "Week", used: 30.6, until: null }], trouble: null };
  const { before, words, asked } = await openLimits({ answer: success(JSON.stringify({ claude, codex: okPlan })) });
  assert.equal(before.includes("Codex"), false);
  same(asked.map(({ command, args, on }) => [command, args.slice(1), on]), [["node", ["codex", "claude"], null]]);
  const shown = words();
  for (const word of ["With room left", "1", "of 2 plans", "Claude Code", "Max", "30% used", "Not started", "Codex", "Plus", "5 hours", "12% used", "100% used"]) assert.ok(shown.includes(word), word);
  assert.equal(shown.filter((word) => word.startsWith("Resets ")).length, 2);
  assert.ok(shown.indexOf("Claude Code") < shown.indexOf("Codex"));
});

test("Opened while the window is behind others, the panel reads its limits once and then rests", async () => {
  const answer = success(JSON.stringify({ codex: okPlan })), behind = { answer, agents: [AGENTS[0]], active: false };
  const first = await openLimits(behind);
  assert.ok(first.words().includes("12% used"));
  const { asked } = await openLimits({ ...behind, state: { "kanso.limits": { "": { at: 0, plans: [{ key: "codex", name: "Codex", ...okPlan }] } } } });
  assert.equal(asked.length, 0);
});

test("A project on another computer shows that computer's limits, read from kansō's folder there", async () => {
  const there = async (probes) => {
    const reply = (command) => probes[command] ?? success(JSON.stringify({ codex: okPlan }));
    const { asked, words } = await openLimits({ reply, agents: [AGENTS[0]], spaces: [{ ...space, machine: "desk" }] });
    assert.ok(words().includes("12% used"));
    return asked.at(-1);
  };
  const none = failure("not found");
  same(await there({ pwsh: none, powershell: none, uname: success("Linux\n"), sh: success("/home/jo") }), { command: "node", args: ["/home/jo/.config/herdr-app/mods/kanso-limits/read.mjs", "codex"], on: "desk" });
});

test("A computer whose kansō has no Limits yet asks to update it, without Node's own error", async () => {
  const stderr = "node:internal/modules/cjs/loader:1607\n  throw err;\n  ^\n\nError: Cannot find module '/home/jo/.config/herdr-app/mods/kanso-limits/read.mjs'\n    at node:internal";
  const reply = (command) => ({ node: failure(stderr), uname: success("Linux\n"), sh: success("/home/jo") })[command] ?? failure("not found");
  const { words } = await openLimits({ reply, agents: [AGENTS[0]], spaces: [{ ...space, machine: "desk" }] });
  const shown = words();
  assert.ok(shown.includes("Update kansō on that computer."));
  assert.equal(shown.some((word) => /loader|throw err/.test(word)), false);
});

test("Going to another computer and back while its limits are being read does not read them twice", async () => {
  const spaces = [space], state = { "kanso.limits": { "": { at: Date.now(), plans: [] } } };
  const { view, cx, asked, drain, words } = await openLimits({ answer: success(JSON.stringify({ codex: okPlan })), agents: [AGENTS[0]], spaces, state });
  assert.equal(asked.length, 0);
  for (const machine of [null, "desk", null]) {
    spaces[0] = { ...space, machine };
    view.read(cx);
  }
  await drain();
  assert.ok(words().includes("12% used"));
  assert.equal(asked.filter(({ on }) => !on).length, 1);
});

test("An agent not signed in offers Sign in, which opens its own sign-in in the project", async () => {
  const { page, words, ran } = await openLimits({ answer: success(JSON.stringify({ codex: noWindows(SIGNED_OUT) })), agents: [AGENTS[0]] });
  assert.ok(words().includes("Not signed in to a plan"));
  press(page(), "limits-codex-trouble-fix");
  same(ran, [["tab.new", { name: "Sign in", argv: ["codex", "login"], space: "work" }]]);
});

test("A read that fails shows why and reads again when asked", async () => {
  const { page, words, asked, drain, cx } = await openLimits({ answer: failure("Cannot find module read.mjs") });
  assert.ok(words().includes("Could not read your limits"));
  assert.ok(words().includes("Cannot find module read.mjs"));
  find(page(), (el) => el.tag === "limits-failed-fix").calls.find(([name]) => name === "on_click")[1]({}, cx);
  await drain();
  assert.equal(asked.length, 2);
});

test("A computer without Claude Code or Codex says so and starts nothing", async () => {
  const { words, asked } = await openLimits({ answer: failure("not asked"), agents: [agent("claude", "Claude Code", false), agent("pi", "Pi")] });
  assert.ok(words().includes("No Claude Code or Codex to read limits from."));
  assert.equal(asked.length, 0);
});
