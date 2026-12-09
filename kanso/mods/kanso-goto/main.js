import { View } from "gpui-kit";
import { v_flex, ScrollHandle } from "gpui-base";
import { spaces, panes, terminals, focused, run, hc, theme, props, closeOverlay } from "herdr";
import { menuHeading } from "./ui-menu.js";
import { TextField, field } from "./ui-field.js";
import { G, H, tokens } from "./ui.js";
import { row as kitRow } from "./kit.js";
import { projectRow } from "./project-row.js";
import { sessionRow } from "./session-row.js";
import { shownName, helperName, subStatus, programOf } from "./marks.js";
import { listedMachines } from "./machines.js";
import { plural } from "./pure.js";
import { GOTO_ROWS, gotoRows, startAt, stepped } from "./goto-model.js";

const FOCUS_AGAIN_MS = 600;
const nameOf = (pane) => shownName(pane.terminal, pane);

const ACTIONS = {
  earlier: (row) => ({ icon: row.open ? "lu-chevron-up" : "lu-chevron-down", name: `Earlier: ${plural(row.count, "quiet project", "quiet projects")}` }),
  new: () => ({ icon: "lu-plus", name: "New tab" }),
  space: (row) => ({ icon: "lu-plus", name: row.machine ? `New project on ${row.machine}` : "New project" }),
};

const GOES = {
  project: (row) => run("space.select", { id: row.space.id }),
  pane: (row) => run("pane.focus", { pane: row.pane }),
  helper: (row) => run("terminal.peek", { terminal: row.address }),
  tab: (row) => run("tab.select", { id: row.tab.id }),
  new: () => run("tab.new"),
  space: (row) => run("space.new", { machine: row.machine ?? "" }),
};

export default class GoTo extends View {
  init(_props, cx) {
    this.query = "";
    this.earlier = false;
    this.machines = [];
    this.at = null;
    this.scroll = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.find = new TextField({ placeholder: "Go to a project, tab or agent" });
    this.find.on("change", (_e, next) => {
      this.query = this.find.value();
      this.pick(this.rows(), startAt(this.rows(), this.query));
      next.notify();
    });
    this.find.on("submit", (_e, next) => this.go(this.rows()[this.at], next));
    this.find.focus();
    cx.timer.after(FOCUS_AGAIN_MS, () => this.find.focus());
    cx.timer.after(0, (next) => next.spawn(async (task) => {
      const listed = listedMachines(await hc(["machine", "ls", "--json"]).catch(() => null));
      this.machines = listed.filter((row) => row.state === "connected").map((row) => row.name);
      task.notify();
    }));
  }

  rows() {
    return gotoRows({ spaces: spaces(), panes: panes(), terminals: terminals(), nameOf, helperName, helperStatus: subStatus, current: focused()?.terminal ?? null, query: this.query, earlier: this.earlier, machines: this.machines });
  }

  pick(rows, at, reveal = true) {
    this.at = Math.min(Math.max(0, at), Math.max(0, rows.length - 1));
    if (reveal) this.scroll.scroll_to_item(this.at);
  }

  close() {
    closeOverlay(props().overlay);
  }

  go(row, cx) {
    if (!row) return;
    if (row.kind === "earlier") {
      this.earlier = !this.earlier;
      this.pick(this.rows(), this.rows().findIndex((each) => each.kind === "earlier"));
      this.find.focus();
      cx?.notify();
      return;
    }
    this.close();
    GOES[row.kind]?.(row);
  }

  shut(row) {
    if (!row?.tab) return;
    this.close();
    run("tab.close", { id: row.tab.id });
  }

  line(row, i, selected, c) {
    const id = `kanso-goto-row-${i}`;
    const more = { onClick: (cx) => this.go(row, cx) };
    if (row.kind === "project") return projectRow({ name: row.name, machine: row.machine, selected })(id, c, more);
    if (ACTIONS[row.kind]) return kitRow({ ...ACTIONS[row.kind](row), names: true, nameInk: "muted", selected })(id, c, more);
    return sessionRow({ program: programOf(row), name: row.name, status: row.status ?? "none", depth: row.depth, guides: row.guides, place: row.place, checked: row.here, selected, pinnable: false, menu: false })(id, c, more);
  }

  render() {
    const c = tokens(theme());
    const rows = this.rows();
    this.pick(rows, this.at ?? startAt(rows, this.query), this.at === null);
    const move = (by) => this.pick(rows, stepped(this.at, by, rows.length));
    const lit = rows[this.at];
    return v_flex().id("kanso-goto").track_focus(this.handle).w_full().min_h(0).gap(G.xs).p(G.xs).bg(c.popover)
      .on_key_down((e, next) => {
        const k = e.key;
        if (k === "escape") this.close();
        else if (k === "down" || k === "up") move(k === "up" ? -1 : 1);
        else if (k === "d" && e.modifiers?.control) this.shut(lit);
        else return;
        next.stop_propagation();
        next.notify();
      })
      .child(menuHeading("Go to", c))
      .child(v_flex().p(G.xs).child(field("kanso-goto-find", this.find, c, { lead: "search", icon: "x", iconTip: "Close", onIcon: () => this.close(), spoken: "Go to" })))
      .child(v_flex().id("kanso-goto-list").flex_none().h(H.line * Math.min(rows.length, GOTO_ROWS)).px(G.sm).overflow_y_scrollbar().track_scroll(this.scroll)
        .children(rows.map((row, i) => this.line(row, i, row === lit, c))));
  }
}
