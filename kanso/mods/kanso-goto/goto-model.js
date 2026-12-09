export const GOTO_ROWS = 12;

const said = (...parts) => parts.filter(Boolean).join(" ").toLowerCase();

const helpersOf = (address, { live, shown }, lead, path = [address]) => {
  const kids = live.filter((k) => k.parent === address && !shown.has(k.address) && !path.includes(k.address));
  return kids.flatMap((k, i) => {
    const last = i === kids.length - 1;
    return [{ k, guides: [...lead, last ? "end" : "tee"], above: path }, ...helpersOf(k.address, { live, shown }, [...lead, last ? null : "pass"], [...path, k.address])];
  });
};

const tabRows = (space, tab, { panes, live, shown, nameOf, helperName, helperStatus, current, find }) => {
  const own = panes.filter((p) => p.tab === tab.id && p.terminal);
  const here = space.active && tab.active;
  if (!own.length) {
    const alone = { kind: "tab", space, tab, name: tab.name, status: tab.status, here, depth: 1, guides: [], place: null, words: said(space.name, tab.name), own: said(tab.name) };
    return !find || alone.words.includes(find) ? [alone] : [];
  }
  const place = space.tabs.length > 1 ? tab.name : null;
  const row = (kind, name, { address, pane = null, program, status, focused, depth = 1, guides = [], above = [] }) => ({
    kind, space, tab, pane, address, name, program: program ?? null, status: status ?? null, place, depth, guides, above,
    here: here && (Boolean(focused) || address === current),
    words: said(space.name, tab.name, name, program?.name),
    own: said(tab.name, name, program?.name),
  });
  const listed = (alive, shownPanes) => shownPanes.flatMap((pane) => [
    row("pane", nameOf(pane), { address: pane.terminal, pane: pane.pane, program: pane.program, status: pane.status, focused: pane.focused }),
    ...helpersOf(pane.terminal, { live: alive, shown }, [null]).map(({ k, guides, above }) => row("helper", helperName(k), { address: k.address, program: k.program, status: helperStatus(k.status), depth: guides.length, guides, above })),
  ]);
  const all = listed(live, own);
  if (!find) return all;
  const kept = new Set(all.filter((each) => each.words.includes(find)).flatMap((each) => [each.address, ...each.above]));
  return listed(live.filter((k) => kept.has(k.address)), own.filter((p) => kept.has(p.terminal)));
};

const projectOf = (space) => ({ kind: "project", space, name: space.name, machine: space.machine ?? null, depth: 0, here: false, own: said(space.name) });

export function gotoRows({ spaces, panes, terminals, nameOf, helperName, helperStatus, current = null, query = "", earlier = false, machines = [] }) {
  const find = query.trim().toLowerCase();
  const live = terminals.filter((k) => k.state === "live");
  const shown = new Set(panes.map((p) => p.terminal).filter(Boolean));
  const groups = spaces.map((space) => ({
    space,
    rows: space.tabs.flatMap((tab) => tabRows(space, tab, { panes, live, shown, nameOf, helperName, helperStatus, current, find })),
  })).filter((group) => group.rows.length);
  const busy = groups.filter((group) => group.space.status).toSorted((a, b) => (b.space.status === "blocked") - (a.space.status === "blocked"));
  const quiet = groups.filter((group) => !group.space.status);
  const listed = (group) => [projectOf(group.space), ...group.rows];
  return [
    ...busy.flatMap(listed),
    ...(quiet.length ? [{ kind: "earlier", count: quiet.length, open: earlier }] : []),
    ...(earlier || find ? quiet.flatMap(listed) : []),
    { kind: "new" },
    { kind: "space", machine: null },
    ...machines.map((machine) => ({ kind: "space", machine })),
  ];
}

export function startAt(rows, query = "") {
  const find = query.trim().toLowerCase();
  const at = find ? rows.findIndex((row) => row.own?.includes(find)) : rows.findIndex((row) => row.here);
  return Math.max(0, at);
}

export const stepped = (at, by, count) => (count ? (at + by + count) % count : 0);
