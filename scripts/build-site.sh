#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

npm ci --prefix oliver-portfolio --no-audit --no-fund
npm run --prefix oliver-portfolio build

rm -rf dist
mkdir -p dist
cp -R assets cdn dist/
cp index.html contact-info.html oliver-stille.html qrious.min.js.map dist/
node scripts/build-conversation.mjs
node scripts/build-legal.mjs
mkdir -p dist/oliver-profile
cp -R oliver-portfolio/dist/. dist/oliver-profile/
