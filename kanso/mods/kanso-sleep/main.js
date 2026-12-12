import { View } from "gpui-kit";
import { spaces, shared, props, closeOverlay, theme } from "herdr";
import { tilde } from "./tabkit.js";
import { focusOn, afterMount } from "./pure.js";
import { tokens } from "./ui.js";
import { dialog } from "./ui-dialog.js";
import { skeletonOf, row, stack } from "./kit.js";
import { newId } from "./kdb.js";
import { RESULT, appName, machineOf } from "./sleep-model.js";
import { review } from "./sleep-host.js";
import { queueSleep } from "./sleep-worker.js";

const WARNING = "Agents that keep running can still work and use resources.";
const WAKE = "Wake reopens the same conversations and shows running agents without restarting them.";
const close = () => closeOverlay(props()?.overlay);
const wakeOrder = (wake) => ({ ...wake, wake: true, scope: wake.terminal ? "agent" : wake.tab ? "tab" : "project" });
const line = (state) => (r) => {
  const saved = state === "saved" || state === "wake" || r.outcome === "failed";
  const text = r.outcome === "shown" ? "The pane is open." : r.unknown ? "Show pane"
    : r.outcome === "resumed" ? "Conversation resumed" : r.outcome === "running" ? "Already running"
    : r.ended ? "Stopped" : r.resume ? saved ? "Asleep" : "Exits and resumes on Wake" : saved ? "Still running" : "Keeps running";
  return row({ name: r.name, detail: appName(r.app), meta: { text, tone: !r.resume && !r.outcome && !r.ended ? "yellow" : "dim" } });
};

export default class Sleep extends View {
  init(_props, cx) {
    this.handle = focusOn(cx);
    const ask = props() ?? {};
    this.order = ask.sleep ?? wakeOrder(ask.wake ?? {});
    this.space = spaces().find((s) => s.id === this.order.space);
    this.reads = null;
    afterMount(cx, (next) => next.spawn((task) => this.read(task)));
    cx.timer.every(300, (next) => this.receive(next));
  }

  async read(cx, order = this.order, confirm = false) {
    const consent = confirm ? this.list() : [];
    this.order = order;
    this.reads = null;
    this.error = null;
    this.state = "loading";
    cx.notify();
    try {
      const reviewOf = await review(cx, order);
      this.signature = reviewOf.signature;
      this.reads = reviewOf.rows;
      const list = this.list();
      this.state = !list.length ? "empty" : order.wake ? "wake" : "review";
      if (this.state === "review" && order.scope === "agent" && !list[0].resume) {
        if (reviewOf.siblings) this.state = "shared";
        else this.order = { ...order, scope: "tab" };
      }
      if (order.wake && list.some((r) => r.ended)) this.state = "ended";
      if (confirm && this.state === "wake") {
        const matches = order.only.every((id) => list.some((r) => r.terminal === id && consent.some((a) => a.terminal === id && a.created === r.created && a.resume === r.resume && a.app === r.app)));
        if (matches) this.submit(cx);
        else this.state = "changed";
      }
    } catch (error) {
      this.state = error.machine ? "offline" : error.changed ? "changed" : "failed";
      this.machine = error.machine;
      this.error = error.message;
    }
    cx.notify();
  }

  list() { return (this.reads ?? []).filter((r) => this.order?.wake || r.running); }

  job() { return { id: newId(), at: Date.now(), order: this.order, signature: this.signature, rows: this.reads }; }

  submit(cx) {
    if (this.pending || !this.list().length || !["review", "wake", "ended"].includes(this.state)) return;
    const job = this.job();
    if (!queueSleep(job)) {
      this.state = "failed";
      this.error = "Sleep or Wake is already in progress.";
    } else {
      this.pending = job.id;
      this.state = this.order.wake ? "waking" : "sleeping";
    }
    cx.notify();
  }

  receive(cx) {
    if (!this.pending) return;
    const result = shared(RESULT);
    if (result?.id !== this.pending) return;
    this.pending = null;
    this.state = result.state;
    this.error = result.error;
    this.machine = result.machine;
    if (result.rows) this.reads = result.rows;
    cx.notify();
  }

