# yasb: Yet Another SideBar

**yasb** stands for **Y**et **A**nother **S**ide**B**ar, this one for the [Herdr](https://herdr.dev) desktop app.

![yasb](preview.png)

Each space sits flat on the sidebar with a stripe in its color and its agents under it; only the active space is shaded:

- `hc run` helpers nest under the agent that started them; finished ones fold into "N done".
- Settled tabs go on a folded shelf. Agents you've looked at show as idle.
- Every space header is three lines of the same height: name and last activity; repo and branch when unusual; how many agents need you, are working (and for how long), are done and are idle. Working agents show the line they last reported to Herdr.
- Double-click or the chevron folds a space; quiet spaces fold on their own (gear in the header).
- Hover an agent for a close button; right-click it: peek, keep as tab, park, settle, mark read or unread, close.
- Drop a tab dragged out of the tab bar on a space to move it there; its program keeps running. Herdr's own tab bar can't drag tabs out, so this needs one that can, such as `drag-tabs` from [herdr-tab-drag](https://github.com/ascendedent/herdr-tab-drag). Tabs split into several panes, and spaces on other machines, are refused.
- Folders, machines and drag to reorder come from [Space Folders](https://github.com/jankeesvw/herdr-space-folders); see `NOTICE`.

Claude Code subagents show under their session when `data/claude-status/<terminal>.json` holds the session's `transcript_path` (written by a Claude Code status line script; Herdr itself doesn't list them).

## Install

Needs the Herdr desktop app.

In Herdr, give your agent this:

> Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/omriza/herdr-yasb

It follows [`RECIPE.md`](RECIPE.md). Or by hand:

```sh
git clone https://github.com/omriza/herdr-yasb && cd herdr-yasb
./install.sh
herdr-app do layout.switch --name yasb
```

`install.sh` runs `herdr-app check` on a staged copy before it installs, since a mod that fails to load can crash Herdr at launch, and moves any previous copy to `~/.config/herdr-app/mod-backups`. It also copies the `yasb` layout. Merge the `layout:yasb` section of [`keys.json`](keys.json) into `~/.config/herdr-app/keys.json` for alt-up and alt-down between spaces.

When a newer release is out, the sidebar header says so and offers an update prompt for your agent. Turn the daily check off in the settings (gear).

## Tests

`npm test`
