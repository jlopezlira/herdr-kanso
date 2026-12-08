import { parseOr, plural, tryOr } from "./pure.js";

export const SIGNED_OUT = "signed out";
export const FRESH_MS = 300_000;

const ID = "kanso-limits";
const FULL = 100;
const NEAR = 80;
const CENTS = 100;
const MINUTE_MS = 60_000;
const HOUR_MIN = 60;
const DAY_MIN = 24 * HOUR_MIN;
const WEEK_MIN = 7 * DAY_MIN;
const NO_LIMITS = "It gave no limits.";

const titled = (word) => (word ? word[0].toUpperCase() + word.slice(1) : "");
const usable = ({ used }) => typeof used === "number" && Number.isFinite(used);
const at = (when) => (typeof when === "number" ? when : Date.parse(when ?? "")) || null;
const secondsAt = (seconds) => (seconds ? seconds * 1000 : null);
const limit = (name, used, until, oneModel = false) => ({ name, used, until, oneModel });
const spent = (left, of) => (1 - left / of) * FULL;
const amount = (text) => Number(String(text).replaceAll(",", ""));

export const failed = (reason) => ({ plan: "", windows: [], credits: null, trouble: String(reason) });
const answered = (plan, limits, credits = null) => {
  const windows = limits.filter(usable);
  return windows.length || credits ? { plan: titled(plan), windows, credits, trouble: null } : failed(NO_LIMITS);
};

const resultOf = (text, read) => {
  const { error, result } = parseOr(text);
  return error ? failed(/authentication required/i.test(error.message) ? SIGNED_OUT : error.message) : read(result);
};

function claude(text) {
  const reply = parseOr(text).response;
  if (reply.subtype !== "success") return failed(reply.error ?? NO_LIMITS);
  const { subscription_type: plan, rate_limits: limits } = reply.response ?? {};
  if (!plan) return failed(SIGNED_OUT);
  const { five_hour: session, seven_day: week, model_scoped: models } = limits ?? {};
  const asked = [["5 hours", session, false], ["Week", week, false], ...(models ?? []).map((model) => [`${model.display_name} week`, model, true])];
  return answered(plan, asked.flatMap(([name, window, oneModel]) => (window ? [limit(name, window.utilization, at(window.resets_at), oneModel)] : [])));
}

const spanOf = (minutes) => {
  if (minutes === WEEK_MIN) return "Week";
  if (minutes % DAY_MIN === 0) return `${minutes / DAY_MIN} days`;
  return minutes % HOUR_MIN === 0 ? `${minutes / HOUR_MIN} hours` : `${minutes} minutes`;
};

const codexWindows = ({ limitId, limitName, primary, secondary }, i) => [primary, secondary].filter(Boolean).map((w) => {
  const bucket = limitName ?? (i > 0 ? limitId : null), span = w.windowDurationMins ? spanOf(w.windowDurationMins) : "Limit";
  return limit(bucket ? `${bucket} ${span.toLowerCase()}` : span, w.usedPercent, secondsAt(w.resetsAt), i > 0);
});
const codexSpend = ({ individualLimit: cap }) => (cap?.limit > 0 ? [limit("Spend limit", cap.used / cap.limit * FULL, secondsAt(cap.resetsAt))] : []);

const codexCredits = ({ credits }) => {
  if (!credits?.hasCredits) return null;
  if (credits.unlimited) return "Unlimited";
  const left = Math.floor(Number(credits.balance));
  return left > 0 ? `${left} left` : null;
};

const codex = (text) => resultOf(text, (result) => {
  const buckets = Object.values(result.rateLimitsByLimitId ?? {}).filter(Boolean);
  const listed = buckets.length ? buckets.toSorted((a, b) => Number(b.limitId === "codex") - Number(a.limitId === "codex")) : [result.rateLimits ?? {}];
  return answered(listed[0].planType, [...listed.flatMap(codexWindows), ...codexSpend(listed[0])], codexCredits(listed[0]));
});

const grok = (text) => resultOf(text, (result) => {
  const { currentPeriod: period, creditUsagePercent: share, monthlyLimit, used, billingPeriodEnd, prepaidBalance } = result.config;
  const quota = monthlyLimit?.val ?? 0, prepaid = prepaidBalance?.val ?? 0;
  return answered(result.subscription_tier, [
    ...(period && (share !== undefined || quota <= 0) ? [limit(/WEEK/.test(period.type) ? "Week" : "Month", share ?? 0, at(period.end))] : []),
    ...(quota > 0 ? [limit("Month", (used?.val ?? 0) / quota * FULL, at(billingPeriodEnd))] : []),
  ], prepaid > 0 ? `$${(prepaid / CENTS).toFixed(2)} left` : null);
});

