# Cookie Policy

This policy describes the cookies and browser storage technologies the Stilledev website uses, why they exist and how you control them. It reflects the site as it is built today.

<!-- id: what-are-cookies -->
## 1. What cookies and browser storage are

A cookie is a small text file a website asks the browser to store. Browser storage — localStorage and sessionStorage — works in a similar way but is not sent to the server with every request. Related technologies include pixels and scripts that read or write these stores.

Some of these are strictly necessary to deliver a service you asked for. Others are used for statistics, preferences or marketing. The rules differ: strictly necessary storage may be used without consent, most other storage may not.

<!-- id: summary -->
## 2. What this site uses, in short

Stilledev uses session cookies for the BudAI workspace, project briefs and restricted access. Public reading pages work without signing in. We do not use advertising pixels or third-party tracking scripts.

Your browser also stores sound settings and, if you request a comparison, a reference measurement for Scan. Section 4 describes these choices.

The sound preference is optional. The settings panel controls this choice. You can clear a scan reference directly in Scan.

<!-- id: legal-basis -->
## 3. Legal basis

Storage of information in, and access to information from, your terminal equipment is regulated in Sweden by chapter 9, section 28 of the Electronic Communications Act (2022:482). The Swedish Post and Telecom Authority (PTS) supervises those rules.

Storage that is strictly necessary to provide a service you have expressly requested is exempt from the consent requirement. Storage used to remember a user's own preference for how a service should behave falls within that exemption when the preference is set by the user and is not used for anything else.

We process session identifiers, user settings and technical request data under the GDPR on the bases described in the Privacy Policy. The Swedish Authority for Privacy Protection (IMY) supervises that processing.

<!-- id: storage -->
## 4. Storage the site writes

| Storage | Type | Name | Purpose | Set when | Lifetime |
| --- | --- | --- | --- | --- | --- |
| Preference | localStorage | `stilledev.preferences` | Remembers that you asked us to remember your sound setting and whether it is muted | Only after you choose "Accept cookies" in the cookie settings | 180 days, then deleted automatically |
| Session state | sessionStorage | `stilledev.session-muted` | Keeps the sound muted while you browse the site in the same tab | When you mute the sound | Until the tab is closed |
| Session state | sessionStorage | `stilledev.music-position:*` | Lets background music resume where it stopped within the session | During playback | Until the tab is closed |
| Session state | sessionStorage | `stilledev.music-handoff` | Carries music state from one page to the next | When you navigate | Until the tab is closed |
| Session state | sessionStorage | `stilledev.bug.*` | Remembers Bug’s visibility and quiet mode. With optional storage enabled, also remembers the last landing side and joke. | When you interact with Bug or allow storage | Until the tab is closed |
| Required | Cookie | `__Host-eco_sid` | Opens your workspace and keeps conversations separate | When you open BudAI | Up to 24 hours |
| Required | Cookie | `__Host-stille-brief` and `__Host-stille-fix` | Resume a Custom Development or Quick Fixes draft | When a draft starts | Up to 24 hours |
| Requested feature | sessionStorage | `stilledev-scan-reference` | Keeps the page address, check names, timings and size for comparison | When you save a scan | Until you remove it or close the tab |

Restricted access also uses temporary authentication, preview and development-mode cookies for authorised users. The server verifies access. Rejecting a sound preference does not sign you out.

Session identifiers can be personal data. We use them to deliver the service you ask for. Avoid personal information in URLs you submit to Scan.

<!-- id: no-cookies -->
## 5. What is deliberately not used

To be precise about what the site does not do today:

- no analytics or statistics service;
- no advertising or remarketing tags;
- no social media pixels or embedded players;
- no A/B testing service;
- no session recording or heatmaps;
- no fonts loaded from a third-party font service — the typeface is served from this domain.

If any of these is added later, this policy is updated and, where consent is required, the change is not switched on until consent is collected.

<!-- id: third-party -->
## 6. Third-party requests

The site itself does not load third-party scripts. When you use the private message form or BudAI, your browser sends a request to our own endpoint, and our server communicates with our email and AI providers. Those server-to-server calls do not involve cookies in your browser.

If you follow a link to an external site — a social profile, a portfolio project or a client site — that site may set cookies under its own policy. We have no control over them. Read the policy of the site you visit.

<!-- id: your-choice -->
## 7. Your choice and how to change it

You control the preference storage, and you can change your mind at any time without leaving the site. Everything below happens in this document or in your own browser.

- **The "Open cookie settings" button** at the end of this section opens the panel. It is the same panel a first-time visitor is shown on arrival, and the only place the choice can be changed, so there is a single, documented path to it.
- **"Undo my choice"** in that panel deletes the stored preference and returns the site to the state a first-time visitor is in. Nothing is retained afterwards, and the site behaves exactly as it does before you first choose.
- **Clearing this site's data** in your browser settings removes the preference immediately.
- **A private browsing window** clears storage when the window closes.

Rejecting or withdrawing the sound preference removes it. To end an account session, sign out. To clear a comparison, use Clear reference in Scan.

Blocking all storage may prevent sign-in, draft recovery, sound preferences and scan comparisons. You can still read the legal documents and contact us by email.

<!-- id: browser -->
## 8. Managing cookies in your browser

Every major browser lets you view, block and delete stored data. The settings are usually found under privacy or site data:

- Chrome: Settings → Privacy and security → Third-party cookies, and Site settings.
- Safari: Settings → Privacy, and Manage Website Data.
- Firefox: Settings → Privacy & Security → Cookies and Site Data.
- Edge: Settings → Cookies and site permissions.

Blocking storage for all sites can break features on other websites, including login sessions.

<!-- id: changes -->
## 9. Changes to this policy

The table in section 4 is reviewed whenever the site's storage changes. A new or changed entry is published here before the change is deployed. The version and dates at the top of the document show which version is current.

<!-- id: contact -->
## 10. Contact

Stilledev, Gothenburg, Sweden. Website: stilledev.se. Email: info@stilledev.se.

Questions about cookies and browser storage: write with "Cookies" in the subject line. The Swedish Post and Telecom Authority (PTS, pts.se) supervises the cookie rules; the Swedish Authority for Privacy Protection (IMY, imy.se) supervises the processing of personal data.
