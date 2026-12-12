Three fixes, in the owner's words.

## 1. Work is completely unclickable — like Labs

A tap on a project, a click on a project link, a keyboard Enter, a scripted `location` call, a project route that opens anyway: **nothing comes up**. No black screen, no text, no announcement — the tap is eaten, the route is closed, and the project never opens. All four blocking layers stay; they are just silent now. The only release-related thing on the page is the standing clock at the top.

Other locked links (footer and the rest) keep the black screen they had — only Work changed.

## 2. The standing clock matches the page

- **"Release date" on top, the date under it** — stacked, not side by side.
- **Same colour, vibe and texture as the rest of the site**: the champagne gold, the shimmer animation, the ✦ sparks, the halo and the hairline are gone. Plain site ink, site typography.

## 3. Enter Devmode actually reaches its branch (the real devmode bug)

The panel sends `{ action: "devmode" }` in the JSON body — and the action dispatcher can never see it: this path's own URL says `"session"`, any forwarded-path header says `"session"`, and the action cookie is only set around sign out. Every devmode POST therefore landed on the GET-only session branch, answered **405**, and the cookie that opens the site was never written. Devmode could not work; nothing was wrong with the browser.

- The session handler now reads the body once, at the top, and lets it name the action — every branch still runs its own auth checks, so a body can only name an action, never widen it.
- The same root cause applied to "View as visitor" when the platform header is absent; the panel now names that action in its body too.
- The visibility recheck no longer skips itself while a screen is up — a click screen left over from before Devmode was switched on used to swallow the one check that could open the site.

**Live tests execute the fault**: an anonymous devmode POST must reach `owner_only` (403, not 405), the owner's POST must write `stilledev_devmode=1`, a POST with no action must still be 405, and GET must still answer who is looking.

## Versions

`stilledev-prelaunch.js?v=27`, `stilledev-prelaunch.css?v=19`, `stilledev-admin.js?v=10`, report `2026-12-12g`.

## Verification

- `sh scripts/build-site.sh` → **EXIT=0, 526 checks, 0 FAIL**.
- `test-admin-routes` now runs the session handler itself (dispatch live, not by source regex).
- `test-prelaunch-client` pins: work taps silent, route denial silent, project link/scripted route silent, recheck not skipped while a screen is up.

## SQL still outstanding

No new database objects. From PR #25, still to run:

```sql
create table if not exists site_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table release_signups
  add column if not exists notified_at timestamptz;
```
