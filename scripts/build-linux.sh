#!/usr/bin/env bash
# Builds the Linux files into dist/linux: launcher, instance and GTK shell.
set -euo pipefail

# shellcheck source=scripts/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

require go
require bun

STAGE="$DIST/linux"

rm -rf "$STAGE"
mkdir -p "$STAGE"
bash "$SCRIPTS_DIR/build-launcher.sh" "$STAGE/light-launcher"

step "build instance"
(cd "$ROOT" && go build -ldflags="-s -w" -o "$STAGE/light-launcher-instance" "$INSTANCE_PKG")

step "build GTK shell"
(cd "$ROOT/shell/gtk" && go build -ldflags="-s -w" -o "$STAGE/light-launcher-shell" .)

cp "$ROOT/LICENSE" "$ROOT/README.md" "$STAGE/"

ls -l "$STAGE"
