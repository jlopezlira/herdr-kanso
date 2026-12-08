import { View, div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { appHome, exec, knownAgents, readTextFile, run, setShared, shared, spaces, theme, window } from "herdr";
import { G, PR, T, tokens } from "./ui.js";
import { heroHeading, heroStack, listBones, pageHeader, pageSections, refreshTool, scrollPage } from "./ui-page.js";
import { row } from "./ui-row.js";
import { section } from "./ui-section.js";
import { emptyState, failureBlock, failureLine, metric } from "./kit.js";
import { paths } from "./platform-paths.js";
import { afterMount, bounded, clock, settled } from "./pure.js";
import { resetWords } from "./limits-model.js";
import { isDue, keepWindows, knows, mergePlans, planOf, questions, roomOf, signInOf, signedOut, toneOf, usedWords } from "./plans.js";

const KEPT = "kanso.limits";
const SCRIPT = ["mods", "kanso-limits", "ask.mjs"];
const TICK_MS = 60_000;
const EXEC_MS = 17_000;
const READ_MS = 20_000;

const spaceNow = () => spaces().find((space) => space.active);
const computerNow = () => spaceNow()?.machine ?? "";
const keptOn = (computer) => shared(KEPT)?.[computer] ?? null;

async function readOn(on) {
  const agents = (await knownAgents({ on })).filter(({ key, installed }) => installed && knows(key));
  if (!agents.length) return [];
  const script = paths.join(appHome(), ...SCRIPT);
  const program = on ? ["--input-type=module", "-e", await readTextFile(script)] : [script];
  const { code, stdout, stderr } = await exec("node", [...program, questions(agents.map(({ key }) => key))], { on, timeout: EXEC_MS });
  if (code !== 0) throw new Error(String(stderr).trim() || `node ended with code ${code}`);
  const answers = JSON.parse(stdout);
  return agents.filter(({ key }) => answers[key]).map(({ key, name }) => ({ key, name, ...planOf(key, answers[key]) }));
}

async function readPlans(computer, timer) {
  const ask = async (on) => {
    const got = await bounded(settled(() => readOn(on)), timer, READ_MS);
    return got.late ? { ok: false, error: new Error("It did not answer.") } : got;
  };
  const [there, here] = await Promise.all([ask(computer || null), computer ? ask(null) : { ok: true, value: [] }]);
  const plans = mergePlans(there.ok ? there.value : [], here.ok ? here.value : []);
  if (!there.ok && !plans.length) throw there.error;
  return plans;
}

export default class Limits extends View {
  init(_props, cx) {
    this.width = 368;
    this.reading = new Set();
    this.failures = {};
    this.computer = computerNow();
    afterMount(cx, (cx) => this.look(cx));
    cx.timer.every(TICK_MS, (cx) => this.look(cx));
  }

  look(cx) {
    const kept = keptOn(computerNow()), resting = kept && window()?.active === false;
    if (!resting && isDue(kept, Date.now())) this.read(cx);
  }

  read(cx) {
    const computer = computerNow();
    if (this.reading.has(computer)) return;
    this.reading.add(computer);
    cx.notify();
    cx.spawn(async (cx) => {
      const got = await settled(() => readPlans(computer, cx.timer));
      this.reading.delete(computer);
      this.failures = { ...this.failures, [computer]: got.ok ? null : String(got.error?.message ?? got.error) };
      if (got.ok) setShared(KEPT, { ...shared(KEPT), [computer]: { at: Date.now(), plans: keepWindows(got.value, keptOn(computer)?.plans) } });
      cx.notify();
    });
  }

  signIn(key) {
    run("tab.new", { name: "Sign in", argv: signInOf(key), space: spaceNow()?.id });
  }

  hero(c, plans) {
    const { of, room } = roomOf(plans);
    return heroStack(heroHeading()
      .child(div().text_size(T.title).text_color(c.muted).child("With room left"))
      .child(metric({ value: String(room), unit: `of ${of} ${of === 1 ? "plan" : "plans"}`, tone: room ? "" : "blocked" })("limits-metric", c)));
  }

  trouble(c, plan) {
    const id = `limits-${plan.key}-trouble`;
    if (signedOut(plan)) return failureLine({ text: "Not signed in to a plan", fix: "Sign in" })(id, c, { onClick: () => this.signIn(plan.key) });
    return failureLine({ text: "Could not read its limits", fix: "Try again", detail: plan.trouble })(id, c, { onClick: (cx) => this.read(cx) });
  }

  plan(c, plan, now) {
    return v_flex().w_full().gap(G.hair)
      .child(section(c, plan.name, plan.plan))
      .children(plan.windows.map(({ name, used, until }, i) => row(`limits-${plan.key}-${i}`, c, {
        name, meta: { text: usedWords(used), tone: toneOf(used) }, second: until ? `Resets ${resetWords(until, now)}` : used ? null : "Not started",
      })))
      .when(Boolean(plan.credits), (el) => el.child(row(`limits-${plan.key}-credits`, c, { name: "Credits", meta: plan.credits })))
      .when(Boolean(plan.trouble), (el) => el.child(this.trouble(c, plan)));
  }

  body(c, narrow, plans, failed) {
    if (!plans.length) return emptyState({ icon: "lu-gauge", text: "No agent here tells its plan's limits." })("limits-empty", c);
    return pageSections(narrow)
      .when(!failed && roomOf(plans).of > 0, (el) => el.child(this.hero(c, plans)))
      .children(plans.map((plan) => this.plan(c, plan, Date.now())));
  }

  moved(cx) {
    const computer = computerNow();
    if (computer === this.computer) return;
    this.computer = computer;
    cx.timer.after(0, (cx) => this.look(cx));
  }

  render(cx) {
    this.moved(cx);
    const c = tokens(theme()), narrow = (this.width || 368) < 560;
    const kept = keptOn(this.computer), failure = this.failures[this.computer] ?? null;
    const refresh = refreshTool("limits-refresh", c, { busy: this.reading.has(this.computer), working: "Reading your limits", stamp: kept ? clock(kept.at) : "" }, (cx) => this.read(cx));
    return scrollPage.call(this, "kanso-limits", c, narrow, (column) => column
      .child(pageHeader(div().text_size(narrow ? PR.title : T.page).text_color(c.text).child("Limits"), [refresh]))
      .when(Boolean(failure), (el) => el.child(failureBlock({ text: "Could not read your limits", source: failure, fix: "Try again" })("limits-failed", c, { onClick: (cx) => this.read(cx) })))
      .when(!kept && !failure, (el) => el.child(listBones(c)))
      .when(Boolean(kept), (el) => el.child(this.body(c, narrow, kept.plans, Boolean(failure)))));
  }
}
