export const SIGNED_OUT = "signed out";
export const FRESH_MS = 300_000;

const ID = "kanso-limits";
const FULL = 100;
const NEAR = 80;
const DAY_MIN = 1440;
const WEEK_MIN = 7 * DAY_MIN;

const titled = (word) => (word ? word[0].toUpperCase() + word.slice(1) : "");
const usable = ({ used }) => typeof used === "number" && Number.isFinite(used);
const answered = (plan, windows, credits = null) => (windows.length || credits ? { plan: titled(plan), windows, credits, trouble: null } : failed("It gave no limits."));
const at = (iso) => Date.parse(iso ?? "") || null;

export const failed = (reason) => ({ plan: "", windows: [], credits: null, trouble: String(reason) });

const claudeWindow = (name, { utilization, resets_at: resets }, oneModel) => ({ name, used: utilization, until: at(resets), oneModel });
const claudeWindows = ({ five_hour: session, seven_day: week, model_scoped: models }) => [
  ["5 hours", session, false], ["Week", week, false], ...(models ?? []).map((model) => [`${model.display_name} week`, model, true]),
].flatMap(([name, window, oneModel]) => (window ? [claudeWindow(name, window, oneModel)] : [])).filter(usable);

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

const secondsAt = (seconds) => (seconds ? seconds * 1000 : null);
const codexWindows = ({ limitId, limitName, primary, secondary }, i) => [primary, secondary].filter(Boolean).map((w) => {
  const bucket = limitName ?? (i > 0 ? limitId : null), span = w.windowDurationMins ? spanOf(w.windowDurationMins) : "Limit";
  return { name: bucket ? `${bucket} ${span.toLowerCase()}` : span, used: w.usedPercent, until: secondsAt(w.resetsAt), oneModel: i > 0 };
});
const codexSpend = ({ individualLimit: cap }) => (cap?.limit > 0 ? [{ name: "Spend limit", used: cap.used / cap.limit * 100, until: secondsAt(cap.resetsAt), oneModel: false }] : []);

const codexCredits = ({ credits }) => {
  if (!credits?.hasCredits) return null;
  if (credits.unlimited) return "Unlimited";
  const left = Math.floor(Number(credits.balance));
  return left > 0 ? `${left} left` : null;
};

function codexReply(message) {
  if (message?.id !== ID) return null;
  if (message.error) return failed(/authentication required/i.test(message.error.message) ? SIGNED_OUT : message.error.message);
  const { rateLimits: general, rateLimitsByLimitId: byId } = message.result ?? {};
  const buckets = Object.values(byId ?? {}).filter(Boolean);
  const listed = buckets.length ? buckets.toSorted((a, b) => Number(b.limitId === "codex") - Number(a.limitId === "codex")) : [general ?? {}];
  return answered(listed[0].planType, [...listed.flatMap(codexWindows), ...codexSpend(listed[0])].filter(usable), codexCredits(listed[0]));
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
  const read = plans.filter(({ windows, credits, trouble }) => !trouble && (windows.length || credits));
  return { of: read.length, room: read.filter(({ windows, credits }) => credits || windows.every(({ used, oneModel }) => oneModel || used < FULL)).length };
}

export function keepWindows(plans, before = []) {
  return plans.map((plan) => {
    const old = before.find(({ key }) => key === plan.key);
    return plan.trouble && !signedOut(plan) && old ? { ...plan, plan: old.plan, windows: old.windows, credits: old.credits } : plan;
  });
}

export const isDue = (kept, now) => !kept || now - kept.at >= FRESH_MS
  || kept.plans.some((plan) => signedOut(plan) || plan.windows.some(({ until }) => until && until <= now && until > kept.at));
