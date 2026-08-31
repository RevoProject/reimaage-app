#!/usr/bin/env bash
set -euo pipefail

echo "=== ReImaage Build & Check ==="
echo ""

echo "1. Installing dependencies..."
pnpm install --frozen-lockfile 2>/dev/null || pnpm install

echo ""
echo "2. Building..."
pnpm build

echo ""
echo "3. Type checking..."
pnpm check

echo ""
echo "=== Build complete ==="
echo "Output: dist/"
echo "Deploy: vercel deploy --prebuilt"
