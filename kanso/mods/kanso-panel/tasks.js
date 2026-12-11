import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { theme, spaces, home, terminals, agents, window, run } from "herdr";
import { shownName } from "./marks.js";
import { G, T, PR, tokens } from "./ui.js";
import { row } from "./ui-row.js";
import { section } from "./ui-section.js";
import { stateBlock } from "./ui-state.js";
import { emptyState, skeletonOf } from "./kit.js";
import { scrollPage, pageHeader } from "./ui-page.js";
import { kdbOn, seenAddress, localAddress, q } from "./kdb.js";
import { runTodo, todoOn, olderThere } from "./todo-switch.js";
import { planAgents, planArgs, readPlans, planPrefix, planShape, planSql } from "./todo-plans.js";
import { mapSeries, tryOrAsync } from "./pure.js";
import { TODO_MS, FOLLOW_MS, SWITCH_MS, DONE, PROJECTS, placeOf, sameRows, withSpaces, ageOf, plansOf, stepState } from "./todo.js";
import { currentSteps, endedPlans, endedSteps } from "./todo-sql.js";
import { platformKnown, placeMatch } from "./platform-host.js";


const placeHere = (machine, folder) => placeOf(machine, folder, platformKnown);
const withOpenSpaces = (projects) => withSpaces(projects, spaces(), home(), platformKnown);
const folded = (rows) => rows.map((row) => ({ ...row, place: placeMatch(row.place) }));
const refolded = (keys) => Object.fromEntries(Object.entries(keys).map(([key, value]) => {
  const at = key.indexOf("|");
  return [at < 0 ? key : `${placeMatch(key.slice(0, at))}${key.slice(at)}`, value];
}));
const TODO_COLUMNS = "SELECT name FROM pragma_table_info('todos');";
const SHOW_PLANS = "Show agents' plans";
const NEXT_SHOWN = 3;
const ROWS_SHOWN = 20;
const ROWS_LEAST = 5;
const seconds = (ms) => Math.floor(ms / 1000);
const CHUNK = 20;
const chunked = (list) => [...Map.groupBy(list, (item) => item.on)].flatMap(([on, mine]) =>
  Array.from({ length: Math.ceil(mine.length / CHUNK) }, (_, i) => [on, mine.slice(i * CHUNK, (i + 1) * CHUNK)]));

export class Tasks {
  constructor(db) { this.db = db; }

  saveState() { return { folds: this.folds, more: this.more, opened: this.opened, ended: this.ended }; }
  restoreState(state) {
    if (!state || typeof state !== "object") return false;
    const kept = (field) => (state[field] && typeof state[field] === "object" ? state[field] : {});
    this.folds = refolded(kept("folds"));
    this.more = refolded(kept("more"));
    this.opened = kept("opened");
    this.ended = refolded(kept("ended"));
    return true;
  }

  init(cx) {
    this.folds ??= {};
    this.projects = null;
    this.todos = [];
    this.past = [];
    this.steps = {};
    this.kept = {};
    this.clears = 0;
    this.pages = {};
    this.timer = cx.timer;
    this.remote = {};
    this.agentsOn = {};
    this.asked = {};
    this.turns = {};
    this.checked = {};
    this.unread = {};
    this.more ??= {};
    this.opened ??= {};
    this.ended ??= {};
    this.named = new Map();
    this.shapes = {};
    this.cleared = null;
    this.front = this.frontKey();
    this.frontOn = this.frontMachine();
    this.switchOn(this.frontOn, cx);
    this.load(cx);
    cx.timer.every(TODO_MS, (next) => this.load(next));
    cx.timer.every(FOLLOW_MS, (next) => this.follow(next));
  }

  frontPlace() {
    const active = spaces().find((s) => s.active);
    return placeHere(active?.machine, active?.folder || home());
  }

  frontMachine() { return spaces().find((s) => s.active)?.machine ?? ""; }

  frontKey() { return `${spaces().find((s) => s.active)?.id ?? ""}|${this.frontPlace()}`; }

  spaceAgents() {
    const id = spaces().find((s) => s.active)?.id;
    const top = new Set(agents().filter((a) => id && a.space === id).map((a) => a.address));
    const under = (seen) => {
      const next = new Set([...seen, ...terminals().filter((k) => seen.has(k.parent)).map((k) => k.address)]);
      return next.size === seen.size ? seen : under(next);
    };
    return under(top);
  }

