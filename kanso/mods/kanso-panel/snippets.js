import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, hc, theme, focused, terminals, spaces, knownAgents, pickFolder } from "herdr";
import { G, PR, tokens } from "./ui.js";
import { button, iconButton, quietLink } from "./ui-button.js";
import { choices, field, labelled, TextField } from "./ui-field.js";
import { row } from "./ui-row.js";
import { segmented } from "./ui-tab.js";
import { stateBlock, undoLine } from "./ui-state.js";
import { emptyState, skeletonOf } from "./kit.js";
import { backRow, listBones, pageHeader, scrollPage } from "./ui-page.js";
import { homeOn, serviceOn } from "./platform-host.js";
import { snippetApi } from "./platform-snippets.js";
import { viewerFor } from "./platform-viewer.js";
import { location, tilde } from "./lib.js";
import { tryOrAsync } from "./pure.js";
import { newId } from "./kdb.js";
import { BLANK, KINDS, PLACES, firstLine, folderAt, inOrder, isComplete, isPrompt, kept, opensTab, promptArgv, without } from "./snippets-model.js";

const COPIED_MS = 1500;
const activeSpace = () => spaces().find((s) => s.active) ?? null;
const machineNow = () => activeSpace()?.machine || null;
const wordsOf = (error) => String(error?.message ?? error);

async function sendHere(command) {
  const terminal = terminals().find((k) => k.address === focused()?.terminal);
  if (!terminal) throw new Error("Focus a terminal to run this command in");
  if (terminal.program?.agent) throw new Error("An agent is in the focused terminal; focus a shell to run this command");
  const sent = await hc(["send", terminal.address, "--", command]);
  if (sent.code !== 0) throw new Error(String(sent.stderr || sent.stdout || "The terminal refused the command").trim());
}

async function agentArgv(key, machine) {
  const agent = (await knownAgents({ on: machine })).find((a) => a.key === key);
  if (!agent) throw new Error(`Its agent is not on ${machine ?? "this computer"}; choose another one in the snippet`);
  return (await viewerFor(machine))(promptArgv(agent.run));
}

const focusedFolder = (machine) => {
  const { cwd, on } = location();
  return on === machine ? cwd : null;
};

async function openIn(snippet) {
  const space = activeSpace(), machine = machineNow();
  const api = await serviceOn(snippetApi, machine);
  const folder = snippet.folder ? folderAt(snippet.folder, await homeOn(machine)) : focusedFolder(machine);
  if (snippet.folder && !(await api.folderThere(folder))) throw new Error(`${snippet.folder} is not a folder on ${machine ?? "this computer"}`);
  const starts = isPrompt(snippet) ? { argv: await agentArgv(snippet.agent, machine), task: snippet.body } : { argv: api.shell(snippet.body) };
  run("tab.new", { name: snippet.name, ...(space ? { space: space.id } : {}), ...(folder ? { folder } : {}), ...starts });
}

export class Snippets {
  constructor(db) { this.db = db; }

  init(cx) {
    this.list = null;
    this.draft = null;
    this.agents = null;
    this.failure = null;
    this.removed = [];
    this.pending = null;
    this.hovered = null;
    this.copied = null;
    cx.timer.after(0, (next) => this.load(next));
  }

  load(cx) {
    cx.spawn(async (cx) => {
      const rows = await tryOrAsync(() => this.db.snippets());
      this.failure = rows ? null : { text: "Could not read your snippets", fix: "Try again", onClick: (next) => this.load(next) };
      this.list = rows ?? this.list;
      cx.notify();
    });
  }

  fail(text, error, cx) {
    this.failure = { text, source: wordsOf(error) };
    cx.notify();
  }

  attempt(text, cx, work, back = () => {}) {
    this.failure = null;
    cx.notify();
    cx.spawn(async (cx) => {
      try { await work(); } catch (error) { await back(); this.fail(text, error, cx); }
      this.pending = null;
      cx.notify();
    });
  }

