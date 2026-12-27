#!/usr/bin/env bash
# Optional cloud developer fallback when the official browser download isn't available.
# Retrieve a pinned packaged open-source Chromium binary through npm; no privileged install.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
mkdir -p .runtime/browser .runtime/chromium-tmp
npm install --prefix .runtime/browser @sparticuz/chromium@158.0.1 --no-audit --no-fund >&2
TMPDIR="$ROOT/.runtime/chromium-tmp" node --input-type=module -e 'import c from "./.runtime/browser/node_modules/@sparticuz/chromium/build/index.js";console.log(await c.executablePath());'
