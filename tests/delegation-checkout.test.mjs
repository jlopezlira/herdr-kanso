import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { databaseTimer, exec, load, nativeWindow, stdoutOf, success, temporary } from "./helpers.mjs";

const git = (folder, ...args) => stdoutOf("git", ["-C", folder, ...args]);
const commit = (folder, message) => git(folder, "-c", "user.name=Test User", "-c", "user.email=test@example.com",
  "-c", "commit.gpgsign=false", "commit", "--allow-empty", "-m", message);

async function repository(dir, name) {
  const folder = join(dir, name);
  await git(dir, "init", "-b", "main", folder);
  await commit(folder, name);
  await git(folder, "branch", "base");
  return git(folder, "rev-parse", "--show-toplevel");
}

async function fixture(dir, cwd, foreground, machine = null) {
  const address = machine ? `${machine}/t1` : "t1";
  const child = machine ? `${machine}/t2` : "t2";
  const commands = [];
  const calls = [];
  const host = {
    appHome: () => dir,
    window: nativeWindow,
    exec: (program, args, options) => {
      commands.push([program, ...args]);
      if (machine && options?.on === machine && ["pwsh", "powershell"].includes(program)) {
        return Promise.resolve(success("Win32NT"));
      }
      return exec(program, args, options);
    },
    hc: async (args) => {
      calls.push([...args]);
      const reply = args[0] === "get"
        ? { address, state: "live", created_ms: 42, cwd, foreground: { cwd: foreground } }
        : { address: child, parent: address, state: "live" };
      return success(JSON.stringify(reply));
    },
  };
  const { delegationDb, startDelegation } = await load("kanso-spaces/delegation-launch.js", ["delegationDb", "startDelegation"], host);
  const { delegatedTask } = await load("kanso-spaces/delegation-store.js", ["delegatedTask"], host);
  const id = "checkout";
  const db = await delegationDb(databaseTimer, null);
  const launch = (offered, from = "") => startDelegation(databaseTimer, db, {
    id, place: { folder: cwd, machine, space: machine ? `${machine}/sp1` : "sp1" }, address, cwd: offered,
    task: "Check this repository", agent: { name: "Example", run: ["example"] }, from,
  });
  const arg = (flag) => {
    const run = calls.find((args) => args[0] === "run");
    assert.ok(run?.includes(flag), `Expected a launch with ${flag}`);
    return run[run.indexOf(flag) + 1];
  };
  return { launch, arg, calls, commands, saved: () => delegatedTask(db, id) };
}

async function movingParent(t) {
  const dir = await temporary(t);
  const original = join(dir, "original");
  const current = join(dir, "current");
  return { ...await fixture(dir, original, current), original, current };
}

test("a delegated agent starts in the parent's current checkout", async (t) => {
  const { current, launch, arg, saved } = await movingParent(t);
  await launch(current);
  assert.equal(arg("--cwd"), current);
  assert.equal((await saved()).state, "active");
});

test("a separate worktree starts from the selected base in the parent's current repository", async (t) => {
  const dir = await temporary(t);
  const [original, current] = await Promise.all([repository(dir, "original"), repository(dir, "current")]);
  await commit(current, "Change after the selected base");
  const { launch, arg } = await fixture(dir, original, current);
  await launch(current, "base");
  const checkout = arg("--cwd");
  assert.equal(await git(checkout, "rev-parse", "HEAD"), await git(current, "rev-parse", "base"));
  assert.equal(await git(checkout, "rev-parse", "--git-common-dir"), await git(current, "rev-parse", "--absolute-git-dir"));
  assert.doesNotMatch(await git(original, "worktree", "list", "--porcelain"), /refs\/heads\/kanso\/delegate-checkout/);
});

test("a moved parent refuses a stale dialog before creating a worktree or launching", async (t) => {
  const { original, launch, calls, commands, saved } = await movingParent(t);
  await assert.rejects(launch(original, "HEAD"), /parent agent changed folders/i);
  assert.deepEqual(calls, [["get", "--json", "t1"]]);
  assert.deepEqual(commands, []);
  assert.equal(await saved(), null);
});

test("a linked Windows checkout uses the project's path rules and routes to the same parent", async (t) => {
  const dir = await temporary(t);
  const current = "C:\\Work\\Current";
  const { launch, arg } = await fixture(dir, "C:\\Work\\First", current, "peer");
  await launch("c:/work/current/");
  assert.equal(arg("--cwd"), current);
  assert.equal(arg("--on"), "peer");
  assert.equal(arg("--parent"), "t1");
});
