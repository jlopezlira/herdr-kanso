import { View } from "gpui-kit";
import { v_flex, ScrollHandle } from "gpui-base";
import { spaces, panes, terminals, focused, run, hc, theme, props, closeOverlay } from "herdr";
import { menuList, menuHeading } from "./ui-menu.js";
import { TextField, field } from "./ui-field.js";
import { G, tokens } from "./ui.js";
import { shownName, helperName, subStatus } from "./marks.js";
import { listedMachines } from "./machines.js";
import { plural } from "./pure.js";
import { GOTO_ROWS, gotoRows, pickable, startAt, stepped } from "./goto-model.js";

const FOCUS_AGAIN_MS = 600;
const nameOf = (pane) => shownName(pane.terminal, pane);
const headingOf = (space) => [space.name, space.machine].filter(Boolean).join(" \u{b7} ");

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
    this.find.on("submit", (_e, next) => this.go(pickable(this.rows())[this.at], next));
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
    const list = pickable(rows);
    this.at = Math.min(Math.max(0, at), Math.max(0, list.length - 1));
    if (reveal) this.scroll.scroll_to_item(rows.indexOf(list[this.at]));
  }

  close() {
    closeOverlay(props().overlay);
  }

  go(row, cx) {
    if (!row) return;
    if (row.kind === "earlier") {
      this.earlier = !this.earlier;
      this.pick(this.rows(), pickable(this.rows()).findIndex((each) => each.kind === "earlier"));
      this.find.focus();
      cx?.notify();
      return;
    }
    this.close();
    if (row.kind === "pane") run("pane.focus", { pane: row.pane });
    else if (row.kind === "helper") run("terminal.peek", { terminal: row.address });
    else if (row.kind === "tab") run("tab.select", { id: row.tab.id });
    else if (row.kind === "new") run("tab.new");
    else if (row.kind === "space") run("space.new", { machine: row.machine ?? "" });
  }

  shut(row) {
    if (!row?.tab) return;
    this.close();
    run("tab.close", { id: row.tab.id });
  }

  line(row, lit) {
    const selected = row === lit;
    const onClick = (cx) => this.go(row, cx);
    if (row.kind === "head") return { heading: headingOf(row.space) };
    if (row.kind === "earlier") return { icon: row.open ? "chevron-up" : "chevron-down", label: `Earlier: ${plural(row.count, "quiet project", "quiet projects")}`, selected, onClick };
    if (row.kind === "new") return { icon: "plus", label: "New tab", selected, onClick };
    if (row.kind === "space") return { icon: "plus", label: row.machine ? `New project on ${row.machine}` : "New project", selected, onClick };
    return { icon: row.program?.icon ?? null, label: row.name, hint: row.place ?? null, mark: row.status, checked: row.here, selected, onClick };
  }

  render() {
    const c = tokens(theme());
    const rows = this.rows();
    const list = pickable(rows);
    this.pick(rows, this.at ?? startAt(rows, this.query), this.at === null);
    const lit = list[this.at];
    const lines = rows.map((row) => this.line(row, lit));
    const move = (by) => this.pick(rows, stepped(this.at, by, list.length));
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
      .child(menuList("kanso-goto-list", { items: [{ scroll: lines, rows: Math.min(lines.length, GOTO_ROWS), handle: this.scroll }] }, c));
  }
}