function copilot(text, errors) {
  if (/gh auth login|HTTP 401/.test(errors)) return failed(SIGNED_OUT);
  const { copilot_plan: plan, quota_snapshots: quotas, quota_reset_date_utc: resets } = parseOr(text);
  const { premium_interactions: premium, chat } = quotas;
  const counted = [["Month", premium, false], ["Chat month", chat, true]].filter(([, quota]) => quota && !quota.unlimited && quota.entitlement > 0);
  return answered(plan, counted.map(([name, quota, oneModel]) => limit(name, FULL - quota.percent_remaining, at(resets), oneModel)), premium?.unlimited ? "Unlimited" : null);
}

const leftOf = ({ remainingFraction: left, resetTime }) => left ?? (resetTime ? 0 : undefined);
const antigravityName = (group, { window }) => {
  const span = /week/i.test(window) ? "week" : "5 hours";
  return /gemini/i.test(group.displayName) ? titled(span) : `${group.displayName} ${span}`;
};

function antigravity(text, errors) {
  if (/authentication required|sign in|not logged in/i.test(`${text}\n${errors}`)) return failed(SIGNED_OUT);
  const { command, error } = parseOr(text);
  if (!command?.data?.groups) return failed(error ?? NO_LIMITS);
  return answered("", command.data.groups.flatMap((group) => (group.buckets ?? []).filter(({ disabled }) => !disabled)
    .map((bucket) => limit(antigravityName(group, bucket), spent(leftOf(bucket), 1), at(bucket.resetTime), !/gemini/i.test(group.displayName)))));
}

function amp(text, errors) {
  const said = text.replaceAll("*", "");
  if (!/Signed in as/.test(said)) return failed(/log ?in|sign ?in/i.test(`${said}\n${errors}`) ? SIGNED_OUT : NO_LIMITS);
  const [, plan, left, of] = /Amp (.+?) Tier: agent usage \$([\d.,]+) of \$([\d.,]+) remaining/.exec(said) ?? [];
  const [, orbLeft, orbOf] = /orb usage ([\d.,]+)h of ([\d.,]+)h/.exec(said) ?? [];
  const [, ends] = /period \S+ to (\d{4}-\d\d-\d\d)/.exec(said) ?? [];
  const [, freeLeft, freeOf] = /Amp Free: \$([\d.,]+)\s*\/\s*\$([\d.,]+) remaining/.exec(said) ?? [];
  const [, freeShare] = /Amp Free: ([\d.]+)% remaining/.exec(said) ?? [];
  const [, credits] = /Individual credits: \$([\d.,]+) remaining/.exec(said) ?? [];
  return answered(plan ?? (freeShare || freeOf ? "free" : ""), [
    limit("Month", plan ? spent(amount(left), amount(of)) : null, at(ends)),
    limit("Orbs month", plan && orbOf ? spent(amount(orbLeft), amount(orbOf)) : null, at(ends), true),
    limit("Free day", freeOf ? spent(amount(freeLeft), amount(freeOf)) : freeShare ? FULL - amount(freeShare) : null, null),
  ], credits && amount(credits) > 0 ? `$${credits} left` : null);
}

function kiro(text, errors) {
  const said = `${text}\n${errors}`.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  if (/not logged in/i.test(said)) return failed(SIGNED_OUT);
  const [, resets, plan] = /resets on (\d{4}-\d\d-\d\d)\s*\|\s*KIRO ([^\n|]+)/.exec(said) ?? [];
  const [, used, of] = /Credits \(([\d.,]+) of ([\d.,]+) covered in plan\)/.exec(said) ?? [];
  return answered(plan?.trim().toLowerCase(), [limit("Month", of ? amount(used) / amount(of) * FULL : null, at(resets))]);
}

const ompUsed = ({ usedFraction, remainingFraction, used, limit: of }) => usedFraction ?? (of > 0 && used !== undefined ? used / of : remainingFraction === undefined ? undefined : 1 - remainingFraction);

function omp(text) {
  const { reports } = parseOr(text);
  return answered("", reports.flatMap(({ provider, limits }) => limits.map(({ label, window, amount: of }) => limit(reports.length > 1 ? `${titled(provider)} ${label}` : label, ompUsed(of) * FULL, at(window?.resetsAt), true))));
}

