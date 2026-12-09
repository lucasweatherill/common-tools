#!/bin/sh
# Run once per clone. Hooks are committed under .githooks so changes are reviewed.
set -e
chmod +x .githooks/* 2>/dev/null || true
git config core.hooksPath .githooks
echo "Hooks installed (core.hooksPath=.githooks)."
