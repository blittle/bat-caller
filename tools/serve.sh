#!/bin/sh
# Build the simulation, then serve the game at http://localhost:8010/
set -e
cd "$(dirname "$0")/.."
PATH="$HOME/.blood/bin:$PATH"
blood build batcaller --target wasm32-unknown-unknown --emit cdylib -o web/bat.wasm
exec python3 -m http.server --bind 127.0.0.1 --directory web 8010
