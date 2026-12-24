#!/usr/bin/env bash
# Tags HEAD with the version in package.json and publishes its changelog section.
set -euo pipefail
v="v$(node -p 'require("./package.json").version')"
[ -z "$(git status --porcelain)" ] || { echo "commit first"; exit 1; }
title=$(sed -n "s/^## \($v .*\)/\1/p" CHANGELOG.md)
[ -n "$title" ] || { echo "no changelog entry for $v"; exit 1; }
notes=$(awk -v v="## $v " 'index($0,v)==1{f=1;next} /^## /{f=0} f' CHANGELOG.md)
git tag -a "$v" -m "$title"
git push -q origin main "$v"
gh release create "$v" --title "$title" --notes "$notes" --latest
