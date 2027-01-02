#!/bin/sh
# Full site build.
#
# Order matters: the site is assembled first, then the Legal Center is generated
# from docs/legal, then the generated pages are verified. A verification failure
# stops the build, so a broken Legal Center cannot be deployed.
#
# Environment:
#   VERCEL_ENV=production   every legal document must be published (build stops otherwise)
#   VERCEL_ENV=preview      drafts allowed, legal pages noindexed
#   (unset)                 local build, drafts allowed and badged
set -eu
cd "$(dirname "$0")/.."

npm ci --prefix oliver-portfolio --no-audit --no-fund
VITE_STILLE_ECOSYSTEM=development npm run --prefix oliver-portfolio build

rm -rf dist
mkdir -p dist
npm ci --prefix ecosystem --no-audit --no-fund
node ecosystem/build.mjs
cp -R assets dist/
# Keep the retired soundtrack out of the public distribution.
find dist/assets/music -type f -name '*.mp3' ! -name 'Travis Scott - THANK GOD (Official Audio).mp3' -delete
node scripts/forge-s.mjs
node --check dist/assets/js/app.1780406240914.js
node scripts/test-mark-motion.mjs
node scripts/test-studio-light.mjs
# The scene fetches its CMS data from /cdn at runtime, so the mirror ships with
# the site. See docs/legal/third-party-licenses.md §7 before changing this.
cp -R cdn dist/
node scripts/prepare-work-media.mjs
cp index.html oliver-stille.html favicon.ico qrious.min.js.map dist/
cp robots.txt sitemap.xml dist/
# The admin panel. Static HTML + one script; all of its authority is in api/.
mkdir -p dist/admin
cp -R admin/. dist/admin/
node scripts/build-conversation.mjs
node scripts/build-legal.mjs
mkdir -p dist/oliver-profile
cp -R oliver-portfolio/dist/. dist/oliver-profile/
node scripts/test-studio-cards.mjs

node scripts/check-legal.mjs
node scripts/test-legal-search.mjs
node scripts/test-legal-speech.mjs

# Public metadata, retired routes and deterministic brand assets.
node scripts/test-site-metadata.mjs

# Check the Core render budget, fallback and private contact delivery.
node scripts/test-core.mjs
node scripts/test-contact-delivery.mjs
node scripts/test-contact-pipeline.mjs
node scripts/test-weather.mjs
node scripts/test-labs-performance.mjs
node scripts/test-labs-lifecycle.mjs
node scripts/test-studio-film.mjs
node scripts/test-interaction-regressions.mjs
node scripts/test-studio-navigation.mjs
node scripts/test-studio-continuity.mjs

# Contact/footer removals, native-resolution scene labels and Labs typography.
node scripts/test-ui-refinements.mjs

# The pre-launch gate decides who receives the restricted bytes and how long a
# developer session lives. Both are pure functions with no browser in them, so
# they are checked on every build rather than trusted to be right.
node scripts/test-prelaunch-release.mjs
node scripts/test-prelaunch-auth.mjs
node scripts/test-prelaunch-gate.mjs

# The gate runs on the edge, where node:crypto does not exist. A build cannot
# see that, so the module graph is walked instead.
node scripts/test-prelaunch-edge.mjs

# The client layer's contract with its own stylesheet and with the DOM it
# assumes. A countdown that is built but never told to show is invisible and
# silent; no other check would notice.
node scripts/test-prelaunch-client.mjs

# Devmode, as behaviour rather than as a pattern match. The fault this covers
# was invisible to every other test in the suite: the source said the right
# things and the page still guarded itself against its own owner. This runs the
# real file against a stand-in browser and asks whether the page is still shut.
node scripts/test-devmode-behaviour.mjs

# The admin panel is owner-only, and Devmode is not owner access.
node scripts/test-admin.mjs

# The deploy's routing contract. This failed once and made the admin panel
# unreachable with "Could not reach the server": a catch-all rewrite answered
# every /api/ call with the landing page.
node scripts/test-routing.mjs

# The API's runtime contract: which request shape the handlers may assume.
# Two habits from the older Node request each broke sign-in silently — a
# property read that returns undefined, and a stream read that 400s.
node scripts/test-api-runtime.mjs

# Drive a real browser over the built pages. This is the only check that can
# see the rendered result: the grid, the columns, and whether the controls
# ended up inside the layout instead of beside it. It skips cleanly when no
# Chromium is available, so a machine without a browser still builds.
node scripts/test-legal-layout.mjs

# The Hobby plan allows twelve serverless functions per deployment. Over it the
# deployment is Build Failed and production keeps serving the previous one — so
# a change that breaks the limit looks exactly like a change that did nothing.
# This failed once and cost a day of measuring the wrong build.
node scripts/test-function-count.mjs
node scripts/test-release.mjs

# A value pasted into a dashboard often keeps a trailing newline, and a SUPABASE
# URL with one in it looks configured while every request goes to a host that
# does not exist. The trimming is code; this is the proof it is still there.
node scripts/test-supabase-env.mjs

# Two buttons in /admin called endpoints that did not exist: Sign out left the
# cookie in place and Devmode did nothing. Both are now served by one function
# under two extra names, which is only correct if the handler can tell which
# name it is answering.
# The same contract, exercised rather than described: the two additions to
# /api/admin/data run against a stand-in Supabase and are asked what they
# answered. A handler can contain the right strings and still return the wrong
# thing, which is how a 334-check suite once missed a page guarding itself.
# The visitor report, computed rather than described. Uniques and channels are
# the two numbers a dashboard is most likely to be quietly wrong about.
# The owner must be able to leave devmode. The panel switches a cookie the
# gate already reads; these checks prove the two halves still meet.
# The palette, wired end to end: every command it offers must reach something
# the page actually has.
node scripts/test-admin-palette.mjs

node scripts/test-view-as-visitor.mjs

node scripts/test-visits.mjs

# Does the gate actually hide anything? The site once shipped a flag that no
# stylesheet mentioned, and a comment that said it did.
node scripts/test-gate-visible.mjs

node --test ecosystem/tests/orders.test.mjs ecosystem/tests/playground.test.mjs
node scripts/test-admin-actions.mjs

node scripts/test-admin-routes.mjs
node scripts/test-studio.mjs

echo "Build complete: dist/ ($(du -sh dist | cut -f1))"