  viewedPlace() {
    const active = spaces().find((s) => s.active);
    if (active?.folder && (active.machine || placeHere(null, active.folder) !== placeHere(null, home()))) return this.frontProject();
    const mine = this.spaceAgents();
    const touched = (t) => Math.max(t.created ?? 0, t.started_at ?? 0, t.done_at ?? 0, t.last ?? 0);
    return [...this.todos, ...this.past].filter((t) => t.by && mine.has(seenAddress(t.by, t.on))).toSorted((a, b) => touched(b) - touched(a))[0]?.place ?? null;
  }

  shownSteps(place = this.viewedPlace()) {
    return place ? this.todos.filter((t) => t.place === place) : [];
  }

  frontProject() {
    const key = this.frontPlace();
    const holds = (place) => key === place || key.startsWith(`${place}/`);
    const places = [...(this.projects ?? []).filter((p) => !p.auto).map((p) => placeHere(p.machine, p.folder)), ...[...this.todos, ...this.past].map((t) => t.place)];
    return places.filter(holds).toSorted((a, b) => b.length - a.length)[0] ?? key;
  }

  scripted(machine) { return machine ? this.agentsOn[machine] !== "windows" : window()?.platform !== "windows"; }

  follow(cx) {
    const front = this.frontKey();
    if (front === this.front) return;
    this.front = front;
    if (this.projects) this.projects = withOpenSpaces(this.projects.filter((p) => !p.auto));
    const machine = this.frontMachine();
    if (machine !== this.frontOn) this.switchOn(machine, cx, true);
    this.frontOn = machine;
    cx.notify();
  }

  switchOn(machine, cx, again = false) {
    if (!this.scripted(machine) || this.turnOf(machine).busy || (!again && this.agentsOn[machine] != null)) return;
    const asked = (this.asked[machine] ?? 0) + 1;
    this.asked = { ...this.asked, [machine]: asked };
    this.checked = { ...this.checked, [machine]: Date.now() };
    cx.spawn(async (cx) => {
      const on = await todoOn(machine || null);
      if (this.asked[machine] !== asked) return;
      this.agentsOn = { ...this.agentsOn, [machine]: on };
      cx.notify();
    });
  }

  turnOf(machine) { return this.turns[machine] ?? {}; }

  setTurn(machine, turn) { this.turns = { ...this.turns, [machine]: turn }; }

  dbOn(machine) {
    if (!machine) return Promise.resolve(this.db);
    if (!this.remote[machine]) {
      const made = kdbOn(this.timer, machine);
      made.catch(() => { this.remote = Object.fromEntries(Object.entries(this.remote).filter(([m]) => m !== machine)); });
      this.remote = { ...this.remote, [machine]: made };
    }
    return this.remote[machine];
  }

  stepsOn(machine) {
    return tryOrAsync(async () => {
      const db = await this.dbOn(machine);
      const [todos, past] = await Promise.all([currentSteps, endedPlans].map(async (sql) => folded(await db.read(sql(machine, terminals())))));
      return { todos, past };
    });
  }

  async read() {
    const [projects, here] = await Promise.all([tryOrAsync(() => this.db.read(PROJECTS)), this.stepsOn("")]);
    const nextProjects = withOpenSpaces(projects ?? this.projects ?? []);
    const machines = [...new Set(nextProjects.map((p) => p.machine).filter(Boolean))];
    const there = await Promise.all(machines.map((m) => this.stepsOn(m)));
    const unread = Object.fromEntries(machines.map((m, i) => [m, !there[i]]));
    const found = ["", ...machines].map((on, i) => [on, [here, ...there][i]]);
    const kept = (field) => found.flatMap(([on, rows]) => rows?.[field] ?? this[field].filter((t) => t.on === on));
    const todos = kept("todos"), past = kept("past");
    if (this.projects && JSON.stringify([nextProjects, unread]) === JSON.stringify([this.projects, this.unread]) && sameRows(todos, this.todos) && sameRows(past, this.past)) return false;
    this.projects = withOpenSpaces(nextProjects.filter((p) => !p.auto));
    this.todos = todos;
    this.past = past;
    this.unread = unread;
    return true;
  }