const initialize = { jsonrpc: "2.0", id: "start", method: "initialize" };
const PLAN = {
  claude: { argv: ["claude", "-p", "--safe-mode", "--no-session-persistence", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"], says: [{ type: "control_request", request_id: ID, request: { subtype: "get_usage" } }], reply: claude, signIn: ["claude", "auth", "login"] },
  codex: { argv: ["codex", "app-server"], starts: [{ ...initialize, params: { clientInfo: { name: ID, version: "1" } } }], says: [{ jsonrpc: "2.0", method: "initialized" }, { jsonrpc: "2.0", id: ID, method: "account/rateLimits/read", params: {} }], reply: codex, signIn: ["codex", "login"] },
  grok: { argv: ["grok", "agent", "stdio"], starts: [{ ...initialize, params: { protocolVersion: 1, clientCapabilities: {} } }], says: [{ jsonrpc: "2.0", id: ID, method: "_x.ai/billing", params: {} }], reply: grok, signIn: ["grok", "login"] },
  copilot: { argv: ["gh", "api", "copilot_internal/user"], reply: copilot, signIn: ["gh", "auth", "login"] },
  antigravity: { argv: ["agy", "-p", "/usage", "--output-format", "json"], browses: true, reply: antigravity, signIn: ["agy"] },
  amp: { argv: ["amp", "usage"], browses: true, reply: amp, signIn: ["amp", "login"] },
  kiro: { argv: ["kiro-cli", "chat", "--no-interactive", "--agent-engine", "v2", "/usage"], reply: kiro, signIn: ["kiro-cli", "login"] },
  omp: { argv: ["omp", "usage", "--json", "--redact"], reply: omp, signIn: ["omp"] },
};

export const knows = (key) => Object.hasOwn(PLAN, key);
export const signInOf = (key) => PLAN[key].signIn;
export const questions = (keys) => JSON.stringify(keys.map((key) => {
  const { argv, starts, says, browses } = PLAN[key];
  return { key, argv, starts, says, browses };
}));
export const planOf = (key, { text, errors, trouble }) => (trouble ? failed(trouble) : tryOr(() => PLAN[key].reply(text, errors), failed(NO_LIMITS)));

export function mergePlans(there, here) {
  const told = here.filter(({ trouble }) => !trouble), from = (list, key) => list.find((plan) => plan.key === key);
  return [...there.map((plan) => (plan.trouble ? from(told, plan.key) ?? plan : plan)), ...told.filter(({ key }) => !from(there, key))].toSorted((a, b) => a.name.localeCompare(b.name));
}

export const toneOf = (used) => (used >= FULL ? "blocked" : used >= NEAR ? "working" : null);
export const usedWords = (used) => `${Math.floor(used)}% used`;

export function resetsIn(until, now) {
  if (until <= now) return "Already reset";
  const minutes = Math.ceil((until - now) / MINUTE_MS);
  const parts = [[Math.floor(minutes / DAY_MIN), "day"], [Math.floor(minutes % DAY_MIN / HOUR_MIN), "hour"], [minutes % HOUR_MIN, "minute"]];
  const first = parts.findIndex(([n]) => n > 0);
  return `Resets in ${parts.slice(first, first + 2).filter(([n]) => n > 0).map(([n, unit]) => plural(n, unit, `${unit}s`)).join(" ")}`;
}

export const signedOut = ({ trouble }) => trouble === SIGNED_OUT;

const hasRoom = ({ windows, credits }) => credits || (windows.some(({ used }) => used < FULL) && windows.every(({ used, oneModel }) => oneModel || used < FULL));

export function roomOf(plans) {
  const read = plans.filter(({ windows, credits, trouble }) => !trouble && (windows.length || credits));
  return { of: read.length, room: read.filter(hasRoom).length };
}

export function keepWindows(plans, before = []) {
  return plans.map((plan) => {
    const old = before.find(({ key }) => key === plan.key);
    return plan.trouble && !signedOut(plan) && old ? { ...plan, plan: old.plan, windows: old.windows, credits: old.credits } : plan;
  });
}

export const isDue = (kept, now) => !kept || now - kept.at >= FRESH_MS
  || kept.plans.some((plan) => signedOut(plan) || plan.windows.some(({ until }) => until && until <= now && until > kept.at));
