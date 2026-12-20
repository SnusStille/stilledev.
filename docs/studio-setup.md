# Stilledev · Custom Websites and Quick Fixes

## Environment

The existing Stilledev Vercel project hosts the BudAI server handler at
`POST /api/conversation?studio=1`. It extends the existing BudAI integration
using Anthropic Messages with a constrained profile tool. It does not forward
requests to the separate budai-website chat site or create duplicate histories.
The normal Contact and private message modes retain their existing contract.

Set these server variables in Vercel Project Settings → Environment Variables.
Use separate test resources and recipients for Preview. Never use a VITE_ or public prefix.

| Variable | Value |
| --- | --- |
| SUPABASE_URL | HTTPS project URL for the same database as the admin panel |
| SUPABASE_SERVICE_ROLE_KEY | Server-only service role key for that project |
| STILLEDEV_SESSION_SECRET | Existing strong random signing secret of at least 32 characters |
| ANTHROPIC_API_KEY | Existing BudAI provider key with access to Messages |
| ANTHROPIC_MODEL | Model ID supporting forced tool use |
| RESEND_API_KEY | Resend key with sending permission |
| CONTACT_FROM_EMAIL | Verified sender on your Resend domain |
| STILLEDEV_PRELAUNCH_MODE | Keep existing auto or locked setting. Admin overrides take priority |
| STILLEDEV_RELEASE_AT | Optional. Defaults to 2027-01-15T00:00:00+01:00 |

Keep the existing owner credentials and never copy production credentials into an untrusted preview.
Redeploy after changing variables. Resend sends a link to info@stilledev.se. Change the
recipient in lib/studio.mjs to a test mailbox before using real mail on a test deployment.
No email is sent to customers. The receipt confirms storage, not inbox delivery.

## Database

1. Check that the selected Supabase project matches SUPABASE_URL and has the
   existing Stilledev tables site_config, dev_access and admin_events. On a
   fresh staging database install supabase/schema.sql, supabase/presence.sql
   and supabase/visits.sql first. Do not recreate the existing admin database.
2. As the database owner, open SQL Editor and run the complete
   [studio-briefs.sql](../supabase/studio-briefs.sql) in one operation. It enables
   pg_cron, installs three tables, grants, RLS, two RPCs and the hourly cleanup.
   The public schema must be accessible via the Supabase Data API. Do not
   grant any table or function privileges to anon or authenticated.
3. Verify with the following queries. Expect three rows with RLS true and both
   read privileges false, two RPCs with both execute privileges false and one active job.

```sql
select relname, relrowsecurity,
  has_table_privilege('anon',oid,'select') anon_read,
  has_table_privilege('authenticated',oid,'select') member_read
from pg_class where relnamespace='public'::regnamespace
  and relname in ('stille_requests','stille_threads','stille_quota');
select proname,has_function_privilege('anon',oid,'execute'),
  has_function_privilege('authenticated',oid,'execute')
from pg_proc where pronamespace='public'::regnamespace
  and proname in ('stille_submit','stille_slot');
select jobname,active,schedule from cron.job where jobname='stille-studio-expiry';
```

4. Use HTTPS and the same host throughout. Enter Devmode through /admin,
   visit /work/custom-websites or /oliver-stille/project/custom-websites and
   select Start with BudAI. Send fictional data, reload, refine, check the
   brief, enter test contact details and explicitly confirm. No payment or
   order is created. Check /admin#messages → Website requests, timestamps,
   exact line breaks, estimate, notification and deletion. An unsent email
   remains labelled Email pending with a manual retry. Check provider delivery
   events separately. Verify a fresh visitor cannot open the project before release.
5. Approve prices, VAT presentation, retention, privacy notices, processor
   agreements and transfer terms before opening to customers. The dedicated
   project notice supplements the general policy for the logged consultation.
   Drafts expire after 24 hours, requests after 180 days. Cron purges expired
   records hourly. Deleting the thread cascades to its request. Provider and
   backup retention must be managed separately.

## Quick Fixes

Project 02 uses the same release gate, inbox, retention period and network
limits as Custom Websites. Its direct link is `/oliver-stille/project/quick-fixes`.
The chat posts `service: "quick-fixes"` on each action. A separate HttpOnly
cookie and token digest let visitors work on both drafts independently.

The assistant records the issue, device or service, timing and budget. The
250 and 500 SEK choices are editable spending limits. They do not set prices.
The server stores `{"service":"quick-fixes","pricing":"manual"}` in the
existing JSON estimate column when the four answers are complete. Oliver
confirms the cost and timing after the visitor reviews the request and opts
in to sending it. No additional database migration is needed for Project 02.

For an offline walkthrough run `node scripts/preview.mjs 3000 --review`
and open `/oliver-profile/studio/quick-fixes.html`. The labelled demo keeps
scripted replies and form inputs in this tab. The production build excludes
the demo script.

## Custom Websites estimation and testing

Edit the versioned rules in lib/studio-pricing.mjs and redeploy. The local planner and the server use the same rules. Only the server calculates the estimate saved with the request. Each tuple is SEK low,
SEK high, minimum and maximum working days. Base is 14,000–23,000 SEK in
10–15 working days. CMS, commerce, accounts, integration and 3D add one
increment each. These are proposed planning assumptions. Estimates are
non-binding and require manual review. Previous submissions retain their snapshots.

Run `sh scripts/build-site.sh` for the whole site or `node scripts/test-studio.mjs`
for isolated API tests with fake provider, database and email responses.
The static preview server alone has no API or middleware. The API checks the
release, signed session and guest grant independently of the browser. Drafts
use a 256-bit HttpOnly same-site cookie and a server-side digest. Contact fields
stay separate from the model. The submission RPC locks the reviewed revision
and invalidates draft access. Session limits are 30 turns, 8 messages per minute,
60 per day and 4 submissions per hour per network address.
