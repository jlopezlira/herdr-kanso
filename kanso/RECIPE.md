# Kanso

Agents sit side by side at their own width, and the one waiting on you comes first.
Sleep a Claude Code agent, a tab or a whole project, and wake its Claude Code conversations where they were.
Add another computer over your network or Tailscale: its projects sit in the sidebar beside yours, and files, pictures, sleep, copy and paste work there too.
Review pull requests, files, pictures and Markdown next to the agent that wrote them.
Memory recycles idle Claude sessions so the machine lasts weeks, Spend adds up your AI work across computers once Sync is on, and a Simulator sits beside the agent.
kansō runs on macOS, Windows and Linux.

![Kanso](preview.png)

## What you see

Left to right, then top to bottom. Sizes are px at zoom 1.

- **Sidebar**, theme `chrome` (`#161615` dark, `#e3dfd6` light).
  - **Top strip**, 48 tall: the macOS traffic lights (at `[12, 16]`) and,
    at its right end (14 in), Herdr's mark: its icon
    (`frame/welcome/herdr.png`, 20, radius 4) and "Herdr" (13, semibold,
    `foreground`). It drags the window.
    Collapsed, the strip is empty.
  - **Spaces** (`kanso-spaces`), filling the middle.
    - Open (256 wide): the Toolbar, a 40-tall row with + at the left (Add
      project on Projects, New conversation on Status and Threads), and Sort,
      Search and Hide sidebar at the right, 4 apart. Each is the kit's large
      icon button, a 32 square with a 17 icon in `muted`. Sort is `dim` at
      its default order; its menu (the orders, the current one ticked, then
      Show) opens under it.
    - Space rows are 36 tall, radius 8: name 13.5 semibold, repo, branch
      and counts 11.5. + stays on the active project; + and … on hover.
      ↓N asks twice, then Pulling…; ↑N goes to the project and opens the
      panel. Active `foreground`+`14`, hover `foreground`+`0c`.
    - Worktree spaces nest under their repo on 1px `input` guide lines.
    - Agents under a space: icon 15, title 12.5, status mark.
    - Collapsed (76 wide): + and Show sidebar, stacked 8 apart, and a caret
      whose Sort and Search open below it on a `w4` wash (Sort's menu opens
      beside it); then the view switch and one mark
      per group (project, status, shelf): a project's initial in its color,
      no square (else an icon), under it the most urgent state and count.
      A click lists the group in a popup (click goes; asleep: wake menu).
  - **Footer**, bottom-aligned, as tall as its rows:
    - Settings (gear), a kit row of 32, icon 17, text 13.5, muted; 8 above
      and 16 below. Add computer sits above Settings.
    - Settings opens one menu: kansō settings (with its key) and Herdr
      settings; while Herdr has an update waiting, "Update Herdr to X",
      pressed twice to restart Herdr into it.
    - Collapsed, each item is a centred 34 square, icon 17, with its label
      as a tooltip; the gear opens the same menu. The footer fits them: 54
      for one, 36 more each, 12 below.
    - Kanso's own release (`update.js`). Settings, under Updates,
      chooses Stable (default) or Early. Stable offers a newer `vX.Y.Z`.
      Early offers the newest beta, rc or stable, never an older one.
      The row "Update kansō to X" (refresh icon) names
      that tag ("Update to X" for a beta); the footer grows to 120 while it
      shows (back to 88 after; a size you set is kept). A refused install
      keeps the row and puts the kit's failure block under it, the tool's
      words and Update. `version.json` stays `X.Y.Z`; the
      download uses the tag and the check wants `X.Y.Z`. The tab bar
      reads tags (`git ls-remote`) on start, every 5 min (if on) and on
      `kanso-tabs.check`; one 30 s toast names the tag and runs
      `kanso-tabs.update`. Keys merge three-way; the
      layout is replaced only when the release changed it
      (`kanso.json.old-<time>`). A detached shell, or Windows PowerShell,
      holds the lock and downloads with the system's curl and tar into
      `.kanso-updates/<id>/`, checks `version.json` and `herdr-app check`,
      swaps each file and mod in turn, `kanso-chrome` last (put back if it
      fails, dies, or a file is in use or read-only), writes `<id>.status`;
      the tab bar toasts "Kanso updated to X".
- **Corners**: two radii and nothing else. Surfaces (panes, cards, popovers,
  menus) are 8; controls and rows (buttons, tabs, list rows, tiles, chips,
  fields) are 6; dots are circles.
