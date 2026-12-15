import { hc, knownAgents } from "herdr";
import { Kdb, kdbOn, localAddress, seenAddress, worktreeBase } from "./kdb.js";
import { platformOf } from "./platform-host.js";
import { folderKey, pathApi } from "./platform-paths.js";
import { viewerFor } from "./platform-viewer.js";
import { addWorktree } from "./projects.js";
import { agentLaunch } from "./clock-model.js";
import { bounded, parseOr } from "./pure.js";
import { DELEGATION_LABEL, DELEGATION_REVIEW, belongsToDelegation, delegationArgs, delegationCandidates, launchRecord, launchReply, parentOfDelegation } from "./delegation-model.js";
import { recordLaunch, reserveDelegation } from "./delegation-store.js";

export const delegationDb = (timer, machine) => machine ? kdbOn(timer, machine) : Promise.resolve(new Kdb(timer));
const read = (reply) => reply?.code === 0 ? parseOr(reply.stdout, null) : null;
const reason = (reply) => String(reply?.stderr || reply?.stdout || "").trim().split("\n").at(-1);

export const delegationTerminal = async (timer, address) => read(await bounded(hc(["get", "--json", address]), timer));
export const delegationAgents = (timer, machine) => bounded(knownAgents({ on: machine || null }), timer);

export async function delegatedTerminal(timer, task, machine) {
  if (!task.child) return null;
  const terminal = await delegationTerminal(timer, seenAddress(task.child, machine)).catch(() => null);
  return belongsToDelegation(terminal, task, machine) ? terminal : null;
}

export async function delegationParent(timer, task, machine) {
  const terminal = await delegationTerminal(timer, seenAddress(task.parent, machine)).catch(() => null);
  return parentOfDelegation(terminal, task, machine) ? terminal : null;
}

async function launchArguments(timer, record, { place, address, task, agent, from, cwd, platform }) {
  const machine = place.machine || null;
  const view = await viewerFor(machine);
  const made = from
    ? await addWorktree({ folder: cwd, machine, branch: `kanso/delegate-${record.id}`, base: worktreeBase(machine), from })
    : null;
  if (made?.error) throw new Error(made.error);
  if (!await delegationParent(timer, record, machine)) throw new Error("The parent agent is no longer running.");
  const argv = agentLaunch(platform, view(agent.run), task.startsWith("-") ? `Task\n\n${task}` : task);
  return delegationArgs({ address, machine, space: place.space, cwd: made?.path ?? cwd, id: record.id, name: agent.name, task, argv });
}

export async function startDelegation(timer, db, { id, place, address, task, agent, from, cwd }) {
  const machine = place.machine || null;
  const parent = localAddress(address, machine);
  const original = await delegationTerminal(timer, address);
  const checkout = original?.foreground?.cwd || original?.cwd;
  if (!parent || original?.address !== address || original.state !== "live" || original.created_ms == null || !checkout) {
    throw new Error("The parent agent is no longer available in this project.");
  }
  const platform = await platformOf(machine);
  const paths = pathApi(platform);
  const key = (path) => folderKey(paths.normalize(path), platform);
  if (!cwd || key(cwd) !== key(checkout)) throw new Error("The parent agent changed folders. Reopen Delegate a task to use its current checkout.");
  const saved = await reserveDelegation(db, { id, project: place.folder, parent, parentCreated: original.created_ms, task, agent: agent.name });
  if (!saved) return;
  const record = { id, parent, parent_created: original.created_ms };
  const fail = (detail) => recordLaunch(db, id, { state: "failed", detail });
  const args = await launchArguments(timer, record, { place, address, task, agent, from, cwd: checkout, platform }).catch(async (error) => {
    await fail(String(error?.message ?? error));
    return null;
  });
  if (!args) return;
  const reply = await bounded(hc(args), timer).catch(() => null);
  const outcome = launchReply(reply, record, machine);
  if (outcome) { await recordLaunch(db, id, outcome); return; }
  const fault = parseOr(reply?.stdout, null)?.error ?? parseOr(reply?.stderr, null)?.error;
  const refused = ["not_found", "invalid_argument"].includes(fault?.kind)
    || (fault?.kind === "spawn_failed" && !/holder did not answer/i.test(fault?.message ?? ""));
  if (refused) {
    await fail(fault?.message ?? reason(reply));
    return;
  }
  await recordLaunch(db, id, { state: "unconfirmed", detail: "Check the launch to look for the original agent." });
}

export async function checkDelegation(timer, db, task, machine) {
  const exact = await delegatedTerminal(timer, task, machine);
  if (exact) {
    await recordLaunch(db, task.id, launchRecord(exact, task, machine));
    return;
  }
  const listing = read(await bounded(hc(["ls", "--all", "--label", `${DELEGATION_LABEL}=${task.id}`, "--json"]), timer));
  const candidates = delegationCandidates(listing, task, machine);
  if (candidates.length !== 1) return;
  const terminal = await delegationTerminal(timer, candidates[0].address);
  const record = launchRecord(terminal, task, machine);
  if (record) await recordLaunch(db, task.id, record);
}

export async function showDelegationReview(timer, task, machine) {
  const child = await delegatedTerminal(timer, task, machine);
  if (child?.state !== "live") return;
  await bounded(hc(["label", child.address, `${DELEGATION_REVIEW}=${task.state === "review" ? "1" : ""}`]), timer).catch(() => null);
}
