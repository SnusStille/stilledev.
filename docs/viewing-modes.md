# Stilledev — the two viewing modes (handoff)

How the pre-launch gate works today, in the two states a browser can be in:
**what every regular visitor sees** and **what the owner sees in Devmode**.
Read this before changing anything around access, the gate, Labs, or the
release countdown.

Release date: **2027-01-01** (`/api/config`, `releaseAt`). Until it arrives,
the site is a pre-launch site. Access is decided **on the server first**,
then dressed by the client layer. Never the other way around: hiding
something only in CSS/JS is not access control.

---

## The decision order

1. **Server — root `middleware.js`.** Every request runs through it. It
   reads cookies, decides whether the path is restricted, and decides
   *which bytes* to serve (real page, teaser, or 404).
2. **Client — `assets/js/stilledev-prelaunch.js` + CSS.** Whoever got the
   teaser runs the layer: it sets `html[data-prelaunch-locked="true"]` on
   `<html>`, and that **one attribute is the entire visual gate**. Every
   gate rule in `assets/css/stilledev-gate.css` must be selector-gated on
   it (enforced by `scripts/test-gate-visible.mjs` — an ungated rule fails
   the build, because it would dim the released site forever).

### Cookies (names are load-bearing)

| Cookie | Meaning | Written by |
|---|---|---|
| `stilledev_dev` | Signed-in session (owner or guest dev), 30 days | `api/auth/login.mjs`, `api/admin/login.mjs` |
| `stilledev_devmode` | "This browser asked for Devmode", value exactly `"1"`, 30 days | **only** `POST /api/auth/session {action:"devmode"}` — i.e. the **Enter Devmode** button in `/admin`, or the same button now rendered on the gate screen itself |
| `stilledev_preview` | Owner asked to browse *as the public* — narrows access, never widens | `api/auth/session.mjs` (`preview` action); cleared when Devmode turns on |

Cookies are set with `Domain=.stilledev.se`, `HttpOnly`, `Secure`,
`SameSite=Lax` (`lib/session.mjs: cookieOptionsFor`).

**Two factors for the owner:** a valid `stilledev_dev` session *and*
`stilledev_devmode=1`. The session alone deliberately opens nothing
(`middleware.js`: `if (session.role === "owner") return request.cookies.get(COOKIE.devmode) === "1";`).

---

## Mode A — every regular visitor (the default)

**Who:** anyone without Devmode — including the owner in a browser that has
not pressed Enter Devmode. There is no third state: no session, forged
cookies, a session without the Devmode cookie, and Preview all read as
"visitor".

### What they see on the landing page (`/`)

- The full 3D scene and the normal page: hero statement, the **Labs section**
  ("Under development."), Contact / Ask BudAI, cookie settings, footer.
- **The release block**, top of the page: `Release date` label, `01-01-27`,
  a live ticking countdown (d/h/m/s), and **Notify me** → opens the Contact
  dialog only. Position: `top: 64px` desktop; `top: 88px` on phones
  (≤700px, where the block is also set smaller — it must not hang over the
  Work section). It fades out after a little scroll (48 px desktop, 20 px
  phone) and comes back at the top.
- Nothing restricted is served: fetch any path in `RESTRICTED_PREFIXES`
  (`/oliver-stille`, `/oliver-profile`, `/work`, `/chunks/`, model/sound/
  video/texture assets, …) and the answer is **the teaser page itself**
  (the landing markup), or a plain **404 for restricted assets** — never an
  error page that confirms the path exists.

### What happens when they interact

- **Click a restricted link (Labs → `/oliver-stille`, project links, …):**
  the click never navigates. The **black reveal moment** plays — the same
  moment as entering a project on the live site: three lines
  > "This website is in development mode."
  > "The release is set to 01-01-27."
  > "Please try again in N days."
  > "Click anywhere to close."

  and the URL is sent home behind the screen (`history.replaceState`), so
  closing it leaves the visitor on the landing, never on a restricted
  address.
- **Tap a project in the Work section of the scene:** the tap is eaten; the
  project **never opens**. The only answer is one small line: which project
  it is, numbered in the scene's order, and when it opens.
- **Footer / other locked controls:** black `#000`, ~350 ms — a beat, not a
  page.
- **Old `/labs` address:** 308 → `/?labs=development`, which opens the small
  "Labs / Under development." dialog on the landing. The real Labs page is
  `/oliver-stille`.
- Restricted links have no pointer cursor and do nothing on hover beyond the
  stylesheet's dimming — the gate is visible in the affordance itself.

### Owner signed in, Devmode cookie missing

