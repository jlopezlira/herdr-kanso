export const SIGNED_OUT = "signed out";
export const FRESH_MS = 300_000;

const ID = "kanso-limits";
const FULL = 100;
const NEAR = 80;
const DAY_MIN = 1440;
const WEEK_MIN = 7 * DAY_MIN;

const titled = (word) => (word ? word[0].toUpperCase() + word.slice(1) : "");
const usable = ({ used }) => typeof used === "number" && Number.isFinite(used);
const answered = (plan, windows) => (windows.length ? { plan: titled(plan), windows, trouble: null } : failed("It gave no limits."));
const at = (iso) => Date.parse(iso ?? "") || null;

export const failed = (reason) => ({ plan: "", windows: [], trouble: String(reason) });

const claudeWindow = (name, { utilization, resets_at: resets }) => ({ name, used: utilization, until: at(resets) });
const claudeWindows = ({ five_hour: session, seven_day: week, model_scoped: models }) => [
  ["5 hours", session], ["Week", week], ...(models ?? []).map((model) => [`${model.display_name} week`, model]),
].flatMap(([name, window]) => (window ? [claudeWindow(name, window)] : [])).filter(usable);

function claudeReply(message) {
  const reply = message?.type === "control_response" ? message.response : null;
  if (reply?.request_id !== ID) return null;
  if (reply.subtype !== "success") return failed(reply.error ?? "It gave no limits.");
  const { subscription_type: plan, rate_limits: limits } = reply.response ?? {};
  if (!plan) return failed(SIGNED_OUT);
  return answered(plan, claudeWindows(limits ?? {}));
}

const spanOf = (minutes) => {
  if (minutes === WEEK_MIN) return "Week";
  if (minutes % DAY_MIN === 0) return `${minutes / DAY_MIN} days`;
  return minutes % 60 === 0 ? `${minutes / 60} hours` : `${minutes} minutes`;
};

const codexWindows = ({ limitName, primary, secondary }) => [primary, secondary].filter(Boolean).map((w) => {
  const span = w.windowDurationMins ? spanOf(w.windowDurationMins) : "Limit";
  return { name: limitName ? `${limitName} ${span.toLowerCase()}` : span, used: w.usedPercent, until: w.resetsAt ? w.resetsAt * 1000 : null };
});

function codexReply(message) {
  if (message?.id !== ID) return null;
  if (message.error) return failed(/authentication required/i.test(message.error.message) ? SIGNED_OUT : message.error.message);
  const { rateLimits: general, rateLimitsByLimitId: byId } = message.result ?? {};
  const buckets = Object.values(byId ?? {}).filter(Boolean);
  const listed = buckets.length ? buckets.toSorted((a, b) => Number(b.limitId === "codex") - Number(a.limitId === "codex")) : [general ?? {}];
  return answered(listed[0].planType, listed.flatMap(codexWindows).filter(usable));
}

export const PLANS = Object.freeze({
  claude: {
    argv: ["claude", "-p", "--safe-mode", "--no-session-persistence", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"],
    asks: [{ type: "control_request", request_id: ID, request: { subtype: "get_usage" } }],
    reply: claudeReply,
    signIn: ["claude", "auth", "login"],
  },
  codex: {
    argv: ["codex", "app-server"],
    asks: [{ id: "start", method: "initialize", params: { clientInfo: { name: ID, version: "1" } } }, { method: "initialized" }, { id: ID, method: "account/rateLimits/read", params: {} }],
    reply: codexReply,
    signIn: ["codex", "login"],
  },
});

export const toneOf = (used) => (used >= FULL ? "blocked" : used >= NEAR ? "working" : null);
export const usedWords = (used) => `${Math.floor(used)}% used`;

export const signedOut = ({ trouble }) => trouble === SIGNED_OUT;

export function roomOf(plans) {
  const read = plans.filter(({ windows }) => windows.length);
  return { of: read.length, room: read.filter(({ windows }) => windows.every(({ used }) => used < FULL)).length };
}

export function keepWindows(plans, before = []) {
  return plans.map((plan) => {
    const old = before.find(({ key }) => key === plan.key);
    return plan.trouble && !signedOut(plan) && old ? { ...plan, plan: old.plan, windows: old.windows } : plan;
  });
}

export const isDue = (kept, now) => !kept || now - kept.at >= FRESH_MS
  || kept.plans.some((plan) => signedOut(plan) || plan.windows.some(({ until }) => until && until <= now && until > kept.at));
