#!/bin/sh
# Installs mods/yasb into Herdr as a copy, never in place: a mod that fails to load
# can crash Herdr at every launch. Checks a staged copy first; keeps the old one.
set -eu
repo=$(cd "$(dirname "$0")/.." && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
stage=$(mktemp -d)/yasb
node "$repo/scripts/check-imports.mjs" "$repo/mods/yasb"
mkdir -p "$stage" && cp -R "$repo"/mods/yasb/*.js "$repo"/mods/yasb/mod.json "$repo"/mods/yasb/icons "$stage"/
herdr-app check "$stage"
backup="$home/mod-backups/yasb-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$home/mod-backups"
[ -e "$home/mods/yasb" ] || [ -L "$home/mods/yasb" ] && mv "$home/mods/yasb" "$backup"
mv "$stage" "$home/mods/yasb"
echo "installed; previous copy in $backup"
