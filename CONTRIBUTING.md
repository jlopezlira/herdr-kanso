# Contributing

## Checks

From a clone, with Node 22.15 or newer, Git, Bash and sqlite3:

- `npm test`
- `npm run sync:share -- --check`
- `npm run check:version`
- `npm run check:dupes`
- `npm run build:site -- --check`
- `npm run build:issue-forms -- --check`
- `herdr-app check <mod folder>`

`herdr-app check kanso/mods/kanso-guard` is one. `herdr-app check` passes for the `kanso-*` mods and `open-with`.

A site page is edited in `site/pages/`; `npm run build:site` writes it to `site/` with the shared head, nav and footer. The Bug and Work item issue forms are edited in `scripts/build-issue-forms.mjs`; `npm run build:issue-forms` writes them.

To regenerate the preview cards, run `python3 -m http.server 8765 --bind 127.0.0.1 --directory site` from the repository root. Capture `http://127.0.0.1:8765/gallery-card.html` headlessly at 1800×1200 for `kanso/preview.png` (Herdr gallery). Capture `http://127.0.0.1:8765/og-card.html` headlessly at 1280×640 for `site/og.png` (social preview).

`npm run check:dupes` fails on code repeated in `kanso/mods`, `scripts`, `site`, `tests` or `.github` that `kanso/dupes-baseline.json` does not list: one line from 80 characters of code, or lines in a row from 50. Make it one component, state or primitive instead. Copies made by `npm run sync:share`, the files `npm run build:site` and `npm run build:issue-forms` write, and `site/tokens.css` are skipped. The baseline lists today's repeats and can only shrink: after removing one, run `npm run check:dupes -- --write`. Before opening a pull request, `KANSO_BASE=origin/develop npm run check:dupes` must pass too: it fails when the baseline lists more than the base branch's. `-- --report <file>` writes every repeat with its places.

## Version

Pull requests target `develop`. Add entries for changes to what kansō installs under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md), using Breaking, Added, Changed, Deprecated, Removed, Fixed, Security or Upgrade. Use Upgrade for steps users must take before updating; like Fixed and Changed, it does not require a larger bump. Never edit a numbered section or `kanso/mods/kanso-chrome/version.json` in a pull request. What kansō installs is `kanso/mods`, `kanso/themes`, `kanso/layouts`, `kanso/keys.json` and `kanso/keys.windows.json`. Docs need no entry.

Until a release candidate is cut, version.json stays at the newest stable version. Once CI passes on all three platforms, a push to develop publishes a beta with the Unreleased entries as its notes. Its version is computed from the newest stable tag: Breaking or Removed means a major bump, Added or Deprecated means a minor bump, anything else a patch. Existing beta numbers continue upward. Once a release candidate of that version exists, the push publishes the next release candidate number instead, since Early ranks a candidate above every beta of its version; the change is measured against the newest prerelease of that version. The version never drops below the highest prerelease already published, so a corrected changelog continues that train instead of publishing a tag Early ranks lower. A run publishes nothing once a release was published from a newer commit of develop, so a late run never releases older code above newer. When develop's version file differs from the tag's version, which is always the case for a beta, the job creates a detached commit with only version.json set to the computed version, tags that commit and pushes only the tag; a release candidate whose version develop already carries is tagged on the develop commit itself. Develop keeps its version file, and the updater gets an archive whose version matches its tag.

Run the manual Release candidate workflow on `develop` to prepare the next version. It computes the same bump, moves Unreleased into a dated, numbered section, updates version.json, commits those files to develop and publishes `vX.Y.Z-rc.N`. Later candidates combine that numbered section with new Unreleased entries and recompute the bump from the newest stable tag. The number can go up until stable, but never down. A larger bump renames the section in place, updates version.json and starts rc.N at 1 for the new version; otherwise only N increases. Betas compute their version from the same combined entries. Merging develop into main releases the version in version.json.

`npm run check:version -- --branch develop` checks the develop rules, including that a pull request leaves version.json and numbered history alone. `npm run check:version` checks main's stable rules. Technical debt goes under Unreleased too and ships with the next release.

## Shared files

Herdr loads a mod's files from its own folder only, so a file used by more than one mod has one source and copies of it. Edit the source, then `npm run sync:share`. The sources are the `source` fields in `scripts/sync-share.mjs`. `npm run sync:share -- --check` fails when a copy differs.

## Runtime

A mod runs in Herdr's runtime, not in Node. That runtime is QuickJS, and a step that runs long is cut off. Node is a separate program a mod starts when it needs one: Spend and Memory name it in `runtime.json`, and Simulator starts `node` for the device stream.

## Try a build

Set `HERDR_APP_HOME` to a separate directory, so the try does not use your own Herdr home, then run `sh ./scripts/local-install.sh`. The script copies the layout, themes and mods there and switches Herdr to kansō. Merge the `layout:kanso` section of `kanso/keys.json` into that home's `keys.json`. On Windows, merge `kanso/keys.windows.json` instead, and on Linux `kanso/keys.linux.json`. `npm run build:linux-keys` writes the Linux file from `kanso/keys.json`.

## Pull requests

Use `type(scope): subject` for the PR title, with `type` one of `feat`, `fix`, `perf`, `test`, `ci`, `docs` or `chore`. Do not use `bug` as a type or put a version or issue number in the title. Branch names use `<type>/<slug>`.

CI does not run on pull requests unless one carries the `platform-check` label, and it is not where a change gets checked. With the label, CI runs the macOS, Windows and Linux checks and tests on the pull request's head when the label is added and on each later push, and publishes nothing. Before opening one, run `npm run pre-pr`: it runs every check CI runs, then `npm test`, and ends with one line per step. Paste those lines under Tests in the PR body, failures included. CI runs on pushes to develop and main only to gate the beta and stable releases; a check that fails there was skipped before the PR.

Kansō tracks users' GitHub issues, not tickets. When a user's issue prompted the change, put `Closes #N` under Why in the PR body and end the related CHANGELOG entry with `(#N)`. With no issue, omit both references.

[.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) keeps five sections: Why, What, Tests, Not verified and Version.
