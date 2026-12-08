import { View, div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { appHome, exec, knownAgents, run, setShared, shared, spaces, theme, window } from "herdr";
import { G, PR, T, tokens } from "./ui.js";
import { heroHeading, heroStack, listBones, pageHeader, pageSections, refreshTool, scrollPage } from "./ui-page.js";
import { row } from "./ui-row.js";
import { section } from "./ui-section.js";
import { emptyState, failureBlock, failureLine, metric } from "./kit.js";
import { appHomeDir, paths } from "./platform-paths.js";
import { serviceOn } from "./platform-host.js";
import { systemApi } from "./platform-system.js";
import { afterMount, bounded, clock, settled } from "./pure.js";
import { resetWords } from "./limits-model.js";
import { PLANS, isDue, keepWindows, roomOf, signedOut, toneOf, usedWords } from "./plans.js";

const KEPT = "kanso.limits";
const SCRIPT = ["mods", "kanso-limits", "read.mjs"];
const NO_READER = /Cannot find module/;
const TICK_MS = 60_000;
const EXEC_MS = 25_000;
const READ_MS = 28_000;

const scriptOn = async (on) => paths.join(on ? await serviceOn(async (platform, run) => appHomeDir(platform, await systemApi(platform, run).userHome()), on) : appHome(), ...SCRIPT);
const spaceNow = () => spaces().find((space) => space.active);
const computerNow = () => spaceNow()?.machine ?? "";
const keptOn = (computer) => shared(KEPT)?.[computer] ?? null;

async function readPlans(computer) {
  const on = computer || null;
  const agents = (await knownAgents({ on })).filter(({ key, installed }) => installed && Object.hasOwn(PLANS, key));
  if (!agents.length) return [];
  const { code, stdout, stderr } = await exec("node", [await scriptOn(on), ...agents.map(({ key }) => key)], { on, timeout: EXEC_MS });
  if (code !== 0) throw new Error(on && NO_READER.test(stderr) ? "Update kansō on that computer." : String(stderr).trim() || `node ended with code ${code}`);
  const answers = JSON.parse(stdout);
  return agents.map(({ key, name }) => ({ key, name, ...answers[key] })).toSorted((a, b) => a.name.localeCompare(b.name));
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
      const got = await bounded(settled(() => readPlans(computer)), cx.timer, READ_MS);
      this.reading.delete(computer);
      this.failures = { ...this.failures, [computer]: got.ok ? null : got.late ? "It did not answer." : String(got.error?.message ?? got.error) };
      if (got.ok) setShared(KEPT, { ...shared(KEPT), [computer]: { at: Date.now(), plans: keepWindows(got.value, keptOn(computer)?.plans) } });
      cx.notify();
    });
  }

  signIn(key) {
    run("tab.new", { name: "Sign in", argv: PLANS[key].signIn, space: spaceNow()?.id });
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
        name, meta: { text: usedWords(used), tone: toneOf(used) }, second: until ? `Resets ${resetWords(until, now)}` : "Not started",
      })))
      .when(Boolean(plan.credits), (el) => el.child(row(`limits-${plan.key}-credits`, c, { name: "Credits", meta: plan.credits })))
      .when(Boolean(plan.trouble), (el) => el.child(this.trouble(c, plan)));
  }

  body(c, narrow, plans, failed) {
    if (!plans.length) return emptyState({ icon: "lu-gauge", text: "No Claude Code or Codex to read limits from." })("limits-empty", c);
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
