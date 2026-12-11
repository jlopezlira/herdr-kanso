import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileExists } from "./helpers.mjs";

// A file an agent's own program keeps under its home, such as a Claude Code task or a Codex rollout.
export const agentFile = async (home, path, text) => {
  const file = join(home, ...path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
  return file;
};

export const jsonLines = (...entries) => entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n";

// Codex in code mode: update_plan called from inside a script it runs.
export const codexScript = (input) => ({ type: "response_item", payload: { type: "custom_tool_call", name: "exec", input } });

export const claudeRuleLeft = (home) => fileExists(join(home, ".claude", "rules", "kanso-todo.md"));
