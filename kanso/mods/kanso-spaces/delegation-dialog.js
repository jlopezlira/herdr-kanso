import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, machines, openOverlay, props, run, terminals } from "herdr";
import { DIALOG, G, T, tokens } from "./ui.js";
import { button } from "./ui-button.js";
import { choices, field, labelled, TextField } from "./ui-field.js";
import { dialog, statusNotes } from "./ui-dialog.js";
import { row, stack } from "./kit.js";
import { classify, deliver, MAY_HAVE_ARRIVED, reachable, sendKey, waitingNote } from "./deliver.js";
import { afterMount } from "./pure.js";
import { newId } from "./kdb.js";
import { belongsToDelegation, delegationStatus, delegationTitle, deliveryOf, deliveryRefused } from "./delegation-model.js";
import { checkDelegation, delegatedTerminal, delegationAgents, delegationDb, delegationParent, showDelegationReview, startDelegation } from "./delegation-launch.js";
import { acceptResult, claimDelivery, delegatedTask, delegatedTasks, finishDelivery, recordResult } from "./delegation-store.js";

export const openDelegation = (options) => openOverlay({ mod: "kanso-spaces", kind: "dialog", width: DIALOG.wide, props: { delegation: options } });
const pending = (task) => ["launching", "unconfirmed"].includes(task.state);
const statusOf = (terminal) => terminal?.status?.state ?? terminal?.status;
const line = (text, c) => div().text_size(T.body).text_color(c.dim).child(text);
const close = () => closeOverlay(props().overlay);

export class DelegationDialog {
  constructor(options, cx) {
    this.options = options;
    this.machine = options.place?.machine || options.machine || null;
    this.mode = options.mode;
    this.handle = cx.focus_handle();
    this.page = [];
    this.before = [];
    this.id = options.id ?? newId();
    if (this.mode === "start") {
      this.brief = this.input("", "Describe the task and expected result", true);
      this.base = this.input("HEAD", "Branch or commit");
      afterMount(cx, (cx) => this.brief.focus());
      afterMount(cx, (cx) => this.work(cx, "Finding installed agents…", async (cx) => {
        const list = await delegationAgents(cx.timer, this.machine);
        if (!Array.isArray(list)) throw new Error("The installed agents could not be read.");
        this.agents = list.filter((agent) => agent.installed && agent.run?.length);
        this.agent = this.agents[0]?.key;
      }));
    } else {
      this.handle.focus();
      afterMount(cx, (cx) => this.work(cx, "Reading delegated tasks…", (cx) => this.mode === "list"
        ? this.readPage(cx) : this.readTask(cx, this.id, true, options.mode === "result")));
    }
  }

  input(value, placeholder, multiline = false, limit = multiline ? 4000 : 1000) {
    const text = new TextField({ value, placeholder }, { multiline, limit });
    text.on("change", (_e, cx) => cx.notify());
    return text;
  }

  work(cx, busy, action) {
    if (this.busy) return;
    this.busy = busy;
    this.error = null;
    this.notice = null;
    cx.notify();
    cx.spawn(async (cx) => {
      try { await action(cx); }
      catch (error) { this.error = String(error?.message ?? error); }
      finally { this.busy = null; cx.notify(); }
    });
  }

  async database(cx) {
    this.db ??= await delegationDb(cx.timer, this.machine);
    return this.db;
  }

  async readPage(cx) {
    this.page = await delegatedTasks(await this.database(cx), this.options.place.folder, this.before.at(-1));
    this.mode = "list";
  }

  async readTask(cx, id, recover = false, editResult = false) {
    const db = await this.database(cx);
    const saved = await delegatedTask(db, id);
    const reconcile = recover && saved && pending(saved);
    if (reconcile) await checkDelegation(cx.timer, db, saved, this.machine).catch(() => null);
    const task = reconcile ? await delegatedTask(db, id) : saved;
    const last = task?.child && !this.terminal(task) ? await delegatedTerminal(cx.timer, task, this.machine) : null;
    this.finished = last?.state === "finished" ? last : null;
    this.task = task;
    this.mode = "view";
    this.edit = null;
    if (editResult && ["active", "review", "changes", "needs-task"].includes(task?.state)) this.editResult(cx);
    if (task?.state === "review") void showDelegationReview(cx.timer, task, this.machine).catch(() => null);
  }