  write(id, next, text, cx, work, back = () => {}) {
    const was = this.list;
    this.list = next;
    this.pending = id;
    this.attempt(text, cx, work, async () => { this.list = (await tryOrAsync(() => this.db.snippets())) ?? was; back(); });
  }

  start(snippet, cx) {
    this.attempt(`Could not run ${snippet.name}`, cx, () => (opensTab(snippet) ? openIn(snippet) : sendHere(snippet.body)));
  }

  edit(snippet, cx) {
    const changed = (key) => (_e, cx) => this.change({ [key]: this.fields[key].value() }, cx);
    this.draft = { ...BLANK, ...snippet };
    this.failure = null;
    this.fields = {
      name: new TextField({ value: this.draft.name }),
      body: new TextField({ value: this.draft.body }, { multiline: true }),
      folder: new TextField({ value: this.draft.folder, placeholder: "The focused terminal's" }),
    };
    for (const [key, text] of Object.entries(this.fields)) text.on("change", changed(key));
    if (isPrompt(this.draft)) this.askAgents(cx);
    cx.notify();
  }

  change(patch, cx) {
    this.draft = { ...this.draft, ...patch };
    if (patch.kind === "prompt") this.askAgents(cx);
    cx.notify();
  }

  close(cx) {
    this.draft = null;
    this.failure = null;
    cx.notify();
  }

  askAgents(cx) {
    this.agents = null;
    cx.spawn(async (cx) => {
      const found = await tryOrAsync(() => knownAgents({ on: machineNow() }));
      this.agents = found ? found.filter((a) => a.installed) : [];
      this.agentsFailed = !found;
      if (this.draft && !this.draft.agent && this.agents.length) this.draft = { ...this.draft, agent: this.agents[0].key };
      cx.notify();
    });
  }

  pick(cx) {
    cx.spawn(async (cx) => {
      try {
        const folder = await pickFolder({ prompt: "Choose" });
        if (!folder || !this.draft) return;
        this.fields.folder.set_value(tilde(folder));
        this.change({ folder: tilde(folder) }, cx);
      } catch (error) { this.fail("Could not choose a folder", error, cx); }
    });
  }

  save(cx) {
    const { draft } = this;
    const next = kept({ ...draft, id: draft.id ?? newId(), created: draft.created ?? Date.now() });
    const list = draft.id ? this.list.map((s) => (s.id === next.id ? next : s)) : [...this.list, next];
    this.draft = null;
    this.write(next.id, list, `Could not save ${next.name}`, cx, () => this.db.saveSnippet(next), () => { this.draft ??= draft; });
  }

  remove(snippet, cx) {
    this.draft = null;
    this.removed = [snippet, ...this.removed];
    this.write(null, without(this.list, snippet), `Could not delete ${snippet.name}`, cx, () => this.db.deleteSnippet(snippet.id), () => { this.removed = without(this.removed, snippet); });
  }

  restore(snippet, cx) {
    this.removed = without(this.removed, snippet);
    this.write(snippet.id, inOrder([...this.list, snippet]), `Could not bring back ${snippet.name}`, cx, () => this.db.saveSnippet(snippet), () => { this.removed = [snippet, ...this.removed]; });
  }

  copy(snippet, cx) {
    try { cx.write_to_clipboard(snippet.body); } catch (error) { this.fail("Could not copy", error, cx); return; }
    this.copied = snippet.id ?? BLANK;
    cx.notify();
    cx.timer.after(COPIED_MS, (cx) => { this.copied = null; cx.notify(); });
  }

  copyWords(snippet) { return this.copied === (snippet.id ?? BLANK) ? { icon: "check", label: "Copied" } : { icon: "copy", label: "Copy" }; }