Same visitor view (that is the point — the default state of the owner's own
browser is the public view). Difference: the gate screen they meet carries
an **Enter Devmode** button, and the screen is offered once per
tab-session on load. One click sets `stilledev_devmode=1` and reloads into
the page they wanted. A visitor never sees this: the branch requires an
owner session (`state.ownerNoDev`).

---

## Mode B — Devmode (the whole site, unrestricted)

**Who:** a browser holding **both** `stilledev_dev` (owner session) and
`stilledev_devmode=1`. Also: a **guest developer** token (role `dev`) —
for them the session *is* the grant, no panel exists to press.

**How the owner gets it:** `/admin` → **Enter Devmode** (POST
`{action:"devmode", devmode:true}` → `Set-Cookie: stilledev_devmode=1`,
and `stilledev_preview` is cleared in the same response), or the Enter
Devmode button on the gate screen. Leaving: **Leave Devmode** / logout
clears the cookie.

### Server

- Restricted paths now **pass**: `/oliver-stille` and the project routes
  serve the real Labs site (`oliver-portfolio` build →
  `/oliver-profile/index.html`), including its assets, the three project
  routes (`/oliver-stille/project/{stilledev,budai,stillemaklarna}`) and
  the `/basic` no-WebGL2 fallback. `/admin` serves the panel to the owner
  either way.

### Client

`apply()` early-returns for a developer — the layer **stands down**:

- `data-prelaunch-locked` is removed from `<html>` → every gate rule stops
  matching; pointer, links, conversation, everything is live.
- **No release countdown block, no reveal screens, no click guards** —
  `state.active = false`, guards are never installed, `startCountdown()`
  never runs.
- A small **"Devmode" chip** appears (bottom-left, links to `/admin`,
  title "Open the panel"). It is the only visual difference — proof the
  cookie works, one click back to the panel.
- Everything is clickable and opens: Labs shows the full portfolio (the
  3D avatar, the projects), project links behave normally.
- If Devmode arrives while a page is open (visibility recheck), the gate
  tears down and the screen says: **"Devmode activated. / You can enter
  everything."**

**Preview** is the deliberate opposite: the owner browsing as the public
gets Mode A *including* no restricted bytes server-side.

---

## Files that govern all of this

| File | Role |
|---|---|
| `middleware.js` (repo root) | Server gate: session/devmode/preview reading, restricted paths, teaser/404 answers |
| `assets/js/stilledev-prelaunch.js` | Client layer: `apply()`, guards, reveal screens, countdown, dev badge, Enter Devmode button |
| `assets/css/stilledev-prelaunch.css` | Countdown block, reveal screens, dev badge, phone rules |
| `assets/css/stilledev-gate.css` | Hiding rules — **every rule must be gated on `html[data-prelaunch-locked="true"]`** |
| `api/auth/session.mjs` | GET session state; POST `devmode` / `preview` / `logout` |
| `lib/session.mjs`, `lib/release.mjs` | Cookie/session utilities, cookie names, release config (`effectiveRelease`) |
| `admin/index.html` + `assets/js/stilledev-admin.js` | The panel: Enter/Leave Devmode, status |
| `oliver-portfolio/` | The Labs site served in Devmode |
| `scripts/test-prelaunch-gate.mjs` | Server matrix: who gets page/teaser/404 |
| `scripts/test-prelaunch-client.mjs` | Pins for the client behaviours above |
| `scripts/test-gate-visible.mjs` | Gate CSS must be attribute-gated; must not hide contact/cookie |
| `scripts/test-admin.mjs`, `scripts/test-legal-guards.mjs` | Panel behaviour; footer/legal invariants |

## Rules while working on this

1. **Build gate:** `sh scripts/build-site.sh` must exit 0 (551+ tests)
   before any merge. Update the test pins when behaviour changes
   intentionally — a pin failing means you changed the contract.
2. **Bump asset versions** in `index.html` (and `admin/`,
   `oliver-portfolio/index.html`, `oliver-stille.html`) when you edit a
   referenced CSS/JS — currently prelaunch **css v25 / js v33**. Stale
   `?v=` pins have shipped old gates before.
3. **Never write the release time through `releaseInfo`** — the UTC fix
   lives in `effectiveRelease`. Don't touch `lut.png`. No blanket
   `#Stage`/`4px` rules (they black-screen the scene).
4. The restricted list is **server-side**: a new private path must be
   added to `RESTRICTED_PREFIXES` in `middleware.js`, not merely hidden in
   the client.
5. Access state is three-way and must stay three-way: **visitor /
   owner-without-devmode / developer** (plus guest-dev and preview). When
   you touch `apply()` or the middleware, keep the matrix in
   `test-prelaunch-gate.mjs` green — it is the written form of the owner's
   rule: *Devmode only, otherwise the teaser, and denial is the black
   screen.*
