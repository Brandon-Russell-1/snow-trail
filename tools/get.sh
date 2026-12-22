#!/bin/bash
# usage: tools/get.sh <name> <url> <batch args for tools/batch.mjs...>
name=$1; url=$2; shift 2
curl -sL -o ".superpowers/batches/$name.mp3" "$url" || exit 1
ids=$(node tools/batch.mjs "$@" | sed -n '/---IDS---/{n;p}')
node tools/split.mjs ".superpowers/batches/$name.mp3" "$ids" 0.1 -38
