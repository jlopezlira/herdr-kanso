export const KINDS = [{ key: "command", label: "Command" }, { key: "prompt", label: "Prompt" }];
export const PLACES = [{ key: "current", label: "Current tab" }, { key: "new", label: "New tab" }];

export const BLANK = Object.freeze({ id: null, name: "", kind: "command", body: "", place: "current", agent: null, folder: "" });

export const isPrompt = ({ kind }) => kind === "prompt";
export const opensTab = (snippet) => isPrompt(snippet) || snippet.place === "new";
export const isComplete = (snippet) => Boolean(snippet.name.trim() && snippet.body.trim() && (!isPrompt(snippet) || snippet.agent));
export const kept = (snippet) => ({
  ...snippet, name: snippet.name.trim(), place: opensTab(snippet) ? "new" : "current",
  agent: isPrompt(snippet) ? snippet.agent : null, folder: opensTab(snippet) ? snippet.folder.trim() : "",
});

export const without = (list, { id }) => list.filter((s) => s.id !== id);
export const inOrder = (list) => list.toSorted((a, b) => a.created - b.created);

export const firstLine = (body) => body.trim().split("\n")[0];

const ABSOLUTE = /^([\\/]|[a-z]:[\\/])/i;
export const folderAt = (folder, home) => (ABSOLUTE.test(folder) ? folder : [home, folder.replace(/^[~.]([\\/]|$)/, "")].filter(Boolean).join(home.includes("\\") ? "\\" : "/"));

const program = (argv) => String(argv[0] ?? "").split(/[\\/]/).at(-1).replace(/\.exe$/i, "").toLowerCase();
const PROMPT_FLAGS = new Map([["-i", "-p"], ["--interactive", "--prompt"]]);

export function promptArgv(argv) {
  if (program(argv) !== "copilot") return argv;
  const asked = argv.map((arg) => PROMPT_FLAGS.get(arg) ?? arg);
  return asked.some((arg) => [...PROMPT_FLAGS.values()].includes(arg)) ? asked : [...asked, "-p"];
}
