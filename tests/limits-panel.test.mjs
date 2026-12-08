import assert from "node:assert/strict";
import { access, chmod, readFile, writeFile } from "node:fs/promises";
import { delimiter, dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { drawingHost, exec, failure, find, KIT_NIGHT, load, press, same, success, temporary, texts, timedContext } from "./helpers.mjs";

const { SIGNED_OUT, FRESH_MS, isDue, keepWindows, mergePlans, planOf, questions, resetsIn, roomOf } = await load("kanso-limits/plans.js", ["SIGNED_OUT", "FRESH_MS", "isDue", "keepWindows", "mergePlans", "planOf", "questions", "resetsIn", "roomOf"]);
const asker = fileURLToPath(new URL("../kanso/mods/kanso-limits/ask.mjs", import.meta.url));
const said = (key, message, errors = "") => planOf(key, { text: typeof message === "string" ? message : JSON.stringify(message), errors });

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
  same(said("claude", claudeMax), { plan: "Max", trouble: null, credits: null, windows: [{ name: "5 hours", used: 42, until, oneModel: false }, { name: "Week", used: 91, until, oneModel: false }, { name: "Opus week", used: 7, until, oneModel: true }] });
});

test("A Claude plan without a 5-hour limit shows only the limits it has", () => {
  const { windows } = said("claude", claudeSays({ subscription_type: "max", rate_limits: { five_hour: null, seven_day: { utilization: 0, resets_at: null } } }));
  same(windows, [{ name: "Week", used: 0, until: null, oneModel: false }]);
});

test("Codex's answer shows each limit once, named by how long it lasts", () => {
  same(said("codex", codexPlus), { plan: "Plus", trouble: null, credits: null, windows: codexWindows });
  const spark = { ...bucket, limitId: "spark", limitName: "Spark", secondary: null };
  const { windows } = said("codex", codexSays({ result: { rateLimits: bucket, rateLimitsByLimitId: { spark, codex: bucket } } }));
  same(windows, [...codexWindows, { name: "Spark 5 hours", used: 12, until, oneModel: true }]);
});

test("Codex's credits are read while there are any left", () => {
  const credited = (credits) => said("codex", codexSays({ result: { rateLimits: { ...bucket, credits } } })).credits;
  assert.equal(credited({ hasCredits: true, unlimited: false, balance: "18134.73" }), "18134 left");
  assert.equal(credited({ hasCredits: true, unlimited: true, balance: null }), "Unlimited");
  for (const none of [null, { hasCredits: false, unlimited: false, balance: "0" }, { hasCredits: true, unlimited: false, balance: "0.4" }, { hasCredits: true, unlimited: false, balance: null }]) assert.equal(credited(none), null);
});

test("A Codex plan with only credits or a spend limit shows them, and a limit without a name shows its id", () => {
  const says = (result) => said("codex", codexSays({ result })), bare = { ...bucket, primary: null, secondary: null };
  same(says({ rateLimits: { ...bare, individualLimit: { limit: "100", used: "42", resetsAt: until / 1000 } } }).windows, [{ name: "Spend limit", used: 42, until, oneModel: false }]);
  same(says({ rateLimits: { ...bare, credits: { hasCredits: true, balance: "2.5" } } }), { plan: "Plus", windows: [], credits: "2 left", trouble: null });
  const spark = { ...bucket, limitId: "spark", secondary: null };
  same(says({ rateLimitsByLimitId: { codex: bucket, spark } }).windows.at(-1), { name: "spark 5 hours", used: 12, until, oneModel: true });
});

test("One model's used-up limit does not use up the plan, as other models still work", () => {
  const { windows: claude } = said("claude", claudeSays({ subscription_type: "max", rate_limits: { seven_day: { utilization: 30, resets_at: RESET }, model_scoped: [{ display_name: "Opus", utilization: 100, resets_at: RESET }] } }));
  const general = { ...bucket, secondary: null }, spark = { ...general, limitId: "spark", primary: { ...bucket.primary, usedPercent: 100 } };
  const { windows: codex } = said("codex", codexSays({ result: { rateLimitsByLimitId: { codex: general, spark } } }));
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
  const credits = { hasCredits: true, unlimited: false, balance: "18134.73" };
  const { words } = await openLimits({ answer: told({ codex: codexSays({ result: { rateLimits: { ...bucket, credits } } }) }), agents: [AGENTS[0]] });
  const shown = words();
  for (const word of ["1", "of 1 plan", "100% used", "Credits", "18134 left"]) assert.ok(shown.includes(word), word);
});