- **Work area**, padding 6, gap 4, on `chrome`. No card and no lines: the
  panes are `background` slabs with radius 8 on the frame, 6 apart, and
  that 6 gutter is where Herdr's own dividers are dragged.
    - **Tab bar** (`kanso-tabs`), 48 tall, no line under it. It drags the
      window.
      - Tabs are the kit's tab (`ui-tab.js`), 26 tall with radius 6, 2
        apart, 12 inside each side and 8 between its parts: the name 12.5, trimmed at 170, then a mark only when an
        agent in a tab out of view waits for you. No program icon, no
        working or done mark, nothing after a zoomed tab. The chosen tab
        has the `w7` fill, gliding under it, and the rest are `muted` with
        the `w4` wash on hover. A close x shows on the chosen tab only when
        there is more than one tab; on a tab holding an agent the first
        press arms it with the accent for 4 s, "Press again to close
        <name>".
      - Right-click opens the tab's Menu: its name, Rename, New tab, Sleep
        it, Close tab (asks twice when agents run in it, "Press again to
        close 2 agents"), then Hide "Agent state on tabs" and Settings for
        this.
      - Double-click renames in place, the name selected: Enter or leaving
        keeps it, Escape restores it. On another computer the new name draws
        at 80% with a breathing dot until the tab carries it; refused, the
        old name returns with a toast.
      - A tab dragged onto another is held on the `selected` wash, with a
        2-wide accent bar where it lands.
      - Tabs that do not fit fold behind +N, a Menu of them with their
        marks. While a project on another computer connects, one breathing
        skeleton per known tab; unreachable, the tabs step down to `dim`.
        Both have no + and no Arrange.
      - After the tabs, 8 apart, a + (26 square) opens the sidebar's + menu,
        then Arrange.
      - At the right are the panel buttons: Files, Spend, PR, Tasks,
        Shipped, Worktrees, Ports, Containers, Memory, Look, Timeline, Simulator, as icons only (15, in a 26 square ghost
        button), and a wash when their panel is open. While the pointer is
        on one (`on_hover`), its name (12) opens beside the icon: the name's
        box eases from 0 to its width and fades in over 180 ms
        (`transition("width")` and `transition("opacity")`, ease-out, run
        natively), and closes the same way. The open panel's button keeps
        its name showing. No tooltip. Pressing one and letting go on another moves it there.
        Right-click opens its Menu: Hide this, Settings for this, then
        Panels…. Drag writes `kanso.panels.order`. A hidden
        panel is not mounted, and one hidden while open closes. Custom panels
        from `kanso.panels` join the list.
    - **Panes**: an endless canvas (`kanso-strip`). Panes sit side by side
      in columns. You choose how many fit in the view at once, 1 to 8
      (default 4): columns fill pages of at most n, in strip order, and a
      pane opened in a new column shares its page evenly with the others
      there (1, 1/2, 1/3 … 1/n) in what pinned columns leave of the view;
      a pinned column keeps its width and is not counted. When the last page
      is full, a pane opened after the last column starts a new page at full
      width, and the view starts at the new pane's page. Opened between
      columns, a pane shares only the page it lands on: a column pushed onto
      the next page keeps its width. A pane stacked in a column changes no
      width, and a pane dragged out of a stack takes the width of the stack it left. A tab
      seen for the first time is laid out in pages and shows the focused
      pane's page. A lone pane fills the view. The header
      itself is the handle (grab cursor); a pinned one does not move. The
      header's top corners round with the slab's (8). Resizing is Herdr's own: drag the 6
      gutter between two columns sideways, or between two stacked panes up
      and down (a column never goes under 140 px, a stacked pane under 90).
      Once the drag has rested 250 ms, the strip reads the sizes back from
      the layout and its ruler blocks (one under each terminal, 8 tall,
      for its width, which also draws the slab's rounded bottom since a
      terminal paints square corners) and keeps them as shares, so later trees keep what you dragged. The view always starts at a
      column's edge and shows only whole, live panes: as many as fit, which
      then share the width by their weights. It never slides past the first
      start from which the rest of the row fits, or past the last column's
      start when that column alone is wider than the view. When columns lie beyond an
      edge, a 28-wide edge rail stands there (the right one after the side
      panel while one is open) in `chrome` (`hover` on hover),
      so it reads as frame, not pane. At its middle, a ‹ or › (14, `muted`)
      over a stack of 20 tiles (`input`, rounded 6, 5 apart, up to 8 then
      "+N"), one per pane beyond in row order, each with its program icon
      (12, `muted` when tinted) and, at its top-right corner, its state (a 7
      dot: breathing `working`, breathing `blocked`, `done`; none when the
      program reports nothing). Resting the pointer on the stack (350 ms)
      opens a card beside it (220 wide, `chrome`, a soft shadow, rounded
      9): "N panes beyond the left edge" (11, `dim`) and a 26-tall row per
      pane with its icon, its name (12.5) and its state dot. A click on a
      tile or a row brings that pane in; a click on the bare rail brings in
      the nearest one.
      Off-screen columns aren't drawn. A split down stacks a pane
      under the focused one in the same column; stacked panes share the
      column's height equally until you drag the gutter between them
      (evening out resets that). Panes never move vertically: dragging one out
      of a stack makes it its own column. A tab holding a mod pane falls back to
      Herdr's own split view.
      A column can be pinned (Pin in the header's ⋯, "Pin pane"
      in the right-click menu, Cmd+Alt+P). It stays on the side of the view
      it was on, always whole and at its width, and never changes place:
      dragging it, moving it, dropping a pane on it and new panes leave it
      where it is. The rest slides in what the pinned columns leave (never
      under 20% of the view; a pin that would leave less is refused). A
      pinned header shows only a 12 px `dim` pin after the name.
      Each pane has a 34-tall header (a `{pane}` copy of `kanso-strip`,
      always shown). The
      selected pane's header has the `selected` background (in the strip, the
      pane the strip remembers, so it stays marked while a side panel has the
      keyboard). With more than one pane in the tab, that pane also wears a
      1px border in `accent` at 55%, following its rounded corners; the
      others carry the same border in clear, so a new selection shifts no
      terminal, and none shows while a pane is held. A pane whose agent needs you has `blocked` at 40% instead,
      and the blocked mark; no words. Focus moved by the keyboard adds a 2px
      `accent` ring around the header. A pane on a computer out of reach is
      at 55% with no mark; a held pane at 40%.
      - Program icon 15 and the name, 12.5 medium in `foreground`, the same
        focused or not. A pane with no agent and no project is "Terminal".
      - The folder (`~/...`) and branch (with a branch glyph), each only when
        it differs from the tab's project; files with their lines, commits
        not on GitHub and the pull request with its verdict word in its
        colour, each opening its home. GitHub not answering is the failure
        line ("Can't read #N", Refresh) in the pull request's place; a
        refresh in flight draws the pull request at 80% with a breathing dot.
      - At the right, Sleep and Send stay out on a focused agent that
        finished or idles, then the state's mark. Under the pointer: split
        right, wider or narrower, close (asks twice while an agent is in
        the pane) and ⋯, a Menu with pin, sleep, send, open with, split
        down, zoom, the tools folded away and the piece lines.
      - As the pane narrows the header folds, in order: folder, branch, the
        tools into ⋯ (close stays), commits, files, the verdict word, the
        pull request, then close; the name truncates last. A folded fact
        stays in the pull request's tooltip.
      - Terminal padding is `[14, 10]`.
    - **Side panel**, at the right of the panes: 368 wide (280 to 900),
      hidden by default. It holds whichever panel is open: `kanso-panel`
      told `files`, `pr`, `issues` (Tasks), `shipped`, `worktrees` or `timeline` (`props.panel`), `kanso-spend`
      (Spend), `kanso-guard` (Memory), `kanso-sim` (Simulator).
      The Worktrees brief, in this one's order: [RECIPE-worktrees.md](RECIPE-worktrees.md).
      The Shipped brief, in this one's order: [RECIPE-shipped.md](RECIPE-shipped.md).
      The PR brief, in this one's order: [RECIPE-pr.md](RECIPE-pr.md).
      Simulator uses Xcode and Android tools only:
      [RECIPE-sim.md](RECIPE-sim.md).
  - **Status bar**, 26 tall: `kanso-status` with `{side: "left"}`, a
    180-wide minimap (`kanso-strip`) exactly in the middle, and
    `kanso-status` with `{side: "right"}`. The minimap is a centred row of
    soft pills, one per column (6 + 18 x its share wide, 4 tall, gap 3, no
    frame): `muted` in view, `input` off-screen,
    `foreground` focused; a stacked column shows one 2px bar per pane. Click a pill to go there. After the pills, a tiny
    "− n +" control: fewer or more panes per view, and the number itself
    lays the columns out again in pages of at most n and shows the focused
    pane's page.
    `kanso-status`, text 11.5 `muted`, 12 inside, 16 between items, 8 from an
    icon or mark to its words. Each item stands in for a home out of sight:
    - Left, only while the sidebar is folded: computer icon and "This computer"
      or a name you give it; connecting, at 80% with a breathing dot. No branch:
      the pane header and the sidebar carry it. Unreachable, even with the
      sidebar open: the blocked mark, "Can't reach <name>" and a small Refresh.
    - Right, while someone waits: mark, name, question (260) and +N; a click
      runs `kanso-spaces.needs-you.next`. "Memory N% free" in `blocked` when
      under the guard's floor; a click opens Memory. While an agent works, the
      working mark and how many; a click opens Status. Then the palette, an
      icon button with its key in the tooltip.
- **Themes**: `kanso` (dark) and `kanso-day` (light), in `themes/`.
  - Dark: background `#1b1b19`, foreground `#d8d4cb`, chrome and canvas
    `#161615`, border `#272725`, input `#353430`, muted `#949086`, dim
    `#6b6862`, accent `#da627d`, working `#c4b07e`, blocked `#c99189`, done
    `#98ad8f`.
  - Light: background `#f4f1eb`, foreground `#3c3934`, chrome `#e3dfd6`,
    working `#8f7d52`, blocked `#9a6e68`, done `#6d7d62`.