  async stepsIn(plans, each) {
    return (await mapSeries(chunked(plans), async ([on, some]) => {
      const db = await this.dbOn(on);
      const rows = folded(await db.read(endedSteps(on, terminals(), some.map((plan) => plan.id))));
      await each?.(db, rows);
      return rows;
    })).flat();
  }

  openPlans() {
    const place = this.viewedPlace();
    return this.ended[`${place}|earlier`] ? this.past.filter((plan) => plan.place === place && this.ended[this.endedKey(plan)]) : [];
  }

  async readSteps(cx) {
    const missing = this.openPlans().filter((plan) => !this.steps[this.endedKey(plan)]);
    if (!missing.length) return;
    const found = await Promise.all(missing.map(async (plan) => [this.endedKey(plan), await tryOrAsync(() => this.stepsIn([plan]))]));
    this.steps = { ...this.steps, ...Object.fromEntries(found) };
    cx.notify();
  }

  async readAgentPlans(machine) {
    if (this.agentsOn[machine] !== true || !this.scripted(machine)) return;
    const live = planAgents(terminals(), (address) => localAddress(address, machine || null));
    if (!live.length) return;
    const r = await runTodo("plans", machine || null, planArgs(live));
    if (olderThere(r)) {
      this.setTurn(machine, { text: `${machine || "This computer"} has an older kansō: update it there to see its agents' plans.`, failed: true });
      return;
    }
    if (r.code !== 0) return;
    const since = new Map(live.map((a) => [a.who, a.since]));
    const now = Date.now();
    const changed = readPlans(r.stdout).map((plan) => ({ plan, key: `${machine}|${plan.who}|${planPrefix(plan)}`, shape: planShape(plan) }))
      .filter(({ key, shape }) => this.shapes[key] !== shape);
    if (!changed.length) return;
    try {
      await (await this.dbOn(machine)).sql(changed.flatMap(({ plan }) => planSql(plan, { now, since: since.get(plan.who), q })));
      this.shapes = { ...this.shapes, ...Object.fromEntries(changed.map(({ key, shape }) => [key, shape])) };
    } catch {}
  }

