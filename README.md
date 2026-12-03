# yasb

A sidebar for the [Herdr](https://herdr.dev) desktop app. Each space is a panel with its agents under it:

- `hc run` helpers nest under the agent that started them; finished ones fold into "N done".
- Settled tabs go on a folded shelf. Agents you've looked at show as idle.
- The space header shows the repo and branch when unusual, agent counts, last activity and the PRs of its branches (needs `gh`).
- Double-click or the chevron folds a space; quiet spaces fold on their own (gear in the header).
- Right-click an agent: peek, keep as tab, park, settle, mark read or unread, close.
- Folders, machines and drag to reorder come from [Space Folders](https://github.com/jankeesvw/herdr-space-folders); see `NOTICE`.

Claude Code subagents show under their session when `data/claude-status/<terminal>.json` holds the session's `transcript_path` (written by a Claude Code status line script; Herdr itself doesn't list them).

## Install

```sh
ln -s "$PWD/mods/yasb" ~/.config/herdr-app/mods/yasb
cp layouts/yasb.json ~/.config/herdr-app/layouts/
herdr-app do layout.switch --name yasb
```

Merge the `layout:yasb` section of `keys.json` into `~/.config/herdr-app/keys.json` for alt-up and alt-down between spaces. Herdr doesn't watch inside a symlinked mod, so run `npm run reload` after edits.

## Tests

`npm test`