- **Icons**: Lucide's own icons in `mods/kanso-chrome/icons/`, unchanged and
  named as Lucide names them (stroke 2 on a 24 grid); the ensō marks
  (`enso`, `enso-idle`, `working`) are marks, not icons.

## How it behaves

- **Since you left**: after 5 minutes away, "While you were away" sits above
  the projects, and on Status and Threads. Up to four rows: mark, name,
  outcome (Finished, Needs you, Failed, a
  PR's state) and age; under it, dim, the line then (`did`, kept with the
  event). The agent in front is left out; one row per agent. +N expands
  inline. Enter or a click goes to the pane, a sleeper's Wake menu or the
  PR, and dismisses; a gone row is dim and inert. Dismissal stays in
  kanso.db. Events expire after 7 days, capped at 500. Piece `sidebar.away`
  off: nothing is written or read. Nothing, loading or a failed read: nothing.
- **Needs you**: Cmd+J (`kanso-spaces.needs-you.next`) cycles
  agents who wait on you, oldest first. Off until chosen. Native status owns seen; no sleepers.
  The count, from 1, opens project/name/reason/age; click/Enter focuses. With none waiting it stays hidden; Cmd+J still says "Nobody is waiting" briefly;
  loading: kit; unavailable: error. The bar names the oldest blocked one from this queue.
  Leaving `working` stores files, commits and the open pull request in
  `kanso.digest` (kept while it works; dropped when the pane closes).
  Files, commits and `#N` open the diff, the unpushed work and the
  section the verdict names. Files and commits dim while working.
  Sleep and Send stay on the focused finished pane; no Send while it waits on you.

- **Agent status**, one mark everywhere: the tabs, the pane headers, the
  status bar, the sidebar and Send draw it from one kit piece, `mark` in
  kanso-panel/ui-mark.js (copied by `npm run sync:share`; `programIcon` and
  `nameOf` stay in kanso-spaces/marks.js). An ensō, the brush circle
  (`kanso-chrome/icons/enso*.svg`, tinted), 13px (12 in the status bar, 15
  in the sidebar):
  - Working: the idle ring as a faint track (r 5.6 in 16, 1.5 stroke at
    22%) with a 100° arc running on it (1.7 stroke, round caps;
    `icons/working.svg`), in `working`, turning once every 0.9 s
    (`.spin(900)`). No other spinner for an agent's state.
  - Blocked: a solid `blocked` disc with a bold `chrome` "!". A project in
    the collapsed rail shows it.
  - Done: the circle closed, in `done`.
  - Idle: a thin even ring in `idle` at 70%, on sidebar rows (and in the
    status bar when its working count is always shown and nothing works);
    nothing on the tab or header.
  - The 7px corner dots on the strip's edge tabs stay dots: a badge.
- **Motion**, native, and never stopped behind other windows (a still ring
  there reads as a stalled agent; what the window saves behind others is
  work: Git, machines, processes less often). The view switch's
  thumb slides (`left`, 200 ms); one pill per list glides (`top`/`height`;
  tabs `left`/`width`; 220 ms) to the chosen space, agent or tab; rows fold
  by `height` (220 ms, measured) and a new row grows in; a header's tools
  slide out by `width`; a panel fades in.
- **Keys**: on Windows merge `keys.windows.json` instead of `keys.json`, on Linux `keys.linux.json`.
- **Omarchy's clipboard keys**: at start on Linux, kanso-tabs (`linux-arrival.js`) adds a Hyprland rule that tags `herdr-app` windows `terminal`. It applies the rule now with `hyprctl` and keeps it in `~/.config/hypr/kanso.lua`, loaded by `pcall(require, "hypr.kanso")` in `hyprland.lua`; an older `hyprland.conf` gets `kanso.conf` and a `source` line instead. Omarchy 4's Super+C and Super+V then send Ctrl+Shift+C and Ctrl+Shift+V, the terminal's copy and paste, instead of Ctrl+C and Ctrl+V; Omarchy 3 sends Ctrl+Insert and Shift+Insert to every window. `keys.linux.json`'s terminal section binds all four (`withClipboardKeys`), and moving a Mac keys file to Linux adds them. On `hyprland.conf`, the rule uses `match:class` from Hyprland 0.53 and `class:` before it.
  macOS (`layout:kanso`): ⌃1-9 a space (guarded), ⌃⇧1-9 a
  panel by its place, ⌃⌥P/S/T a view, ⌃⌥1-9 a pane column, ⌃⇧, Kanso
  settings; ⌘⌥hjkl (⇧ moves) vim; left of column 1: sidebar list
  (`kanso-spaces.list`, `kanso.list`); lists: listkeys.js. ⌘F on an agent lists matching turns, newest first.