  screen() {
    const list = this.list(), first = list[0], project = this.order?.scope === "project", single = this.order?.scope === "agent";
    const name = first?.name, who = project ? this.space?.name || tilde(this.space?.folder) : single ? name : "this tab";
    const state = this.state ?? (this.error ? "failed" : !this.reads ? "loading" : "review");
    const read = (order, confirm = false) => (cx) => cx.spawn((task) => this.read(task, order, confirm));
    const send = (cx) => this.submit(cx);
    const panel = (title, note, primary, onPrimary, rows = [], secondary = "Close", onCancel = close) => ({ title, note, primary, onPrimary, rows, secondary, onCancel, state });
    const ended = list.find((r) => r.ended);
    const retry = read(this.order);
    if (state === "loading") return panel("Checking agents…", null, null, null, [], "Cancel");
    if (state === "empty") return this.order.wake ? panel("Wake", "That is no longer asleep.") : panel("Nothing to put away", `No agents are running in ${project ? "this project" : "this tab"}.`);
    if (state === "changed") return panel("The session changed", this.order.wake ? "Review the agents again before waking them." : `Review the agents again before putting ${project ? "the project" : "the tab"} away. Nothing was stopped.`, "Review again", retry);
    if (state === "offline") return panel(`${this.machine} is offline`, `Reconnect ${this.machine} to check which agents are still running. Nothing has been restarted.`, "Try again", retry);
    if (state === "failed") return panel(this.order.wake ? "Wake" : "Sleep", this.error, "Review again", retry);
    if (state === "shared") return panel(`Keep ${name} running`, `${name} can’t safely exit. Putting away the whole tab would also hide the other panes. ${name} can still work and use resources.`,
      "Review tab", read({ ...this.order, scope: "tab", back: this.order }), list);
    if (state === "sleeping" || state === "waking") return panel(state === "waking" ? `Waking ${who}…` : single ? `Putting ${name} to sleep…` : `Putting away ${who}…`, "You can close this window.");
    if (state === "saved") {
      const wake = { space: this.order.space, tab: this.order.tab, terminal: single ? first.terminal : null, only: list.map((r) => r.terminal) };
      return panel(single ? `${who} is asleep` : project ? `${who} put away` : "Tab put away", null, "Wake", read(wakeOrder(wake), true), list);
    }
    if (state === "wake") return panel(`Wake ${who}?`, WAKE, "Wake", send, list, "Cancel");
    if (state === "ended") return panel(`${ended.name} has stopped`, "The process ended while the tab was away. Wake can show the pane but can’t restore this conversation.", "Show pane", send);
    if (state === "done" && first?.unknown && list.length === 1) return panel(name, "The pane is open.");
    if (state === "done") return ended && list.length === 1 ? panel(ended.name, "The pane is open. No agent is running.")
      : panel(project || single ? `${who} is back` : "Tab restored", null, null, null, list);
    if (state === "partial") {
      const failed = list.filter((r) => r.outcome === "failed"), r = failed[0], machine = machineOf(r.terminal);
      const only = failed.map((f) => f.terminal);
      return panel(failed.length === 1 ? "One conversation is still asleep" : `${failed.length} conversations are still asleep`,
        r.prompt ? r.why : r.proof?.keep ? `Check ${r.name}’s connection and try again.` : `${r.name} couldn’t resume${machine ? ` on ${machine}` : ""}.${failed.length === 1 ? ` Try again for ${r.name} only.` : ""}`,
        failed.length === 1 ? `Retry ${r.name}` : "Try again", read({ ...this.order, only }, true), list);
    }
    const keep = list.some((r) => !r.resume), put = !project && !single && keep;
    const warning = put && list.length === 1 ? `${name} will stay open to keep this conversation. It can still work and use resources in the background.` : WARNING;
    const back = this.order.back;
    return panel(put ? "Put away this tab?" : `Sleep ${who}?`, keep ? warning : single ? "The pane stays open as a shell." : null,
      put ? "Put away" : "Sleep", send, list, back ? "Back" : "Cancel", back ? read(back) : close);
  }

  render() {
    const c = tokens(theme()), screen = this.screen();
    return dialog("kanso-sleep", c, {
      ...screen, focusHandle: this.handle, state: "default",
      body: [screen.state === "loading" ? skeletonOf({ shape: "list row", count: 3 })("kanso-skeleton", c) : null,
        screen.rows.length ? stack({ variant: "dialog list" }, screen.rows.map(line(screen.state)))("sl", c) : null],
      notes: screen.note ? [{ text: screen.note, tone: screen.state === "failed" ? "error" : "dim" }] : [],
      onKey: (e, cx) => {
        if (e.key === "enter" && screen.onPrimary) { cx.stop_propagation(); screen.onPrimary(cx); }
      },
    });
  }
}