  start(cx) {
    const agent = this.agents?.find((agent) => agent.key === this.agent);
    const task = this.brief.value().trim();
    if (!task || !agent || (this.tree && !this.base.value().trim())) return;
    this.work(cx, "Starting delegated agent…", async (cx) => {
      const db = await this.database(cx);
      await startDelegation(cx.timer, db, { ...this.options, id: this.id, task, agent, from: this.tree ? this.base.value().trim() : "" });
      await this.readTask(cx, this.id, true);
    });
  }

  terminal(task = this.task, snapshot = terminals()) {
    if (!task?.child) return null;
    return snapshot.find((terminal) => belongsToDelegation(terminal, task, this.machine)) ?? null;
  }

  focusAgent(cx, parent = false) {
    this.work(cx, "Finding the agent…", async (cx) => {
      const terminal = await (parent ? delegationParent : delegatedTerminal)(cx.timer, this.task, this.machine);
      if (terminal?.state !== "live") throw new Error("The agent is no longer available.");
      close();
      run("agent.focus", { terminal: terminal.address });
    });
  }

  editResult(cx) {
    this.notice = null;
    this.edit = "result";
    this.summary = this.input(this.task.state === "review" ? this.task.result : "", "What did the agent deliver?", true);
    this.reference = this.input(this.task.state === "review" ? this.task.reference : "", "Path, branch, or diff");
    afterMount(cx, () => this.summary.focus());
    cx.notify();
  }

  saveResult(cx) {
    const result = this.summary.value().trim(), reference = this.reference.value().trim();
    if (!result || !reference) return;
    this.work(cx, "Saving the result…", async (cx) => {
      const task = this.task;
      await this.refreshResult(cx, task.id, recordResult(await this.database(cx), task, { result, reference }));
    });
  }

  accept(cx) {
    this.work(cx, "Accepting the result…", async (cx) => {
      const task = this.task;
      await this.refreshResult(cx, task.id, acceptResult(await this.database(cx), task), true);
    });
  }

  async refreshResult(cx, id, write, updateBadge = false) {
    const saved = await write;
    await this.readTask(cx, id);
    if (!saved) throw new Error("This task changed. Review its current state.");
    if (updateBadge) await showDelegationReview(cx.timer, this.task, this.machine);
  }

  compose(cx, edit) {
    this.notice = null;
    this.edit = edit;
    const draft = edit === "return"
      ? `Result for: ${delegationTitle(this.task.task)}\n\n${this.task.result}\n\n${this.task.reference}`
      : edit === "brief" ? this.task.task : "";
    this.message = this.input(draft, "Message", true, 6000);
    afterMount(cx, () => this.message.focus());
    cx.notify();
  }

  send(cx) {
    const message = this.message.value().trim();
    if (!message) return;
    this.work(cx, "Sending…", async (cx) => {
      const task = this.task, edit = this.edit, db = await this.database(cx);
      const terminal = edit === "return"
        ? await delegationParent(cx.timer, task, this.machine)
        : await delegatedTerminal(cx.timer, task, this.machine);
      if (terminal?.state !== "live") throw new Error("The recipient is no longer available.");
      const snapshot = terminals().find((item) => item.address === terminal.address);
      const recipient = classify([snapshot, { ...terminal, status: statusOf(terminal) }], { reachable: reachable(terminal.address, machines()) });
      if (recipient === "waiting") throw new Error(waitingNote([edit === "return" ? "The parent agent" : task.agent]));
      if (recipient !== "ready") throw new Error("The recipient is no longer available as an agent.");
      const claim = await claimDelivery(db, task, edit);
      if (!claim) return this.refreshResult(cx, task.id, false);
      this.task = { ...task, ...claim, delivery_waiting: true };
      this.edit = null;
      const reply = await deliver(cx.timer, terminal.address, message, "you");
      const sent = reply.code === 0;
      if (!sent && !deliveryRefused(reply)) throw new Error(`Delivery was not confirmed. Check the conversation because ${MAY_HAVE_ARRIVED}.`);
      await this.refreshResult(cx, task.id, finishDelivery(db, claim, sent), sent && edit === "changes");
      if (!sent) throw new Error(String(reply.stderr || reply.stdout || "The message could not be sent.").trim());
      this.notice = edit === "return" ? "Result sent to the parent agent." : edit === "changes" ? "Changes requested." : "Task sent.";
    });
  }