- **Kanso settings** (kanso-settings, opened from Settings at the foot of the sidebar or Ctrl+Shift+,): Pieces
  shows, shows when it has something to say, or hides each piece (`kanso.pieces`;
  hiding stops its work). Keys rebinds Kanso-only keys (never Herdr's). What's new
  is the log (Updates: Stable or Early). Credits who. Panel order stays `kanso.panels.order`.
- **Spaces**:
  - Click a space to select it. Clicking the space you are in folds or
    unfolds its agents; the folded state is kept.
  - Drag a space to reorder it (a 2px `accent` line shows where it lands).
    Double-click a space to rename it (Herdr's `space.rename` prompt).
  - Double-click an agent row to rename the terminal: the same dialog
    Herdr opens for a space or a tab (`kanso-prompt`, 420 wide, with the
    name it shows now selected; Enter saves, Esc leaves it). The name is
    the terminal's own `kanso.name` label in herdr-core (`hc label`; empty:
    the automatic name), so it survives a restart and the pane header, the
    edge tabs and the drop cards show the same name.
    Right-click opens the shipped space menu.
  - With another machine, each is one project-height row: monitor or server
    icon, medium name (`foreground` connected or loading, else `muted`;
    this computer's host name, or a name you give it).
    Right-click or double-click the name; empty brings the old name
    back. It is kept on that computer and shows on the others.
    State 11.5: Off and Needs login `dim`,
    Unreachable `blocked`. A breathing line while loading. Turn on, Retry and copy stay
    visible; hover or keyboard shows turn off and + only when connected; a
    chevron folds it. Copy is `hc machine login <name>`. Off stores
    target, name, via, session and temporary, then `hc machine rm`
    (terminals keep running); nothing under it is listed or read. `false`
    and `null` are none, so add never sends an empty `--via`. On is
    `hc machine add` with those, never `--install`; dropped once
    `hc machine ls` shows it connected. If the save fails after the remove,
    or add keeps failing, it stays with Retry; the hint is its tooltip.
    This computer has no power. Alone, no header. A coffee cup on a
    computer's row says the Caffeine panel has it on; an asleep machine is
    not woken. Connected, a remote
    row has Sync: `text` and always shown when on, `yellow` when it cannot
    run, `dim` on hover when off. A click turns Sync on, and Spend exchanges
    at once.
    `hc machine ls`: 30 s in front, 2 min behind, and a hung one is given up.
  - Click an agent row to focus its pane. Pinned agents come first (the
    `kanso.pin` label; drag them, or click the pin). The rest follow the
    order button (kanso.db `spaces.order`): last update, needs you, kind,
    on screen, or your own drag order (`spaces.custom`). A drag stays in
    its section and shows a 2px `accent` line.
  - Each agent row carries its activity (kanso-spaces/agents.js `track`,
    `elapsed`, `activityOf`). At the right, before the state mark, the time
    in its state (11px `dim`, 28 wide, right-aligned): how long it has been
    working, waiting on you, or since it finished ("<1m", "4m", "2h", "3d";
    seen/idle: none). Done and idle are one phase, so looking at a finished
    agent keeps its time. Stamps are kept in kanso.db `spaces.since`
    (address -> state and ms), taken every 2 s outside render; an agent
    first seen after a start takes its tab's `working_since` or
    `changed_at`, else shows no time. On hover the pin takes the time's
    place. Under the name, a second line (12px `muted`; every agent's row
    is 50 tall instead of 32, with or without words, so the list never
    jumps): what the agent says it is on, the first line of the `msg` in
    its report (`terminals()[].report.msg`, OSC 7501: Claude Code sends
    the step it is on while it works and its last words when it finishes;
    at rest, those last words in `dim`). Without one: while working or
    blocked, the agent's own title when the row shows a name you gave it
    (else the title is the name already). Finished: those last words only. After the
    line, a working agent three minutes on the same step shows its time
    (`dim`; past fifteen, `blocked`), counted from when the `msg` changed
    or was first seen (`trackSteps`, `stepOf`; `status_ms` is not it). Before the mark
    of an agent that isn't working, a count in a pill (18 tall, `foreground`
    at 12%) when something still runs under it: the direct children of its
    process (`foreground.pid`, else its shell's one child) from one `ps
    -axo pid=,ppid=,etime=,command=` every 10 s in front, 30 s behind, less
    MCP servers and caffeinate; the commands (Claude Code's `eval '…'`
    wrapper unwrapped) and times in its tooltip (`tasksOf`).
  - Sub-agents (`terminals()` with a `parent`) are listed under their
    parent, depth first, with tree lines: one 23-wide column per level, a
    1px `input` line under the parent's icon centre and an elbow into the
    row; a 26-tall row, 13px icon, `dim` name, its state (error counts as
    blocked, done as idle). One with a pane moves under its parent; one
    without comes from terminals() while live, and a click peeks at it
    (`terminal.peek`).
  - Rows: Projects and Status alike, 32 tall (50 with a second line, 2px
    between its lines), 1px between rows; Threads, read as conversations,
    64 tall with 5px between the lines and 6px between rows. Radius 8, 12px
    gaps inside; the name
    13.5px medium always (a weight that changed with the state would
    reflow the name), `foreground` while the agent waits on you, is
    focused or is unread, else `muted`. A working agent's title shimmers
    as Claude Code's own status line does: drawn in `muted`, with the same
    text in `foreground` showing through three windows (44, 26 and 12 px
    wide at 35%, 60% and full) that slide across it and back while their
    copy of the text slides the other way (`.loop` on `left`, linear, 2.2
    to 3.2 s, its own pace per agent), so a glint passes over the letters
    in place. Nothing in the row is laid out again. A row waiting on you sits on
    `blocked` at 8%; the focused one on `foreground` at 7%. 10px between
    projects. Asleep rows are 32 tall: dim moon and name, Wake when it
    can. A click opens the menu; Enter wakes. Second line: full ink waiting, quiet working, dim
    finished or idle.
  - Projects | Status | Threads: a switch under the top row (three
    segments, 28 tall, in a 3px-padded `foreground` 4% track, radius 10,
    14px of space under it;
    the chosen one on `raised` with a 1px `border`, semibold; a 6px
    `blocked` dot on Status while a space needs you and another view
    shows; kanso.db `spaces.view`: `spaces`, `agents`, `threads`). No
    caption: each view says how it is arranged by its shape.
  - Status and Threads mix projects, so a row's second line opens with
    its project's name in that color, medium.
  - Status lists every agent in every space in sections: Needs you,
    Working, Done, Idle, Terminals (no status). A section's header (13px
    semibold; 44 tall with 12px above it, the first 32): the ensō of its
    state, its name (Needs you in `blocked`), its count in `dim`, a
    chevron; it folds the section (kanso.db `spaces.sections`). A
    parent and its sub-agents go together where the most urgent of them
    would; the done agent you are looking at stays in Done until you leave
    it. Within a section, by the sort button: latest change first (the
    default), longest in its state first, or by project (localStorage
    `spaces.statusOrder`). Empty: "No agents yet". Collapsed: a mark per
    section.
  - Threads (kanso-spaces/threads.js) lists the conversation of each agent
    on this computer, two lines a row: its title, the time since your last
    message and its state; under it, its space and your last message in
    quotes. The title is the agent's own name for the conversation, read
    again as it changes: Claude Code's last `ai-title` record in the
    conversation file, Codex's `thread_name` in
    `~/.codex/session_index.jsonl`; else the first thing you typed; else
    the row's name; a title you gave it (Rename thread, label
    `kanso.thread`) goes over all of them. Which conversation:
    `terminals()` gives the foreground pid; Claude Code's
    `~/.claude/sessions/<pid>.json` gives `sessionId` and `cwd`, and the
    file is `~/.claude/projects/<cwd, each non-alphanumeric as ->/<id>.jsonl`;
    for Codex, `/proc/<pid>/fd` on Linux (`lsof` elsewhere) on the pid (or its children) finds the open
    `rollout-*.jsonl`. What you typed leaves out tool results, sidechains,
    meta records, text starting with `<` or `/`, "[Request interrupted",
    "This session is being continued" and "# AGENTS.md"; only the first
    and last 4 MB of a file are searched. Laid out as T3 Code's sidebar
    (agents.js `threadSections`): Pinned (a pin glyph; by pin number),
    then the rest with no header, woken ones first, then by the sort
    button: your last message (else the last record; the default) or when
    the conversation started (kanso.db `spaces.threadOrder`); "Grouped
    by project" (`spaces.threadGroup`) makes one section per project
    instead, headed by its name alone, its rows nested. Then Snoozed (a clock; by when
    they wake, showing that time) and Settled (a check; latest first),
    both folded until opened (`spaces.shelvesOpen`). Looking at one or its
    agent finishing moves nothing. The thread's state lives as labels on
    its terminal in herdr-core: `kanso.pin` (shared with Projects),
    `kanso.settled` "<ms>:<turn>", `kanso.snooze` "<ms>", `kanso.unread`
    "1", `kanso.thread`. A settled one comes back by itself when it works,
    waits on you, or a turn ran since; a snoozed one waiting on you wakes
    at once, and one whose time came shows "Woke" (an `accent` pill) in
    full ink until you look at it; looking also reads an unread one (the
    labels are removed then, outside render). Hovered, a row offers
    Settle (or Bring back) and Pin in the time's place. Right-click on a
    row in any view opens its menu (this mod as a 252px popup at the
    pointer): Open, Pin to the top / Unpin, Settle / Bring back, Wake
    or Snooze (In 1 hour, In 3 hours, This evening at 18:00 while ahead,
    Tomorrow 9:00, Monday 9:00, each with its time), Mark unread / read,
    Rename thread… (Threads) or Rename…, Copy folder, Copy branch, Copy
    conversation id, and Close agent, which asks a second press ("Press
    again to close it") and runs `terminal.kill`; no conversation file is
    touched. Read only while Threads shows: on showing it, every 15 s with
    the window in front, every minute behind it, and when an agent's state
    changes; a file whose size hasn't changed is not read again. While
    reading the first time, as Spend loads: the view's own silhouette, five
    rows of the square, title, time and second line as `border` blocks,
    the whole shape breathing between 35% and 80% every 1.8 s.
  - The sort button's popover follows the view: Projects, "Agents, pinned
    first, then by" and its orders; Status, "In each section, by"; Threads,
    "Threads, pinned first, then by" and "Grouped by project". Then a rule
    and "Show" with two checks, "What
    each agent is on" (kanso.db `spaces.activity`) and "Projects,
    Status and Threads" (`spaces.switch`; off, the view goes back to
    Projects).
  - Every terminal in the space is listed, not only the agents that report
    a status to Herdr: after those come the rest (Codex and other models'
    CLIs, shells, servers) with their program's icon, their title (a shell's
    folder when the title says nothing) and no status mark.
- **Sidebar**:
  - Hide sidebar collapses it to a fixed 76 rail whose edge cannot be
    dragged. `kanso-spaces.sidebar` (⌘B, Herdr's sidebar key) does the same,
    and a sidebar hidden any other way comes back as the rail (`kanso-tabs`).
  - Open, the edge drags to 480; under 240 rows keep one line, under 160
    it folds to the rail. The width you leave opens it next time.
- **Tabs**:
  - Click selects a tab, drag reorders, double-click renames, and
    right-click opens the shipped tab menu.
  - Scrolling over the bar moves one tab per mouse-wheel notch, or per
    trackpad swipe (about 40px of travel).
- **The strip** (keys in `keys.json`, section `layout:kanso`; in Kanso they
  replace Herdr's tab keys, since the canvas is where you move):
  - Cmd+1 to Cmd+9 go to that tab. Ctrl+Alt+1 to Ctrl+Alt+9 go to the first
    pane of that column; Cmd+Alt+Left and Cmd+Alt+Right (or H and L) go to the
    previous and next column. The view glides to it (eases over about 0.3 s).
  - Cmd+D opens a pane to the right, Cmd+Alt+Shift+D to the left (Cmd+Alt+D
    shows and hides the macOS Dock), Cmd+Shift+D below (stacked in the same
    column). The new pane is focused. The header's split buttons and the
    right-click menu do the same.
  - Cmd+Shift+W closes the focused pane; Cmd+W closes the tab.
    Cmd+Alt+Shift+Left and Cmd+Alt+Shift+Right (or Shift+H and Shift+L) move
    it left and right, and Cmd+Alt+Shift+Up and Down move it within its
    column. Cmd+Shift+Enter (or the header's wider or narrower button) cycles its width
    1/4, 1/3, 1/2, 2/3, 1.
  - Cmd+Shift+- and Cmd+Shift+= show fewer or more panes per view (pages
    of at most n, each shared evenly); Cmd+Shift+0 lays them out again in
    pages. `kanso-strip.per-N` sets N.
  - Cmd+Alt+Up/Down (or K/J) move the focus within a stacked column.
  - Cmd+Alt+Home and Cmd+Alt+End go to the first and last column, and
    Cmd+Alt+C centres the focused one.
  - The wheel or a swipe over any pane header, an edge tab or the minimap slides the view
    one column per quarter view of travel (600px per view width) without
    moving the focus; if the focused pane leaves the view, the keyboard
    moves to the nearest pane still in view. Cmd+Alt+, and Cmd+Alt+. slide
    one column. Clicking an edge tab or a minimap mark slides to that pane.
  - Press a header and drag it a few pixels onto another pane to move the
    pane; a click still only focuses it. While a pane is held the strip is
    sorting: every pane's terminal gives its place to a drop card (a
    `kanso-strip` copy with `{drop: pane}`; the terminal lives on, the tree
    just stops showing it), so the whole pane takes the drop, not only its
    34px header. The card shows the pane's icon and name in `muted`,
    centered; the held pane's own card and header are at 40%. Over a card
    the pointer names a side: the left and right quarters mean a column of
    its own before or after that pane, the middle stacks it above (upper
    half) or below (lower half); the header counts as the pane's top (its
    middle means above) and the foot as its bottom (below). That side is
    shared `strip.drop` `{to, side}`, and header, card and foot draw from
    it: the half the held pane will take fills with `accent` at 25% and
    carries the held pane's icon and name in full ink, the resident's name
    steps to the other half, and the header's matching half (or all of it,
    for above) is washed the same. Any number of panes can stack; the 90px
    minimum height is the only limit. The edge tabs light in the accent too
    (brighter under the pointer): dropping there puts the pane just beyond
    that edge. Letting go on the held pane itself, the sidebar, the tab bar
    or the minimap moves nothing; a pane let go on a gutter stays held
    until the next press, or 12 s, then goes back. When the hold ends the
    terminals return and the keyboard goes back to the strip's focused pane.
- **Side panels, on demand**:
  - Clicking a panel button rewrites the panel stack to hold only that
    panel's block and shows it. Clicking it again, or closing the panel any
    other way, empties the stack. Herdr then ends that mod, and its timers,
    file watches and processes stop.
  - Each project keeps its open panel and what it shows (file, folder,
    pull request, picture), on return and after a restart. Nothing open
    stays shut. A missing file or a closed pull request leaves it empty.
  - Files and PR are idle whenever they aren't the shown panel.
    PR rereads while shown, and stays quiet when the window is behind.
- **Background**:
  - Git runs only while Spaces shows (0.5 s in front, 5 s behind); the
    `ps` under agents skips Threads. A machine that is off is not read.

## Built from

- **Layout tree** (`layouts/kanso.json`, its sizes written from the layout tokens by `npm run build:ui-tokens`), root `row`, `titlebar: "none"`,
  `traffic_lights: [12, 16]`, `resizable: true`, `terminal_menu: "kanso-menu"`:
  - `sidebar` (column, `chrome`, 256 px, min 200, max 480):
    - `brand`: block `kanso-chrome` (Herdr's mark), 48 px, `window_drag`.
    - `spaces`: block `kanso-spaces`, the one sidebar composition: the header, the view switch, the rows and the footer, each a retained view of its own.
  - `work` (column, padding 6, gap 4):
    - `inset` (column, no fill, no border):
      - `tabs`: block `kanso-tabs`, 48 px, `window_drag`.
      - `work-body` (row, `chrome` background, gap 6):
        - `main`: `{tab: "active"}` with the `kanso-strip` header (height 34),
          radius 8, gap 6 and no pane borders. `kanso-strip` mounts canvas columns (`strip-*`, `background`, radius 8), restoring it for other tabs.
        - `panel-body`: stack, 368 px (280 to 900), hidden, no children.
          `kanso-tabs` mounts panels here.
    - `status-row` (row, 26 px): `status` (`kanso-status` `{side: "left"}`,
      weight 1), `strip-map` (`kanso-strip`, 180 px), `status-right`
      (`kanso-status` `{side: "right"}`, weight 1).
- **Platform**: shared `platform-*.js` services take injected runners.
  Large SQLite queries use temporary files, cleaned even on error; failures
  roll back unfinished transactions. Windows access errors propagate.
- **Mods**:
  - `kanso-spaces`: tracks/2 s; sleeping/off skip reads. Live PIDs skip `ps`.
    Threads: status/turn or 5 min; misses: 1-10 min/PID.
  - `kanso-tabs`: tabs, panel buttons and the on-demand panel mount via
    `layout.set`.
  - `kanso-strip`: canvas; the status row's controller/minimap samples native
    sizes every 1 s at rest, 150 ms during `strip.drag`. Edge copies draw a rail. State per
    tab lives in shared `strip.state` (`{cols: [{panes, w, pin, hs}], vx,
    n}`; `hs` is each stacked pane's share of the height); the last chosen
    `n` is in shared `strip.n` for new tabs. Copies with `{ruler}` are the
    panes' feet; each pane's width they measure is in shared `strip.px`.
    Headers talk to it through shared `strip.req` (scroll, move, width, pin),
    `strip.intent` (where the next new pane goes), `strip.drag` (the held
    pane) and `strip.drop` (where it would land). Copies with `{drop}` are
    the cards that stand in for terminals while a pane is held.
    A `{pane, terminal}` copy (the app passes those to a header; the strip
    adds `strip: true`) is the pane header: icon, name, folder, branch,
    digest, status, hover tools, ⋯ and the wheel. Double-click it to
    rename the terminal in place (the same `kanso.name` label as the
    sidebar). The strip owns the header, drag, drop zones, names and icons;
    Herdr cannot import files across mods.
  - `kanso-prompt`: Herdr's prompt dialog, copied, for what Herdr has no
    command for. Props `{title, value, hint}` and either `command: {name,
    args}` (runs it with `name`, as Herdr's prompt) or `label: {terminal,
    key}` (`hc label <terminal> <key>=<text>`; empty removes the label) or
    `shared: key` (sets `{text, at}`, text null on Cancel); `field`, `button`.
    Opened as a dialog 420 wide.
  - `kanso-help` (⌘?): keys() as a keyboard. `kanso-dojo`: vim game window.
  - `kanso-menu`: the terminal right-click menu (root `terminal_menu`):
    split right, left and down through the strip, width, right-clicks
    to the program, send back, "Open with…" (when the pane has a folder),
    "Send to an agent…", close.
  - `kanso-goto`: Go to (Herdr's Go to key, a popup at the top): each agent
    and terminal by its sidebar name under its project, each helper right
    under the agent that started it, busy projects first, quiet ones under
    Earlier, then New tab and New project here and on each connected
    computer. Typing finds a project, tab or name; Enter focuses the pane or
    opens a helper as the sidebar does; Ctrl+D closes the row's tab.
  - `kanso-toast`: notifications (root `toast`): one already up isn't shown
    again; the newest 3 stay (shared `kanso.toasts`).
  - `kanso-send`: a dialog (520 wide), `{pane}`: every other agent pane
    (the one sent to last first, shared `kanso.send.last`), a textarea
    drafted as "Review the changes on branch <b> in <folder>." (plus its
    open pull request), and Send (Cmd+Enter): `hc send <terminal> <text>`
    (pasted, then Enter), refused for a blocked agent, then `agent.focus`.
  - `kanso-arrange`: a dialog (480 wide) of all arrangements (SQLite
    `data/kanso-arrange/arrange.db`, by project and name; another
    project's opens in this space's folder). Save reads each pane's `hc
    get --json` foreground argv (session flags dropped) and cwd and the
    strip's columns; opening (tabkit.js) runs
    `tab.new`, then `terminal.open` per pane after a `strip.intent`, then
    `strip.req` widths.
  - `kanso-sleep`: a dialog (520 wide) that stores nothing. Sleep labels each
    Claude terminal `kanso.resume=<id>` (from `~/.claude/sessions/<pid>.json`),
    exits it, interrupts the rest, then `tab.settle` and shows another tab or
    project. Asleep: that label on a terminal at its prompt. Wake: `tab.unsettle`,
    clear the label, send `claude --resume <id>`. Remote by the machine address.
  - `open-with`: a popup (380 wide, at the top; 340 at the pointer from the
    menu and the header) that opens a folder in a code editor. Props
    `{folder, machine}`; without them, the focused pane's folder. With
    `{file}` (a full path, from the Files panel) the editors open that file,
    and a text file is offered first to "Preview in the panel":
    `kanso-panel` with `{panel: "preview", path, on}` mounted in
    `panel-body`. It lists the editors found here, last used first
    (`open-with.recent`), with each app's icon on macOS. Terminal
    editors open with `terminal.open {place: "right"}`. A folder on another
    machine opens over SSH in the VS Code family (`--remote ssh-remote+<machine>`)
    and Zed (`ssh://<machine>/<path>`); the rest show "local only".
    Open with… in a pane's right-click and header menus opens it (`mod.open:open-with`); no key is bound to it.
  - `kanso-chrome`: the top strip's mark and the sidebar footer, plus the icon set.
  - `kanso-status`: the status bar.
  - `kanso-panel`: the side panels in one mod, chosen by `props.panel`;
    each is a plain class in its own file (`files.js`: that computer's folder
    (a failure says why), git marks; a file that is not a directory opens in
    `preview.js` with `back: "files"`; `changes.js`:
    git diff and commit; `pr.js`: the pull request, and reviews across this
    machine's projects when `gh` is signed in; `preview.js`: one file by full path, `{path, on, back}`, read
    again when that file changed, with Open with and close:
    any file that is not a picture, edited when the read has no NUL and fits in 1 MiB
    (Save, Cmd+S; Ctrl+S on Windows), on this computer or another,
    a picture (png jpg jpeg gif webp svg), Markdown as `doc.js` `MarkdownDoc`
    (a double-click opens one block, a table as cells; on this computer, saved after 700 ms;
    on another, Save, that key, or leaving writes it, and it does not save while you type;
    a conflict when the file on disk changed; "Source" edits the whole file).
    Over 1 MiB stays a view. `blocks.js` splits and joins the blocks.
    kanso-tabs watches `data/kanso-open` (`markdown-handler.sh install`).
    The markdown-panel mod is that copy, by sync:share); the kit's `ui-code.js`
    gives `sourceState` (an `EditorState`, read-only when the file is not text)
    and `lib.js` gives `showPanel` (a block in `panel-body`). A panel
    exists only while `kanso-tabs` shows it. A remote re-read runs only while it is shown and the window is in front.
    `ports.js` lists TCP listeners (`lsof -F pcn`; `ss -ltnp` on Linux) with their folder
    (`lsof -d cwd`; `/proc/<pid>/cwd` on Linux), age and parent chain (`ps`); a listener under a
    terminal's shell pid (`hc get`) is in that pane, one in a folder of
    home (not `~/Library`) with none says "no pane". Read every 10 s
    in front; Stop: SIGTERM on a second press, then SIGKILL.
    `look.js` (Images, panel id `look`, `eye.svg`): no mod hears a click on
    a terminal's link, so it reads the terminal in focus (`hc read --lines
    400` when that file changes; pinnable) and a session's transcript
    (`transcript.js`). It is checked before a read, drawn from a copy here. Over 2 MB waits, and a note still sends. Pictures already found are rows in `kanso.db`
    (path, first-seen order, color, there) with the offset of the last whole
    line; the next read greps only new whole lines, and a rewritten file is
    read once and replaces its rows. A missing file, or one that will not
    open, is dropped; none yet is one line.
    Copies in `data/kanso-panel/look` draw the newest big (`image()` reads
    the app folder; HEIC/TIFF via `sips`/`magick`); each picture is a square
    thumbnail on its own color, the active one ringed in the accent. A click drops a numbered pin, kept until Send, and
    opens `kanso-prompt` with `shared: "kanso.look.note"` (`{[token]: {text,
    at}}`, read on render; Cancel drops a new pin). ⌘↩ sends "About <path>:"
    and a line per noted pin (`deliver.js`).
    `herdr-app do 'kanso-tabs.look <path>'` (or `.gallery`) opens one.
    The session switcher (`kanso-tabs.switch`, Ctrl+Tab; `switcher.js` in `kanso-menu`, a frameless window): sessions
    by `kanso.recent`, which the tab bar keeps from the focused agent (`recent.js`), then the rest in sidebar order, then
    asleep ones; it opens on the second row and shows after 140 ms (`k-w-menu-wide`); Ctrl+Tab and Ctrl+Shift+Tab move
    (`mod:kanso-menu`), letting go of Ctrl, Enter or a click lands (`land` in `recent.js`: `pane.focus`, or Wake for an
    asleep one), Esc closes.
    Resume a conversation (the + menus of `kanso-spaces`): `listing` in `platform-transcripts.js` lists the newest
    conversation files (Claude Code under the project's own folder name, Codex, Pi) with their folder and id, then
    `threads` reads each one's title and first prompt the way Threads does, one call per computer. A row starts the
    program's resume command (`resumeOf` in `resume.js`) in a new tab of its project. None starts twice: `heldIn` in
    `conversation-at.js` names the conversation each agent holds on every computer (the file it writes, else the id its
    command resumed; Pi, by its folder and start), an asleep one by its label, one just started for 30 s
    (`kanso.resume.starting`); such a row says Open, Asleep or Starting and lands on it (`land`) instead.
    `timeline.js` (Timeline, panel id `timeline`, `history.svg`): the conversation of the agent in focus (pinnable),
    Claude Code or Codex, here or on another computer (`conversationIn` in `conversation-at.js`). It reads the file in
    slices from the last offset (`slice` in `platform-transcripts.js`) when the agent's status or `seq` changes,
    every 3 s (6 s remote) while it works, and never while the window is behind. `transcript-events.js` turns
    each record into events that Find and Timeline both project; `timeline-model.js` makes one prompt per thing
    you typed: what you sent while it worked, when it ended and how long it took (`turn_duration`,
    `task_complete`), files whose write succeeded and commands run, and the last reply. A row: the prompt, its
    end time, the reply's first sentence, its length and files. Enter or a click opens it whole; Esc goes back.
  - `kanso-containers` (own mod): `docker ps -a`, `images`, `stats` in front.
  - `kanso-limits` (own mod): plan limits; `node ask.mjs` asks each agent's own program, here and on the project's computer.
  - Mods: Herdr (Apache-2.0) via 0OZ/minimalistic; `"place": "none"`.
  - Own-folder imports only: `scripts/sync-share.mjs` copies shared files;
    `npm run sync:share -- --check` detects drift. Kdb batches same-tick calls;
    prefs/panel-state reads cache until a write or 30 s. Return touch/prune
    share a call.
- **Herdr functions**: `spaces`, `panes`, `agents`, `terminals`, `machines`,
  `layout`, `theme`, `shared`/`setShared`, `window`, `exec`, `hc`,
  `watchFolder`, `readTextFile`, `openOverlay`, `run`, `home`, `appHome`,
  `updates`.
- **Commands**: `layout.set`, `layout.resize`, `space.*`, `tab.*`, `pane.*`,
  `app.settings`, `app.palette`, `mod.open` (`kanso-goto`, `machine-add`,
  `open-with`), `terminal.open`.
- **Shipped overlays used**: `menu`, `new-menu`, `machine-add`.
- **Programs run**: `git` (spaces, Files), `sh` (Files listing),
  `hc` (machines) and, for Open with, `sh`, `open`, `plutil` and `sips`
  (macOS) and the chosen editor. The PR panel runs `gh` and `git` only while
  shown. Tasks (`tasks.js`, `todo.js`) is the `todos` table of the kanso.db on the computer that holds each
  project (another computer's through `hc`, as the sidebar reads it): the project you are in, then every project
  with a to-do, reread every 4 seconds while shown.
  While shown, Tasks fills it from the plan each agent's own program keeps: `kanso-panel/kanso-todo plans` (`sh`, `ps`,
  `find`, `tail`, `grep`, `sqlite3`, `git`) reads, on the computer the agent runs on, Claude Code's `~/.claude/sessions/<pid>.json`
  and `~/.claude/tasks/<session>/`, the last `update_plan` in the last 2 MB of Codex's newest rollout for the agent's folder, and
  the `todo` calls in the last 2 MB of Pi's newest session for it; `todo-plans.js` turns that into rows, and an empty list keeps
  the rows. Settings, Pieces, Show agents' plans in Tasks runs its install and uninstall: install adds `CLAUDE_CODE_ENABLE_TODO_TOOLS`
  to `env` in `~/.claude/settings.json`, Pi's `examples/extensions/todo.ts` to `extensions` in `~/.pi/agent/settings.json` and a
  marked `[tools.update_plan]` table to `~/.codex/config.toml`, listing what it added in `data/kanso/plan-tools`; uninstall removes
  exactly that. Uninstall and the tab bar's first start remove the rule an older kansō wrote to `~/.claude/rules/kanso-todo.md`,
  `~/.pi/agent/APPEND_SYSTEM.md` and `~/.codex/config.toml`, and that start turns plans on where the rule was on.
  The agent verbs (add, list, start, done) still write steps for an agent that calls them.
  Caffeine runs `pmset` through `sudo` and `launchctl` (macOS),
  `systemd-run` and `systemd-inhibit` (Linux) or PowerShell (Windows) on the
  computer it is turned on for, reads each computer once when it connects and
  every 4.5 minutes while its panel is open; it reaches no network.
  The update check runs `git ls-remote` on kansō's GitHub repository,
  Spend fetches OpenRouter's price list once a day, and Add a computer reads
  Tailscale's list and, unless Settings turns it off, asks the computers this
  one already knows on the network whether they answer ssh, and the whole
  network only when you press Search this network. Nothing else reaches the
  network.

## Watch out

- A layout may nest at most 16 levels (`layout.set` refuses deeper ones).
  Put the strip's columns directly in `work-body` (column > cell column >
  block), never inside another row.
- Herdr folds the layout on its own: empty containers go, containers with a
  single child are replaced by that child, and terminal blocks whose
  terminal ended go. Never rely on an empty column for space (use a filler
  block) or on a single-child wrapper's id. The side panel's toggle lives on
  `panel-body` itself for that reason.
- Herdr won't let a mod handle the mouse over terminal text, so a hold on a
  grip takes the terminals out of the tree for its duration and puts drop
  cards in their place: that is how the whole pane, not only its header,
  can show where the held pane lands and take the drop. Nothing tells a mod
  about a release over a gutter (no `on_mouse_up_out`), hence the
  next-press and 12 s ends. Resizing isn't a mod's drag at all: it is
  Herdr's divider, read back afterwards.
- A host argument nests at most 16 levels, and the layout tree counts each
  node and its `children` array: there is no room for a wrapper around the
  strip's columns in `work-body`, which is why the rulers sit inside the
  columns instead.
- Herdr's divider moves only the two nodes beside it and never a fixed one
  (`min` = `max`). The side panel's border must have a strip column on its
  left: while a panel shows, every layout writer puts the strip's right edge rail
  (`strip-edge-right`) after the panel (`edgeBesidePanel`), so the panel
  can be dragged between 280 and 900 wide.
- A terminal block takes the keyboard on click, so `focused().pane` is null
  and implicit pane commands fail. Pass `pane` or `terminal` explicitly
  (`pane.split {pane}`, `pane.focus {terminal}`), and focus a new pane only
  once its block is in the layout.
- Herdr's own focus stays on a tab's model pane, and lands there whenever you
  come to a tab (another space or tab, a layout switch, a restart). That pane
  isn't on screen, so the keyboard would go nowhere until a click. The strip
  remembers the selected pane per tab (`focus` in "strip.state") and, when a
  model pane holds the focus, hands it to a block: the remembered pane on
  coming back, or the model pane itself when Herdr's focus moved to a new one
  (an agent notification, a closed pane). Otherwise it leaves the keyboard
  alone, so a side panel you click keeps it.
- Herdr's own terminal menu passes a terminal block's id (`term-<pane>`) as
  its target pane, so its Split and Close fail with "no pane". Kanso ships
  its own menu, which finds the real pane from the clicked terminal.
- Cap layout writes: the strip writes only when its tree changes, at most
  once every 100 ms (checked before it reads the tree, so a skipped write
  costs nothing; a burst writes its first step at once and then its latest
  state), and pauses itself for 10 s if more than 30 writes in 3 s ever get
  past that, so a mistake can't keep the window busy.
- `layout.set` replaces the whole tree, and a set that has not landed still
  reads as the old one. The strip, the tabs, the panel and the sidebar keep
  their piece in shared state and put all three back on every write, so one
  writer cannot drop another's: the strip's columns in `kanso.layout.strip`
  (`nodes`, `sizesBefore`), written by the strip alone so it never reads the
  rest back, and the panel and rail in `kanso.layout` (`panel`, `rail`).
  The strip also records `sizesBefore`: other writers preserve new native
  divider sizes while its adopt timer catches up, but replay pending strip
  width commands over the old sizes they were based on.
- On Unix, Files lists a folder with one `find -print0` and no shell: a
  directory is printed twice in a row (no name repeats in a folder), so its
  type costs no extra call, and NUL separators keep names with newlines
  whole. It keeps 501 entries and displays 500, the extra one only to detect
  truncation. If `find` can't run or its output passes exec's 8 MiB, it falls
  back to Bash reading the same `find` with a bounded loop.

- Never use `.spin()` for a busy state. It redraws the whole window about
  30 times a second while any agent works, and every redraw repaints every
  visible terminal. Use `.frames` with a slow period.
- A block stays alive while it is in the layout, even hidden. On-demand
  panels must be removed from the tree (`layout.set`), not only hidden.
  `kanso-tabs` reconciles: hidden with a child unmounts it, shown with none
  mounts the remembered panel. It waits up to 1 s for its own `layout.set`
  to land before reading the state as a choice.
- `layout.set` only works on a personal layout. Kanso is one once copied in,
  but the shipped `main` is not.
- The collapsed rail must be at least 76 wide on macOS, or the traffic
  lights overlap the tab bar. Its non-resizable state lives on the root row
  (`resizable`) together with the sidebar's `min`; `kanso-spaces` sets both
  with `layout.set` when you fold or open the sidebar, and once at start.
- Read `panes()`, `spaces()` and `layout()` once per render. Each read copies
  the whole list.
- Keep one-time fixes (`kanso.row`) in `init`, never in `render`.
- The macOS window layout (traffic lights, the empty top strip) assumes
  `titlebar: "none"`.

## Done when

- Right-click a terminal, "Open with…": the popup names that pane's folder
  and lists the installed editors; picking one opens that folder in it.
- In a repository whose branch has an open PR, the panel opens on what stops it, with one action. Send hands that to the agent in front. Details holds the description, people, checks and files.
- `herdr-app check` passes for every `kanso-*` mod and `open-with`, and
  `herdr-app status` shows no errors after `layout.switch {name: "kanso"}`.
- With no panel open, `panel-body` in the layout file has no children. After
  clicking Files it holds exactly one `files` block, and closing it empties
  it again.
- With the panel closed, no process started by Files or Insights is
  running.
- A working agent shows the same turning arc on its tab, header,
  agent row and the status bar. A blocked one shows "Needs you" in its header.
- Collapsed, the sidebar is 76 wide, its edge does not drag, and the traffic
  lights sit inside it. Opened, it drags between 200 and 480 and reopens at
  the width you left.
- One trackpad swipe over the tab bar moves exactly one tab.
- At 3 per view, Cmd+D three times from one pane gives three columns at a
  third each and a fourth that starts a new page at full width; the view
  slides to it and the minimap shows four pills. Cmd+Shift+= makes it 4 per
  view and all four fit; Cmd+Shift+- twice goes back to 2 per view, two
  halves a page, with the view on the focused pane's page.
- Dragging the gutter between two columns 200px right on a 1200px view
  makes the left one a sixth of the view wider and the right one that much
  narrower; a quarter second later the minimap pills show the new shares,
  and sliding the view or opening a pane keeps them.
- Dragging the gutter between two stacked panes gives one the height the
  other loses; Cmd+Shift+0 evens them out again.
- Cmd+Alt+Left past the first column in view slides the view.
- Pin the left pane of three and scroll: it stays at the left, whole, while
  the others slide beside it. Ctrl+dragging it, Cmd+Alt+Shift+Right and dropping a
  pane on it change nothing. Pinning panes that would leave under a fifth of
  the view does nothing.
- Select the second of three panes, go to another space and back: that pane
  takes typing at once, with no click, and its header is the lighter one.
  An agent asking for input tints its pane's header in `blocked`.
  Cmd+Shift+Enter makes the focused column 2/3 wide without changing any
  other column.
- Dragging a grip onto the right half of another header moves that pane
  after it; onto the left half, before it. Ctrl+drag does the same.

## Spend and Memory

Briefs: [RECIPE-spend.md](RECIPE-spend.md), [RECIPE-guard.md](RECIPE-guard.md).