  load(cx) {
    const machine = this.frontMachine();
    if (Date.now() - (this.checked[machine] ?? 0) >= SWITCH_MS) this.switchOn(machine, cx, true);
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      try {
        await tryOrAsync(() => this.readAgentPlans(machine));
        if (await this.read()) cx.notify();
        await this.readSteps(cx);
        await this.keepNames();
      } finally { this.loading = false; }
    });
  }

  async keepNames() {
    const live = plansOf(this.withAgents(this.todos.filter((t) => t.by))).filter((plan) => !plan.gone)
      .map((plan) => ({ plan, name: this.agentName(plan), since: this.liveAt(plan.by, plan.on)?.created_ms }))
      .map((it) => ({ ...it, stale: it.plan.steps.filter((s) => s.by_name !== it.name || (s.by_since == null && it.since != null)) }))
      .map((it) => ({ ...it, key: `${it.plan.on}:${it.stale.map((s) => s.id).join(",")}` }))
      .filter(({ stale, key, name }) => stale.length && this.named.get(key) !== name);
    await Promise.all(live.map(async ({ plan, name, since, stale, key }) => {
      this.named.set(key, name);
      const sql = `UPDATE todos SET by_name=${q(name)}, by_since=coalesce(by_since, ${since == null ? "NULL" : Math.round(since)}) WHERE id IN (${stale.map((s) => q(s.id)).join(",")}) AND by=${q(plan.by)};`;
      try { await (await this.dbOn(plan.on || null)).sql(sql); } catch { this.named.delete(key); }
    }));
  }

  liveAt(by, on) {
    const address = seenAddress(by, on);
    return terminals().find((k) => k.address === address) ?? null;
  }

  withAgents(todos) {
    const running = new Map(terminals().map((k) => [k.address, k]));
    return todos.map((t) => {
      const k = t.by ? running.get(seenAddress(t.by, t.on)) : null;
      const since = k?.created_ms;
      const other = t.by_since != null && since != null ? Number(t.by_since) !== Number(since) : seconds(t.created) < seconds(since ?? 0);
      return { ...t, gone: Boolean(t.by) && (!k || other) };
    });
  }

  agentName(plan) {
    if (!plan.by) return "Steps without an agent";
    if (plan.gone) return plan.steps.find((s) => s.by_name)?.by_name ?? "";
    const address = seenAddress(plan.by, plan.on), k = this.liveAt(plan.by, plan.on);
    return shownName(address, { terminal: address, program: k?.program, title: k?.title });
  }

  goTo(plan) {
    const address = seenAddress(plan.by, plan.on);
    const pane = agents().find((a) => a.address === address)?.pane;
    if (pane) run("pane.focus", { pane });
    else run("terminal.peek", { terminal: address });
  }

  stepRow(step, c, now, gone, { lead = false, open = false } = {}) {
    const state = stepState(step);
    const working = state === "doing" && !gone;
    const told = lead || open;
    return row(`tasks-step-${step.id}`, c, {
      name: step.text, second: told ? step.detail || null : null, wrap: told, wrapSecond: told,
      icon: state === "done" ? "check" : working ? null : "circle", mark: working ? "working" : "none",
      dimmed: state === "done" || (!lead && !open && state === "next"), current: working,
      meta: ageOf(step.done_at ?? step.started_at ?? step.created, now),
      onClick: lead || !step.detail ? null : (cx) => this.toggle("opened", step.id, cx),
    });
  }

  toggle(field, key, cx) {
    this[field] = { ...this[field], [key]: !this[field][key] };
    cx.notify();
  }

  turnTo(key, start, cx) {
    this.pages = { ...this.pages, [key]: start };
    cx.notify();
  }

  paged(key, items, draw, c, size) {
    const wanted = Math.min(this.pages[key] ?? 0, Math.max(0, items.length - 1));
    const start = wanted - (wanted % size), end = start + size;
    const turn = (name, to) => row(`tasks-turn-${key}-${to}`, c, { name, icon: to < start ? "chevron-up" : "chevron-down", onClick: (cx) => this.turnTo(key, to, cx) });
    return [
      ...(start > 0 ? [turn(`Show previous ${size}`, start - size)] : []),
      ...items.slice(start, end).map(draw),
      ...(items.length > end ? [turn(`Show next ${Math.min(size, items.length - end)}`, end)] : []),
    ];
  }

  planKey(plan) { return `${plan.on}:${plan.by ?? ""}:${plan.gone ? "gone" : ""}`; }

  rowsEach(plans, place) {
    const keys = plans.map((plan) => `${place}|${this.planKey(plan)}`);
    const lists = keys.filter((key) => !this.folded(key)).length + keys.filter((key) => this.more[key]).length + Number(Boolean(this.ended[`${place}|earlier`]));
    return Math.max(ROWS_LEAST, Math.floor(ROWS_SHOWN / Math.max(1, lists)));
  }

  planBlock(plan, c, now, place, size) {
    const key = this.planKey(plan);
    const kept = `${place}|${key}`;
    const done = plan.steps.filter((s) => stepState(s) === "done");
    const open = plan.steps.filter((s) => stepState(s) !== "done");
    const started = open.filter((s) => stepState(s) === "doing").toSorted((a, b) => b.started_at - a.started_at);
    const lead = started[0] ?? open[0];
    const rest = open.filter((s) => s !== lead);
    const more = Boolean(this.more[kept]);
    const next = rest.slice(0, NEXT_SHOWN);
    const hidden = rest.length - next.length;
    const folded = this.folded(kept);
    const progress = `${done.length} of ${plan.steps.length} done`;
    const draw = (s) => this.stepRow(s, c, now, plan.gone, { open: Boolean(this.opened[s.id]) });
    const extra = rest.length > NEXT_SHOWN
      ? [row(`tasks-more-${key}`, c, { name: more ? "Fewer steps" : `${hidden} more ${hidden === 1 ? "step" : "steps"}`, level: 0, open: more, onClick: (cx) => this.toggle("more", kept, cx) })]
      : [];
    return v_flex().w_full().gap(G.sm)
      .child(this.agentHeader(plan, c, progress))
      .children(lead ? [this.stepRow(lead, c, now, plan.gone, { lead: true })] : [])
      .children(more ? this.paged(`${kept}|rest`, rest, draw, c, size) : next.map(draw))
      .children(extra)
      .children(done.length ? [row(`tasks-done-${key}`, c, { name: DONE, level: 0, open: !folded, chip: String(done.length), onClick: (cx) => this.fold(kept, cx) })] : [])
      .children(folded ? [] : this.paged(`${kept}|done`, done, draw, c, size));
  }

  agentHeader(plan, c, progress) {
    if (!plan.by) return section(c, this.agentName(plan), progress);
    return row(`tasks-agent-${plan.on}:${plan.by}`, c, {
      name: this.agentName(plan), group: true, meta: progress,
      action: { label: "Go to agent", kind: "quiet", onClick: () => this.goTo(plan) },
    });
  }

  endedKey(plan) { return `${plan.place}|${plan.on}:${plan.by}:gone:${plan.id}`; }

  toggleEnded(key, cx) {
    this.toggle("ended", key, cx);
    this.steps = Object.fromEntries(Object.entries(this.steps).filter(([kept]) => kept !== key));
    cx.spawn((cx) => this.readSteps(cx));
  }

  endedRows(plan, c, now) {
    const key = this.endedKey(plan);
    const open = Boolean(this.ended[key]), steps = this.steps[key];
    const header = () => row(`tasks-ended-${key}`, c, {
      name: plan.agent || plan.subject, second: plan.agent ? plan.subject : null, level: 0, open, meta: ageOf(plan.last, now),
      chip: plan.done === plan.total ? "Done" : `Stopped at ${plan.done} of ${plan.total}`,
      onClick: (cx) => this.toggleEnded(key, cx),
    });
    if (!open) return [header];
    if (!steps) return [header, () => (steps === null ? stateBlock(`tasks-unread-${key}`, c, { text: "Could not read these steps" }) : this.skeleton(c))];
    return [header, ...steps.map((s) => () => this.stepRow(s, c, now, true, { open: Boolean(this.opened[s.id]) }))];
  }

  earlierBlock(ended, c, now, place, size) {
    const key = `${place}|earlier`;
    const open = Boolean(this.ended[key]);
    const cleared = this.cleared?.place === place ? this.cleared : null;
    if (!ended.length && !cleared) return div();
    return v_flex().w_full().gap(G.sm)
      .children(ended.length ? [row("tasks-earlier", c, {
        name: "Earlier", level: 0, open, chip: String(ended.length),
        action: open ? { label: "Clear", kind: "quiet", onClick: (cx) => this.clear(ended, place, cx) } : null,
        onClick: (cx) => this.toggleEnded(key, cx),
      })] : [])
      .children(open ? this.paged(key, ended.flatMap((plan) => this.endedRows(plan, c, now)), (draw) => draw(), c, size) : [])
      .children(cleared ? [row("tasks-cleared", c, {
        name: cleared.failed ? "Undo did not reach the to-do list" : `Cleared ${cleared.plans} earlier ${cleared.plans === 1 ? "plan" : "plans"}`,
        icon: cleared.failed ? null : "check", dimmed: !cleared.failed, busy: Boolean(cleared.undoing),
        action: { label: cleared.failed ? "Try again" : "Undo", kind: "quiet", onClick: (cx) => this.undoClear(cx) },
      })] : []);
  }

  queued(cx, work) {
    this.writing = (this.writing ?? Promise.resolve()).then(work).catch(() => null);
    cx.spawn(async (cx) => {
      await this.writing;
      await this.read();
      cx.notify();
    });
  }

  release(id) { this.kept = Object.fromEntries(Object.entries(this.kept).filter(([kept]) => kept !== String(id))); }

  clear(ended, place, cx) {
    const id = this.clears;
    this.clears += 1;
    if (this.cleared && !this.cleared.undoing) this.release(this.cleared.id);
    this.kept = { ...this.kept, [id]: [] };
    this.cleared = { place, plans: ended.length, id };
    this.past = this.past.filter((plan) => !ended.includes(plan));
    cx.notify();
    this.queued(cx, () => this.stepsIn(ended, async (db, rows) => {
      if (this.kept[id]) this.kept = { ...this.kept, [id]: [...this.kept[id], ...rows] };
      await db.sql([`DELETE FROM todos WHERE id IN (${rows.map((s) => q(s.id)).join(",")});`]);
    }));
  }

  undoClear(cx) {
    const cleared = this.cleared;
    if (!cleared || cleared.undoing) return;
    const { id } = cleared;
    this.cleared = { ...cleared, undoing: true, failed: false };
    cx.notify();
    const value = (v) => (typeof v === "number" ? String(Math.round(v)) : q(v ?? null));
    const restore = (cols) => (s) => `INSERT OR IGNORE INTO todos(${cols.map((k) => `"${k}"`).join(",")}) VALUES(${cols.map((k) => value(s[k])).join(",")});`;
    this.queued(cx, async () => {
      const ok = await tryOrAsync(() => mapSeries(chunked(this.kept[id]), async ([on, some]) => {
        const db = await this.dbOn(on);
        const cols = (await db.read(TODO_COLUMNS)).map((c) => c.name);
        return db.sql(some.map(restore(cols)));
      }));
      if (ok || this.cleared?.id !== id) this.release(id);
      if (this.cleared?.id === id) this.cleared = ok ? null : { ...cleared, undoing: false, failed: true };
    });
  }

  folded(project) { return this.folds[project] ?? true; }

  fold(project, cx) {
    this.folds = { ...this.folds, [project]: !this.folded(project) };
    cx.notify();
  }

  turnOn(cx) {
    const machine = this.frontMachine();
    if (this.turnOf(machine).busy) return;
    this.setTurn(machine, { busy: true });
    this.asked = { ...this.asked, [machine]: (this.asked[machine] ?? 0) + 1 };
    cx.notify();
    cx.spawn(async (cx) => {
      if (olderThere(await runTodo("plans", machine || null))) {
        this.setTurn(machine, { text: `${machine || "This computer"} has an older kansō: update it there, then turn this on again.`, failed: true });
        cx.notify();
        return;
      }
      const r = await runTodo("install", machine || null);
      const on = await todoOn(machine || null);
      this.agentsOn = { ...this.agentsOn, [machine]: on };
      const warned = r.code === 0 ? "" : String(r.stderr || r.stdout || "It could not be turned on").trim().split("\n").at(-1);
      this.setTurn(machine, warned ? { text: warned, failed: true } : {});
      cx.notify();
    });
  }

  emptyBlock(c, listed) {
    const machine = this.frontMachine(), turn = this.turnOf(machine), agentsOn = this.agentsOn[machine];
    if (!this.scripted(machine)) return listed ? div() : emptyState({ text: "Each agent's plan for this project shows here" })("tasks-none", c);
    const action = turn.busy || agentsOn ? "" : SHOW_PLANS;
    const text = agentsOn ? "No agent has a plan for this project yet" : "Turn this on and Claude Code, Codex and Pi keep their plan as they work, and Tasks shows it step by step";
    const control = listed
      ? (action ? row("tasks-switch", c, { name: action, icon: "power", onClick: (cx) => this.turnOn(cx) }) : div())
      : emptyState({ text, action })("tasks-none", c, { onClick: (cx) => this.turnOn(cx) });
    return v_flex().w_full().gap(G.sm)
      .child(control)
      .children(turn.text ? [turn.failed ? stateBlock("tasks-turned", c, { text: turn.text }) : div().text_size(T.body).text_color(c.dim).text_center().child(turn.text)] : []);
  }

  skeleton(c) { return skeletonOf({ shape: "two lines", count: 4 })("kanso-skeleton", c); }

  render() {
    const c = tokens(theme()), now = Date.now();
    const place = this.viewedPlace();
    const plans = plansOf(this.withAgents(this.shownSteps(place)));
    const past = this.past.filter((plan) => plan.place === place);
    const listed = plans.length + past.length;
    const size = this.rowsEach(plans, place);
    const machine = this.frontMachine(), unread = Boolean(machine) && this.unread[machine];
    const warned = unread ? [stateBlock("tasks-unread", c, { text: listed ? `Could not reach ${machine}; these steps may be out of date` : `Could not reach ${machine} to read its plans` })] : [];
    const body = !this.projects ? this.skeleton(c)
      : v_flex().w_full().gap(G.xl).children([
        ...warned,
        ...plans.map((plan) => this.planBlock(plan, c, now, place, size)),
        this.earlierBlock(past, c, now, place, size),
        ...(unread && !listed ? [] : [this.emptyBlock(c, listed > 0)]),
      ]);
    return scrollPage.call(this, "kanso-tasks", c, true, (column) => column
      .child(pageHeader(div().text_size(PR.title).text_color(c.text).child("Tasks"), []))
      .child(body));
  }
}
