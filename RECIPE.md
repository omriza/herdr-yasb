# yasb (Yet Another SideBar)

A sidebar for Herdr: each space is a panel with its agents under it, with folders, machines and drag to reorder from Space Folders. It runs in its own layout, `yasb`, a clone of Herdr's `main` with this mod in place of the spaces list.

## Installing it (for the agent doing it)

Follow "Layouts and mods other people made" in `~/.config/herdr-app/AGENTS.md`, with these specifics:

1. Run `./install.sh` from a clone of the repo. It checks a staged copy with `herdr-app check`, copies `mods/yasb` to `~/.config/herdr-app/mods/yasb` and `layouts/yasb.json` to `~/.config/herdr-app/layouts/` (unless one is there). Don't copy the folder by hand straight into `mods/`: a mod that fails to load there can crash Herdr at launch.
2. Merge the `layout:yasb` section of `keys.json` into `~/.config/herdr-app/keys.json`; keep the person's own keys where they differ.
3. Run `herdr-app do layout.switch --name yasb`, then `herdr-app status` and check `errors` is empty.

## Updating it (for the agent doing it)

The sidebar offers *Update the yasb mod from github.com/omriza/herdr-yasb to its latest release* when a newer release is out. To do it:

1. Find the installed copy: `~/.config/herdr-app/mods/yasb`. Its `mod.json` `"version"` is the one installed. If it is a symlink, it's a development install: `git pull` in the checkout and stop.
2. Take the latest release's tag from `https://github.com/omriza/herdr-yasb/releases/latest` and read its notes.
3. Check out that tag in a clone of the repo and run `./install.sh`. It replaces the installed copy and keeps the old one in `~/.config/herdr-app/mod-backups`. Don't add the mod again under a new name.
4. Merge `keys.json` again or replace `layouts/yasb.json` only if the release notes say they changed.
5. Run `herdr-app status` and check `errors` is empty.

## Built from

- `mod.json`: `"place": "none"` (the layout places it) and `"version"`.
- `main.js`: the view. `model.js`: pure functions `node --test` runs (agent tree, summaries, folding, subagents, seen state, version compare). `pr.js`: open PRs of each branch through `gh`. `settings.js`: settings in the mod's `localStorage`. `update.js`: the daily release check and the update dialog.
- `update.js`'s `VERSION` matches `mod.json` and `package.json` (a test checks).
- Icons in `icons/` from Lucide (ISC).

## Watch out

- Keep imports acyclic and never re-export (`export {`, `export *`, `export … from`): Herdr's QuickJS can crash on them. `scripts/check-imports.mjs` checks, and `install.sh` runs it.