  confirmDelivery(cx, sent) {
    this.work(cx, "Saving the delivery status…", async (cx) => {
      const task = this.task;
      await this.refreshResult(cx, task.id, finishDelivery(await this.database(cx), task, sent, true), true);
    });
  }

  actions(c, actions) {
    return h_flex().flex_wrap().gap(G.xs).children(actions.filter(Boolean).map(([id, text, act]) =>
      button(`delegate-${id}`, text, act, c, { kind: "tonal", small: true, disabled: Boolean(this.busy) })));
  }

  startView(c) {
    const { place, name, cwd, branch } = this.options;
    const select = (key, cx) => { this.agent = key; cx.notify(); };
    const tree = (key, cx) => { this.tree = key === "worktree"; cx.notify(); };
    const where = [{ key: "checkout", label: "Current checkout" }, { key: "worktree", label: "Separate worktree" }];
    return {
      title: "Delegate a task",
      scope: [name, place.name, this.machine || "This computer"].filter(Boolean).join(" · "),
      body: [
        this.agents?.length ? labelled("Agent", choices("delegate-agent", this.agents.map((a) => ({ key: a.key, label: a.name })), (key) => key === this.agent, select, c), c) : null,
        labelled("Checkout", choices("delegate-checkout", where, (key) => (key === "worktree") === Boolean(this.tree), tree, c), c),
        line([cwd, branch].filter(Boolean).join(" · "), c),
        this.tree && field("delegate-base", this.base, c, { label: "Base for the worktree" }),
        field("delegate-task", this.brief, c, { label: "Task" }),
      ],
      hint: this.agents?.length === 0 ? "No supported agents are installed on this computer." : null,
      primary: "Delegate", onPrimary: (cx) => this.start(cx),
      enabled: Boolean(this.agent && this.brief.value().trim() && (!this.tree || this.base.value().trim())),
    };
  }

  listView(c) {
    const terms = terminals(), rows = this.page.slice(0, 8);
    const turnPage = (cx, back) => this.work(cx, "Reading delegated tasks…", async (cx) => {
      this.before = back ? this.before.slice(0, -1) : [...this.before, rows.at(-1)];
      await this.readPage(cx);
    });
    return {
      title: "Delegated tasks", scope: this.options.place.name,
      primary: this.error ? "Try again" : null, enabled: true,
      onPrimary: (cx) => this.work(cx, "Reading delegated tasks…", (cx) => this.readPage(cx)),
      body: [
        rows.length ? stack({ variant: "dialog list", scroll: true }, rows.map((task) =>
          row({ name: delegationTitle(task.task), detail: task.agent, meta: delegationStatus(task, this.terminal(task, terms)) })(
            `delegate-row-${task.id}`, c, { onClick: (cx) => this.work(cx, "Reading the task…", (cx) => this.readTask(cx, task.id, true)) }),
        ))("delegate-list", c) : null,
        this.actions(c, [this.before.length && ["back-page", "Previous tasks", (cx) => turnPage(cx, true)],
          this.page.length > 8 && ["next-page", "Older tasks", (cx) => turnPage(cx, false)]]),
      ],
      hint: !rows.length && !this.busy ? "No delegated tasks in this project." : null,
    };
  }