test("An agent not signed in says so, and one that refuses gives its reason", () => {
  same(said("claude", claudeSays({ subscription_type: null, rate_limits_available: false, rate_limits: null })), noWindows(SIGNED_OUT));
  same(said("codex", codexSays({ error: { message: "codex account authentication required to read rate limits" } })), noWindows(SIGNED_OUT));
  same(said("claude", { type: "control_response", response: { subtype: "error", request_id: "kanso-limits", error: "Unknown request" } }), noWindows("Unknown request"));
  same(said("codex", codexSays({ error: { message: "offline" } })), noWindows("offline"));
  same(said("claude", claudeSays({ subscription_type: "max", rate_limits: null })), noWindows("It gave no limits."));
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

test("A limit says how long it takes to reset, in its two largest units", () => {
  const minute = 60_000, hour = 60 * minute, day = 24 * hour;
  const cases = [[2 * day + 4 * hour + 59 * minute, "2 days 4 hours"], [day + 30 * minute, "1 day"], [3 * hour + minute, "3 hours 1 minute"], [5 * hour - 1, "5 hours"], [35 * minute, "35 minutes"], [1, "1 minute"]];
  for (const [left, words] of cases) assert.equal(resetsIn(1000 + left, 1000), `Resets in ${words}`);
  assert.equal(resetsIn(1000, 1000), "Already reset");
});

test("A read that fails keeps the limits read before it, and signing out drops them", () => {
  const before = [{ key: "codex", plan: "Plus", windows: codexWindows, credits: null, trouble: null }];
  same(keepWindows([{ key: "codex", ...noWindows("offline") }], before), [{ ...before[0], trouble: "offline" }]);
  same(keepWindows([{ key: "codex", ...noWindows(SIGNED_OUT) }], before), [{ key: "codex", ...noWindows(SIGNED_OUT) }]);
});

test("A plan has room left only while none of its general limits is used up", () => {
  same(roomOf([{ windows: codexWindows }, { windows: [{ used: 99.9 }] }, { windows: [] }]), { of: 2, room: 1 });
});

test("The reader asks each agent itself, from a file or sent whole to another computer, waits for one that renews its sign-in and says which one did not answer", { skip: process.platform === "win32" && "The stand-in agents are shell scripts" }, async (t) => {
  const bin = await temporary(t);
  const standIn = async (name, body) => {
    await writeFile(join(bin, name), `#!/bin/sh\n${body}\n`);
    await chmod(join(bin, name), 0o755);
  };
  await standIn("claude", "exit 3");
  await standIn("codex", `while read -r line; do case "$line" in *'"start"'*) echo noise; echo '{"id":"start"}';; *rateLimits*) echo '${JSON.stringify(codexPlus)}';; esac; done`);
  const renewed = `"${join(bin, "renewed")}-$$"`, billed = { id: "kanso-limits", result: { config: { creditUsagePercent: 100, currentPeriod: { type: "WEEKLY", end: RESET } } } };
  await standIn("grok", `while read -r line; do case "$line" in *'"start"'*) (sleep 0.3; touch ${renewed}; echo '{"id":"start"}') & ;; *billing*) if [ -e ${renewed} ]; then echo '${JSON.stringify(billed)}'; else echo '{"id":"kanso-limits","error":{"message":"Internal error"}}'; fi;; esac; done`);
  await standIn("amp", "xdg-open https://example.com; echo 'Signed in as jo'; echo 'Individual credits: $2 remaining'");
  await standIn("xdg-open", `touch "${join(bin, "browser-opened")}"`);
  const env = { ...process.env, PATH: [bin, dirname(process.execPath), process.env.PATH].join(delimiter) };
  const asks = questions(["claude", "codex", "grok", "amp"]);
  for (const program of [[asker], ["--input-type=module", "-e", await readFile(asker, "utf8")]]) {
    const { code, stdout, stderr } = await exec(process.execPath, [...program, asks], { env });
    assert.equal(code, 0, stderr);
    const answers = JSON.parse(stdout), plan = (key) => planOf(key, answers[key]);
    same(plan("claude"), noWindows("It closed without an answer."));
    same(plan("codex").windows, codexWindows);
    same(plan("grok").windows, [one("Week", 100)]);
    assert.equal(plan("amp").credits, "$2 left");
  }
  await assert.rejects(access(join(bin, "browser-opened")));
});

const one = (name, used, when = until, oneModel = false) => ({ name, used, until: when, oneModel });

test("Grok shows the week's or the month's use and its reset, or that it is not signed in", () => {
  const says = (config) => said("grok", { id: "kanso-limits", result: { config, subscription_tier: "SuperGrok" } });
  const week = { type: "USAGE_PERIOD_TYPE_WEEKLY", end: RESET };
  same(says({ creditUsagePercent: 100, currentPeriod: week }), { plan: "SuperGrok", windows: [one("Week", 100)], credits: null, trouble: null });
  const paid = says({ creditUsagePercent: 100, currentPeriod: week, prepaidBalance: { val: 2450 } });
  assert.equal(paid.credits, "$24.50 left");
  same(roomOf([paid]), { of: 1, room: 1 });
  assert.equal(says({ creditUsagePercent: 100, currentPeriod: week, prepaidBalance: { val: 0 } }).credits, null);
  same(says({ currentPeriod: week }).windows, [one("Week", 0)]);
  same(says({ currentPeriod: week, monthlyLimit: { val: 200 }, used: { val: 50 }, billingPeriodEnd: RESET }).windows, [one("Month", 25)]);
  same(said("grok", { id: "kanso-limits", error: { message: "Authentication required" } }), noWindows(SIGNED_OUT));
});

test("Copilot shows the month's requests, or that they are unlimited", () => {
  const says = (premium) => said("copilot", { copilot_plan: "individual", quota_reset_date_utc: RESET, quota_snapshots: { premium_interactions: premium, chat: { unlimited: true } } });
  same(says({ entitlement: 300, percent_remaining: 75, unlimited: false }), { plan: "Individual", windows: [one("Month", 25)], credits: null, trouble: null });
  same(says({ entitlement: 0, percent_remaining: 100, unlimited: true }).credits, "Unlimited");
  same(said("copilot", "", "gh: Resource not accessible by integration (HTTP 403)"), noWindows("It gave no limits."));
  same(said("copilot", "", "To get started with GitHub CLI, please run:  gh auth login"), noWindows(SIGNED_OUT));
});

test("Antigravity shows Gemini's limits as the plan's and the other models' apart", () => {
  const groups = [{ displayName: "Gemini Models", buckets: [{ window: "5h", remainingFraction: 0.75, resetTime: RESET }, { window: "weekly", resetTime: RESET }] }, { displayName: "Claude", buckets: [{ window: "weekly", remainingFraction: 0.5, resetTime: RESET }, { window: "5h", disabled: true }] }];
  same(said("antigravity", { status: "SUCCESS", command: { data: { groups } } }).windows, [one("5 hours", 25), one("Week", 100), one("Claude week", 50, until, true)]);
  same(said("antigravity", "", "Authentication required."), noWindows(SIGNED_OUT));
});

test("Amp shows the plan's dollars, the free day's share and the credits left", () => {
  const day = Date.parse("2030-03-07");
  same(said("amp", "Signed in as jo (jo)\n**Amp Megawatt Tier:** agent usage $15.00 of $20.00 remaining (75%), orb usage 375h of 750h a1.small orb hours remaining (50%) - period 2030-02-07 to 2030-03-07, ends in 29 days\nIndividual credits: $57.45 remaining"), { plan: "Megawatt", windows: [one("Month", 25, day), one("Orbs month", 50, day, true)], credits: "$57.45 left", trouble: null });
  same(said("amp", "Signed in as jo\nAmp Free: 61% remaining today (resets daily)\nIndividual credits: $0 remaining"), { plan: "Free", windows: [one("Free day", 39, null)], credits: null, trouble: null });
  same(said("amp", "", "Please log in"), noWindows(SIGNED_OUT));
});

test("Kiro shows the month's credits, and oh-my-pi each provider's limits by name", () => {
  same(said("kiro", "", "Estimated Usage | resets on 2030-03-07 | KIRO PRO+\nCredits (250 of 1,000 covered in plan), 25%"), { plan: "Pro+", windows: [one("Month", 25, Date.parse("2030-03-07"))], credits: null, trouble: null });
  same(said("kiro", "Not logged in"), noWindows(SIGNED_OUT));
  same(said("omp", { reports: [{ limits: [{ label: "Claude 7 Day", window: { resetsAt: until }, amount: { usedFraction: 0.5 } }] }] }).windows, [one("Claude 7 Day", 50, until, true)]);
  const report = (provider, usedFraction) => ({ provider, limits: [{ label: "5h limit", window: { resetsAt: until }, amount: { usedFraction } }] });
  same(said("omp", { reports: [report("anthropic", 0.25), report("cursor", 0.75)] }).windows, [one("Anthropic 5h limit", 25, until, true), one("Cursor 5h limit", 75, until, true)]);
});

test("An answer no one expected says the agent gave no limits", () => {
  for (const key of ["claude", "codex", "grok", "copilot", "antigravity", "amp", "kiro", "omp"]) for (const text of ["", "null", "{}", "oops"]) same(said(key, text), noWindows("It gave no limits."));
});

test("A plan the project's computer cannot tell is shown from this one", () => {
  const plan = (key, name, trouble = null, used = 10) => ({ key, name, windows: trouble ? [] : [{ used }], trouble });
  const there = [plan("codex", "Codex", null, 50), plan("grok", "Grok", SIGNED_OUT)], here = [plan("grok", "Grok"), plan("codex", "Codex"), plan("claude", "Claude Code", SIGNED_OUT)];
  same(mergePlans(there, here), [there[0], here[0]]);
  same(mergePlans(there, []), there);
});

const agent = (key, name, installed = true) => ({ key, name, installed });
const AGENTS = [agent("codex", "Codex"), agent("claude", "Claude Code"), agent("pi", "Pi")];
const okPlan = { plan: "Plus", windows: codexWindows, trouble: null };
const told = (answers) => success(JSON.stringify(Object.fromEntries(Object.entries(answers).map(([key, message]) => [key, { text: JSON.stringify(message), errors: "" }]))));
const codexOut = codexSays({ error: { message: "codex account authentication required to read rate limits" } });
const space = { id: "work", active: true, machine: null };

async function openLimits({ answer, agents = AGENTS, spaces = [space], active = true, state = {}, reply = () => answer, timers = [] }) {
  const asked = [], ran = [];
  const { Limits } = await load("kanso-limits/main.js", ["Limits"], {
    ...drawingHost(), theme: () => KIT_NIGHT, appHome: () => "/app", spaces: () => spaces,
    window: () => ({ platform: "linux", active }),
    shared: (key) => state[key] ?? null, setShared: (key, value) => { state[key] = value; },
    readTextFile: async () => "the reader", knownAgents: async () => agents, run: (...call) => ran.push(call),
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
  const claude = claudeSays({ subscription_type: "max", rate_limits: { seven_day: { utilization: 30.6, resets_at: null }, five_hour: { utilization: 0, resets_at: null } } });
  const { before, words, asked } = await openLimits({ answer: told({ claude, codex: codexPlus }) });
  assert.equal(before.includes("Codex"), false);
  same(asked.map(({ command, args, on }) => [command, JSON.parse(args[1]).map(({ key }) => key), on]), [["node", ["codex", "claude"], null]]);
  const shown = words();
  for (const word of ["With room left", "1", "of 2 plans", "Claude Code", "Max", "30% used", "Not started", "Codex", "Plus", "5 hours", "12% used", "100% used"]) assert.ok(shown.includes(word), word);
  assert.equal(shown.filter((word) => word.startsWith("Resets in ")).length, 2);
  assert.ok(shown.indexOf("Claude Code") < shown.indexOf("Codex"));
});

test("Opened while the window is behind others, the panel reads its limits once and then rests", async () => {
  const answer = told({ codex: codexPlus }), behind = { answer, agents: [AGENTS[0]], active: false };
  const first = await openLimits(behind);
  assert.ok(first.words().includes("12% used"));
  const { asked } = await openLimits({ ...behind, state: { "kanso.limits": { "": { at: 0, plans: [{ key: "codex", name: "Codex", ...okPlan }] } } } });
  assert.equal(asked.length, 0);
});

const wellRead = (shown) => {
  assert.ok(shown.includes("12% used"));
  assert.equal(shown.includes("Could not read your limits"), false);
};

test("A project on another computer shows that computer's limits, whatever version of kansō it has, and this one's for a plan it cannot tell", async () => {
  const grok = { id: "kanso-limits", result: { config: { creditUsagePercent: 64, currentPeriod: { type: "WEEKLY", end: RESET } }, subscription_tier: "SuperGrok" } };
  const grokOut = { id: "kanso-limits", error: { message: "Authentication required" } };
  const reply = (command, on) => (on ? told({ codex: codexPlus, grok: grokOut }) : told({ codex: codexOut, grok }));
  const { asked, words } = await openLimits({ reply, agents: [AGENTS[0], agent("grok", "Grok")], spaces: [{ ...space, machine: "desk" }] });
  same(asked.map(({ command, args, on }) => [command, args.slice(0, -1).map((part) => part.replaceAll("\\", "/")), on]).toSorted((a, b) => b[1].length - a[1].length), [["node", ["--input-type=module", "-e", "the reader"], "desk"], ["node", ["/app/mods/kanso-limits/ask.mjs"], null]]);
  const shown = words();
  for (const word of ["of 2 plans", "Codex", "12% used", "Grok", "SuperGrok", "64% used"]) assert.ok(shown.includes(word), word);
  assert.equal(shown.includes("Not signed in to a plan"), false);
});

test("A project on a computer that does not answer shows this one's limits", async () => {
  const reply = (command, on) => (on ? failure("unreachable") : told({ codex: codexPlus }));
  const { words } = await openLimits({ reply, agents: [AGENTS[0]], spaces: [{ ...space, machine: "desk" }] });
  wellRead(words());
});

test("A computer that never answers does not hold back the other one's limits", async () => {
  const timers = [], state = { "kanso.limits": { desk: { at: Date.now(), plans: [] } } };
  const reply = (command, on) => (on ? new Promise(() => {}) : told({ codex: codexPlus }));
  const { view, cx, drain, words } = await openLimits({ reply, agents: [AGENTS[0]], spaces: [{ ...space, machine: "desk" }], state, timers });
  view.read(cx);
  await new Promise(setImmediate);
  timers.splice(0).forEach(([, late]) => late(cx));
  await drain();
  wellRead(words());
});

test("Not signed in on this computer alone offers no Sign in in another computer's project, where it would open", async () => {
  const reply = (command, on) => (on ? told({ codex: codexPlus }) : told({ codex: codexOut, grok: { id: "kanso-limits", error: { message: "Authentication required" } } }));
  const { words } = await openLimits({ reply, agents: [AGENTS[0], agent("grok", "Grok")], spaces: [{ ...space, machine: "desk" }] });
  assert.ok(words().includes("12% used"));
  assert.equal(words().includes("Sign in"), false);
});

test("Going to another computer and back while its limits are being read does not read them twice", async () => {
  const spaces = [space], state = { "kanso.limits": { "": { at: Date.now(), plans: [] } } };
  const { view, cx, asked, drain, words } = await openLimits({ answer: told({ codex: codexPlus }), agents: [AGENTS[0]], spaces, state });
  assert.equal(asked.length, 0);
  for (const machine of [null, "desk", null]) {
    spaces[0] = { ...space, machine };
    view.read(cx);
  }
  await drain();
  wellRead(words());
  assert.equal(asked.filter(({ on }) => !on).length, 2);
});

test("An agent not signed in offers Sign in, which opens its own sign-in in the project", async () => {
  const { page, words, ran } = await openLimits({ answer: told({ codex: codexOut }), agents: [AGENTS[0]] });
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

test("A computer without an agent that tells its limits says so and starts nothing", async () => {
  const { words, asked } = await openLimits({ answer: failure("not asked"), agents: [agent("claude", "Claude Code", false), agent("pi", "Pi")] });
  assert.ok(words().includes("No agent here tells its plan's limits."));
  assert.equal(asked.length, 0);
});
