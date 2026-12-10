// The session row: one agent's session in the sidebar, the row in its own configuration.
import { row, tooltip } from './kit.js';

// `ground`: false where the list draws the current row's ground as a pill that glides; `selected`: the keyboard's ring, without the tools.
const ACTIVITY_TONE = { blocked: 'fg', working: 'muted', asleep: 'muted' };
// A name is in the foreground while the session works, waits for you or is the one open; a sub-session and an asleep one fade a step more.
const inkOf = ({ status, depth, current, dimmed }) => {
  if (dimmed) return 'dim';
  if (status === 'working' || status === 'blocked' || current) return 'fg';
  return depth > 1 ? 'dim' : 'muted';
};

export const recapTip = (recap) => (recap ? tooltip({ label: recap }) : null);

export const sessionRow = ({ program = 'p-claude', name, activity = null, step = null, time = null, place = null, placeTip = null, status = 'working', glow = null, depth = 1, guides = [], current = false, ground = true, selected = false, pinned = false, pinnable = true, menu = true, commands = 0, commandsTip = null, tools = [], refresh = false, drop = null, hover = false, focus = false, dimmed = false, failure = null, warning = null, recap = null, checked = false }) => row({
  icon: program, name, mark: status, depth, guides, current: current && ground, selected, dimmed, hover, focus, drop, glint: glow ?? (status === 'working' ? 'working' : 'rest'),
  names: true, nameInk: inkOf({ status, depth, current, dimmed }),
  // Under its activity a session's time reads inline, "Run npm publish? · 2m"; a one-line row keeps it at the end.
  second: warning ? [{ text: warning.text, tone: 'blocked', tip: warning.tip }] : activity && [{ text: activity, tone: ACTIVITY_TONE[status] ?? 'dim' }, step ? { text: step.time, tone: step.stuck ? 'blocked' : 'dim' } : time && { text: time, tone: 'dim' }],
  detail: place && { text: place, tip: placeTip }, meta: failure ? { text: failure, tone: 'blocked' } : !activity && time && { text: time, tone: status === 'blocked' ? 'blocked' : null },
  wash: status === 'blocked' && !current ? 'blocked' : null, flag: pinned ? 'lu-pin' : checked ? 'lu-check' : null, chip: commands && { label: commands, tip: commandsTip },
  action: failure ? { label: 'Undo', kind: 'quiet' } : refresh ? { kind: 'icon', icon: 'lu-refresh-cw', label: 'Refresh' } : null,
  tip: recapTip(recap),
  actions: [...tools, pinnable && { icon: 'lu-pin', label: pinned ? 'Unpin' : 'Pin to the top' }, menu && { icon: 'lu-ellipsis', label: 'More' }].filter(Boolean),
});
