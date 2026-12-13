# olabode.africa

Portfolio, case studies and blog for Olabode Ogunfuye. Next.js 16 (App Router), deployed on Vercel from `master`.

```bash
npm install
npm run dev        # http://localhost:3000
```

---

## Writing a post

```bash
npm run new-post "Your post title"
```

This creates `content/blog/<slug>.mdx` as a **draft**, plus `public/blog/<slug>/` for its images. Drafts (and posts dated in the future) show in `npm run dev` but never on the live site. To publish, delete the `draft: true` line, commit and push.

### Front matter

| Field | Required | What it does |
|---|---|---|
| `title` | yes | Page title, H1 and share card. Put the main search phrase near the start. |
| `description` | yes | 140–160 characters. Google snippet and share preview. Make it the answer, not a teaser. |
| `date` | yes | `yyyy-mm-dd`. Publish date. |
| `updated` | | Set when you meaningfully revise a post. Shows "Updated …" and tells Google to re-crawl. |
| `tags` | yes | The first tag is the category. **Reuse existing tags**: each one becomes a topic page (`/blog/tag/…`), indexed once it has 2+ posts. |
| `keywords` | | Phrases people would type into Google or ask ChatGPT. |
| `cover` | | Hero image path, e.g. `/blog/<slug>/cover.webp`. |
| `takeaways` | recommended | 2–5 one-sentence, self-contained conclusions. Shown at the top as **Key takeaways**. These are what AI answer engines quote. |
| `faq` | | `- q: … / a: …` pairs. Shown at the end and emitted as FAQ structured data. Use real questions people ask. |
| `discussionPrompt` | | The question above the comment form. |
| `draft` | | `true` keeps the post off the live site. |

### Body

- `##` for sections (they appear in **On this page** and get shareable `#` links), `###` for sub-sections.
- `![Alt text](/blog/<slug>/image.webp)`: the alt text is also the caption, so write it as one. Use WebP, about 900px wide.
- Tables, lists, `> quotes` and links all work (GitHub-flavoured Markdown).

### Writing for search and AI answers (SEO + GEO)

1. **Answer first.** The first paragraph should state the conclusion. AI engines and Google's snippets lift the first clear answer they find.
2. **One question per section.** Phrase `##` headings the way people ask: "How much does X cost?", "Is X worth it?".
3. **Be specific and quotable.** Numbers, dates, names and first-hand observations ("I tapped Cook Jollof and nothing happened") are what get cited. Vague opinions don't.
4. **Show experience.** Say what you did, saw or measured. That's the "E" in Google's E-E-A-T and why reviews from practitioners rank.
5. **Link internally.** Link to related posts and case studies with descriptive anchor text.
6. **Update, don't duplicate.** Revise an existing post (and set `updated`) instead of writing a near-copy.

## After you publish

1. Push to `master`. Vercel deploys in about 40 seconds.
2. `npm run indexnow`. Pings Bing, which powers ChatGPT search and Copilot, plus Yandex and others with every URL in the sitemap. Or `npm run indexnow -- /blog/<slug>` for just the new post.
3. Google Search Console → URL inspection → **Request indexing** for the new post.
4. Share it on LinkedIn **as a native post** (key takeaways + link in the first comment tends to reach further than a bare link), on X, and in relevant WhatsApp groups.
5. Reply to every comment from the admin dashboard (💬 Comments). Early discussion signals and reader questions often become your next post.
6. Export subscribers (✉️ Subscribers → Export CSV) and send the post to your list.

## What the site does automatically

| Feature | Where |
|---|---|
| Branded share image for every page, post and case study | `app/**/opengraph-image.tsx`, `lib/og.tsx` |
| Canonical URLs, Open Graph/X cards, `max-image-preview:large` | `app/layout.tsx`, `lib/site.ts` |
| Structured data: Person, WebSite, ProfilePage, Blog, BlogPosting, FAQPage, BreadcrumbList, Article | `lib/schema.ts` |
| `robots.txt` (search engines and AI crawlers welcome; `/admin` and `/api` blocked) | `app/robots.ts` |
| `sitemap.xml` with images and last-modified dates | `app/sitemap.ts` |
| RSS feed | `/blog/feed.xml` |
| `llms.txt` (site map for AI assistants) and `llms-full.txt` (full text of every post and case study) | `app/llms.txt`, `app/llms-full.txt` |
| Topic pages, related posts, breadcrumbs, author box | `app/blog/**` |
| IndexNow key | `public/<key>.txt`, `scripts/indexnow.mjs` |

**Identity:** your name, bio, profile links and expertise live in **`lib/site.ts`**. Add new profiles (GitHub, Medium, Substack, YouTube) to `PERSON.sameAs` so search engines connect them to you.

## One-time setup (Vercel and Supabase)

- **Supabase SQL:** run each file in `supabase/migrations/` once (comments, subscribers).
- **Vercel env vars:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Optional: `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` (verification codes from Search Console / Bing Webmaster Tools; the site adds the meta tags).
- **Google Search Console** and **Bing Webmaster Tools:** verify the domain and submit `https://www.olabode.africa/sitemap.xml`.


