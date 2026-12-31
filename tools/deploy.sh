#!/bin/sh
# Build the game and publish the web folder to the gh-pages branch, which GitHub Pages serves.
# It publishes the files as they are now, so commit first.
# GitHub Pages lets a browser keep each file for ten minutes. So every version gets a folder of its own,
# v/<number>-<commit>, or a browser could mix old and new files. The last few stay, for pages already open.
set -e
cd "$(dirname "$0")/.."
PATH="$HOME/.blood/bin:$PATH"
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first." >&2; exit 1; }
blood build batcaller --target wasm32-unknown-unknown --emit cdylib -o web/bat.wasm

# A separate index, so the working copy and the current branch stay as they are.
GIT_INDEX_FILE=$(mktemp -u); export GIT_INDEX_FILE
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git read-tree --empty
git --work-tree=web add -A -f .
web=$(git write-tree)
name=$(git rev-list --count HEAD)-$(git rev-parse --short HEAD)
old=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
if [ -n "$old" ]; then git fetch -q origin gh-pages; fi

put() { git update-index --add --cacheinfo "100644,$1,$2"; }
git read-tree --empty
git read-tree --prefix="v/$name/" "$web"
if [ -n "$old" ]; then
  for was in $(git ls-tree --name-only "$old" v/ | sed 's|^v/||' | grep -vx "$name" | sort -rn | head -2); do
    git read-tree --prefix="v/$was/" "$old:v/$was"
  done
fi
# The top folder holds the page and what other sites link to. The page takes all else from its version.
for f in app.webmanifest icon.svg icon-180.png icon-192.png icon-512.png share.jpg shot-wide.jpg shot-tall.jpg; do put "$(git rev-parse "$web:$f")" "$f"; done
page=$(sed -e "s|^<meta charset=\"utf-8\">|&\n<base href=\"v/$name/\">|" -E -e 's#href="(app.webmanifest|icon[^"]*)"#href="../../\1"#' web/index.html)
case $page in *"<base href=\"v/$name/\">"*) ;; *) echo "The page has no place for its version." >&2; exit 1 ;; esac
put "$(printf '%s\n' "$page" | git hash-object -w --stdin)" index.html
# What the service worker keeps on the device: this version, and the files an installed app needs.
files=$( (git ls-tree -r --name-only "$web" | grep -vE '^(index.html|sw.js|app.webmanifest|icon.*|share.jpg|shot-.*)$' | sed "s|^|v/$name/|"; printf '%s\n' app.webmanifest icon.svg icon-192.png) | sed 's|.*|"&",|' | tr -d '\n')
put "$(sed -e "s|^const VERSION = .*|const VERSION = \"$name\";|" -e "s|^const FILES = .*|const FILES = [$files];|" web/sw.js | git hash-object -w --stdin)" sw.js
put "$(git hash-object -w --stdin </dev/null)" .nojekyll
tree=$(git write-tree)
if [ -n "$DRY" ]; then echo "$tree"; exit; fi # DRY=1 builds the site but does not publish it
new=$(git commit-tree "$tree" ${old:+-p "$old"} -m "Publish $(git rev-parse --short HEAD)")
git push origin "$new:refs/heads/gh-pages"
