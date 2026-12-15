# Changelog

Pull requests to develop add entries under `## [Unreleased]` and never change
`kanso/mods/kanso-chrome/version.json` or numbered sections. The version file
stays at the newest stable version until the Release candidate workflow prepares
the next version. A push to develop publishes a beta with the Unreleased notes,
or the next release candidate number once a candidate of that version exists.
Its version is computed from the newest stable tag: Breaking or Removed means
a major bump, Added or Deprecated means a minor bump, anything else a patch.
Use Upgrade for steps users must take before updating. Like Fixed and Changed,
it does not require a larger bump; RC notes put it under Before you update.
The beta tag points to a detached commit with that computed version in
version.json so its archive passes the updater check. Develop is unchanged.

The manual Release candidate workflow moves Unreleased into a dated, numbered
section and sets version.json. Later candidates combine that section with new
Unreleased entries and recompute from the newest stable tag, as betas do. The
number can only go up until stable: a larger bump renames the section in place,
updates version.json and starts rc.N at 1 for the new version. Otherwise only N
increases. Beta numbering continues within each version. Merging develop into main releases the version
in version.json, which the stable updater offers. Versions follow
[Semantic Versioning](https://semver.org); sections follow
[Keep a Changelog](https://keepachangelog.com). `npm run check:version` checks
the branch's rules.

## [Unreleased]

### Added

- Delegate a task from an agent’s sidebar menu. Start a Herdr child in the same checkout or a separate worktree on the project’s computer. Record and review its result from Send or the project’s Delegated tasks menu.

## [4.5.2] - 2026-12-12

### Changed

- Sleep shows which agents can resume their conversations and which will keep running and using resources. Put away a tab or project without interrupting those agents, then use Wake to show them again without starting another copy.

## [4.5.1] - 2026-12-11

### Changed

- Tasks shows the plan each agent keeps for itself, with each step's state, on this computer and on another computer: Claude Code's task list, Codex's plan and the list of Pi's todo extension. Show agents' plans, in Tasks or in settings, turns on each one's own plan tool in its settings, for agents started after; turning it off removes exactly what it added. kansō no longer adds a to-do rule to your agents' instructions or sends a message to running agents, and removes, once, the rule it added before; if that rule was on, agents' plans are turned on in its place.

## [4.5.0] - 2026-12-09

### Added

- Rest the pointer on a session in the sidebar to read where it stands, when its agent leaves a recap. Where each session stands in kansō settings turns it off.

### Changed

- A long tooltip breaks between words over several lines instead of running off the window.

### Fixed

- Go to (Cmd+P, or Ctrl+Shift+K on Windows and Linux) lists each agent and terminal by the name the sidebar shows, under its project, instead of one row per tab named by the tab's number. Typing that name finds it, and Enter goes to its pane. (#558)
- In Go to, each project is a row as large as the sidebar's, with its agents and terminals one step in under it and each helper one step further under its agent. Enter or a click on a project goes to that project.
- An agent's to-do steps no longer add its folder to your projects: the steps show in Tasks for that folder's space without a project. On macOS and Windows, a folder written in another case, accented letters included, is the same project (on macOS also in either Unicode form), and projects that were one folder in two cases become one, keeping their steps, pull requests, agent, panel settings and arrangements. Undo after Clear in Tasks keeps where each step was made. (#562)

## [4.4.1] - 2026-12-08

### Fixed

- Picking an agent or Terminal from the + menu, or a conversation from Resume, opens its tab even when the computer takes a moment to answer: the menu stays until it opens. Before, the menu could close first and nothing opened. Thanks to @bnoll-lang, who reported it and found the cause. (#550)

## [4.4.0] - 2026-12-08

### Added

- Limits, a new panel: how much of your plans you have used and how long until each limit resets, the 5-hour one, the weekly ones and the credits you have left, for Claude Code, Codex, Grok, Copilot, Antigravity, Amp, Kiro and oh-my-pi. It asks each agent's own program, on the computer of the project you are in and on this one, so kansō reads no password or sign-in of yours and the other computer needs no update.

## [4.3.0] - 2026-12-08

### Added

- Snippets, a new panel by Leangseu Kim: keep the commands and agent prompts you use often. Run sends a command to the focused terminal or opens it in a new tab, and starts a prompt with the agent and the folder you chose. Copy, edit or delete them, with Undo.

### Fixed

- Tasks opens in a project with many saved steps instead of failing with "This view could not be re-rendered". Long lists of plans and steps show a page at a time, and an earlier plan's steps are read when you open it.
- The tab bar no longer fails to draw now and then on a busy computer: it reads your keyboard shortcuts once instead of once for each icon.

## [4.2.0] - 2026-11-26

### Added

- A session switcher on Ctrl+Tab: every session on every computer, the most recent first, opening on the one you were in before. Keep Ctrl down and press Tab to move, let go to switch; Enter and a click work too, Esc stays. Sessions put to sleep are listed last and wake when you pick one. Change or remove its key in Settings, Keys; switching tabs stays on Cmd+Shift+] and Cmd+Shift+[.
- Resume a conversation, in the + menu: your past Claude Code, Codex and Pi conversations, newest first, on this computer and the ones you added; type to find one. A project's + lists that project's. None starts twice: one open on any computer, in Claude Code, Codex or Pi, takes you to it, and one asleep wakes.
- Tasks shows each agent's plan for the project you are viewing, written by the agent itself: turn on Agents keep the to-do, in Settings, Pieces, or with one click in Tasks, and Claude Code, Pi and Codex write every step in order with a line of detail, then mark the step they are on and each one they finish, on whichever computer holds the project; there is nothing to tick or add by hand. Each running agent's plan is headed with its name and Go to agent; the plans of agents that have ended fold under Earlier, each saying who made it, what it was about and whether it finished, and Clear removes them, with Undo. It writes a short rule to each agent's own instructions, never over one of yours, takes it out when turned off, and tells the agents already running; agents use the `kanso-todo` command, which you can run too. Tasks follows the project selected in the sidebar.
- Timeline, a new panel: the conversation in focus prompt by prompt, with when each one ended, how long it took, the files it changed and the first sentence of its answer. Open one to read the whole prompt, what you sent while it worked and the full answer. It reads Claude Code and Codex, on this computer or another.

### Changed

- Tasks no longer shows GitHub issues, GitHub Projects, Jira or Linear boards, and Settings no longer has Accounts. Their boards and saved copies leave kansō's database; a Jira or Linear token you saved stays in your system's secret store until you remove it there (named "kansō Jira" or "kansō Linear").
- Shipped's line and commit counts, its scan of this computer's repositories and Add up Shipped across your computers: Shipped no longer writes the "Kanso Shipped stats" gist (the one it made stays in your GitHub account until you delete it).
- Shipped measures pull requests, not lines: how many of those you opened in the period reached production (merged into the repository's default branch, or into a branch released to it), that share and its change against the period before, your last six periods, opened, merged, time to merge, closed unmerged, reviews and pull requests merged in others' repositories. Records, When you merge and By repository count pull requests. It reads everything from GitHub, so it is the same on every computer.
- Worktrees starts fewer Git processes when checking which branches have landed.
- Worktrees checks each repository in one pass, and asks again the next time it opens.
- After a restart changes a disk's device number, Spend no longer reads every session again: a file with the same inode, size and time is known, so the history read finishes in one run instead of stalling on "Still reading your history".
- When kansō starts, including after an update, it brings the agents' plan rule up to date if it is on, so the rule always matches the command it names.
- A second agent started in a project folder where another agent is already working opens in its own worktree on a new branch, so neither commits the other's unsaved changes; kansō says which branch it took. When two agents still have unsaved changes in the same file, each one's row in the sidebar says which file and who else changed it.
- In Dawn Mode, the pill at the top of the sidebar names the installed release, such as 4.2.0-rc.3, instead of "Dawn Mode".
- Timeline's header shows only its title; the conversation's name, computer and prompt count moved into the pin's tooltip.
- Shipped leads with the share of the pull requests you opened that reached production, draws the pull requests merged over the period as a chart like Memory's, lists its trend with the current period first, and says less.
- Shipped and Spend keep what they read and update it every 12 hours, or when you press Refresh, reading only what is new: Shipped asks GitHub only for what changed, and Spend rescans and exchanges with your other computers on that schedule instead of every minute.
- Add a computer lists the computers on your home network first and Tailscale second, under Away from home. Set up with an agent walks you through ssh on your home network one step at a time, and Set up Tailscale with an agent does the same for Tailscale.
- On Mac and Linux, kansō reaches your other computers over your home network whenever you are home, with or without Tailscale. It remembers each computer by its .local name instead of an address that can change, checks the key the computer presents there against the one it read over a trusted connection, and goes through Tailscale or your usual route only when you are away.
- The glow on an agent’s name fades in when it starts working, keeps moving throughout the turn, and fades out when it finishes. The name stays in place, and the glow works on battery too.
- The strip and the updater no longer wake several times a second while nothing changes: the strip writes its layout only after a change and follows a divider closely only while it is dragged, and the updater looks for releases again when Settings changes the channel.

### Fixed

- Images shows the picture you picked at the panel's width again, with its pins, their notes and the bar with Send; a picture taller than the panel scrolls, and each pin stays on the spot you clicked.
- When a computer turns kansō away, Add a computer and its sign-in tab say which user was tried and that you can type user@address if you sign in there as someone else, instead of only asking for a key that may already be there.
- Add a computer finds Tailscale when it was installed from the Mac App Store and no longer shows a notice when Tailscale isn't installed.
- Caffeine says when a computer's battery is too low to keep it awake, instead of showing it as not read and then as sleeping as usual.
- Check for updates gives its answer even when an automatic check is already looking.
- Shipped no longer stops drawing ("This view could not be re-rendered") with a few thousand pull requests, and its streak is not reset by a calendar day that GitHub already started.
- On Windows, an update that was interrupted no longer makes the next update fail while it resets the permissions of the files it replaces.
- Tasks turns Agents keep the to-do on itself when it is empty, and turning it on, here or in Settings, sends the rule to the agents already running on this computer, so they start using it without a new conversation.
- A to-do marked done or deleted while it is still being saved on another computer keeps that change.
- Resume a conversation on another computer starts it with that computer's own agent command, once however fast you choose it.
- Agents keep the to-do leaves a Codex config.toml alone when its own developer_instructions sits after a multiline string or a comment, and works when kansō's folder has an apostrophe.
- Ports and Containers opened while the Herdr window is behind another show what they read instead of staying on their loading placeholder, which kept the window redrawing about 20 times a second.

## [4.1.1] - 2026-11-25

### Changed

- Spend opens on each plan's month: how many times its price the work was worth, said as not paying for itself under 1× and as the pace before the 7th, summed across your computers. A Claude plan is found on its own; other plans come from Settings. The period's savings sentence now uses the total of every computer.

### Fixed

- Spend no longer counts other computers twice: each computer sends only its own spend, a figure from another day or period is not added, and the computers are asked at the same time. Until every computer has answered, the number waits as a placeholder instead of showing a partial total. A computer still on an older kansō is not added; it asks to be updated.
- Share is back in Spend when several computers are summed; the card then carries only the summed total and tokens.

## [4.1.0] - 2026-11-24

### Added

- Caffeine, a panel beside Shipped in the tab bar, lists this computer and every connected one, each with a switch that keeps that computer working with its lid closed, on power or on battery, until you turn it off. While a computer has it on, a cup sits on that computer's row in the sidebar. The first time on macOS or Linux, a tab asks for that computer's password once, to allow only turning sleep off and on there. On battery, Caffeine turns itself off at 15% and says so; a restart of that computer turns it off too. On Windows it keeps the computer from idle sleep, not with its lid closed. (#496)

### Changed

- Caffeine replaces Keep connected computers awake under Background in Settings, which kept a connected computer from idle sleep but not from sleeping with its lid closed. Hiding the Caffeine panel in Settings turns it off on every connected computer.

### Fixed

- Cmd+click (Ctrl+click on Linux and Windows) on a file path in a terminal on another computer opens that file in the preview panel, pictures included. Before, nothing happened, because the file is not on the computer you are looking from.
- Add a computer reaches a computer by the name you typed or the Host in your ssh config, keeping its key and agent settings, and uses its Tailscale address only when that name does not answer; a failed typed attempt shows once.

## [4.0.0] - 2026-11-24

### Breaking

- Updates install only releases signed with kansō's key, so a build from another source no longer updates in place.
- Shipped adds up your computers only when you turn on Add up Shipped across your computers in Settings, under Background. Its gist now uses a new format that earlier versions cannot read, so update kansō on each of your computers.

### Added

- A computer's menu has Remove this computer's key: it deletes the key kansō added on that computer and removes the computer from Herdr.

### Changed

- Connected computers stay awake only when you turn on Keep connected computers awake in Settings, under Background, so a laptop on battery can sleep again.

### Security

- A link in a pull request, an issue or a check opens only when it is https, or http to this computer or a private network address. Any other link does not open.
- Only you can read kansō's database and its folder, on this computer and on your other computers. An existing database is fixed the next time it opens.
- Text from GitHub reaches an agent marked as coming from GitHub, with terminal control characters removed.
- Background git reads no longer run a repository's file system monitor.
- Shipped's gist no longer holds your e-mails or repository names in readable form: each computer reads back only the repositories it already knows. The README and the privacy page say that anyone with a secret gist's link can read it.
- Pets download over https only and are kept only when their checksum and size match.
- The site serves its own fonts under a content security policy, and a link in its changelog cannot add code to the page.
- The Markdown opener treats your home folder's path as plain text, even when it holds quotes or other special characters.
- The updater downloads over https only, and the workflows that build releases use pinned actions and a read-only token by default.
- Signing in to a computer with its password asks before trusting that computer's key the first time, and uses the key in your ssh agent when there is one. kansō creates its own key only when there is none or it is refused.
- Add a computer lists only the computers this one already knows until you press Search this network.

## [3.34.0] - 2026-11-23

### Added

- A Tasks panel, beside Pull requests in the tab bar, shows the open GitHub issues of every project at once, the project you are in first: one table per project with a section for each status of its board, in the board's order, and a count on each. Done starts folded. Assigned to me, Created by me and All open switch per project and are remembered. Selecting an issue shows its body, comments and linked pull requests, with Open on GitHub and Send to agent. The issues are kept in kansō's database, so the panel opens at once and still shows them, with the time they were read, when GitHub cannot be reached. It reads `gh` on the computer that holds the project, only while the panel is open, and Settings can hide its button. (#256)
- The Tasks panel shows Jira Cloud and Linear tickets too. Settings, under Accounts, signs in with your own Jira site and email or your own Linear account: you paste the API token or key into the operating system's own secure dialog, never a terminal, so it goes straight into its secret store (Keychain on macOS, Credential Manager on Windows, Secret Service on Linux and Omarchy) and never into kansō, a file, a log or an agent. Each project links to any number of Jira projects and Linear teams; their tickets sit with its GitHub issues, marked by source, in the board's columns or the team's workflow states. (#257)
- An agent stopped by its plan limit shows Limited and the time the limit resets, in place of Done. Its menu offers Resume at reset, which types "continue" into it once the allowance is back, even with the window closed, the sidebar hidden or after a restart, and Snooze until reset, which hides it until then. The + menu shows a limited provider with its reset time and asks again before starting an agent on it. Settings, under Background, makes Resume at reset the default. (#253)
- A project's menu has Schedule…: an agent, a prompt and when it runs (a time of day on chosen days, every few minutes or hours, or once), in the project or in a new worktree from the default branch. Each run is a normal agent row in that project. The project's menu lists its schedules with their next run, to run now, pause, edit or delete. A run missed while the computer was asleep or off runs once when it is back, and a run that could not start shows on its project with Retry. (#254)
- New agent in a worktree can start the same task on several agents: pick them, write one first prompt and a base branch, and each gets its own worktree and branch, side by side in one tab. One that cannot start shows Retry while the others run. In Worktrees, a worktree whose branch is not merged offers Remove with its branch, which asks once more before the branch and its commits go. (#255)
- When every check on an agent's pull request has finished, the agent hears the result once per push, as soon as it waits for you: which checks failed, each with its link, or that they passed. A failure moves its row to Needs you with "checks failed"; a cancelled run says nothing. Settings, under Background, turns it off. (#252)

### Changed

- Every right-click menu names the same action with the same words, order and shortcut: Sleep this agent…, Sleep this tab…, Send to an agent…, Close pane and Rename… read the same in the tab bar, the pane header and the sidebar, and the pane header's ⋯ shows each shortcut. A right-click on the pane header opens its ⋯ menu. (#238)

### Fixed

- Settings › Pieces has Open .md files in kansō on macOS, and Open .md and text files in kansō on Linux, where it also becomes the app for text files. On Omarchy, a .md or text file path an agent prints now opens in kansō, ready to edit: Linux read a .md as plain text and its opener never started kansō.
- Tasks shows only the boards you add: + (or Add a board) asks for a project, then GitHub issues, Jira projects or Linear teams, and each board has Remove. Nothing loads by itself.
- New project asks for the folder first, keeps Create project off until one is chosen, marks the name optional, and its conversation variant says you then choose the agent. Settings › Keys points to kansō help for every key, and Images with no agent in focus offers Open a folder… to see that folder's pictures. Switching to a project scrolls the Projects list to it once, so a new or far-down project is in view.
- Send says when no other agent is running and offers Start an agent, keeps the message you wrote, and says which recipient closed before a held send went out.
- The Sleep and Wake dialogs always have a button to close them, including after a failed wake.
- Spend offers Retry when it cannot find Node, and reads its settings again before the next update.
- Add a computer offers Refresh when Tailscale is off, missing, or has no other computer, and keeps the address you typed.
- Needs you names each computer it cannot reach, keeps the agents already waiting, and offers Refresh for that computer.
- Open with no longer waits forever when it cannot look for editors: it says so and offers Retry. With no editor found, Look again checks once more after you install one. A scan that fails says so instead of telling you to install an editor. Preview in the panel is dimmed, and says so, when the layout has no kansō panel to show it in.
- Arrangements: Save is dimmed while the name is empty, and the dialog says the arrangement needs a name.
- Containers: an image name with a space, or one that starts with a hyphen, dims Pull and says what an image name looks like.
- Simulator: a URL without a scheme dims Open a URL and asks you to include one; custom schemes still open.
- The Markdown editor gives each block an Edit block button and ends the document with Add paragraph; double-click and Source still edit.
- The hjkl dōjō offers Retry under the pets that could not be brought, however many there are.
- The Projects toolbar's + is called New project, as its dialog is.

## [3.33.0] - 2026-11-22

### Added

- A terminal's right-click menu starts with Copy, Cut and Paste. Copy copies the selection and Paste pastes into that terminal, on this computer or another. Cut stays dim, because a terminal's text cannot be cut.
- Off macOS, menus and tooltips write keys as words (Ctrl+Shift+Enter, Shift+Insert), and show Ctrl+Shift+C rather than Ctrl+Insert when an action has both.
- Memory works on Linux: it reads each process's proportional memory and the machine's from the system, runs its check every minute from a systemd user timer, notifies through the desktop, and waits for Omarchy's idle before it recycles on its own.
- On Linux, Kanso Markdown makes .md files open in Herdr, as on macOS, and on uninstall gives each kind of Markdown file back to the app it had.
- On Linux, the editors in Open with show their icons.

### Changed

- A computer that is not connected stays in the sidebar: Asleep when it does not answer, Disconnected when you disconnected it, with its projects dimmed. Its buttons say Connect and Disconnect, and its right-click menu can Remove it, with a toast that adds it back.
- A computer that asks for a password or for your key's passphrase signs in with one click: Sign in opens a tab that asks for it once, leaves kansō's own key there and reconnects, so it never asks again. Clicking a computer that needs a login does the same, instead of copying a command.
- In Add a computer, a computer that takes keys only is added the same way, instead of asking you to copy your key there by hand.

### Fixed

- Copying inside an agent on another computer reaches the computer you look from. Agents kansō starts or reopens copy through the terminal, which Herdr delivers to your clipboard, instead of the clipboard of the computer they run on. That covers Claude Code's copy on select, Codex and pi.
- A computer on your home network is reached over it, and over Tailscale only when you are away. The local attempt uses the same ssh settings and host key as the Tailscale route, so it signs in as the right user and never reaches a different computer at that address. Before, it tried with this computer's user and no key, and the attempt took the connection's input, so it never worked. Computers added before switch by themselves when they answer on the home network.
- Copy and Paste in the right-click menu of a terminal shown outside a pane, such as a peek, act on that terminal instead of failing with "pane.focus failed".
- A busy icon no longer turns. A computer being added, a refresh button or any other icon that waits shows the working mark in its place, at the icon's size, and only that mark turns.
- On Omarchy, Super+C and Super+V copy and paste in Herdr's terminals, on this computer or another, instead of interrupting the program. Hyprland now treats Herdr as a terminal, and the Linux keys copy and paste with Ctrl+Shift+C and Ctrl+Shift+V and with Ctrl+Insert and Shift+Insert, so every Omarchy version's Super+C and Super+V work.
- On Linux, kansō's keys work with Omarchy: each keeps Super where Omarchy leaves it free and moves to Ctrl or Alt with Shift where Omarchy uses it, so Super+J and the rest no longer go to the window manager. The update moves the Mac keys a Linux computer had, keeps the ones you changed, and moves Herdr's own keys Omarchy takes the same way.
- On Linux, Ports, a process's folder, its open files and a Codex conversation are read from `ss` and `/proc`, so they work on a stock Omarchy without `lsof`.
- On Linux, Containers opens and quits Docker's own engine (rootless, Docker Desktop or the system service), and counts its memory.
- On Linux, sharing pastes only into your default browser when Hyprland shows it in front, battery power is read from the battery's status, and a pet's picture is converted with ImageMagick.

## [3.32.0] - 2026-11-21

### Added

- Add a computer finds the computers on this network that answer ssh and lists them with Add; a setting under Background turns the search off. (#443)
- A computer added from Add a computer can be disconnected there, with Undo. (#443)
- A computer on your tailnet that is also on this network is reached over the local network, and over Tailscale when you are away, without a step from you. On Windows it keeps its Tailscale route. (#443)
- Set up with an agent, in Add a computer, starts your agent with one prompt that walks you through getting another computer ready, over the local network or with Tailscale, and adds it. (#443)
- Add a computer is back at the foot of the sidebar, above Settings, and opens kansō's own dialog. Your Tailscale computers are listed with Add: one press connects, with no key when the computer has Tailscale SSH, and installs what it needs there. Your ssh config hosts follow. A computer that wants its password opens a tab to type it once and is added right after. One that refuses ssh says what to turn on, and an offline one says it is offline.
- Approve, request changes and comment on a pull request from the Pull requests panel, with Undo. (#400)
- Re-run a failing check and read its whole log, reply to a thread, open a pull request, Undo on close, ready, reply and a new pull request, keys for every action, and statistics on the board, all from the Pull requests panel. (#400)
- The hjkl dōjō has its own button in the tab bar and opens in the side panel, like Memory or Spend; Pieces can hide it like any other panel.

### Changed

- The Pull requests panel shows one block per repository, with what needs you, your own, failing checks and the oldest wait; outside a repository it finds the repositories in the folder. (#400)
- The collapsed sidebar on Projects no longer shows the view switch. On Status and Threads the view button and its menu stay, and the view keys still change view from any rail. (#232)
- The sidebar draws its header, view switch, rows and footer as one piece, and the layout file no longer has a separate footer block; a change in one session no longer redraws the header or the footer. (#282)
- kansō help and kansō settings are two separate windows that no longer link to each other. Settings keeps Pieces, Keys and Updates; help has Keyboard, Guide, What's new and Credits.
- Credits lists Jericho Siahaya and Fabian among the people who made kansō.

### Fixed

- The sidebar no longer rebuilds its rows on a refresh that changed nothing they show.
- When a busy computer makes Herdr stop a sidebar draw, the sidebar draws again by itself, so "This view could not be re-rendered" no longer stays over an empty project list.
- An asleep row on a computer that cannot be reached no longer offers Wake. Sleep and Wake move the row at once, and a sleep that does not finish shows could not sleep with Undo on the row. Forgetting a slept conversation asks for a second press, and the row shows that. (#231)
- While you were away keeps a closed pane's last words. A right-click dismisses the summary or switches it off. The summary takes the sidebar's width, including 420. (#231)
- Needs you, when it is open and nobody is waiting, draws nothing and the project list returns. (#231)
- Credits keeps each picture beside its name and note, so the rows no longer run into each other.

## [3.31.1] - 2026-11-20

### Changed

- Opening a pane in a new column shares its page evenly: one pane fills the view, two take half each, and so on up to the number in the status bar's stepper, which now starts at 4. Pinned panes keep their width, and the page shares what they leave. When the last page is full, a pane opened after the last column starts a new page at full width, and the view slides to it. A pane opened between columns shares only the page it lands on, and the column pushed onto the next page keeps its width. A pane stacked in a column changes no width. Changing the stepper or pressing Fit lays every page out the same way and shows the focused pane's page, and so does a tab seen for the first time.

### Fixed

- A session on another computer no longer repeats that computer's name when a heading or row above it already says it. In Projects with Computers shown, that is the computer's heading. In Status, it is the row of the session a helper works for, which still says the project and the computer. Everywhere else an awake session's row keeps its computer's name: in Projects with Computers hidden, and when the session was moved into a project on a different computer.
- Panes per view in the status bar, its − and + and the number between them, sits on a round pill instead of a grey box. The minimap beside it no longer has a grey box behind it, and a column under the pointer or pressed shows no box either: pressing the number still fits the columns, and pressing a column still goes to its pane.

## [3.31.0] - 2026-11-19

### Added

- A pull request's right-click menu in a pane's header offers Open on GitHub beside Open the pull request. (#354)
- Settings in the sidebar footer opens one menu: kansō settings, with its key, and Herdr settings. When Herdr has an update waiting, the menu offers it as a third row; the first press arms it and the second restarts Herdr into it. (#241)
- Cmd+Shift+Up and Cmd+Shift+Down go to the agent above or below in the sidebar, across tabs and projects; Cmd+Shift+Left and Cmd+Shift+Right go back and forward through the agents you visited, as in a browser. On Windows, Ctrl+Shift with the arrows.
- Storybook coverage for every app module, with selectable interaction, loading, empty, failure and recovery states built from the shared kit.
- Storybook coverage stories use the kit's classes, so they draw with the real styles, and their captions no longer carry a design name.
- Panel stories show each panel once instead of twice.
- Overlapping coverage features reference their designed component states; features awaiting a simplified experience are listed under Prompt for agents and in Features to redesign.
- Storybook includes 290 panel states with reference comparisons, specifications and usage guidelines under Panels.
- Storybook holds kansō's whole design, by level: the philosophy, then tokens, compositions, components and whole-window layouts, each page with the reasons behind it and a prompt for agents, in the theme you choose; published with the site at /storybook. The values live in kanso/tokens.json. (#175)
- Every piece can be shown, shown only when it has something to say, or hidden. Hiding it stops the work behind it. Settings opens on that list.
- Any file that is not a picture opens from Files into Preview. Any text file up to 1 MB can be edited, on this computer or another, and saved with Save or Cmd+S (Ctrl+S on Windows). A bigger or binary one stays a view. A Markdown file on another computer can be edited too: Save, that key, or leaving the file writes it, and it does not save while you type. On this computer a Markdown file still saves after a pause. An edit you have not saved comes back when you open the file again, and Read again asks before it discards it.
- kansō installs and updates on Windows the same way it does on macOS and Linux. The installer and the updater use Windows PowerShell, and the download uses the curl and tar that ship with Windows. The Windows keymap is merged on Windows. A file that is in use is retried, then the update is undone and the file is named; a read-only file is updated. The update runs with no console window.
- A computer can be given a name. Right-click its row and choose Rename, or double-click the name. The name shows on every computer, and clearing it brings back the name it had.

### Changed

- The tab bar follows the Storybook. The chosen tab wears the selection's wash itself, as the active project does, instead of a pill that glides under it, and tabs are a little wider, with room around the name. The panel doors stay icons, their names and keys in the tooltip, and Images takes the image icon. New tab and Arrange say their keys in their tooltips, and Arrange takes the panels icon. On a computer that cannot be reached, the panel doors give way as + and Arrange do. The open door and every other button that is on take the same wash, as does the chosen choice in Settings, Spend and the other panels' switches. A panel with no icon of its own shows its name, and a panel's door opens that panel whatever its icon or name. Tab groups in Settings, Spend, Memory, Ports, Shipped and pull requests take the same tab. (#331, #233)
- The tab bar offers Containers only on a computer with Docker and PR only on one with gh, as Simulator already needs Xcode or the Android SDK; both stay until the computer answers, and a tool that does not answer keeps its door. A door hidden for a missing tool or in kansō settings keeps its place while you reorder the others, and comes back there. A panel door being dragged is held on the pressed wash, with the accent bar where it will land. (#233)
- The + on the tab bar opens the same menu as the sidebar's +, laid out as approved: where the tab opens (with the computer when it is not this one), Terminal with its key, every agent installed, the first nine numbered (press the number, with no other key, to start one), New project, New worktree… and Open worktree… inside a repository, and Arrange… last with its key. The agents last found show at once while the computer is asked again; when it does not answer, the menu says so, with Refresh and, when an agent is installed on this computer, Explain to that agent, which opens on this computer and tells it which computer failed and how. Both are reachable by the keyboard, and the agents scroll inside the menu when there are more than fit. (#233)
- Right-click menus show the icons and marks they are designed with: the project menu's rows, Panels…, Open the diff and Push, and the status bar's Needs you and Agents at work. (#354)
- The status bar's computer can be set to show only when needed, which is how it already showed by default. (#354)
- A pane header's files and commits share one right-click menu, with Open the diff and Push. (#354)
- A menu row that asks to be pressed again keeps its shortcut beside it. (#354)
- Snooze's times read as the clock does, 9:00 rather than 09:00, and This evening shows only its time. (#354)
- Remove project's second press reads "Press again to remove, close 3 tabs". (#354)
- An asleep row's right-click menu wakes just that conversation with Wake, its whole tab with Wake all, and opens Status with its Asleep section by Everything asleep…. (#354)
- Tabs, the panel buttons, the edge rail and the agent highlight are drawn as the Storybook draws them, in both themes. Right-clicking a pane shows its name, then Split, Wider, Pin, Send, Find in conversation, Open with, Sleep, whether right-clicks go to the program, and Close, which asks twice while an agent is in the pane.
- Every size comes from one scale, in the app, the Storybook and the site: text 11, 12, 13, 14, 16 and 20 with no half pixels, icons 12, 16, 18 and 20, and heights in steps of 4 (a row 32, a two-line row 52, a bar and an icon button 28, a control 32, a pane header 36). A view switch and every other tab track is its tab's height and 2 either side.
- The sidebar's rows read the same in the app and the Storybook: every name is 14, a computer or project strong and a session medium, in the foreground while it works, waits for you or is open, muted when idle, dim when it is a sub-session or asleep; the leading icon is muted; a two-line session puts its time after what it is doing, "Run npm publish? · 2m"; a project or computer keeps its whole name while its folder and branch give way; the footer rows and the While you were away card use the same ink and ground.
- Search in the sidebar, and / on the list, open a Find field in place of the view switch: the list narrows to the projects, sessions and conversations that match by name, step, branch or folder, a project that matches keeps its sessions, and Enter puts the keyboard on the first match. Esc or the × closes it and the list comes back as it was; with nothing found it says so.
- The sidebar's + opens one menu in every view: the open project's agents and Terminal, In a new worktree, New project and Arrange. A project's right-click menu has Rename, and the Needs you list sits on the sidebar's margin like the rest.
- The sidebar list sits closer: 12 above each project and 16 above each computer, where it was 16 and 24, and the footer's Settings keeps 12 below it instead of 3, in the app and in the Storybook.
- The status bar, and panes per view in the middle of it, are drawn as the Storybook draws them. A computer you cannot reach says so, with Refresh; who is waiting and low memory stay on the bar; panes per view is buttons the keyboard can reach, and the minimap is one button per column. (#329)
- While you were away is a raised card at the foot of the sidebar list, showing four events with +N more, each with its icon in the state colour, and every row, × and +N more reachable with Tab and the list keys; Needs you lists each waiting agent as its session row, with the project after the name. (#328)
- The sidebar's rows, its toolbar and its footer now line up on one margin, the same from both of the sidebar's visible edges: the room between the sidebar and the work area no longer pushes everything to the left. + sits over the rows' icons, the counts, times and the last button under the pointer end where the toolbar's last button does, and the chosen project's highlight is as far in on both sides. Each computer opens its own group, with more room above it than between its projects and its name a step larger than a project's, and j and k walk every row, asleep ones too, in the order you see them. Settings sits on the status bar's line, and the gear beside help in the tab bar is gone: Settings lives only at the foot of the sidebar. (#352)
- The chosen project and the chosen tab share the Storybook's selection wash, `wash-12` (the foreground at 12%, 18% in the light theme): the chosen project's pill and rail tile are a little stronger in the app (they were 8%) and a little softer in the Storybook (it had 14%, 21% in light), and every chosen tab, in the tab bar and in any other tab group, is a little stronger (it was `wash-7`). The window's sizes in `layouts/kanso.json` are written from the layout tokens by `npm run build:ui-tokens`, and a test fails when one drifts.
- Every menu shares one look: the sidebar's project, agent, New conversation, New agent and rail menus, the terminal's right-click menu, Open with, the pull request's label and people pickers and Spend's project and model choosers. Long lists scroll inside the menu, editors that cannot open a remote folder are dimmed, and a labels picker shows each label's colour and description on two lines. Menu items no longer take their own colour (Close in red, Remove and asleep rows muted), and a row's state mark in the collapsed sidebar's lists sits at its end.
- The rename, New project, New worktree, Send, Sleep and Arrangements dialogs share one look: the title, an optional line under it, the content, notes, then Cancel before the one main action. A working main action spins instead of changing its words. Sleep and Arrangements no longer show Cancel or Close; Esc or a click beside the dialog still closes them. The small Esc hint beside each title is gone.
- The Files, Ports, Containers, Worktrees and Pull requests lists, Send's agents, Arrangements, the shortcuts and credits in kansō settings, Help's key list and Look's notes share one row: a name, its facts, a state as a coloured dot and words, a line under it and, where a list has them, its actions as quiet words on a line below. Files shows a folder's chevron and a file's git letter in the icon's place, with modified files left blank; a server with no pane, a failed container and a pull request's state read as a dot and words; shortcuts show their keys as key hints, and the one being changed breathes in the accent; the card over a strip edge lists its panes as a menu. A worktree in use today no longer pulses, and the dot's colour now tints its words.
- CI rejects new repeated code in the mods, the Storybook, the scripts, the site, the tests and the workflows. Today's repeats are listed, and a pull request can only shorten that list. Nothing on screen changes.
- The mods outside the panel lost their repeated code: what several mods kept copies of (the command reader, the page shell, the rename dialogs' answer, the lit cap, the Open with popup and their like) now lives in one shared piece each. Nothing on screen changes. (#309)
- The tests, the scripts, the site and the workflows lost their repeated code: the tests share their fixtures, the site pages are built from one layout, the issue forms from one source, and betas, release candidates and stable releases run through one release workflow. Nothing on screen changes.
- Hachi's pixel map lives in its own file, so the Storybook draws the same Hachi as the app. Nothing on screen changes.
- Every loading skeleton is drawn by one kit piece with the Storybook's shapes: the sidebar's first read and a computer's row, the panels, Spend, Memory, Containers, Settings, Sleep, Arrangements, the simulator and the Markdown panel. A list loads as rows, a page as its header and the shape it is about to draw, and the lines take the Storybook's widths. (#318)
- The keyboard in Help and the dōjō has rows of one width: the space bar is shorter, so the bottom row ends where the others do.
- The panels and Spend lost their repeated code: the pages' column, stats and header, Spend's command reader, parsers, store and cost totals each live in one place. Nothing on screen changes.
- Empty lists, failures and state dots look the same everywhere. An empty list shows its icon, one sentence and at most one action. A failure shows what went wrong, the tool's own words in your terminal's font and one fix, and in the status bar the fix is a quiet word. Every coloured dot has one of two sizes, so the dots in Ports and Shipped are a little larger. A working agent in Memory, Spend and the strip's edge tiles shows the spinning working mark instead of a pulsing dot, also on battery. A comment's author letter in a pull request is an avatar.
- The sidebar's toolbar has larger buttons, 4 apart; Sort stays dim at its default order and its menu ticks the current order before each choice; in the collapsed sidebar, Sort and Search wait under a caret below + and Show sidebar. (#281)
- The collapsed sidebar no longer shows Herdr's mark above + and Show sidebar.
- The big numbers in Memory, Spend, a Spend task, Ports, Worktrees and its Freed section, Shipped and its streak, Containers and the dōjō's result share the kit's metric: the number in one size with its unit beside it, and its facts on one quiet line under it instead of a row of smaller numbers. A fact's old tooltip is in its words now (for example "stopped by you since 10:30"), Memory's window says "out of memory" or "over its limit", and low free memory still reads in red. The pull request panel writes its line counts with the kit's diffText. (#319)
- Every icon is Lucide's own drawing, as in the Storybook: close is an x, Refresh the circling arrows, the PR, branch, worktree, Memory, Spend, help, threads and split icons take their Lucide shapes, Status takes the activity line, the pull request's label and people pickers open from a plus, and the menu's Wider or narrower takes the same arrows as the pane header. The ensō marks stay kansō's own.
- The tabs follow the Storybook: a tab carries a mark only while an agent in it waits for you and you are on another tab, with no program icon, no working or done mark and no Z after a zoomed tab, whose Unzoom stays in the pane header's menu. Close asks twice on a tab holding an agent, a double-click renames the tab in place, a dragged tab shows where it lands, tabs that do not fit fold behind +N, and a project on another computer shows its tabs loading or out of reach. (#233)
- Add computer leaves the sidebar footer. It is now the last row of the + menu on Status and Threads, and it is in a computer's right-click menu, which also offers Rename, Turn off or on, Sync, New project, Hide “Computers” and Settings for this. Hiding Add a computer in kansō settings still leaves it out. The footer is Settings, with kansō's update above it while one is ready.
- The sidebar footer follows the new design: kansō's update row while one is ready (a beta is named by its build) and Settings, and in the collapsed sidebar the same as squares. A pressed update turns quiet at once; a refused one keeps its row and shows the tool's words under it, with Update to try again. The account chip is gone; Herdr settings are in the Settings menu. (#241)
- The status bar says only what is out of sight: the computer while the sidebar is folded or while it can't be reached, with Refresh; who waits and what they ask, with how many more; low memory; and, while agents work, the working mark and how many, which opens Status. The branch moves off the bar to the pane header and the sidebar, the idle and No agents words are gone, and the palette is an icon with its key in the tooltip. (#235)
- Sidebar sessions are drawn by the same session row as the Storybook. The name glints while the agent works, and a sub-session hangs from its parent by tree guides. The time sits at the end of the first line, and how long it has been on a step follows the activity. Pin, the menu, Settle, Refresh, dragging, double-click to rename and the right-click menu work as before. (#279)
- The pane header is quieter: focus is its ground alone, an agent waiting for you is its wash and mark without words, the header itself is what you drag, and under the pointer it shows split right, wider or narrower, close and ⋯, which holds pin, sleep, send, open with, split down and zoom. Folder and branch show only where they differ from the project, the pull request has no dot, a narrow pane folds the header in order instead of crowding it, a double-click renames the pane in place, close asks twice while an agent is in the pane, and GitHub not answering says Can't read with Refresh. (#234)
- The pull request panel's log, comment, running and check cards are the kit's card, and its file diffs the kit's code, as the Storybook draws them: a failed log marks its error lines, a comment shows its author's avatar, and a deleted diff line is numbered by the old file. (#320)
- The sidebar's project, computer, section and asleep rows are drawn as the Storybook draws them. Under the pointer a project shows + and ⋯, and its ↑ and ↓ are buttons; a worktree hangs under its checkout on the tree guide. A computer that is off, unreachable or needs a login shows Turn on, Refresh or Sign in, and a computer turning on breathes until it answers. Section headings and the asleep heading show their count only while folded, and each sleeping session keeps Wake. (#280)
- The collapsed sidebar's tiles and the Projects, Status and Threads switch are drawn as the Storybook draws them. A project's tile shows its initial on a round wash in its colour; each tile is a button the keyboard reaches with Tab, and Enter lists its group as a click does. Open, the switch is a smaller track across the sidebar's edges; collapsed, it is one button for the current view that opens a menu of all three, Status marked while someone needs you. (#326)
- Tab reaches every button and row in the sidebar rail's footer, the dōjō (its pet, the pets to choose and its levels), Preview's table tools, Look's picture dots, the PR panel's details, checks, threads and files, Settings' tab bar keys, Simulator's devices and Spend's menus, lists and tasks; Enter or Space presses it and the focus ring shows where you are. Worktrees' Explain it is now Explain to <your agent>, the kit's button with the bot icon. These rows are drawn as the kit's rows: a PR thread's comment still wraps up to 240 characters, Spend's costs sit at the row's end, and a long project name in Spend's menu is still cut short. (#323)
- Tooltips are the kit's tooltip, the Storybook's words: the label, its key, then the detail after a dot. Every key in a tooltip is read from the key table, so a rebound key shows as bound and keys are written one way (⇧⌘P, not ⌘⇧P): the command palette, Arrangements, kansō help and kansō settings, the sidebar's view switch, the strip's panes-per-view stepper (now with its keys) and the Needs you count (now with its key). (#322)
- The panels' kit can draw a Storybook composition as it is: the same kit under the same name on both sides, starting with the row; no list uses it yet.
- The panels' kit gains the list row, with its states, its title form and its tools under the pointer, plus the key hint and a small icon button for those tools; no list uses them yet. (#278)
- Toasts say one sentence, with any detail in their tooltip; they lead with the icon of what they are about in the colour of its state, a failure always with the blocked mark, and end with the word for their fix. The update and out of memory notices follow: Update, Refresh and Restart act from the toast, and the update's icon is the same in the toast and the sidebar. (#237)
- Each mod carries only the pieces of the panel kit it uses, so a change to one piece reaches only the mods that draw it. (#276)
- Storybook draws the keyboard for Mac, Windows and Linux from kansō's own keys; notifications from what happened, where it belongs and where you are, with every notice the app sends today; and the pane header, panel shell, status bar, edges, tab bar and activity from their states, each with every state by name. Dawn Mode's sky keeps its dawn colours in the light theme, and design changes carry a hypothesis written from today's app.
- The Containers panel asks Docker only what can have changed: the container list every 5 seconds, their details when it changes, images, volumes and disk use once a minute, after an action and when a container appears or goes, and Docker's memory limit and context when the panel opens or comes forward, on Read again, when Docker comes back and when another context is chosen. About a quarter as many processes while it is open. (#263)
- In Storybook, a panel is only its container and its heading its own piece, a page or a bar with only the title required; the sidebar's tools follow the app, with + named for each view, Sort quiet at its default and its menu per view, and the collapsed sidebar keeping + and Show sidebar, with Sort and Search under a caret. Add computer leaves the sidebar footer for the end of the + menu on Status and Threads. Pages in review are marked again in Storybook's sidebar.
- Draw the missing Worktrees, Preview, Markdown and Simulator feature states in Storybook.
- Draw the missing Share, Shipped, Containers, Ports, Find, Images and Files states in Storybook.
- In Storybook, Arrangements without sqlite3 reads "No arrangement yet." with one line saying what to install, Save and Overwrite show how programs are kept, and Images with no agent to send to says so on one line above its actions, as the app does.
- Give Dawn Mode its own Storybook page, and show the Dawn Mode pill on the sidebar.
- The Storybook link in the site's navigation opens in a new tab.
- The window's title bar shows only the window controls.
- Empty, failed and pending states are drawn one way in the sidebar, the panels, the status bar and toasts: an empty view shows its icon and one quiet line; a failure shows the blocked mark, what went wrong, the tool's own words and the fix; a pull is shown done at once with a breathing dot until git answers, and a refused pull is a toast.
- A computer that cannot be reached says "Can't reach" with Refresh in the status bar, and its sidebar row keeps a dim word with Refresh.
- The count of commits behind is muted, not red.
- Issue forms ask for steps to reproduce, test cases, acceptance criteria and what ready and done mean.
- Storybook icons draw the exact Lucide shapes, and its checks run in under a second.
- Storybook pages say what each piece is in one sentence and keep only the rules a drawing cannot show; its notes for contributors are one short guide.
- Sidebar rows match their designs: an open project or computer shows no chevron, and folded it shows its most urgent mark and how many; a click on the current project folds it, and the count unfolds it. (#230)
- A project shows + and the menu under the pointer, a detached checkout shows its commit, and a kept project with a missing folder says Not found with Locate. (#230)
- The behind and ahead counts say what a press does: pull from the upstream, or open the PR panel. (#230)
- Session rows lead with the terminal icon when the program has none, put the time after what the session is on, keep a pin before the mark, and give a sub-session that needs you its own line. (#230)
- In Status and Threads a session shows its project after its name, and its computer when it is not this one; only Needs you carries a mark, and a section shows its count once folded. (#230)
- Threads shows when a snoozed conversation wakes, Woke on one that did, and Can't read with Refresh on one that cannot be read; under the pointer a finished one offers Settle, and a project's + shows under the pointer. (#230)
- A computer that needs a login offers Sign in, which runs the login in a terminal pane; one with no project says so with New project; an unreachable one keeps its projects, dimmed, as last read; Sync that cannot run says so on the row. (#230)
- The first read of Status, Threads and a computer draws the skeleton at the rows' height, and the view switch names each view's key. (#230)
- Every Storybook page is approved and marked Ready; a page added later starts In review.
- The sidebar, the panes, the panel buttons in the tab bar, the pull request view, Shipped's heatmap, Help's keyboard, the dōjō board and the panel pages take their sizes from kansō's design tokens, and nothing on screen moves. (#315)
- Hover and selection washes, coloured tints, dimmed items and slide timings in the sidebar, the tab bar, the panes, the panels, Help and the dōjō each have one name, and CI rejects a new unnamed one. Nothing on screen changes.
- Notices in the corner share the kit's toast: the lead, one sentence at body size instead of bold, and at most one small fix, with the detail in the tooltip. Tab reaches a notice, and Enter or Space opens it as a click does. (#321)
- Images shows a strip of thumbnails in place of the circles: the picture on screen in its thumbnail, ringed in the accent and breathing while it loads, and each other picture as a square in its own colour. Markdown in Preview, the Markdown panel and Find's reading view is drawn by the kit as the Storybook draws it: blocks in the body's size, the block under the pointer on a wash, and the block being edited as a raised field with the accent ring. (#324)
- The sidebar's toolbar, header and footer are drawn as the Storybook draws them. In Dawn Mode the dawn sky sits behind the window's lights and, with the sidebar open, a Dawn Mode pill sits at the right of the title bar. Sort's tooltip names the order in use. The footer's rows line up with the sidebar's rows; Tab now reaches Settings, Enter or Space opens its menu, and Escape shuts it with Settings still holding the keyboard. Collapsed, the view button carries the Status dot while someone needs you and Status is not on show, and its tooltip says so. A view's key now shuts the collapsed view menu. (#327)
- Send, Sleep and the prompt of many lines are drawn by the kit as the Storybook draws them. Send lists its agents and projects as the kit's rows, six at most before the list scrolls, an agent with no icon of its own shows the terminal's, and no agent or no match reads as the kit's empty state. Sleep lists what keeps its conversation and what will only stop as rows, the folder beside what stops. The prompt of many lines is the kit's dialog with one text field that has the keyboard as it opens, Cancel beside Save; Enter still writes a new line and Escape still closes it. (#325)
- Storybook follows Start, Tokens, Primitives, Compositions, Panels and Layouts, with one page per component, searchable state variants, shared kit fragments and copyable implementation prompts. Imports regenerate the same structure, and tests enforce its organisation and account for every existing feature state.
- Storybook classes use descriptive kanso-prefixed BEM names, enforced when importing and testing the component kit.
- The pull request panel opens on what stops it (the failing step and its last log lines, or the review comment), with one action. Send to the agent in front replaces Explain it, Address feedback and Resolve conflicts. A branch with no pull request no longer shows the newest open one. Description, people, labels, files and checks sit behind Details. Squash and merge and Close still ask for a second press. The line that explained how often it rereads is gone.
- A pane header keeps files, commits and the pull request while the agent works. Files opens the diff, commits opens the unpushed work, and the pull request opens on the check or review it names. Sleep and Send stay on the pane you are in once it has finished, and a pane that is waiting on you has no Send.
- Needs you stays out of the sidebar until you choose it. A finished agent is not listed there.
- On the project you are in, + stays visible. On the others it shows when you point at the row.
- The panels' sizes come from kanso/tokens.json, and CI rejects a size, space, radius or height in a mod that is not a token value; kanso/tokens-baseline.json lists today's exceptions and can only shrink. Nothing on screen changes. (#177)
- Every button in the panels, dialogs, pane headers and tab bar is one button in four kinds: solid for the one main action, tonal, quiet text and icon, 30 high or 24 on a line. In a dialog Cancel is quiet and comes before the main action. Pointing washes it, pressing deepens it, focus draws an accent ring without moving anything, and an unavailable one stays flat and dim. (#178)
- Every text field in the panels and dialogs is one field: 30 high, a 1 px edge on the canvas, a label above it, a multi-line kind that grows with its text, and an error edge in the blocked colour. Pointing darkens the edge, and focus draws an accent ring around it without moving anything. (#179)
- Every choice between a few options is one segmented control, and every on/off is one switch. The segmented control is 30 high on a faint track; the chosen option is a deeper wash, never bolder, so nothing moves. It replaces the page tabs in Settings and kansō help, the period and range tabs in Spend, Memory, Ports and Shipped, the Open/Closed and inbox tabs in the pull request panel, and the sidebar's view switch, open or collapsed. The switch is 28 by 16 and solid when on. Both wash on hover, draw the accent ring on focus, and go dim when unavailable. (#180)
- An action that cannot be undone asks twice the same way everywhere: the same button, menu row or row action fills with the accent and reads "Press again to <verb>" for 4 seconds, in a box already wide enough for both, so nothing moves. Removing a worktree, project, arrangement, container, image or volume, compose down, clearing the build cache, discarding unsaved changes, squash and merge, closing a pull request, stopping or force stopping a server, quitting Docker, ending hung helpers and closing an agent or terminal still ask twice. Push, pull, update the branch, ready for review, back to draft, reopen, recycle, restart the window and leaving the dōjō act on one press; Esc leaves the dōjō at once. Reset all in Settings acts at once and offers Undo. (#181)
- A count behind the branch pulls at one press, then says Pulling… until git answers. A count ahead goes to that project and opens the pull request panel.
- While you were away sits at the top of Projects, as it does on Status and Threads.
- A waiting agent's line is in full ink. A working one is quieter. A finished one is dim.
- An unreachable computer says Unreachable in the blocked color, and Retry stays on the row.
- An asleep row shows Wake. Enter wakes it. A click opens its menu.
- Simulator is kansō's own panel. It uses only Xcode's and Android's tools and installs nothing. The iOS screen is a view: touch it in Apple's Simulator. Android keeps touch and keys, with Rotate for emulators.
- A finished agent's row shows what it last said. Files, commits and the pull request stay on the pane header.
- An update no longer puts a dot on the settings gear, or beside "Update kansō to …" and "Settings · update ready". The row and the one notice per version stay.
- What a waiting agent asks is the same sentence on its row and on the status bar, and it stops at 200 characters.
- When memory is low, the notice says "Memory N% free", the same words as the status bar.
- Asleep rows wake from the row or its menu. There is no separate list with Undo, Retry and Forget.
- While you were away no longer lists sleeps.
- Wake starts `claude --resume` on the agent's conversation in the same terminal. Options such as `--model` are not carried over.
- Sleeps from before this update are not offered to wake: run `claude --resume <id>` in its folder.
- Ports says "no pane" for a server no pane is running. Containers no longer counts failed ones above the rows that already say so.
- The site's pages use kansō's own type scale, spacing, radii and colours from kanso/tokens.json, in dark and light. Muted text in the light theme is darker, and field edges are darker in both themes, so they read on every surface. (#176)

### Fixed

- In the + menu, Enter runs a row reached with Tab when no row was chosen with the arrow keys. (#233)
- An update that stopped names the file it could not move, remove, create, read or lock, and stops without moving into or removing a destination it did not create. A live file it does not own is left in place and named with the backup and the staged copy. It waits only when a file is still open. (#405)
- While kansō updates, the update row in the sidebar footer turns its icon, takes no press, and no longer keeps a thick border around it. (#404)
- Cmd+1 to Cmd+9 choose the tabs the tab bar shows, counted without the ones asleep. A number past the last tab does nothing, instead of stacking a "tab.select failed" notice for each press. On Windows, Ctrl+1 to Ctrl+9. (#331)
- The Pull requests panel no longer stops on "cx is no longer valid" after listing pull requests, and a rejected inbox step no longer stops Refresh or leaves its "Could not keep pull requests" note after a later read succeeds. (#338)
- The pull requests panel no longer starts its read from inside its own draw when the folder in front changes or a pane asks for the push section; the read starts on the next turn, as it already does when the window comes forward. A read or an action such as Merge or Create on GitHub still running when the folder changes finishes for the folder it started in: the new folder's buttons stay enabled, the old folder's result is not shown there, and the list it asks for is read. An action already sent, such as Merge, a label or Push, still tells its outcome after the folder or the chosen pull request changes, in a notification naming the pull request and folder it was sent for; its error appears inline, and its change on the pull request, only while that pull request is in front. Create no longer reports a failure after opening GitHub when another read in the same folder finished first, and Details shows its rows loading instead of "Nothing else open." until GitHub answers. (#338)
- The status bar's Needs you and Agents at work menus write their shortcuts in key glyphs. (#354)
- A tab's right-click menu writes New tab and Close tab's shortcuts in key glyphs. (#354)
- In Projects, a right click on a subagent under an agent opens its Session menu, with the rows that act on it, as it already did in Status and Threads. (#354)
- A project's right-click menu lists its worktrees before Rename. (#354)
- A pane's right-click menu opens as tall as its rows, so its last rows and Close are no longer cut off at the bottom, and each row's shortcut is written in key glyphs, with room between it and the row's name. (#354)
- The Worktrees panel draws faster with many worktrees, projects and panes open: it checks which worktrees are open once per change, not on every draw. (#337)
- A working agent's name no longer has dots counting after it; the shimmer across the name stays.
- The While you were away card's title, rows and +N more, and the sidebar's Find field with its search icon, start on the same line as the sidebar's rows and Settings.
- The first computer in the sidebar sits right under the view switch, where it left 28 of empty space; the space above a computer stays for the ones after it.
- Dragging the sidebar's edge narrower than 120 folds it to the rail, and dragging the rail's edge out to 120 or more opens it at that width. The × on While you were away closes the card at once instead of waiting for the database.
- In Dawn Mode the sky fills the top of the sidebar, behind the window's lights, at any sidebar width, and rises as it does in the design: the night fades, the sun comes up with its glow, the clouds and its ring. Pressing the Dawn Mode pill plays the sunrise again.
- Spend keeps every source toggle made during a scan instead of dropping earlier changes.
- In the sidebar, every row now lights up on hover across the full width, with the same rounded corners: projects, computers, sessions, asleep rows and the footer, where the session rows were cut square and the others stopped short of the edge.
- A long computer name on the status bar trims with an ellipsis instead of keeping its full width.
- In the collapsed sidebar, a group's state mark and the marks in its menu are drawn at the kit's small and row sizes, 12px and 14px, instead of one pixel smaller. (#277)
- An agent's state mark in the tab bar, the header strip and beside the sidebar's sleeping conversations is 14px, the size of every other icon in a row, instead of one pixel smaller. (#267)
- Tab groups match their design: the chosen tab is raised on a track of the lightest text wash with no tint, another tab under the pointer takes a light wash and brightens its label, and quiet buttons use the muted text colour. (#266)
- Secondary text, hints, field edges and idle marks are easier to read in both themes, and the light theme takes the design's final colours: every text meets 4.5:1 and every edge and mark 3:1 on each surface it sits on. (#265)
- Hover fills, tree guide lines and the minimap's columns no longer use the edge colour, so they stay light and readable when the edge colour gets darker: buttons in the sidebar and kansō settings hover in the hover colour, the strip's tiles for panes beyond its edge and the tree guides are see-through washes of the text colour that show on any ground, and the minimap's columns not on screen use the dim text colour. (#270)
- Ports lists the servers on every connected computer, each under its computer's name with this one first, and Open, Go to its pane and Stop act on the computer the server runs on. A computer out of reach is one line saying why, it is asked less often while it keeps failing, and this computer's list never waits for it.
- Double-clicking a project's name opens the rename dialog again, instead of a field in the row where Esc could reach the agent and stop it.
- The border between the sidebar and the first pane has one drag, the sidebar's: the first pane no longer shows a resize handle there that moved nothing. The first pane grows to the right, and the panes after it keep both edges.
- kansō's keys (Cmd+B, Cmd+D, Cmd+J and the rest, Ctrl on Windows and Linux) work again after kansō updates itself, without restarting Herdr.
- Storybook gives approved designs and features such as Open with, Sleep and Arrangements their own pages, with shared reference drawings and additional states marked Proposed.
- Storybook draws all missing Sidebar and Activity feature states with the shared kit, including queues, sleeping conversations, Git controls and activity overflow.
- Storybook draws missing Settings and Memory feature states with the shared kit and source-linked coverage.
- Storybook draws all missing pull request and Spend feature states with the shared kit.
- Cmd+J (Ctrl+Shift+J on Windows) jumps to finished agents again, after the ones waiting for you.
- Storybook panel and layout stories draw at real size without a frame card, with the row actions, header marks, device rows, skeleton bars, checks list and code lines of the approved designs.
- Storybook controls respond with sample data: selection, editing, toggles, Armed confirmation and Undo, menus, dialogs, navigation folds, filtering and copy feedback reset with the State control.
- Storybook uses one tonal Explain button with the Lucide bot icon and a named destination everywhere; regeneration and structure checks enforce it.
- The open worktree row follows the kit type and spacing scale, with equal-height actions, quiet navigation and Armed removal.
- Storybook keeps stale and unavailable text readable in muted ink instead of reducing its opacity.
- Storybook shows Edge and Minimap slot as separate pieces, with the edges around an empty pane and the minimap in its own frame.
- Storybook documentation and captions read on their own without prototype references; imported text strips those references on regeneration.
- Storybook uses one token spacing rhythm for matching pairs of elements in rows, controls, blocks and containers.
- Storybook: a quiet button has no hover wash, everything in an action row is 30 high, rows in a list keep 2 px apart, a state line keeps 12 px before its button, the skeleton shows on both grounds under a real panel header, the thumbnail strip shows pictures, and a failure block is one block.
- Sleep no longer gets stuck going to sleep or waking. If an agent does not exit, nothing is put away and the Sleep dialog says why.
- A long conversation wakes: Wake no longer stops an agent that takes a while to load it.
- Dragging the sidebar's edge only changes its width: it no longer folds the sidebar to the rail, so it can no longer stay folded after you expand it. Hide sidebar still folds it.
- Dragging a project in the sidebar shows where it will land and moves it there. A project stays among the projects of its own computer, and a worktree listed under its checkout keeps its place.
- Memory and Spend say Refresh for reading again: Memory's Check now and Read again, and Spend's Try again, are now Refresh. A read that fails in Spend shows what the tool said in a block with Refresh, and Memory shows an action that failed the same way. Spend's project and model chooser moves with j and k, gg and G, Home and End; Enter chooses the lit one and Escape closes it.
- Containers offers to remove unused volumes or images, or to clear the build cache, only when a refresh has shown what uses them, and checks again on the same Docker when you press before removing anything. Quit Docker and this computer's memory show only when Docker is known to run on this computer, No containers shows only when the latest read found none, and the panel's Read again is now Refresh, as everywhere. The Simulator door stays when Xcode answers nothing.
- The tab bar draws as it did before: a panel button keeps its size and eases its name open beside its icon under the pointer and while its panel is open; every tab keeps its name and its width, with the × after the name, and the bar folds tabs behind +N again when they do not fit, even with no room left at all. A tab nobody named shows its program, or Terminal, as Herdr's own tab bar does.
- Waking a sleeping conversation brings it back before forgetting it was asleep. If it does not come back, it stays asleep and Wake says so, so you can try again. If it comes back but still looks asleep, Wake says that. Waking several at once names each one that did not come back and each one that came back but still looks asleep.
- Sleep keeps a conversation's resume id unless every command that can end the agent was refused, or none was sent. An unanswered Enter keeps the id and says "Rey's exit was not confirmed: Enter did not answer." A refused Enter after /exit was delivered keeps the id and says "Enter was refused." A refused /exit, with nothing delivered, clears the id and says "Rey: /exit was refused." A refused Ctrl+C clears the id and says "Rey: Ctrl+C was refused." If the agent did not exit after /exit, the id stays and Sleep says "Rey's exit was not confirmed: Rey did not exit." If the terminal changed after /exit, the id stays and Sleep says "Rey's exit was not confirmed: Rey's terminal changed."
- A successful look that is not usable says "t2's get could not be read." Sleep sends nothing and settles nothing. A refused step says "was refused". A step that did not answer says "did not answer", including Ctrl+C, Enter, get and read. A cleanup that did not answer does not say the asleep mark stayed or went.
- Sleep no longer puts a tab away when something in it could not be stopped, and names that one. Pressing Sleep or Wake again while it is working does nothing.
- Worktrees no longer looks on this computer for a folder that is open only on another machine, and on Windows a folder in the temp folder no longer makes it search all of AppData. When it cannot tell where the temp folder is, it searches only the folders you chose instead of guessing.
- Send lists every agent it knows, one on another computer included, and keeps the agent you chose until you choose another, saying on its row when it cannot be reached. After a send it names who refused it and who did not confirm in time: a send that did not confirm may have arrived. Send, Images and the pull request panel never wait longer than Herdr does for a send.
- Containers no longer says Docker is not installed when something else went wrong, and a list Docker failed to give is kept on screen with the failure said instead of emptied. A failure stays said until that list is read again. A first read that never answers ends in a failure with Read again, Read again turns off while a read runs, and a stop, start or remove that never answers frees its row. Containers says Docker isn't running only when Docker on this computer is stopped, keeps the containers when access is refused or a remote Docker cannot be reached, offers to remove unused images or volumes only when it knows what uses them, and shows Quit Docker and this computer's memory only when it knows Docker runs here.
- The Containers door is offered when this computer has Docker, on any space, since that is the Docker the panel reads. A lookup that failed is asked again, and a tool installed later shows its door when you come back to the space. A Simulator lookup that fails or runs out of time no longer hides its door; it is asked again, and when you come back to a space after it said no. The Simulator says No devices only after a read that found none, and a read that never answers gives Refresh back.
- Tab now reaches the layer chips, every key and every row of Help's keyboard page, the edge of the strip with each visible pane tile on it, and a computer on the folded sidebar, and Enter or Space presses the one it is on. On Help's keyboard page those three keys belong to whatever Tab has reached, and every other key still shows itself. A computer on the folded sidebar now looks like the project tiles beside it.
- Send sends only to what it shows when you press: if an agent became a shell, left or appeared since the dialog was drawn, it redraws first and sends nothing. A terminal any record calls a shell is never sent to, "No other agent is running" is said only when every computer could be read, and two agents with one name are told apart by branch or address on their rows and in what Send says after. Images and the pull request panel send nothing to an agent whose computer cannot be reached, and say so.

## [3.30.0] - 2026-11-11

### Added

- What's new lets you choose Stable or Early. Stable is the release everyone gets. Early gets changes before they are tested by everyone, and nothing is required. Going back to Stable keeps the version you have until Stable reaches it.

### Changed

- The status bar names the agent that is waiting and what it asks. When more wait, it shows how many more. A click goes to that agent. An unreachable computer says so, and a click retries it. When memory is low it says how much is free, and a click opens Memory.
- Spend opens on today. Month, 30 days, year and all time stay beside it, and the period you pick is the one you see next time.
- Removing a project, closing an agent or a terminal, taking a key that is already used, and forgetting a slept tab all ask for a second press, and that ask lasts four seconds.
- A project is called a project. This computer and another computer stay those words. Waking is Wake. A pull request is a pull request in a sentence; a fact stays PR #12.
- Memory's Esc leaves the full list when that list is open, and otherwise does nothing.
- The lines under Ports, Containers, Shipped and Worktrees that only explained the panel are gone. A scan time, a count and an error stay.
- A beta and a release candidate can be published before a version is the one everyone gets.
- Docs: the README, the gallery card and the site say what kansō does on macOS, Windows and Linux.
- While the panel is open it asks GitHub only for the pull request in front. The list of every open one is read when you open that list. A limit from GitHub pauses the panel until the time it gives, including when you press refresh. While the window is behind others, or the panel is hidden, it does not ask, and it reads again as soon as you come back to it.
- A mod that imports a name Herdr does not provide fails the test run, so it cannot ship with its panels dead.
- An idle window redraws only when something on screen changed. A collapsed sidebar and a window behind others do not ask git for a project's status; opening the sidebar reads it at once.
- Images on this computer skips a conversation whose size has not changed, and does not read while the window is behind or the panel is hidden. Files, with a folder watch, asks git once a minute instead of every 10 seconds. Ports and Containers do nothing while the window is behind, and read as soon as it is in front. Containers no longer asks for usage and compose files in the same moment.
- The footer measures its height from one timer. Battery and the memory warning are read every 2 minutes.
- Conversations that have left and were never moved to a project are forgotten, and a project gone for 7 days is forgotten. Picture copies on this computer are kept for a day, the same as copies from another computer.
- Sleeping or waking a tab on another computer asks that computer less often, so a slow connection waits less. What it promises is the same: one owner, no second copy of an agent, and nothing saved when that computer does not answer.

### Fixed

- A computer that never answers no longer freezes the machine list, the sidebar keys, or keeping that computer awake. The first look cannot hold up the sidebar's first draw.
- The pull request panel stays on this branch. Reviews waiting on you stay on the "N to review" pill.
- Merge is offered only when the pull request is ready to merge. Failing checks are shown without a Merge button.
- The pane header does not call a pull request ready before it knows you can merge it.
- A missed answer from GitHub keeps the pull request on screen, with how long ago it was read and Retry, instead of a blank error or a spinner that never ends.
- Opening an iOS simulator reads the stream's address without a function Herdr does not promise to have.
- Asleep tabs on another computer stay in the list and can be woken when no project is open there.

## [3.29.0] - 2026-11-11

### Added

- Simulator, in the tab bar, shows an iOS simulator or an Android emulator beside the agent: the device, its screen at the device's shape, and touch, typing, Home, Lock, volume and rotate. It stays off until this computer has Xcode's simctl or an Android SDK, and it turns off like any other panel. Cmd+Shift+S opens it, and Ctrl+Shift+M on Windows. On Linux and Windows there is no iOS row. Nothing is downloaded until you press the button that installs serve-sim. A space on another machine still shows this computer's devices.

## [3.28.0] - 2026-11-11

### Added

- Sleep works for a space on another computer. The record stays on the computer that owns the agents, so the same tabs are asleep whichever computer you sit at, and waking from either works. When that computer does not answer, its asleep rows stay listed, grey, with how long ago they were read, and Wake waits until it answers. An order that cannot be saved is refused and nothing is left half written.

### Fixed

- A tab woken while a space of another computer was in front came back on that computer.

## [3.27.0] - 2026-11-11

### Added

- Files, Preview and Images work for a space on another computer. Files lists that computer's folder and says when it cannot be reached or the folder cannot be read. Preview shows a picture (its name, its size in pixels when known, and Open with), and a Markdown file there includes the pictures it embeds. Images shows the pictures an agent on that computer made, and a note still sends. On a poor connection the folder or file is checked before it is read again, a picture over 2 MB waits until you load it, and a missed answer keeps the last view with its age and Retry.

## [3.26.0] - 2026-11-11

### Added

- Memory can be turned on in Windows. It checks every minute in the background without opening a console and starts again when you sign in. Windows reports each process's working set instead of macOS's physical footprint, and page-file usage instead of macOS swap pressure. Window restarts are available only when the recorded window program identifies exactly one process; with no match or several windows, Memory explains why and leaves them alone.

## [3.25.0] - 2026-11-11

### Added

- Windows gets its own shortcuts for panes, spaces, panels and search, using Ctrl and Alt without taking the Windows key or AltGr. Reset restores the shortcuts for your system, and Help follows your current bindings and shows your actual settings folder.

## [3.24.1] - 2026-11-11

### Fixed

- Putting a tab to sleep no longer waits about nine seconds for an agent that has already exited; it can finish in about three seconds. The tab or project leaves the screen as soon as sleep is ordered, even when its space has no other tab, by showing the neighbouring space. A blocker, failed save or Undo brings its space back. With only one space and one tab, its panes stay until sleep finishes.

## [3.24.0] - 2026-11-10

### Added

- Sync is turned on from another computer's row in the sidebar. Its icon stays in sight while Sync is on, and its tooltip says when it last synced. Spend then adds that computer's token spend to the total and shows each computer's share, once that computer is on this version of kansō. Until then the icon takes the warning tone and Spend says Update kanso there. A computer turned off from the sidebar is not asked. A computer that is asleep or out of reach keeps the last figures it sent. With one computer, Spend looks as it did.

## [3.23.2] - 2026-11-10

### Changed

- Each row of While you were away says what happened beside the agent's name (Finished, Needs you, Failed, Went to sleep, Could not sleep, or the pull request's new state) and, under it, what the agent said it was doing at that moment, kept after it moves on. A sleep that could not finish says why.
- A click or Enter on a row takes you to that agent's pane, wherever it is; to its Wake menu when it was put to sleep; or to the pull request. The row of an agent that no longer exists stays, dimmed, and leads nowhere.
- While you were away can be switched off in Settings > Mods > Pieces and in the sidebar's Show menu. Off, nothing is recorded or read for it.

## [3.23.1] - 2026-11-10

### Changed

- System operations share macOS, Linux and Windows implementations. Windows reports when Herdr cannot supply a process's working directory or open files.

## [3.23.0] - 2026-11-10

### Added

- A remote machine that is on stays awake. The hold renews while it stays connected and ends after it is turned off or drops. A closed lid still sleeps, and a machine that is already asleep is not woken.

## [3.22.6] - 2026-11-10

### Fixed

- A switch is a short pill beside its label. Off keeps the knob at the left and on at the right, and the space around the pill still takes the click.
- A machine that is off, unreachable, or needs a login keeps its name readable, and turn on, Retry, or copy stays on that row. Turn off and a new space still appear only while the pointer or the keyboard is on a connected machine.

## [3.22.5] - 2026-11-10

### Fixed

- Panels load again after switching project or restarting. A side panel, Files or any other, no longer stays on its placeholder until Herdr restarts.

## [3.22.4] - 2026-11-10

### Fixed

- ⌘B hides the sidebar to its rail, as Hide sidebar does, instead of removing it. The tab bar no longer slides under the window buttons, and ⌘J and the sidebar's keys keep working. A sidebar hidden from the command palette comes back as the rail.

### Changed

- The recipe keeps complete panel briefs in separate linked parts, with size checks that leave room for future changes and keep it in the gallery.

## [3.22.3] - 2026-11-10

### Fixed

- A remote machine is one quiet row, the same height as a project. Off, unreachable, and needs login say so on that row, and it can be turned off, retried, or given a space from there. One that cannot be reached stays in the list. Turning one off no longer forgets how to connect it.

## [3.22.2] - 2026-11-10

### Fixed

- While you were away has a heading, with how many changes and a dismiss. Each change is a row: the agent's mark, the name kansō uses, and how long ago. The agent you are looking at is left out, and one agent is one row.
- Needs you shows its count only when someone is waiting. With nobody waiting it stays hidden, and Cmd+J still says so for a moment.

## [3.22.1] - 2026-11-10

### Changed

- The sidebar reuses thread locations and live terminal PIDs, checks transcript sizes on status or turn changes with a five-minute fallback, backs off failed thread discovery, and checks folders less often. Unchanged sleeping rows are reused; sleeping projects and unavailable machines skip background reads. Database maintenance waits for changes or a slower fallback; calls share processes and cache preferences. The strip reads divider sizes less often at rest.

## [3.22.0] - 2026-11-10

### Added

- Each remote machine in the sidebar has a switch that turns its connection off and back on with the setup already saved. Off leaves one dim row and is remembered; work already running on that machine keeps running. This computer has no switch. When another machine is present, each machine has a header with its name. A mark shows only while it is loading, unavailable, or waiting for a login. Unavailable can be retried, and a login Herdr asks for can be copied. With only this computer, the list is unchanged.

## [3.21.1] - 2026-11-10

### Fixed

- Find is a quiet bar. It lists nothing until you type, then only the matching turns, newest first and grouped by day, and leaves out a tool's delivery note. Arrows, Enter and Shift+Enter move; a click opens that turn as the same markdown a file shows; Escape clears the query and the next Escape closes. The last query for each agent comes back selected.

## [3.21.0] - 2026-11-10

### Added

- Needs you in the sidebar lists waiting agents across projects, with their name, reason and waiting time. Cmd+J cycles through blocked agents first, then unseen finished turns, oldest first. Click a row or press Enter to focus its pane. Sleeping agents stay out.

## [3.20.0] - 2026-11-10

### Added

- Returning to a project after five minutes shows up to three quiet lines of local changes: agents waiting, errors, pull request updates, finished turns and sleeps. Click or press Enter to jump, expand +N for the rest, or dismiss; seen changes stay dismissed.

## [3.19.2] - 2026-11-10

### Fixed

- Sending an agent or a tab to sleep hides it at once and closes the dialog. A whole project asks first, then closes. The row in Asleep shows it while it finishes, and a sleep that fails keeps Retry and Undo there. Undo while it is still going brings it back.

## [3.19.1] - 2026-11-10

### Fixed

- Cmd+F on an agent finds the words in the whole conversation and shows that point, whoever said it and when. Capitals and accents do not matter. It starts at the newest match; Enter and Shift+Enter move, and Escape closes Find and returns to the terminal. A terminal with no conversation still searches that terminal's screen.

## [3.19.0] - 2026-11-10

### Added

- Cmd+F in a focused terminal opens Find. It searches that terminal's screen and what has scrolled off it. Enter and Shift+Enter move through the matches, and Escape closes the bar. An update adds this key where you have not set Cmd+F yourself.

## [3.18.12] - 2026-11-10

### Changed

- While something is still loading, it shows the shape of what is about to appear, in the same quiet blocks, instead of a blank space or a line that says it is reading.

## [3.18.11] - 2026-11-10

### Changed

- A panel you open in a project stays open there, with what it was showing: the file, the folder, the pull request, the picture. Another project keeps its own, and one with nothing open stays closed. It is still there after a restart. A file that is gone, or a pull request that has closed, leaves the panel empty.

## [3.18.10] - 2026-11-10

### Fixed

- A switch shows its knob at the left when off and at the right when on, in light and in dark. The track fills when it is on, and a focused switch is marked.

## [3.18.9] - 2026-11-10

### Fixed

- A project or tab that is asleep collapses to one quiet row in the sidebar: its name, the moon and how many agents sleep. A click shows them; waking it shows the usual group again. A sleep that is stuck keeps Retry and Undo on that row.

## [3.18.8] - 2026-11-10

### Fixed

- The pull request panel offers Merge only when GitHub would allow it. It says why not, in a few words (a review still required, changes requested, checks failing, behind the base, a draft, or blocked by branch rules), and hides Merge whenever GitHub would refuse it. While GitHub is still judging, the panel says it is still computing. Someone without permission to push is not offered the merge.

## [3.18.7] - 2026-11-09

### Changed

- The pull request panel lists what is waiting on your review and what you have open, across projects on this machine, when the GitHub CLI is signed in. A provider that is not installed or not signed in is left out.

## [3.18.6] - 2026-11-09

### Fixed

- The pull request panel offers "Create it on GitHub" only where it can work: a branch level with its upstream on a GitHub remote that is not the default branch. A repository with no remote, or none on GitHub, gh not signed in, a detached HEAD, a branch ahead of or behind its upstream, or the default branch now say so in one quiet line instead of showing a link that fails or a red "GitHub could not be read."

## [3.18.5] - 2026-11-09

### Changed

- Preview is now Images: the tab, the panel and the docs say so. The newest picture stays big; each picture is a circle, and the one you are on is filled with that picture's color. `herdr-app do 'kanso-tabs.look <path>'` is unchanged, and `kanso-tabs.gallery` still works.
- Images keeps the pictures it has already found and reads a conversation only from where it left off. A picture whose file is gone leaves the row, and an agent with none is told what shows up here.

### Fixed

- A pin and its note stay on that picture when you move to another, until you send them.
- A pin and its note stay with the agent they were pinned on when another agent is in focus, and they are not sent to that agent.
- A picture named on a line that was still being written, or in a conversation replaced in place, is still indexed.
- A picture that cannot be opened leaves the row.
- A file named like a picture that is not one leaves the row. A conversation that no longer names a picture drops the ones it kept. One that failed to open is tried again the next time Images is opened.

## [3.18.4] - 2026-11-09

### Changed

- Credits lists Leangseu Kim (@leangseu), who contributed the editable pull request prompts, and Johannes Hund (@h0ru5), and names the maintainer JJ.
- Avatars on the Credits page, in settings and on the site, come from GitHub instead of being kept in Kanso. Settings shows an initial until each one arrives, and the one it last downloaded when GitHub can't be reached.

## [3.18.3] - 2026-11-09

### Fixed

- A sleep no longer stops half way when its dialog closes. The dialog only writes what is to sleep; the sidebar, which lives as long as the window, puts each agent to sleep one step at a time (its conversation saved, its prompt cleared, /exit, gone) and writes each step before it acts, so a restart or another window goes on from where it was. Once every agent has left, the tab closes and the tab is asleep.
- An agent that will not leave no longer leaves a half state behind: the sleep shows as stuck, with why, in the sidebar, in Asleep and in a notification, and waits for Retry or Undo (Undo brings back the agents that had left, on their conversations, in their terminals; one that was told to exit and may still go stays asleep, its terminal looked at before it wakes). One you end yourself lets the sleep go on.
- Two windows never work the same sleep: one holds it, by a heartbeat; another takes it over only after 20 s without one.

## [3.18.2] - 2026-11-09

### Changed

- Project names head their groups on their own, without the colored square with the initial: in Projects, in Threads grouped by project, and on Status rows, which now lead with the agent's icon (the project's name keeps its color on the second line). In Threads, a project's conversations sit indented under its name, without the project repeated on each row, and the next project starts after a wider gap.
- The collapsed sidebar shows one mark per group instead of a tile per agent: a project's initial in its color, a status, or Pinned, Snoozed and Settled as small icons, each with its most urgent state (the spinner while one works, red when one needs you) and how many, ringed when it holds an unread or woken conversation. A click lists that group's agents in a menu, with their states, (Unread and Woke marked) that you can walk with the keyboard, scrolling to the row you pick; a click on one goes to it, an asleep one opens its wake menu. Right click on a project still opens the project's menu.
- The sidebar's edge drags narrower than before: under 240 px the rows keep one line, and under 160 px it folds to the rail, as Hide sidebar does, opening again at the width you had.

## [3.18.1] - 2026-11-09

### Changed

- Gallery is now Preview: the tab, the panel and the docs say so. `herdr-app do 'kanso-tabs.look <path>'` is unchanged, and `kanso-tabs.gallery` still works.
- Preview keeps the newest picture big and puts the agent's other recent pictures in one small row under it, scrolled sideways, to switch the picture; the grid of tiles is gone.

### Fixed

- A picture's small copy and its big one no longer race: they are made one after another per file, so making one never deletes the other while Preview shows it.
- Two pin dialogs answered in a row both keep their note: each dialog's answer waits under its own token until its pin takes it, instead of the second overwriting the first.

## [3.18.0] - 2026-11-09

### Added

- Explain, Feedback and Conflicts in the pull request panel each have an edit button that opens the task prompt in a multiline editor before starting the agent in a new tab.

## [3.17.6] - 2026-11-09

### Fixed

- Sleep reads what it sees more carefully. The agent's state is checked right before its prompt is interrupted, not only when the dialog opened; the empty prompt is waited for up to 3 s instead of read once; Claude's question before leaving is watched for, and answered, through the whole 45 s wait for it to go; a check of the process that fails is no longer taken for "it exited"; and when the sleep is undone, a Claude that never left counts as back on its conversation, instead of being left marked asleep while it runs. An agent whose exit could not be checked during the undo is looked at and kept asleep if it is gone, instead of being dropped from the list.
- A database that cannot answer for a moment no longer passes for another window taking the sleep, nor ends agents that had just come back: the write is tried three times and, failing, the agents are left running and the sidebar sets the record straight. The sleep renews its hold through a long undo, so it is never taken for abandoned meanwhile. Wake waits up to 90 s for a Claude that is visibly starting on the conversation before giving up on it.

## [3.17.5] - 2026-11-09

### Changed

- The collapsed sidebar keeps the view you chose instead of always showing projects: a small switch under its buttons picks Projects, Status or Threads, and Status and Threads show their agents as tiles (the program's icon with its status dot; hover for the name and project, click to go, right click for the menu), grouped under the same sections as the open view, each with its mark and count, folding as there.

## [3.17.4] - 2026-11-09

### Changed

- Look is now Gallery, and shows pictures only: the newest big and the newest twelve as tiles under it, a click on a tile to look at that one. PDFs, documents, code, audio and video are no longer listed; the apps that open them do that. The panel's id and `herdr-app do 'kanso-tabs.look <path>'` are unchanged, and `kanso-tabs.gallery` works too.
- A pin asks for its note in a dialog as you drop it, and the notes line up under the picture, each with its number (a click edits one, × drops it); Send sends them all at once, one line per pin with where it sits and what you said. The note box under the picture is gone.

## [3.17.3] - 2026-11-09

### Fixed

- Sleep answers Claude Code's question before it leaves ("Background work is running… 1. Exit and stop tasks"): sleeping an agent is stopping everything of it, so the agent exits and the tab sleeps instead of stopping half way with the question on screen.
- A sleep that stopped half way lets go of its agents after 3 minutes instead of 10 (a sleep renews its hold before each agent leaves), and sleeping the tab again after that frees them on the spot, so "that agent is already asleep" no longer stands in the way.

## [3.17.2] - 2026-11-08

### Fixed

- Look found nothing from a Claude agent: it read the agent's screen, where Claude Code abbreviates long paths ("…/shot.png") and soon redraws over them. For a Claude agent Look now also reads the end of its conversation on disk, where every path is whole and stays, so the pictures it made show even when its screen has moved on.

## [3.17.1] - 2026-11-08

### Fixed

- A sleep that stopped half way (its window closed, Herdr restarted) left its agents marked asleep while they kept running, so the tab could never sleep again ("that agent is already asleep"). Once nothing holds such a sleep for 10 minutes, seeing its agents still running frees them and ends the sleep; trying before then says so, and when.

## [3.17.0] - 2026-11-08

### Added

- Look, a new panel (the eye in the tab bar): the screenshots, pictures and PDFs the agent in focus made, shown beside it instead of in Preview, with its documents and code a click away in the preview panel and its audio and video in their own app. The newest picture shows by itself unless you picked another, and again when the agent writes it again. Click on it to drop numbered pins, write a note under it and send it with ⌘↩: the agent gets "About <file>: <note>" and where each pin sits. Links and HTML pages keep opening in the browser. An agent can open a file there itself with `herdr-app do 'kanso-tabs.look <path>'`.

### Fixed

- One kansō update at a time: an Update clicked in the footer and one from the tab bar or Settings, or in two windows, no longer run together on the same files; the second is told, however long the first takes. An install runs on its own, past Herdr's 30 s limit for a command and through the reload it causes, and a failure partway through the swap puts back every mod you had, not only the one that failed. One stopped outright, even while it was putting things back or clearing up, is finished or undone the next time kansō starts: mods are replaced one at a time, the tab bar and kanso-chrome last, so one of them is always there to do it. An Update after one stopped like that puts things back before it decides your keys, so it never installs the new version with the old ones, and a window that finds another still putting things back waits for it, and does it itself if that one stops short, before it tells you how the update ended. Only the tab bar looks for new releases on its own, so a start asks GitHub once.

## [3.16.0] - 2026-11-08

### Added

- Notifications no longer pile up: one already on screen is not shown again, so clicking something many times shows its message once, and at most three stay up, the oldest making room for the newest. Kansō draws its own notifications for this, Herdr's agent notices included.

## [3.15.2] - 2026-11-08

### Changed

- The sidebar asks whether each conversation's agent still runs every 10 s instead of twice a second (every minute behind other windows or collapsed), at once when one starts, and through the `ps` it already takes for what runs under each agent when it can. That table is read once for every agent, the same way the ports panel reads it, and a `ps` that hangs is given up on after 10 s instead of stopping both checks; its late answer is ignored.

### Fixed

- Memory recycles a Claude Code agent started with `--add-dir`, `--mcp-config` or allowed and disallowed tools, as Sleep already resumed it: both now rebuild the command the same way, and an arrangement drops the same session options when it starts an agent fresh.
- The dōjō's share image is made again with your pet in it: the pet's sheet goes beside the card instead of inside it, where it passed the 1 MiB a mod may write ("The image could not be made").
- A pane header's digest and the pull request panel read checks the same way: a stale check no longer shows green in the header, and a result GitHub has not told kansō about reads as unknown in both, never as passed.

## [3.15.1] - 2026-11-08

### Changed

- Automatic update checks can be turned off in kansō settings.
- Check for updates there whenever you like.
- Add scripts to do local install instead.

## [3.15.0] - 2026-11-08

### Added

- The dōjō's share card carries your pet beside your best round, and says what the dōjō is: the vim game inside kansō, a layout for the Herdr terminal.

### Changed

- Every + asks which agent to start: the top one in Status and Threads after the project, each project's own, New project with a conversation, and a new worktree. Only the agents installed are offered (with Terminal), and the one used last in the project says so; none is started for you.
- A menu opens with no row lit, the terminal's right-click menu too: j or the down arrow lights the first, k the last.

## [3.14.1] - 2026-11-08

### Fixed

- New conversation opens again: the + in Status and Threads showed "This view could not be rendered" instead of the list of projects since 3.11.0. A project in it starts the conversation on a click or Enter, and a right click chooses the agent.

## [3.14.0] - 2026-11-08

### Added

- MooMew, a tuxedo cat who codes, among the dōjō's pets.

### Changed

- A pet is still until the game gives it something, with a breath now and then: a jump for a target in the fewest moves, a wave for a streak of three or a round won, a bigger jump for a new best, a slump for a key that is no move or the long way round. It no longer runs with every key, and on kansō help's page it waves once, then rests.
- Clawd is a better-drawn one, with all its moves. If you had chosen the old one, the new one takes its place.

## [3.13.0] - 2026-11-08

### Added

- kansō help's dōjō page shows your pet, waving, and every pet to choose from: a click there and it is the dōjō's too. The first visit brings the agents' pets you lack, as the dōjō does.

## [3.12.0] - 2026-11-08

### Added

- Pets in the dōjō. Click Hachi to choose another: Codex's eight pets, Claude Code's Clawd, Mistral's cat, July (a shiba, like Hachi), and any pet you have in `~/.codex/pets`. The first time you open the chooser, Kanso brings the ones you lack from OpenAI and codex-pets.net into its own folder, for you; it ships none and leaves Codex's folder alone. Each pet reacts with its own moves: it runs as you move, jumps when you reach a target, slumps on a key that is no move, waves when you win a round, looks the result over, and waits when you stop.
- Codex's own pet is the dōjō's when you have it, until you choose another; Hachi stays for everyone else.

## [3.11.0] - 2026-11-08

### Added

- The + at the top of the sidebar does what the view you are in needs. In Projects it asks a new project's name and folder (the name starts as the folder's; change it if you like). In Status and Threads it asks which project the new conversation is in, or makes a new project and starts the conversation there; a folder can also be opened without making it a project.
- Threads go by project, each with a + to start a new conversation in it. Grouping can still be turned off from the sort menu.
- Remove project for every project you see: one you added goes for good, and if it is open its space closes too (the second click says how many tabs).

### Changed

- The Add project row at the top of Projects is gone: the + does it.

### Fixed

- Remove from projects, Keep as a project, Locate folder and the agent a project remembers now always take: a menu waits for its change to be written before it closes. The sidebar redraws as soon as the projects change.

## [3.10.0] - 2026-11-08

### Added

- Projects you keep. A project is now a folder you added, and it stays in the sidebar when its last agent closes: closing a failed agent no longer takes its project with it. Every space you have open (and every project asleep whole) becomes one of your projects the first time this version starts; your home folder does not.
- Add project, at the top of Projects: pick a folder and it is one of your projects. A folder added twice is one project (you are taken to it).
- A + on every project: a click starts the agent you used there last (the first one installed otherwise), a right click lets you choose Claude Code, Codex, any other agent or a plain terminal. A project with no space open starts one at its folder.
- New agent in a worktree, from a project's + or its menu: name a branch (new, or one you have) and Kanso makes the worktree in its own folder, beside its database (`~/.config/herdr-app/data/kanso/worktrees`, or `~/.kanso/worktrees` on another machine), and starts the agent there. Nothing is written to any agent's settings or instructions. A branch that already has a worktree opens that one instead.
- A project's menu lists its worktrees, wherever they are, and opens one with a click (where something runs there already, it is shown).
- Keep as a project, for a space you opened at a folder; Remove from projects (files are never touched, and agents running there keep running); Locate folder, for a project whose folder moved or is gone.
## [3.9.3] - 2026-11-08

### Fixed

- Lists that scroll keep their place: the sidebar, kansō settings, kansō help, Open with and Spend's menus no longer jump back to the top a few seconds after you scroll. Each scroll area now has a name of its own, so a redraw finds it where you left it.

## [3.9.2] - 2026-11-08

### Fixed

- A mod that did not load because Herdr's mod runtime ran out of memory ("kanso-menu did not load: Null "null"", seen after a day of updates) now brings the same notice as any out-of-memory error, with a click to restart the window; your terminals and agents stay.

### Changed

- kansō help has its own icon at the top right, beside kansō settings' gear and drawn the same, instead of rows in the sidebar's footer; the footer is as it was before 3.9.1.
- kansō help and kansō settings open as the same window (one size, one header with its icon and Esc), and each has a link to the other, so you can always go back. Help's Configure page is gone: its notes are in the Guide, and Settings does the rest.

## [3.9.1] - 2026-11-08

### Fixed

- The hjkl dōjō no longer fails to draw at the end of a round ("element div was already added to a parent"): its result's Leave button is its own, beside the header's.

### Changed

- Help and keys and the hjkl dōjō are in the sidebar's footer, beside Settings, instead of the dōjō only inside Help. Each can be hidden in Kanso's settings.

## [3.9.0] - 2026-11-08

### Added

- Containers does what you would open Docker Desktop for: a project's compose files show with Up, Rebuild and Down, even before anything runs; Pull an image by name and Run one with a name and a port; Shell into a running container; Open a web port in the browser; Details with its ports, mounts, networks, restart policy and environment names (never their values); volumes with who uses them and Remove unused volumes; Clear the build cache. Pulls, compose, shells and logs run in a tab of their own, so you see their progress.

### Changed

- Containers: the memory line reads "Docker uses of this Mac's memory … can grow to …", and the panel has its own icon, a container, instead of one that looked like a dashboard.

## [3.8.0] - 2026-11-08

### Added

- Containers, a new panel on the right: Docker made simple. First, how much memory Docker and its VM hold on this computer, with Quit Docker to get it back. Then every container grouped by the Kanso project it is for (its compose folder, else its name), each with its state, memory, ports to copy and how long it has run, and Start, Stop, Restart, Logs and Remove. Start all and Stop all per project, and the images with what uses each and Remove unused images. When Docker isn't running it says so and opens it.

## [3.7.0] - 2026-11-07

### Added

- Markdown reviews with your agents: an agent runs `md-review plan.md`, the file opens in the Markdown panel with a Done button, you write your comments into it, and Done hands your changes back to the agent as a diff. By Johannes Hund ([h0ru5](https://github.com/h0ru5)), from his remix [herdr-md-review](https://github.com/h0ru5/herdr-md-review).
- The Markdown panel lists first the Markdown files the focused terminal mentioned (a copied path, paths on its screen, its Claude Code scratchpad), by Johannes Hund.
- Escape in the Markdown panel leaves the block you are editing, or closes the panel, by Johannes Hund.

## [3.6.2] - 2026-11-07

### Fixed

- The minimap under the panes always fits its place: with many columns, or one pane per view, its marks shrink instead of being cut off, so the first one no longer shows as a dot and the + to show more panes per view is always there.

## [3.6.1] - 2026-11-07

### Fixed

- An agent asleep that runs again, resumed by hand or woken before 3.6.0, is awake: it no longer shows twice in the sidebar, and its tab no longer offers a wake that says it already runs. A tab with none of its agents left asleep is no longer listed.
- Move to project: its list scrolls instead of squeezing the projects.
- Send: a search that hides the project you chose clears it, so Send never does nothing.

## [3.6.0] - 2026-11-07

### Added

- Every terminal has a name in Herdr, whatever its program (Claude Code, Codex, Qwen Code, a shell): the sidebar writes the name it shows onto each terminal as the label `kanso.shown`, unique ("Claude Code 2" for a second one), and its project as `kanso.project`, so any agent finds any other with Herdr alone (`hc ls --label kanso.shown=Lead`, `hc ls --label kanso.project=herdr-kanso`) and talks to it with `hc send`. Each terminal also gets its own id once (`kanso.id`), so an agent with no conversation Kanso can read is still known.
- An agent belongs to a project, whatever space its terminal was opened in: Move to project on its menu in the sidebar (and Back to where it runs). The sidebar shows it under that project in every view, and it stays there across restarts, sleep and wake.
- Send to an agent lists every agent of any model, with or without a pane, by its name, grouped by project with yours first, and finds one by name or project as you type. A project's heading sends to all of its agents at once; one waiting on its own question is skipped and named.
- An agent you sent a message to shows "Message from" whoever sent it in the sidebar, until you open it.

### Changed

- The left nav keeps everything in one SQLite database, data/kanso/kanso.db: each agent by its conversation (or its terminal's id) with its name, project, place and status, what sleeps, the spaces and the sidebar's choices. What panel.db and Sleep's sleep.db held is taken in once.
- Asleep is a status like working, idle or done: Status lists it in its own section, with the moon.
- Every mod is written without mutation (no let or var, nothing changed in place but a view's own state), checked by a test.

### Fixed

- An agent woken wakes in the space it slept in, never in another space that shares its folder (several spaces on one folder no longer mix their agents).
- A wake never starts a conversation that already runs, never types into or ends a program you started in that terminal meanwhile, and never closes a space or tab it did not make.
- An agent keeps the name you gave it, by its conversation, not by the terminal it happens to be in.
- Every scrolling list and panel scrolls: the sidebar, Send to an agent, Sleep, Arrangements, Open with, kansō settings and help, the panels (pull request, ports, worktrees, Shipped, Spend, Memory), the Markdown preview and its tables, and Spend's menus. Their rows no longer shrink to fit, so what does not fit scrolls instead of being squeezed or cut.
- An agent's menu keeps its own items in view however many projects there are: four show under Move to project, the rest scroll.
## [3.5.1] - 2026-11-07

### Fixed

- The Markdown panel (Cmd+Shift+M) in a pane on an SSH machine lists that machine's Markdown files and shows them, read only, read again every few seconds; before, it looked on this computer and found nothing (#53).

## [3.5.0] - 2026-11-06

### Added

- An agent asleep keeps its row in the sidebar, in every view: in Projects at the place it had in its project, in Threads in its order, in Status under Asleep, by the same name, with the moon. It has no pane, so a click opens its menu instead of a pane; the sun on hover (or Wake on its menu) wakes it. A project asleep whole stays in Projects with its agents under it.
- The sidebar keeps its own state in its own SQLite database, data/kanso-spaces/panel.db: the view, each view's order and what is folded (moved there from where they were kept before), and each agent's name and place, so one that sleeps keeps both.

### Changed

- Sleep asks nothing: an agent or a tab goes to sleep at once under the name it already has, and the dialog only shows it going, then closes. Putting a whole project to sleep still asks once.
- An agent has one name in every view: the one you gave it, else its conversation's title, else its program's. Rename, from any view, changes it everywhere.

## [3.4.1] - 2026-11-06

### Fixed

- A round in the hjkl dōjō has an end: ten targets, then the round's result (points, targets, the fewest moves, the best streak, the time) with Play again, Next level and Leave as buttons; Enter plays again and n goes to the next level. End round stops a round without counting it, and Leave the dōjō is a button in the title bar that asks once before it closes.

## [3.4.0] - 2026-11-06

### Added

- Vim keys: Cmd+Alt+H/J/K/L go left, down, up and right between panes, and with Shift move the pane, up and down within its stack too. Left of the first pane is the sidebar's list: a ring marks the row you are on, J and K move, GG and Shift+G go to the first and the last, Enter or L opens the row, / searches, and Esc or Cmd+Alt+L goes back to the pane you came from.
- kansō help (⌘?, or Help and keys in kansō settings): the keys on a keyboard you can see, from your own keys.json. Pick ⌘ ⌥ ⇧ ⌃, or press a chord, and the keys that do something light up with what they do; a Lists layer shows j k gg G. A guide to the strip, the sidebar, panels, Sleep and Arrangements, and where to set each thing up.
- hjkl dōjō, a game to learn vim's moves, with Hachi, a pixel shiba that cheers a streak and a new best. Nine levels, from h and l alone on a board to w b e, f t, 0 ^ $ and gg G on real lines of code; 60-second rounds, points for the fewest moves, a streak, and the key that gets there lit after two seconds still. It opens as a window that asks before it closes. Rounds are kept in data/kanso-dojo/dojo.db, and Share makes a card of your best round, targets, days in a row and levels.
- Sleep one agent on its own: the moon in its pane's header, or Sleep this agent on its menu in the sidebar. It exits on its conversation, its pane closes and the rest of the tab stays; Wake opens it again in that tab, beside the others.
- Every kansō menu and list answers the same keys: the pane menu, Open with, the sidebar's right-click menus, Sleep and Arrangements move with J and K (or the arrows), GG and Shift+G, Enter and Esc.

### Changed

- kansō's accent is a coral pink, in both themes and on the site, instead of the sage green.
- The name is written kansō, in lowercase, in the app and in the README.
- The site shows the current star count from GitHub on every visit.
- The moon in a pane's header sleeps that agent, not the whole tab; a tab or a project still sleeps from the project's menu.
- Cmd+Alt+H moves left while the kansō layout shows, instead of hiding other apps, and ⌘? opens kansō's help instead of Herdr's.

## [3.3.0] - 2026-11-06

### Added

- Sleep, a mod of its own (kanso-sleep): put a tab, or every tab of a project, to sleep. Each Claude agent's conversation is kept in data/kanso-sleep/sleep.db, the agents exit with /exit and the tabs close, so nothing of them runs or holds memory. Wake opens them again in their project with their columns and widths, each agent back on its own conversation (`claude --resume`); a project that slept whole gets its space back. Other programs in a tab stop, and start fresh on wake.
- Sleep is careful with your agents: it reads the tabs again when you press it and stops if anything changed or an agent is working or waiting on you; each agent's prompt is cleared (and seen empty) before /exit and its process must be gone before the tab closes; if one won't leave, the ones that left come back on their conversations and the tab stays. A wake drops the prompt an agent was started with and never forks its conversation, is held by one window at a time, and checks every agent is back on its conversation before the tab stops being asleep; what did not come back stays asleep. Agents on another machine can't sleep yet.
- Sleep is a state in the sidebar: a project with tabs asleep shows a moon and their count, a project asleep whole stays in Projects with its moon, and Status has an Asleep section, a row per sleeping tab that wakes it on a click.
- Sleep and Wake where you work: a right-click on a project (Wake each sleeping tab, Wake all, Sleep this tab, Sleep the whole project, then Herdr's project options), Sleep its tab and Sleep its project on an agent's menu in Projects, Status and Threads, and a moon next to the pin in each pane's header.
- Rows in the sidebar have a vertical dots button on hover that opens the same menu as a right-click.

### Changed

- A right-click on a project opens Kanso's project menu; Herdr's own is its last item, Project options.

### Fixed

- A recycle or a close from Memory clears a draft left in the agent's prompt, of any length, before sending /exit, and sends it only once the prompt shows empty, so the draft is never sent with it.

## [3.2.3] - 2026-11-06

### Fixed

- The working ring is the turning ensō again on battery too; 3.2.2 drew it as stepping quarter arcs. A working title still holds still and the strip's dots still stop pulsing on battery.

## [3.2.2] - 2026-11-06

### Changed

- On battery, Kanso's motion steps instead of gliding: the working ring turns in quarter turns, a working title holds still while its dots count, and the strip's dots and the needs-you bar stop pulsing. A native spin or pulse redraws the whole window about 30 times a second; with an agent at work Herdr used about 31% CPU in a test, 10% with this. On the charger nothing changes.

## [3.2.1] - 2026-11-06

### Fixed

- Arrangements opened blank with "This view could not be re-rendered" when it listed an arrangement; the list shows again.

## [3.2.0] - 2026-11-06

### Added

- Arrangements can be opened in any project. The dialog lists every arrangement you saved, this project's first and then the other projects' with the folder each came from. One from another project opens with the same programs, flags, columns and widths, every pane in the folder of the project you are in, so a new project gets your usual tab in one click.
- An arrangement can be overwritten: Overwrite on its row saves the tab as it is now in its place, and saving under a name the project already has says it replaces it.

### Changed

- Arrangements are kept in a SQLite database (data/kanso-arrange/arrange.db) instead of a JSON file. The arrangements you had are read in the first time the dialog opens; the old file is left as it was.

## [3.1.0] - 2026-11-05

### Added

- Ports keeps a history, from the memory guard (which now also records, every minute, the dev servers listening on this computer). Each row shows how long its server has run and the memory it holds; the panel adds how many ran at once over 24 hours, 7 or 30 days with the ones no pane ran marked, how many opened today, how many you stopped and the memory that gave back, and the servers opened today or recently ended (how long each ran, how it ended, its largest size). Stop goes through the guard, which measures what each server gives back; without the guard Stop sends the signal itself and the panel offers to turn the guard on.
- Ports has a share button, as Spend, Shipped and Memory do. The card brags about the dev servers your agents left running after their panes closed that you found and stopped, and the memory that gave back, or else how many your agents opened this week, with what runs now, the most at once and a week's chart. No ports, folders, projects or commands leave with it.

## [3.0.0] - 2026-11-05

### Removed

- The Changes panel (changed files, diffs and a commit message). Agents commit on their own and the PR panel shows the diff, so it went unused while it took a place in the tab bar. A Changes panel left open closes by itself; Files and PR stay.

### Added

- **Memory**, a panel and a guard for sessions that last weeks. The guard (`kanso-guard/guard.mjs`, run by launchd every minute once you turn it on from the panel) samples the machine, the Herdr window, herdr-core and every agent, and keeps 24 hours by the minute, 90 days by the hour and 14 days per agent. It recycles a Claude Code agent that grew past 900 MB, or the heaviest ones when the machine runs low (under 20% free or over 5 GB swapped): only one idle for 20 minutes, not the one you are on, never while you type, at most once in 6 hours. It is ended with /exit and started again in the same terminal on the same conversation (`--resume`), with its model and permissions and without its first prompt; an agent that does not leave on its own is left alone. It restarts the Herdr window past 1.2 GB or when its mod runtime runs out of memory (terminals and agents stay in herdr-core), only after a minute without input, at most 3 times an hour. It ends the helpers Kanso starts when they hang and tells you when memory runs low, naming what holds it. The panel shows all of it, with the history and every agent's size, its agents grouped into ready to recycle, working and can't be recycled (with why). It recycles one agent, all the idle ones or only the heavy ones (agent by agent, as it goes, never the one you are on), closes an agent you no longer use or every one idle for 2 days (its conversation stays on disk, with the command to reopen it in Events), restarts the window and cleans up hung helpers. A share button turns the session into a card for X, LinkedIn or Bluesky: how long your agents have been open, how many on how much memory, and what recycling gave back; no names, folders or sessions.

### Fixed

- A command that hangs no longer piles up copies of itself: the window's health check, the machines list and the update check each wait for the last one to answer, and the update check never asks for credentials and gives up on a stalled connection.
- The Threads view no longer reads transcript lines over 16 KB (a pasted image, in base64) into the mod runtime's memory.

## [2.8.1] - 2026-11-05

### Fixed

- The gear and the footer no longer offer the Kanso release you already have. The updater read the installed version once, when its copy started; a copy that started while new files were landing and version.json was not yet read the old version and kept offering the new one. It now reads it on every check, so the dot and the row go away by themselves within five minutes.

## [2.8.0] - 2026-11-05

### Added

- **Credits** in Kanso settings: Herdr (herdr.dev) with its mark, Kanso's repository, and the people who make it with their GitHub avatars (shipped with Kanso, no network needed), each opened in the browser.
- When a Kanso release waits, the gear at the end of the tab bar carries a dot and opens on What's new, which has an Update button.

### Fixed

- Kanso's keys no longer take Herdr's or macOS's keys for something else. ⌘1-9 select a tab again (columns moved to ⌃⌥1-9), ⌘[ and ⌘] go to the previous and next agent, ⇧⌘[ and ⇧⌘] to the previous and next tab, ⌘W closes the tab; panes still go and move with ⌥⌘ and the arrows and close with ⇧⌘W. A new pane to the left is ⌥⇧⌘D (⌥⌘D shows and hides the Dock, so it never arrived), and ⌥⌘H/J/K/L are gone (⌥⌘H hides the other apps). Where Kanso keeps one of Herdr's keys it is the same command done the strip's way: ⌘D, ⇧⌘D, ⇧⌘W, ⌥⌘ arrows, ⇧⌘↩, ⌃1-9. In Spend's panel, Esc goes back (⌘[ is Herdr's again). ⌘⌥1-9 no longer select a tab: Herdr's ⌘1-9 do. A key you rebound in Kanso settings stays yours.
- Kanso's update notice works with the sidebar hidden. The check and its toast lived in the sidebar's footer, which does not run while the sidebar is hidden; the tab bar, always on screen, now checks too, and the toast's click installs from it. The toast stays 30 seconds instead of 5. ⌃⇧, (Kanso settings) goes to the tab bar as well, for the same reason.

### Changed

- Kanso settings lists Kanso's own keys only, and says so. The tab bar comes first, drawn as you see it: each panel's icon and name in your order with its key under it (⌃⇧1 for the first, and so on), then the gear with ⌃⇧,. The rest is in short lists by what you do (Sidebar, Panes, Moving along the strip, Spend); click a row and press the new key. A family reads ⌃⌥1–9. Splitting, closing, going to and moving panes, tabs and spaces are Herdr's commands on Herdr's keys, set in Herdr's general settings; where the strip does one of them its own way it keeps Herdr's key for it.

## [2.7.1] - 2026-11-05

### Changed

- Motion keeps going behind other windows. A working agent's ring, the shimmer on its name, the breathing silhouettes and the pulsing dots no longer stop when Herdr loses the keyboard: on a screen you glance at while working elsewhere, a mark that stands still reads as an agent that stalled. What Kanso still saves behind other windows is work (Git every 5 s, machines and processes less often), not motion.
- Work follows the shown view: Git status runs only while Spaces shows, and the process listing under each agent skips the Threads view. Panels were already idle unless shown.

## [2.7.0] - 2026-11-05

### Added

- New keys: ⌘⌥1-9 shows a tab by position (those keys doubled ⌘1-9 before), ⌃⇧1-9 opens or closes a panel by its place in the bar, ⌃⌥P, ⌃⌥S and ⌃⌥T switch the sidebar's view. One modifier per kind of thing: ⌘ the pane columns, ⌃ the spaces, ⌘⌥ the tabs, ⌃⇧ the panels, ⌃⌥ the views; none of them lands on Herdr's own keys on any platform.
- Threads: beside Pinned, Snoozed or Settled, the active conversations get their own header, "Active", with a count, folding like the others; alone, the list stays the bare inbox.
- Kanso settings, a dialog from the gear at the end of the tab bar, after the panel buttons (fixed there: not a panel, so it is neither dragged nor turned off), or ⌃⇧,. Keys: every key Kanso binds, by what it does, the one place the keys show; click one and press another in its place, add one, Backspace drops it, Reset puts back what Kanso ships; a key something else already uses says so and takes a second press. What you press goes to Herdr's keys.json, applies at once and stays yours through updates. Mods: each side panel in the bar's order, moved with arrows, with its switch, and switches for the pieces you can do without (the view switch, the activity line, Arrangements, Add machine, the agents count, the palette key, the minimap). What's new: this changelog, newest first, with the version you have marked.
- A watch on the mod runtime. After a long day of hot reloads Herdr's runtime can run out of memory, and from then on panels and bars fail to load until the window restarts; the footer asks Herdr every minute and, when that happens, a toast restarts the window with one click (terminals and agents live in herdr-core and stay).

### Changed

- The strip's minimap has no tooltip any more; the keys are listed in Kanso settings instead.
- What the sidebar keeps between looks (git by place, each space's first sight and measured height, labels in flight, tab widths) is trimmed to what still exists, every 30 seconds, so nothing grows over a long day.

### Fixed

- A command no longer runs twice after Kanso updates itself (or any hot reload of a mod): the replaced build's command loop kept waiting for keys beside the new one, so a key or a toast's click could act in both; every loop now checks it is the live build before acting.
- ⌃1-9 past the last space does nothing instead of showing "space.select failed: no such space": the key goes through Kanso, which looks first.

## [2.6.0] - 2026-11-05

### Added

- Motion, native and only where something changed: the Projects, Status and Threads switch slides its thumb to the view you chose; the wash under the space, the agent and the tab you are on is one pill that glides to the row or tab you click, changing height with it; a project's agents, a Status section and a Threads shelf fold and unfold by height, and a new agent's row grows into place instead of pushing the list; a pane header's tools slide out beside its state mark while the pointer rests on it; a side panel fades in. GPUI animates all of it; no script runs per frame.

### Changed

- Nothing moves while Herdr is behind other windows. A working agent's ring, the shimmer on its name, the breathing silhouettes and pulsing dots run only with the window in front; behind it they stand still, so an idle window draws no frames (a native loop keeps a window drawing about 30 frames a second for as long as it is on screen, and the default layout's spinner does). Motion resumes the moment the window comes forward.

## [2.5.0] - 2026-11-04

### Added

- What each agent says it is on. Under its name, the step it reports while it works ("Wait for PR #1025 checks to finish", "Running the tests") and, when it finishes, its last words; at rest, what it said last in a fainter tone. Read from the state report the agent already sends Herdr, nothing is asked of it or configured in it: Claude Code sends it; an agent that doesn't shows its title or what it left in git, as before. Every agent's row keeps its second line, so the list never jumps.
- A step that takes long shows its time after the line, from three minutes on the same one (a CI run, a deploy, a tool that doesn't answer); past fifteen it is in the needs-you color.
- What still runs under an agent that stopped: a count before its mark, the commands and their times on hover (a monitor loop, a server it started), from one `ps` every 5 s while the window is in front; its MCP servers and keep-awake don't count.

## [2.4.0] - 2026-11-04

### Added

- Markdown, edited where it reads. A Markdown file opened from Files (or from Open with) shows formatted in the side panel; a double-click on a paragraph, a list, a heading or a table opens just that block to edit, a heading without its #, a table as a grid of cells, and the rest stays formatted. What you type is saved as you go, and only when the file on disk is still what was read: a change an agent made meanwhile is never overwritten, you choose which stays. "Source" edits the whole file as Markdown; a link to another Markdown file opens it in place, to any other file offers Open with; Back returns to Files with the folders you had open. Front matter reads as a code block.
- Kanso Markdown (macOS): `sh mods/kanso-tabs/markdown-handler.sh install` makes `.md` files open in Herdr from a Cmd-click on a path in a terminal or a double click in Finder, formatted and editable; `uninstall` gives them back to the app they had. Nothing changes until you run it.
- The markdown-panel mod, listed on its own in the gallery: the same editor in a window over any layout, Cmd+Shift+M, with the Markdown files of the focused pane's folder.

## [2.3.1] - 2026-11-04

### Changed

- Less work per frame. The sidebar reads each space's place once per look instead of once per space, lists sub-agents from one map instead of a search per row, and reads the strip's columns once per draw; Threads reads four conversations at a time instead of one after another; the strip leaves the layout tree alone while the window is behind others; Shipped adds up a period's weeks once per reading instead of three times per draw; the PR panel reads its checks once per reading; Files rebuilds its rows only when they changed; Send reads the names you gave once per draw.
- One copy of what the mods share, kept in step by `npm run sync:share` and a test: the layout writers' helpers (`layout.js`, in kanso-tabs, kanso-strip, kanso-spaces, kanso-panel and open-with), the panels' kit (`ui.js`: colors, spacing, quiet links, icon buttons, section heads, loading silhouettes and the second press that confirms, in kanso-panel and kanso-spend) and, in `marks.js`, a program's icon and a pane's name along with the state mark (now in kanso-send too). Spend's unused drawing helpers are gone.

## [2.3.0] - 2026-11-04

### Added

- The sidebar shows what your agents are doing. Each agent's row has, at the right, how long it has been working, waiting on you or since it finished, and under its name a quiet line: while it works or waits, its own title when you gave it a name of yours; when it finishes, what it left in its folder (+12 −3 · 1 commit · PR #41). Read from the state the agent reports, its title and git, never from its conversation.
- Sub-agents (started by an agent with `hc run`) are listed under their parent with tree lines; a click opens one in a peek.
- Projects, Status and Threads, a switch at the top of the sidebar. Projects is the list you had. Status lists every agent in every project by what it needs from you (Needs you, Working, Done, Idle, then the other terminals), each with its project and time; a parent goes where its most urgent sub-agent would, and a finished agent you are looking at stays in Done until you leave it. Each section folds. Status carries a dot while an agent needs you and you are on another view.
- Threads lists each conversation of the agents on this computer, named on its own: the title Claude Code gives it, or Codex's name for it, kept up to date as it goes; else the first thing you wrote. Under it, its project and the last thing you wrote. Read from the files the agents already keep, only while Threads shows; nothing is stored or sent.
- Threads works as T3 Code's sidebar: Pinned up top, then the rest by your last message or when it started (or grouped by project), then Snoozed and Settled, folded. Settle puts a finished thread away until it has new work; Snooze hides it for an hour, three, until this evening, tomorrow or Monday, and it comes back marked Woke; Mark unread, Rename thread (empty brings its own title back), Copy folder, branch or conversation id, and Close agent (after a second click). Hover a thread for Settle and Pin; right-click any row, in any view, for the rest. Kept as labels on the terminal, so every window and a restart agree.
- The sort button sorts in the view's terms: in Status within each section (latest change, longest in its state, project), in Threads by your last message or when it started, grouped by project or not.
- Status and Threads rows lead with their project's square and name in its color. An agent's state is one mark everywhere, the tabs, the pane headers, the status bar and the sidebar: one circle: an arc running on a faint ring while it works, the circle closed as a brush ensō when it is done, a solid disc when it needs you, a faint ring at rest. It replaces the breathing dot. A working agent's title shimmers, a glint passing over its letters with three dots counting after it, as Claude Code's own status does; names keep one weight, so nothing jumps when an agent starts or stops.
- Threads get more room than the other views: taller rows with space between them, read as conversations. While Threads first reads the conversations it shows the view's silhouette, as Spend does.
- Under Show in the sort button, turn off the activity line or the switch (then the sidebar stays on Projects).

### Changed

- The sidebar calls its rows agents, not sessions.
- A title that is only a path (`~/Apps/x`) no longer names a row: a shell is named after its folder, as intended.

## [2.2.0] - 2026-11-04

### Added

- Cmd+J goes to the next agent waiting on you, in any space: one blocked on a question first, then one that finished while you weren't looking. Press it again for the one after. A click on "N agents need you" in the status bar does the same.
- Pane headers say what an agent left in its folder when it stops working: changed files with lines added and removed, commits not yet upstream, and its open pull request with a dot for the checks. Read from git and gh once per turn, never from the conversation.
- Send to an agent (the pane header's send button, the pane menu, or Cmd+Alt+S): pick another agent, edit the message, and Send pastes it into that agent's terminal and presses Enter, then takes you there. An agent waiting on its own question is never typed into.
- Arrangements (the layers button beside +, or Cmd+Alt+T): save a tab as it is, with each pane's program and the flags you started it with, its folder, the columns, stacks and widths, and open it again in a new tab with one click. Kept per project; a resumed session's id is left out, so each agent starts fresh.
- Ports: a panel of the dev servers listening on this computer, with the pane that runs each. The ones no pane runs any more are marked, and Stop ends them after a second press.

## [2.1.1] - 2026-11-03

### Fixed

- Spaces: a new space from This computer's + or New space is made on this computer, and the top + makes it on the active space's machine. Before, both could land on the last remote machine you focused (#36).

## [2.1.0] - 2026-11-03

### Added

- Worktrees: a panel that finds every git worktree on your computer, in your repositories' folders and wherever agents left them (temp folders and scratchpads included), with how much disk they take and what each one holds: merged (squash merges included), commits kept on its branch, uncommitted changes, commits only there, or in use. Clean up removes, after a second press, every one that loses nothing and has been idle a day, and deletes the merged branches; one at a time or a whole repository, it says first what would be lost. Folders whose repository moved or was deleted are listed too. A worktree whose repository moved (its `.git` names the old place) is never removed: Repair the link reconnects it. Each one is checked again right before it goes, and one that changed since the scan stays instead of failing.
- Worktrees keeps a history in SQLite (`data/kanso-panel/worktrees.db`): each worktree once, rewritten only when it changes, and the gone ones with the size they freed, whether removed here or elsewhere. Freed shows the total, the worktrees, merged branches and leftovers cleared, and 30 days of what was freed and of what the worktrees took. The panel opens on the last scan while it checks again.
- Worktrees: Share posts an image to X, LinkedIn or Bluesky with the totals only, never a repository, branch or folder name: what was freed, or before that, what the worktrees take.
- Worktrees: Explain it on a worktree, or Review the ones that need a look, asks your agent in a new tab what that work is and whether it already lives somewhere else. The agent changes nothing.

## [2.0.1] - 2026-11-03

### Changed

- The button of the open panel shows its name beside its icon, so you can tell which panel is open without hovering it.

## [2.0.0] - 2026-11-03

### Added

- The panel buttons at the top right are icons; the one under the pointer shows its name beside it. Press one and let go on another to move it there. Right-click one to open Panels, where you drag them into order and turn each one on or off. The order and the switches are kept for every space.

### Removed

- Specs (the separate `sdd-focused` mod) is no longer offered in the tab bar, and a Specs panel left open closes. Kanso never included it; remove `mods/sdd-focused` if it is installed.

## [1.5.0] - 2026-11-03

### Added

- Spend is part of Kanso. It shows what your AI coding sessions cost at API list price, per model, project and task, and it ships with the layout: its button is always in the tab bar. It was the separate token-spend mod; its first start carries that mod's data over, and its keys are now under `mod:kanso-spend` (#32).
- Spend: Share to X, LinkedIn or Bluesky, or save the image, the same way as Shipped. The image has only the totals of the unfiltered view: what the period is worth, tasks, tokens, how many projects and models, and the days. Never a project, task or session name; the button hides while a filter or a detail is open (#32).

### Changed

- Spend keeps its index in SQLite, `data/kanso-spend/spend.db`, instead of one JSON file: a scan writes only what changed, and opening the panel skips what only scans need. The first scan moves `store.json` in and keeps it as `store.json.migrated` (#32).
- Sharing pastes the image into the post for you: the composer opens with the text, and once the page is up the image goes in. On macOS this needs Herdr in Accessibility; without it, the toast says to paste it. Shipped and Spend share through one module (#32).

### Fixed

- Spend no longer docks a second panel at the window's right edge when it is installed (`"place": "none"`) (#32).

## [1.4.0] - 2026-11-03

### Added

- Shipped: Share to X, LinkedIn or Bluesky, or save the image. It makes a PNG of the global numbers only: the totals, the streak with a year of contributions, the records and when you ship. No repository or machine names. It copies the image to paste into the post, and opens the composer with the words filled in, because these networks take only text from a link (#31).

## [1.3.1] - 2026-11-03

### Changed

- Kanso looks for its own releases when Herdr starts and every 5 minutes, instead of every 6 hours, so a release shows within minutes. `kanso-chrome.check` looks right away and says whether you are up to date (#30).

## [1.3.0] - 2026-11-03

### Added

- Shipped (#29): a side panel of vanity metrics for what you delivered, drawn like Spend. It covers every repository and organization, by day, week, month or year, and shows:
  - the lines you added and removed, compared with the period before;
  - contributions (private ones included), pull requests merged, commits, reviews and repositories;
  - your totals since you joined GitHub;
  - your streak, with a heat map that fills the panel, up to a year;
  - your records (best day, best week, best month, longest streak, most commits in a week), with a toast when you set one;
  - when in the day you ship, and from which machine;
  - a breakdown by repository.

  Each machine reads its own git (every branch, every identity you commit with) into a local SQLite store of statistics only (repository, hash, time, lines, machine), and your machines share it through a private gist. GitHub's weekly contributor sums cover what no machine has cloned. A repository's week counts the larger of the two, and each refresh reads only what changed.

## [1.2.0] - 2026-11-03

### Added

- PR panel: the list's new Closed tab shows the repository's 30 most recently merged or closed pull requests. Like the open ones, they are grouped as this branch, yours, and your colleagues'. A finished pull request shows only when you pick it (#28).

### Fixed

- PR panel: a branch's merged or closed pull request no longer opens as the branch's own. The newest open one stands in, or the panel offers to create one (#28).

## [1.1.0] - 2026-11-03

### Added

- Kanso updates itself, apart from Herdr. When there is a newer release, an "Update Kanso to X" row appears above Settings, with one toast per version. Installing it checks every mod first, keeps the keys you changed, and keeps your previous layout as `layouts/kanso.json.old-<time>` (#26).
- `kanso.panels` in `shared.json`: other mods can add their own side panels to the tab bar (#25, by Iván Campaña).

### Fixed

- Specs and Insights show in the tab bar only when their mods are really installed (#24, by Iván Campaña).

## [1.0.0] - 2026-11-03

The first release. It holds everything from the first commit (31 October 2026) to the v1.0.0 tag.

### Added

- Kanso: a quiet Herdr layout with side panels that open on demand (Files, Changes), light and dark themes (`kanso-day`, `kanso`), and a recipe to rebuild it (5db1c86).
- An endless horizontal strip of panes with a minimap, keyboard navigation, and a view that glides to the focused pane (b245258, 77215ff, c4b12fd, 437c17a).
- Choose how many panes fit in the view, from 1 to 8, and resize them on the dividers (6c9fe03).
- A grip that moves a pane before or after another (736918f).
- A terminal menu that knows about the strip (2eccd5f).
- Open with: open a pane's folder in a code editor (#1).
- PR panel: the branch's pull request, managed from Kanso (#2).
- Focus memory, pinned panes, and a sidebar that lists and reorders every session (#3).
- Drop a pane to stack it. Stacked panes are linked in the sidebar, and a preview shows where a held pane will land (#6).
- Preview a file in the side panel from Open with, without an editor (#9).
- Order the sidebar's sessions: pinned first, then by last update, attention, kind, screen order, or your own order (#10).
- PR panel: lists every open pull request in the repository, with a quiet state outside a repository (#12).
- PR panel: one pull request at a time, with the open ones in a dropdown (#16).
- Strip: a swipe over an edge tab slides the view too (#17).
- PR panel: the description and a copy-link button (#21).
- Strip: the selected pane has a fine accent border (#22).

### Changed

- Side panels share the work area's background, and a panel that closes itself unmounts (0ee86f2).
- A quieter minimap and simpler canvas keys (1aa9a72, 9516587).
- Split down stacks the new pane in its column. There are no vertical moves (aecfaa6).
- Whole panes only: tabs at the edges replace the peeks of the continuous canvas (8d837d5, #4).
- An edge rail, resizing on Herdr's own dividers, and gutters instead of lines (#5).
- Kanso leans on the SDK: one panel mod, the header inside the strip, and fewer redraws (#7).
- A README about what Kanso does for you, tests grouped by feature, and a reusable benchmark (#14).
- New screenshots and previews that lead with the strip, the PR handoff, and Open with (cb6540c, 4e16fba, #15, #23).
- README: install optional mods while another layout is shown (#20).

### Fixed

- Drags survive peeks and fillers, and the resize grip is visible (5585ee2).
- The edge rail and dragging in the sidebar (#8).
- Layout writes no longer drop each other, and work that still ran hot was cut (#11).
- Layout writers never save another layout's tree into `kanso.json` (#18, by Iván Campaña).
- The side panel resizes again (#21).