---

## The 2027 Life Playbook (`/2027`)

Landing page and companion web app for the 178-page Playbook PDF sold on Selar. Public: `/2027`, `/2027/privacy`, `/2027/register`, `/2027/login`.
Buyers only: `/2027/onboarding`, `/2027/dashboard`, `/2027/week/[n]`, `/2027/settings`. You only: `/2027/admin`.

Logic that must stay exact is in `lib/playbook-calendar.ts` (weeks, sprints, review weeks) and `lib/playbook/metrics.ts` (progress, forgiving streak, Fresh Start), both unit-tested: `npm test`.

### One-time setup

1. **Database.** In the Supabase SQL editor run `supabase/migrations/20261210_playbook_2027.sql`. Tables are prefixed `pb_`; RLS is on for all of them.
2. **Environment variables.** Copy `.env.example` and fill in the Playbook section. In Vercel add the same values. `ADMIN_USER_ID` must be set: it is what stops buyers reaching `/admin` and `/2027/admin`.
3. **Supabase Auth → URL Configuration.** Add `https://www.olabode.africa/2027/**` (and `http://localhost:3000/2027/**` for dev) to *Redirect URLs*. Without it, sign-in links fall back to the home page.
4. **Supabase Auth → Email Templates** (recommended). New buyers get the *Confirm signup* template and returning ones get *Magic Link*. Point the button in **both** at the token-hash form, so the link works in any browser (e.g. an email app's built-in one) instead of only the browser that requested it:
   `{{ .SiteURL }}/2027/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/2027/dashboard`
   (New users are sent on to onboarding automatically.) Skip this and links still work, but only in the browser that asked for them. These templates are shared with the rest of the Supabase project, so check the admin's own emails still read sensibly.
5. **Sign-in emails** are sent by Supabase through whatever SMTP you configured under *Authentication → SMTP*.
6. **Reminder emails** are sent by the app itself. Set `SMTP_USER` and `SMTP_PASS` (a Gmail *App Password*, not your login password).
7. **Delivery migration + master PDF.** Run `supabase/migrations/20261213_playbook_delivery.sql` in the SQL editor (adds sale details, the sync log and the download log). Then upload the clean master to the **private** `playbook` bucket: `npm run upload:playbook` (uses `.env.local`; pass another path to upload a new edition, and bump `PLAYBOOK_MASTER_VERSION`). Never make the bucket public.
8. **Delivery env vars** (also in Vercel): `PLAYBOOK_STAMP_SECRET` (random, keys the fingerprint on each stamped copy; don't change it once copies are out), `PLAYBOOK_MASTER_VERSION`, optional `PLAYBOOK_PRODUCT_MATCH` (default `2027 life playbook`).
9. **Reminder schedule.** Vercel Hobby only runs daily crons, so `.github/workflows/playbook-reminders.yml` calls the endpoint every 15 minutes. Add the GitHub secret `PLAYBOOK_REMINDERS_URL` (`https://www.olabode.africa/api/2027/reminders`); `CRON_SECRET` is shared with the existing sync workflow.

### Activating buyers

Selar has no documented webhook or API, so each sale has to reach `pb_purchases` by one of the routes below. All of them end in the same place: the buyer signs up at `/2027/register`, confirms their email by link, and lands in onboarding. Anyone without a matching purchase is sent to `/2027/waitlist`, which tells recent buyers to wait a few minutes or email you; no account is created for them.

Recommended: Zapier as the main route, a weekly CSV import as a safety net, codes for support cases.

- **CSV import (manual).** `/2027/admin` → *Import Selar sales* → upload the sales CSV. Needs an email column; name, order id and date columns are matched loosely by header. Rows are upserted by email, so re-importing is safe. Skipped rows are listed with the reason. Buyers who try to activate before the next import land on the waitlist page.
- **Order code (one-off).** `/2027/admin` → *Order codes* → generate, then send it to one buyer yourself (e.g. they paid with another email, a gift, a support request). Codes look like `PLAY-7K2F-9QX4`, are shown once, stored only as hashes, and work for **one** person. Don't paste a code into the Selar delivery message: every buyer gets that message, and only the first could use it.
- **Zapier (automatic, recommended).** Trigger: Selar → *New Sale*. Action: Webhooks by Zapier → *POST* to `https://www.olabode.africa/api/2027/webhook/purchase`, header `Authorization: Bearer $PLAYBOOK_WEBHOOK_SECRET` and JSON `{ "email", "name", "order_id", "purchased_at" }` mapped from the Selar fields. Repeated deliveries are safe (upsert by email). An `x-playbook-signature` HMAC-SHA256 header is also accepted. Zapier webhooks need a plan that includes them.

### Selar sales and activation emails

`POST /api/2027/webhook/purchase` records a sale and emails the buyer an **"Activate your 2027 dashboard"** message with a one-tap sign-in link (works in any browser; a plain register link is included in case it has expired). It accepts JSON or form data, reads Selar's undocumented field names defensively (buyer email is the only required field; name, order id, product, amount and date are used if present), ignores sales of other products (`PLAYBOOK_PRODUCT_MATCH`), and never emails the same buyer twice. Authenticate with one of: `?secret=<PLAYBOOK_WEBHOOK_SECRET>` in the URL (for Selar's own webhook box), `Authorization: Bearer <secret>` (Zapier), or an `x-playbook-signature` HMAC.

- **Selar's own webhook** (if your account has the setting): add `https://www.olabode.africa/api/2027/webhook/purchase?secret=<PLAYBOOK_WEBHOOK_SECRET>`. Make one test purchase and look at `/2027/admin` → *Sales sync log*: if the buyer shows as "No valid buyer email", Selar's field names differ; send me the payload shown by your provider and the parser gets a new key.
- **Zapier** as described above, if Selar has no webhook box. The secret in a URL appears in Vercel's request logs; the Bearer header does not.
- Selar has no public API documentation, so there is no polling job. `SELAR_API_KEY` is not used; don't add it anywhere.
- `/2027/admin` shows buyers, activations, the last sync time and the latest webhook/CSV events (emails are stored masked).

### Stamped personal copies

Dashboard → **Download my Playbook** (`GET /2027/api/my-playbook`, Node runtime) fetches the clean master from the private bucket and stamps it for that buyer, on demand (nothing personal is stored except the download log):

- **Every page, cover included:** `Licensed to <name> · <ada***@gmail.com> · Order <id> · Personal use only`, below the master's own footer. The text colour is chosen per page from its actual background (muted ink on cream, light on navy/terracotta/green/blue/plum, navy on saffron), so a re-ordered or re-designed master stays readable with no page list to maintain.
- **Hidden fingerprint** `OLB-XXXXXXXXXXXX` on every page (invisible text) and in the file properties. It is an HMAC of the buyer's email + order keyed with `PLAYBOOK_STAMP_SECRET`, so it can't be forged. To trace a leak: open the PDF's text search for `OLB-` (or File → Properties → Keywords) and match it in `/2027/admin` data (`pb_download_log.copy_id`) or in `fingerprints.csv`.
- **File properties:** title, subject, keywords and author carry the buyer details; the download is named `The-2027-Life-Playbook-by-Olabode-Ogunfuye-for-Chidinma-O.pdf`.
- All 7,669 fillable fields, links and bookmarks are kept. Fira Sans Medium (SIL OFL, `lib/fonts/`) matches the Playbook's type and covers Yoruba/Igbo/Hausa names (ọ, ẹ, ṣ, ń, ũ...). Limited to 5 downloads an hour per buyer.

Stamp by hand (group sales, a buyer who asks, VIPs), with the same stamp and fingerprints as the website:

```
npm run stamp:playbook -- master.pdf "Chidinma Okafor" chidi@gmail.com SEL-48213 stamped/
npm run stamp:playbook -- master.pdf --csv selar-sales.csv stamped/     # a whole Selar export; writes stamped/fingerprints.csv
```

Footers and fingerprints discourage sharing and identify a leak; no PDF can be made impossible to copy.

### Clickable boxes in the master PDF

Some boxes in the master were only *drawn*, with no form field on them, so tapping did nothing: the 50-box debt payoff tracker, the "Progress on my Big 3" boxes on the four sprint review pages, and the 1-5 energy circles on every weekly page. `npm run fix:playbook-boxes -- master.pdf fixed.pdf` finds such boxes from the page geometry and adds real fields (progress boxes tick to a green fill; each energy row is one radio group, click again to clear). It skips example pages (no fields), never changes the original, and `--dry` only reports. Run it on any newly exported master, then `npm run upload:playbook -- fixed.pdf`. The download route picks up a new master within 10 minutes. **Re-upload the fixed PDF to Selar too**, for buyers who get the file directly.

### Reminders

`POST /api/2027/reminders` (Bearer `CRON_SECRET`). Add `?dry=1`, or set `PLAYBOOK_REMINDERS_DRY_RUN=true`, to list who *would* be emailed without sending or logging anything (the GitHub workflow's "Run workflow" button defaults to dry). A reminder is due from the user's chosen time until 60 minutes later, in their own time zone, to tolerate GitHub starting runs late. `pb_reminder_log` has one row per user per week, claimed before sending, so overlapping runs can't double-send. Nothing is sent before onboarding is finished, without consent, after unsubscribing, or outside the Playbook year.

### Tests

`npm test` runs the unit tests. The RLS isolation test needs a throwaway Supabase project with the migration applied; it skips otherwise:
`PLAYBOOK_RLS_TEST=1 NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… npm test`

### Mastermind circles (v2)

Tables and RLS policies exist; the UI is hidden behind `CIRCLES_ENABLED` (default off). Before building it, note that check-ins hold money figures and RLS gives members no access to other people's `pb_checkins`; shared summaries must come from a view or function that leaves money out.
