export const GOTO_ROWS = 12;

const said = (...parts) => parts.filter(Boolean).join(" ").toLowerCase();

const helpersOf = (address, live, shown) => {
  const below = (parent) => live.filter((k) => k.parent === parent && !shown.has(k.address)).flatMap((k) => [k, ...below(k.address)]);
  return address ? below(address) : [];
};

const tabRows = (space, tab, { panes, live, shown, nameOf, helperName, helperStatus, current }) => {
  const own = panes.filter((p) => p.tab === tab.id && p.terminal);
  const several = space.tabs.length > 1;
  if (!own.length) return [{ kind: "tab", space, tab, name: tab.name, status: tab.status, here: space.active && tab.active, words: said(space.name, tab.name) }];
  const place = several ? tab.name : null;
  const row = (kind, name, { address, pane = null, program, status, focused }) => {
    return {
      kind, space, tab, pane, address, name, program: program ?? null, status: status ?? null, place,
      here: space.active && tab.active && (Boolean(focused) || address === current),
      words: said(space.name, tab.name, name, program?.name),
    };
  };
  return own.flatMap((pane) => [
    row("pane", nameOf(pane), { address: pane.terminal, pane: pane.pane, program: pane.program, status: pane.status, focused: pane.focused }),
    ...helpersOf(pane.terminal, live, shown).map((k) => row("helper", helperName(k), { address: k.address, program: k.program, status: helperStatus(k.status) })),
  ]);
};

export function gotoRows({ spaces, panes, terminals, nameOf, helperName, helperStatus, current = null, query = "", earlier = false, machines = [] }) {
  const find = query.trim().toLowerCase();
  const live = terminals.filter((k) => k.state === "live");
  const shown = new Set(panes.map((p) => p.terminal).filter(Boolean));
  const groups = spaces.map((space) => ({
    space,
    rows: space.tabs.flatMap((tab) => tabRows(space, tab, { panes, live, shown, nameOf, helperName, helperStatus, current })).filter((row) => !find || row.words.includes(find)),
  })).filter((group) => group.rows.length);
  const busy = groups.filter((group) => group.space.status).toSorted((a, b) => (b.space.status === "blocked") - (a.space.status === "blocked"));
  const quiet = groups.filter((group) => !group.space.status);
  const listed = (group) => [{ kind: "head", space: group.space }, ...group.rows];
  return [
    ...busy.flatMap(listed),
    ...(quiet.length ? [{ kind: "earlier", count: quiet.length, open: earlier }] : []),
    ...(earlier || find ? quiet.flatMap(listed) : []),
    { kind: "new" },
    { kind: "space", machine: null },
    ...machines.map((machine) => ({ kind: "space", machine })),
  ];
}

export const pickable = (rows) => rows.filter((row) => row.kind !== "head");

const PLACES = new Set(["pane", "helper", "tab"]);

export function startAt(rows, query = "") {
  const list = pickable(rows);
  const at = query.trim() ? list.findIndex((row) => PLACES.has(row.kind)) : list.findIndex((row) => row.here);
  return Math.max(0, at);
}

export const stepped = (at, by, count) => (count ? (at + by + count) % count : 0);