  taskView(c) {
    const task = this.task;
    if (!task) return {
      title: "Delegated task", hint: this.busy ? null : "This task could not be found.",
      primary: this.error ? "Try again" : null, enabled: true,
      onPrimary: (cx) => this.work(cx, "Reading the task…", (cx) => this.readTask(cx, this.id, true, this.options.mode === "result")),
    };
    const terminal = this.terminal() ?? this.finished, live = terminal?.state === "live";
    const delivery = deliveryOf(task);
    const scope = [task.agent, delegationStatus(task, terminal)].join(" · ");
    const title = delegationTitle(task.task);
    if (this.edit === "result") return {
      title: "Record the result", scope: title,
      body: [field("delegate-summary", this.summary, c, { label: "Summary" }), field("delegate-reference", this.reference, c, { label: "Path, branch, or diff" })],
      primary: "Save for review", onPrimary: (cx) => this.saveResult(cx),
      enabled: Boolean(this.summary.value().trim() && this.reference.value().trim()),
    };
    if (this.edit) return {
      title: this.edit === "return" ? "Send to the parent agent" : this.edit === "changes" ? "Request changes" : "Send the task",
      scope: title, body: [field("delegate-message", this.message, c, { label: "Message" })],
      primary: "Send", onPrimary: (cx) => this.send(cx), enabled: Boolean(this.message.value().trim()),
    };
    const deliveryHint = task.delivery_waiting
      ? "Check again shortly for the delivery status."
      : "Check the conversation, then confirm whether the message arrived.";
    const primary = delivery ? (task.delivery_waiting ? null : "Mark as delivered") : task.state === "review" ? "Accept result" : null;
    return {
      title, scope, hint: delivery ? deliveryHint : task.detail,
      body: [
        task.task !== title && labelled("Task", line(task.task, c), c),
        task.result && labelled("Result", line(task.result, c), c),
        task.reference && labelled("Path, branch, or diff", line(task.reference, c), c),
        this.actions(c, [
          live && ["open", "Open child", (cx) => this.focusAgent(cx)],
          delivery?.action === "return" && ["parent", "Open parent", (cx) => this.focusAgent(cx, true)],
          task.reference && ["copy", "Copy reference", (cx) => cx.write_to_clipboard(task.reference)],
          pending(task) && ["check", "Check launch", (cx) => this.work(cx, "Looking for the original agent…", (cx) => this.readTask(cx, task.id, true))],
          delivery && task.delivery_waiting && ["check-delivery", "Check delivery", (cx) => this.work(cx, "Checking delivery…", (cx) => this.readTask(cx, task.id))],
          delivery && !task.delivery_waiting && ["unsent", "Mark as unsent", (cx) => this.confirmDelivery(cx, false)],
          task.state === "needs-task" && live && ["brief", "Send task", (cx) => this.compose(cx, "brief")],
          ["active", "review", "changes", "needs-task"].includes(task.state) && ["result", task.state === "review" ? "Edit result" : "Record result", (cx) => this.editResult(cx)],
          task.state === "review" && ["return", "Send result to parent", (cx) => this.compose(cx, "return")],
          task.state === "review" && live && ["changes", "Request changes", (cx) => this.compose(cx, "changes")],
        ]),
      ],
      primary, enabled: true, onPrimary: (cx) => delivery ? this.confirmDelivery(cx, true) : this.accept(cx),
    };
  }

  cancel(cx) {
    if (this.edit) { this.edit = null; this.error = null; cx.notify(); }
    else if (this.mode === "view" && this.options.mode === "list") this.work(cx, "Reading delegated tasks…", (cx) => this.readPage(cx));
    else close();
  }

  draw(theme) {
    const c = tokens(theme);
    const view = this.mode === "start" ? this.startView(c) : this.mode === "list" ? this.listView(c) : this.taskView(c);
    const { enabled, hint, ...content } = view;
    return dialog("delegation", c, {
      ...content, held: Boolean(this.busy), state: this.busy ? "loading" : enabled ? "default" : "disabled",
      notes: [...statusNotes({ busy: this.busy, error: this.error }), ...[hint, this.notice].filter(Boolean).map((text) => ({ text }))],
      secondary: this.edit ? "Cancel" : this.mode === "view" && this.options.mode === "list" ? "Back" : "Close",
      onCancel: (cx) => this.cancel(cx), focusHandle: this.handle,
      onKey: (e, cx) => {
        if (!this.busy && enabled && content.primary && sendKey(e)) {
          cx.stop_propagation();
          content.onPrimary(cx);
        }
      },
    });
  }
}
