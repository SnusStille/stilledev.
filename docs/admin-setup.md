# Admin — what it needs, and why sign-in kept failing

## The three things that were wrong

None of them was the password. In order of how much they hid.

**1. The deploy sent every `/api/` call to the landing page.**

`vercel.json` used the legacy `routes` array. Its last entry was a catch-all to
`/index.html`, and `routes` does not resolve serverless functions when
`outputDirectory` is set. So `/api/auth/session` and `/api/admin/login` returned
a full HTML page. The panel asked where it stood, received a document, and said
"Could not reach the server" — true, and useless.

Fixed by moving to `rewrites`, whose catch-all excludes `api/`. A build test
(`scripts/test-routing.mjs`) now fails if any rewrite can match an API path.

**2. The handlers read the request as the old Node object.**

Two habits:

```js
request.headers.cookie       // undefined on a Web Request
request.on("data", …)        // no such method on a Request
```

Neither throws. The first made a valid session cookie look absent, so signing in
succeeded and every request afterwards said "unauthorized". The second made the
400 that showed up as "Wrong access key" for a correct key.

Fixed with `lib/request.mjs` and `lib/body.mjs`, which read both shapes.
`scripts/test-api-runtime.mjs` walks every handler and fails the build on either
habit, then runs a real sign-in end to end.

**3. `/admin` answered with the teaser unless you already had a session.**

The form that creates a session is on `/admin`. So nobody could ever log in.
The shell is public now; everything behind it still comes from `/api/admin/*`,
which checks the owner session on every call.

## Do I need to run SQL again?

**Probably not.** `supabase/schema.sql` is idempotent — `create table if not
exists`, `create index if not exists`, `drop policy if exists` then recreate. It
contains no `drop table`, no `truncate`, and no `delete` outside a comment.
Running it again changes nothing and destroys nothing.

You need to run it only if:

- the Supabase project is new, or
- you have never run it on this project, or
- `dev_access`, `release_signups` or `admin_events` are missing from the Table
  Editor.

Run it at **Supabase → SQL Editor → New query → Run**. Then confirm RLS reads
"on" for all three tables in the Table Editor.

If you have run it before, check that these three tables exist. If they do,
nothing else is needed.

## Environment variables, on Production

| Key | Purpose |
| --- | --- |
| `STILLEDEV_SESSION_SECRET` | Signs the session cookie. At least 32 chars. Changing it signs everyone out. |
| `STILLEDEV_DEV_PASSWORD_HASH` | The access key, hashed. Never the key itself. |
| `STILLEDEV_PRELAUNCH_MODE` | `auto` compares the clock; `locked` pins the gate shut regardless of date. |
| `SUPABASE_URL` | Needed by `/api/admin/data` to list devmode grants and signups. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only. Never in the browser. |

Sign-in itself needs only the first two. The panel's **data** needs Supabase —
without it the panel opens and the tables say they could not load.

### Setting a new access key

```sh
node --input-type=module -e "
  process.env.STILLEDEV_SESSION_SECRET = 'anything-32-chars-or-more-here';
  const m = await import('./lib/session.mjs');
  console.log(await m.hashPassword('your-new-key'));
"
```

Paste the output as `STILLEDEV_DEV_PASSWORD_HASH` in Vercel, Production **and**
Preview, then redeploy. The key itself is never stored.

## Checking it works

`/admin` shows a status lamp in the header:

- **amber, "locked"** — no session; the form is waiting
- **teal, "owner"** — signed in
- **amber, "error"** — signed in, but the data call failed

The error line under the field names the actual failure rather than a generic
one. If it mentions routing, the deploy is serving `/api/*` from the site; if it
mentions configuration, an environment variable is missing.

## Om något ser trasigt ut men inget du ändrar hjälper

Kontrollera först om deployen **byggdes över huvudtaget**. Vercels Hobby-plan
tillåter **12 serverless functions per deploy**. Projektet använder 8. Går man
över 12 blir deployen `Build Failed` — men sajten fortsätter svara, eftersom
produktion då serverar den *föregående* deployen. Från utsidan ser det ut som
att din ändring inte gjorde något alls.

Det hände här: diagnostik-endpoints lades till för att felsöka panelen, antalet
passerade 12, och varje efterföljande mätning gällde gammal kod.

`scripts/test-function-count.mjs` fäller bygget vid 10 funktioner, så det kan
inte hända tyst igen. Den körs som en del av `scripts/build-site.sh`.

## Så verifierar du att produktionen mår bra

```sh
node scripts/smoke.mjs https://www.stilledev.se
```

Frågar de riktiga endpoints som panelen använder och skriver
`docs/smoke-report.txt`. Workflowen `.github/workflows/smoke.yml` kör den efter
varje produktionsdeploy och committar svaret, så du kan läsa senaste status
direkt i repot utan att öppna Vercel.

En frisk körning ser ut så här:

```
  ok    /admin answers 200
  ok    /api/auth/session answers 200
  ok    /api/auth/session answers JSON, not the site
  ok    an anonymous visitor is not authenticated
  ok    /api/release answers 200
  ok    a wrong key is refused with 401
```

## Checklista när Supabase-värdena är ifyllda

Två variabler, i Vercel → Settings → Environment Variables:

| Variabel | Var | Format |
| --- | --- | --- |
| `SUPABASE_URL` | Settings → API → Project URL | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Settings → API Keys → **Secret keys** | `sb_secret_…` eller legacy `eyJ…` |

Ta **Secret key**, inte Publishable. En `sb_publishable_…` nekas med 401, och
`anon`-nyckeln kan inte läsa tabellerna när RLS är på.

Sedan: **Settings → Environment Variables → Deployments**, eller kör
`gh workflow run smoke.yml` i stället för att wippa produktion i onödan.

Kvitto på att det fungerar: logga in på `/admin`. Panelens tabeller listar
signups, devmode-grants och aktivitetsloggen. Står det `supabase_not_configured`
läses variablerna inte alls — då är de satta på fel miljö, eller så har deployen
inte körts om efter att de lades till.

Mellanslag och radbrytningar i värdena städas automatiskt (`lib/supabase.mjs`
och `middleware.js`), eftersom det annars är den vanligaste orsaken till att
"det ser ifyllt ut men fungerar inte". `scripts/test-supabase-env.mjs` håller
det på plats.
