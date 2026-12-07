import { powershell, psQuote } from "./platform-command.js";

export function snippetApi(platform, run) {
  const windows = platform === "windows";
  const folderThere = async (path) => (windows
    ? await powershell(run, `if (Test-Path -LiteralPath ${psQuote(path)} -PathType Container) { exit 0 } else { exit 1 }`)
    : await run("test", ["-d", path])).code === 0;
  const shell = (command) => (windows
    ? ["powershell", "-NoExit", "-Command", command]
    : ["sh", "-c", '"${SHELL:-sh}" -ilc "$1"; exec "${SHELL:-sh}" -il', "sh", command]);
  return { folderThere, shell };
}
