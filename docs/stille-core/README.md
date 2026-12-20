# Stille Core and Bug

The production base is 9052f47. The public opening remains 15 January 2027 at midnight in Stockholm, or 14 January at 23.00 UTC. The calendar uses this same instant. Publishing the software leaves the launch gate in place.

## Changes and evidence

- The Contact scene in index.html uses assets/js/stilledev-core.js. Seven rigid sections of the prelit brand relief animate once on entry or renewed scrolling. The layer uses a bounded 2D canvas at up to 1.5 DPR and 768 px. It rests on the original still, stops offscreen and uses a simpler SVG on constrained devices, on canvas failure or after sustained slow rendering. It needs no additional WebGL context.
- assets/js/stilledev-bug.js and stilledev-bug.css use 32 poses rendered from the film character. Bug can land, sleep, point to a relevant control and travel between pages. Shift+B toggles visibility. A small screen with no unobstructed space can temporarily hide the character. The privacy and cookie documents describe tab storage.
- The shared music player uses the original recording Neon Ferry. Music follows the visitor's sound choice. Try changing the BudAI sculpture finish, starting an editable service brief and downloading the launch event.
- ecosystem/client and oliver-portfolio simplify navigation and distinguish the BudAI experience from project services. Legacy work and stored conversations are preserved. Admin views and data responses omit older chat text. HostHuset appears in the hosting context.
- Browser checks used Chromium, local fixtures and emulated touch or reduced motion. They covered Bug on Home, Labs and BudAI, the BudAI menu with arrows, End and Escape, calendar download, audio playback, contact time comparison and the responsive Legal reader. The contact handler test intercepts the provider request and verifies addressing and failure handling. It sends no email. A physical phone, live inbox delivery and independent legal review remain unverified.

<img src="mascotlab390.jpg" width="30%" alt="Bug on the Labs board"> <img src="mascotbud390.jpg" width="30%" alt="BudAI on a phone"> <img src="project.jpg" width="30%" alt="Compact project navigation">

## Contact lab measurements

| View | Layer | Browser frames/s | p95 frame interval ms | rAF callback time ms | LCP ms | CLS | Interaction sample ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1280 × 820 | Globe | 23.53 | 116.7 | 661 | 3620 | 0 | 104 |
| 1280 × 820 | Core and Bug | 25.17 | 83.3 | 127 | 2572 | 0 | 96 |
| 390 × 844 | Globe | 21.94 | 149.9 | 888 | 792 | 0 | 160 |
| 390 × 844 | Core and Bug | 43.69 | 50.1 | 212 | 1656 | 0 | 168 |

Run python docs/stille-core/benchmark.py from the root with Playwright and Chromium. To repeat the baseline, run the same script by absolute path inside a clean checkout of 9052f47. Set CHROME_PATH if needed. The test serves Contact markup, styles and scripts from disk with no full home scene. It waits 800 ms then scrolls a synthetic page at 180 px/s for 3.3 s. Desktop DPR is 1 and touch DPR is 2. Values cover one pass in a two-vCPU software-rendered browser per layout, before the final slow-frame fallback and placement adjustment. Browser frames measure animation frame opportunities, not how often the canvas draws. The last column uses the longest observed Event Timing duration for the time picker and Escape. Field INP and p75 Core Web Vitals require real visitor data.

Callback work decreased on both screens. Desktop throughput improved only modestly. The mobile LCP sample increased by 864 ms and interaction time by 8 ms. Repeat on physical phones and track field data before drawing page-wide conclusions.

## Verification and rollback

Local production build, vue-tsc, JS syntax checks, repository scripts, the required Chromium Legal layout check and 13 ecosystem tests were run. No separate lint command is defined. The test assets include scripts/test-core.mjs and scripts/test-contact-delivery.mjs.

To restore the previous production version, select deployment `dpl_HZitYWpYY5jnq4ngXHqbwHRUtWcZ` in Vercel for stilledevnew and use Instant Rollback. Revert the corresponding feature commit on main with git revert, run the build again and push the revert to keep GitHub and Vercel aligned. No database migration or credential change is required.
