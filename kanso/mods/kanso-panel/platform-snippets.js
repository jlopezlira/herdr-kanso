import { powershell, psQuote } from "./platform-command.js";

const STAY_OPEN = `trap : INT; eval "$KANSO_SNIPPET"; exec env -u KANSO_SNIPPET "$SHELL" -i`;
const LAUNCH = `export SHELL="\${SHELL:-/bin/sh}" KANSO_SNIPPET="$1"; exec "$SHELL" -ilc '${STAY_OPEN}'`;

export function snippetApi(platform, run) {
  const windows = platform === "windows";
  const folderThere = async (path) => (windows
    ? await powershell(run, `if (Test-Path -LiteralPath ${psQuote(path)} -PathType Container) { exit 0 } else { exit 1 }`)
    : await run("test", ["-d", path])).code === 0;
  const shell = (command) => (windows
    ? ["powershell", "-NoExit", "-Command", command]
    : ["sh", "-c", LAUNCH, "sh", command]);
  return { folderThere, shell };
}
