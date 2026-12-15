import { runArgs } from "./clock-model.js";
import { localAddress, seenAddress } from "./kdb.js";
import { parseOr } from "./pure.js";

export const DELEGATION_LABEL = "kanso.delegation";
export const DELEGATION_TASK = "kanso.delegation.task";
export const DELEGATION_REVIEW = "kanso.delegation.review";

const DELIVERIES = [
  { action: "return", state: "sending-return", before: "review", after: "review" },
  { action: "changes", state: "sending-changes", before: "review", after: "changes" },
  { action: "brief", state: "sending-brief", before: "needs-task", after: "active" },
];

export const deliveryFor = (action) => DELIVERIES.find((delivery) => delivery.action === action);
export const deliveryOf = (task) => DELIVERIES.find((delivery) => delivery.state === task.state);

export function deliveryRefused(reply) {
  if (reply.unconfirmed) return false;
  const output = reply.stderr || reply.stdout || "";
  const kind = parseOr(output, null)?.error?.kind;
  return ["not_found", "machine_unknown", "finished", "blocked", "status_mismatch", "invalid_params", "config"].includes(kind)
    || /^cannot run /.test(output);
}

export function delegationTitle(task) {
  return String(task ?? "").trim().split(/\r?\n/)[0].slice(0, 100);
}

export function delegationArgs({ address, machine, space, cwd, id, name, task, argv }) {
  const parent = localAddress(address, machine);
  if (!parent) throw new Error("The agent must start on the project’s computer.");
  const options = {
    cwd, space, on: machine, parent, name,
    labels: [`${DELEGATION_LABEL}=${id}`, `${DELEGATION_TASK}=${delegationTitle(task)}`],
  };
  const args = runArgs(options);
  return [args[0], "--json", ...args.slice(1), ...argv];
}

function parseLaunch(terminal, task, machine) {
  const child = localAddress(terminal?.address, machine);
  if (!child || terminal.parent !== seenAddress(task.parent, machine)) return null;
  const message = terminal.first_message;
  if (message?.sent === false) return { child, state: "needs-task", detail: message.reason || "The first task was not sent." };
  return { child, state: "active" };
}

export function launchRecord(terminal, task, machine) {
  return belongsToDelegation(terminal, task, machine) ? parseLaunch(terminal, task, machine) : null;
}

export function launchReply(reply, task, machine) {
  return reply?.code === 0 ? parseLaunch(parseOr(reply.stdout, null), task, machine) : null;
}

export function belongsToDelegation(terminal, task, machine) {
  return Boolean(localAddress(terminal?.address, machine)) && terminal.parent === seenAddress(task.parent, machine)
    && terminal.labels?.[DELEGATION_LABEL] === task.id;
}

export function parentOfDelegation(terminal, task, machine) {
  return terminal?.state === "live" && terminal.address === seenAddress(task.parent, machine)
    && Number(terminal.created_ms) === Number(task.parent_created);
}

export function delegationCandidates(list, task, machine) {
  const parent = seenAddress(task.parent, machine);
  return (list?.terminals ?? []).filter((term) => term.parent === parent && localAddress(term.address, machine));
}

export function delegationStatus(task, terminal) {
  if (deliveryOf(task)) return task.delivery_waiting ? "Sending" : "Confirm delivery";
  if (task.state === "review") return "Ready for review";
  if (task.state === "accepted") return "Accepted";
  if (task.state === "changes") return "Changes requested";
  if (task.state === "unconfirmed" || task.state === "launching") return "Launch unconfirmed";
  if (task.state === "needs-task") return "Task not delivered";
  if (task.state === "failed") return "Could not delegate";
  if (terminal?.state === "finished") return "Agent exited";
  if (terminal?.state !== "live") return "Agent unavailable";
  if ((terminal.status?.state ?? terminal.status) === "blocked") return "Needs you";
  if ((terminal.status?.state ?? terminal.status) === "working") return "Working";
  return "Waiting for result";
}
