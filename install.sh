#!/bin/sh
# Installs the yasb mod and its layout. Checks a staged copy first (a mod that fails to
# load can crash Herdr at launch), and moves any previous copy to mod-backups.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
target="$app/mods/yasb"

command -v node >/dev/null && node "$here/scripts/check-imports.mjs" "$here/mods/yasb"
stage=$(mktemp -d)/yasb
mkdir -p "$stage" && cp -R "$here"/mods/yasb/*.js "$here"/mods/yasb/mod.json "$here"/mods/yasb/icons "$stage"/
command -v herdr-app >/dev/null && herdr-app check "$stage"

if [ -e "$target" ] || [ -L "$target" ]; then
  if [ ! -L "$target" ] && diff -rq -x jsconfig.json -x gpui-kit.d.ts -x .DS_Store -x test "$stage" "$target" >/dev/null 2>&1; then
    echo "already installed: $target"; exit 0
  fi
  backup="$app/mod-backups/yasb-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$app/mod-backups" && mv "$target" "$backup"
  echo "previous copy moved to $backup"
fi
mkdir -p "$app/mods" && mv "$stage" "$target"
[ -e "$app/layouts/yasb.json" ] || { mkdir -p "$app/layouts" && cp "$here/layouts/yasb.json" "$app/layouts/"; }
echo "installed: $target (switch to it with: herdr-app do layout.switch --name yasb)"