  snippetRow(snippet, c) {
    const id = `snippet-${snippet.id}`;
    return row(id, c, {
      icon: isPrompt(snippet) ? "bot" : "terminal", name: snippet.name, second: firstLine(snippet.body), pending: this.pending === snippet.id,
      hover: this.hovered === snippet.id, onHover: (over, cx) => { this.hovered = over ? snippet.id : this.hovered === snippet.id ? null : this.hovered; cx.notify(); },
      actions: [{ ...this.copyWords(snippet), onClick: (cx) => this.copy(snippet, cx) }, { icon: "x", label: "Delete", onClick: (cx) => this.remove(snippet, cx) }],
      action: { label: "Run", kind: "quiet", onClick: (cx) => this.start(snippet, cx) },
      onClick: (cx) => this.edit(snippet, cx),
    });
  }

  agentChoices(c) {
    if (!this.agents) return skeletonOf({ shape: "line", count: 1 })("snippet-agents-loading", c);
    if (this.agentsFailed) return stateBlock("snippet-agents-failed", c, { text: "Could not list the agents", fix: "Try again", onClick: (cx) => this.askAgents(cx) });
    if (!this.agents.length) return emptyState({ icon: "bot", text: "No agents installed" })("snippet-agents-none", c);
    return choices("snippet-agent", this.agents.map((a) => ({ key: a.key, label: a.name })), (key) => key === this.draft.agent, (agent, cx) => this.change({ agent }, cx), c);
  }

  editor(c) {
    const { draft, fields } = this;
    const browse = machineNow() ? {} : { icon: "folder", iconTip: "Choose a folder", onIcon: (cx) => this.pick(cx) };
    return v_flex().w_full().gap(G.lg).children([
      backRow("snippet-back", c, draft.id ? "Edit snippet" : "New snippet", (cx) => this.close(cx)),
      field("snippet-name", fields.name, c, { label: "Name" }),
      labelled("Kind", segmented("snippet-kind", KINDS, draft.kind, (kind, cx) => this.change({ kind }, cx), c), c),
      field("snippet-body", fields.body, c, { label: isPrompt(draft) ? "Prompt" : "Command" }),
      isPrompt(draft)
        ? labelled("Agent", this.agentChoices(c), c)
        : labelled("Runs in", segmented("snippet-place", PLACES, draft.place, (place, cx) => this.change({ place }, cx), c), c),
      opensTab(draft) ? field("snippet-folder", fields.folder, c, { label: "Folder", ...browse }) : null,
      h_flex().gap(G.lg).items_center()
        .child(button("snippet-save", "Save", (cx) => this.save(cx), c, { small: true, disabled: !isComplete(draft) }))
        .child(quietLink("snippet-copy", this.copyWords(draft).label, (cx) => this.copy(draft, cx), c))
        .when(Boolean(draft.id), (el) => el.child(quietLink("snippet-delete", "Delete", (cx) => this.remove(this.list.find((s) => s.id === draft.id), cx), c))),
    ].filter(Boolean));
  }

  skeleton(c) { return listBones(c); }

  body(c) {
    if (!this.list) return this.failure ? div() : this.skeleton(c);
    if (this.list.length || this.failure) return v_flex().w_full().gap(G.hair).children(this.list.map((s) => this.snippetRow(s, c)));
    return emptyState({ text: "Keep the commands and prompts you use often", action: "New snippet" })("snippets-none", c, { onClick: (cx) => this.edit(null, cx) });
  }

  render() {
    const c = tokens(theme());
    const failed = this.failure ? [stateBlock("snippets-failed", c, this.failure)] : [];
    if (this.draft) return scrollPage.call(this, "kanso-snippets", c, true, (column) => column.child(this.editor(c)).children(failed));
    return scrollPage.call(this, "kanso-snippets", c, true, (column) => column
      .child(pageHeader(div().text_size(PR.title).text_color(c.text).child("Snippets"), [iconButton("snippet-new", "plus", "New snippet", (cx) => this.edit(null, cx), c, { disabled: !this.list })]))
      .children(failed)
      .children(this.removed.map((s) => undoLine(`snippet-removed-${s.id}`, `Deleted ${s.name}`, (cx) => this.restore(s, cx), c)))
      .child(this.body(c)));
  }
}
