#!/bin/sh
# Build the game and publish the web folder to the gh-pages branch, which GitHub Pages serves.
# It publishes the files as they are now, so commit first.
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
none=$(git hash-object -w --stdin </dev/null)
git update-index --add --cacheinfo "100644,$none,.nojekyll"
tree=$(git write-tree)
old=$(git ls-remote origin refs/heads/gh-pages | cut -f1)
if [ -n "$old" ]; then git fetch -q origin gh-pages; fi
new=$(git commit-tree "$tree" ${old:+-p "$old"} -m "Publish $(git rev-parse --short HEAD)")
git push origin "$new:refs/heads/gh-pages"
