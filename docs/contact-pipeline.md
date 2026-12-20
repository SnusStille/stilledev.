# Contact and client projects

The owner works in Admin → Messages. The public inquiry button follows the existing launch gate. The small Bug control in the project form gives local guidance without storing preferences. The optional BudAI step receives the question only. Returning to the draft copies the visitor's question for review. Sending the private form is a separate action.

## Data flow

Apply supabase/studio-briefs.sql first on a new database, then supabase/migrations/20261220160500_contact_pipeline.sql once. The existing production project already has both. The contact handler stores a private inquiry in stille_leads before notifying the owner via Resend. The UUID prevents double submission and the database limits repeat inquiries per email in addition to the handler's IP window. An unconfirmed notification stays visible to the owner. Submitted service briefs get their own lead via a trigger, using the summary and service only. Earlier briefs stay in the original inbox. No historical chats are imported.

Owner writes require a signed session and matching origin. The owner chooses a response or quote, confirms the recipient and supplies scope, validity and tax treatment for each price. The provider receives only the stored recipient. A pending email in stille_outbox can be retried with the same idempotency key within 23 hours. Check the provider before retrying outside that window. Accepted means the mail service accepted the request. It does not confirm delivery to the mailbox.

Conversion records an existing or new customer by normalized email and creates one project per lead. Customer records are internal. No login, automatic invoice, charge or invitation is created. Customers & projects continues to show projects when a time-limited source brief expires. Deleting the source brief also removes its linked lead and email history. Review correspondence and retained project records under the privacy policy. Closing an inquiry is not erasure.

## Checks and rollback

Run node scripts/test-contact-delivery.mjs and node scripts/test-contact-pipeline.mjs for isolated handler checks. Run scripts/verify-contact.sql in a single transaction on the intended Supabase project. All synthetic writes roll back. The migration requires existing server credentials and no additional public keys.

For an application rollback restore Vercel deployment dpl_Bxh7mhey2C9AC88LEW8Gvek7sYcX and revert the feature commit in Git. Preserve captured leads and customer records. If the trigger must be suspended, disable only stille_request_lead on public.stille_requests and reconcile later submissions before re-enabling it.
