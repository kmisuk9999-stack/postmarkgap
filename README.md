# PostmarkGap

**Plan to act by, not the renewal date.**

A gym membership renews on 18 April 2027. The agreement asks for 7 days' notice by post. So when do
you actually post it? PostmarkGap works that out, shows every step, compares five ways to send the
notice, drafts it and puts the date on your calendar. If the date has already passed, it checks
whether a public rule may still give you a way out.

Built for the **AWS Amplify your Ideas Competition** (`#AWSAmplifyCompetition`), category
**#daily-life-enhancement**, on AWS Amplify (Gen 3): static hosting, a Postgres data API with row
level security, and email sign-in.

- Live app: https://postmarkgap.amplify.app
- Repository: https://github.com/kmisuk9999-stack/postmarkgap
- Demo video: `VIDEO_URL`
- Agent Toolkit evidence: [docs/agent-toolkit/README.md](docs/agent-toolkit/README.md)

> **About the name.** This project was first called *CancelBy*. On 2026-12-26 we found an existing
> subscription-tracking service at `cancelby.net` — same category, same problem space — so the
> public name was changed to **PostmarkGap** everywhere (UI, manifest, ICS export, package, Amplify
> config, docs). A narrow search found no exact match for PostmarkGap; that is not a trademark
> clearance. The local-storage key prefix `cancelby:v2:` is kept as an internal identifier only.

---

## Why this is not another reminder app

- **It shows the working.** Every date comes with its derivation: renewal date, notice period, the
  day the office is open, transit days. You can check the arithmetic instead of trusting it.
- **One contract, five dates.** Online, email, phone, in person and post each get a different
  plan-by date in a comparison strip you can click through. With the example above: email works
  until 11 April, a letter has to be posted by 6 April.
- **It checks forward, not just backward.** After the backward answer, a separate forward pass
  counts from the dispatch day and shows *"What if I send it one day later?"* — with the example,
  posting on 7 April lands on Monday 12 April and misses the Friday 9 April cutoff.
- **It has a second chance.** A missed deadline is not always the end. New York gym contracts give
  members 15 business days after an annual renewal (3 after a monthly one). UK subscription
  contracts entered into from 1 January 2027 get a 14-day renewal cooling-off period after a trial
  turns paid or an annual term renews. Korean gym and membership contracts can generally be ended
  mid-term with a capped fee. When one applies, the board leads with
  **"You missed it. You may still have a way out."**

Other tools remind you before a renewal, and some German services (Volders, aboalarm) track notice
periods and send letters for you. PostmarkGap shows how the date was worked out, how it moves with
the way you send notice, and what you may still do after you miss it. It does not claim to be the
only tool that computes a cancellation date.

### Worked example (fictional, fixed dates)

| Step | Result |
| --- | --- |
| Renewal (Sunday) | 18 April 2027 |
| Notice period 7 days: arrives by | 11 April 2027 (Sunday) |
| Office takes mail on weekdays, so it must arrive by | Fri 9 April 2027 |
| First-class mail: 3 business days in transit → **post by** | **Tue 6 April 2027** |
| Same agreement by email (counted on the day sent) | 11 April 2027 — five days later |

The agreement in that example explicitly allows email. PostmarkGap never assumes that an online
purchase permits email cancellation; you pick the method your agreement accepts.

## What is in the app

- **Board.** Live contracts sorted by what needs action first: an open post-renewal window, then
  today, urgent, on the radar, comfortable, and missed windows last. Each card shows the date,
  amount, timeline and, for a missed deadline, the next window.
- **Example board.** Eight fictional contracts cover every state (including Example B, a New York
  annual gym membership that renewed 6 days ago and still has a way out). It is labelled
  *"Example board · fictional dates and amounts"* and every card carries an **Example** chip.
  Example rows are flagged `isExample: true` and are never uploaded to any account.
- **Contract page.** The math step by step; the five-channel strip (interactive — picking a channel
  saves it); the forward proof; a ready-to-send notice or call script plus follow-up email; an
  evidence checklist that saves your ticks; `.ics` download; the statutes that may apply.
- **Rulebook.** Eleven statutory rules plus the three post-renewal rules. Each rule records which
  definition of a "business day" its statute uses (see below) and links to the official text
  (last read 2026-12-26).
- **Settings.** Name for notices, default jurisdiction and currency, light/dark/system theme, JSON
  export/import (validated: 500-row cap, duplicate ids dropped, non-http(s) URLs stripped), example
  board load/clear, and optional account sync.

## Why "business day" depends on the statute

One shared Mon–Fri rule is wrong. Each `Rule` carries a `calendar` field (`src/engine/businessDays.ts`):

| Rule | Calendar | What counts |
| --- | --- | --- |
| FTC Cooling-Off Rule, New York health club | `us-federal` | Saturdays count; Sundays and US federal holidays excluded |
| California health studio | `us-california` | Saturdays count; Sundays, federal + state holidays excluded (Farmworkers Day, day after Thanksgiving) |
| Florida health studio | `us-florida` | Weekends and federal holidays excluded |
| Illinois physical fitness | `il-open-days` | Any day the facility is open — counting every day is the safe reading |
| EU, UK, Korea withdrawal periods | `calendar` | Calendar days |

**When a rule is unclear, PostmarkGap picks the earlier date.** New York's health club section
does not define "business day", so it is read with Saturdays counting — the reading that ends the
window sooner.

Holiday tables: US federal (with weekend-observed shifts, adjacent years loaded so 1 Jan 2028 →
31 Dec 2027 is caught), California state holidays, UK bank holidays for England and Wales (Easter
computed, substitutes handled, e.g. 2028-01-03 for New Year), and Korean public holidays for
2024–2028 — including **Labour Day 1 May and Constitution Day 17 July** (public holidays from
2026), substitute days (e.g. 2026-03-02, 2027-05-03, 2027-07-19, 2027-10-11, 2027-12-27),
statutory election days and Seollal/Chuseok runs. EU and "somewhere else" use weekends only.

## How it was built

```
Browser (React 19 + Vite 8, static build in dist/)
├── src/engine/
│   ├── dates.ts, holidays.ts, businessDays.ts   calendar arithmetic, holiday tables, per-statute calendars
│   ├── deadline.ts                              backward solver + cooling-off + five-channel comparison
│   ├── secondChance.ts                          post-renewal rights (NY gym, UK renewal cooling-off, KR continuing contract)
│   ├── proof.ts                                 independent forward proof + "one day later"
│   ├── rules.ts, notice.ts, checklist.ts, ics.ts
├── src/store/state.ts      per-scope localStorage boards, example flag, validated import
├── src/lib/cloud.ts        @aws-amplifygen3/backend-client-js (auth + data API, composite-key upsert)
└── src/pages, ui          Board, Add/Edit, Detail, Rules, Settings, ChannelStrip
        │
        │  AMPLIFY_BACKEND_URL + AMPLIFY_BACKEND_PUBLISHABLE_KEY (injected at build time)
        ▼
AWS Amplify (Gen 3 app: amplify.jsonc + migrations/)
├── Hosting        static site built with `npm run build` (output: dist)
├── Auth           email + password sign-in (BetterAuth service on the backend)
└── Data API       PostgREST-compatible API over Postgres table public.contracts
                   primary key (owner_id, id) · row level security auth.uid() = owner_id
```

### Amplify features used

- **`amplify.jsonc`** — app name `postmarkgap`, build (`npm ci`, `npm run build`, output `dist`),
  backend email/password auth with `appName: PostmarkGap`, `preview` and `production` environments.
- **`migrations/20261226090000_create_contracts.sql`** — creates `public.contracts` with a
  **composite primary key `(owner_id, id)`**, `owner_id text not null default auth.uid()`, domain
  check constraints, four owner-only RLS policies (select/insert/update/delete, each `using` and
  `with check` on `auth.uid() = owner_id`), `revoke all` from `public, anon`, a `contracts_keep_newest`
  trigger so an older write never overwrites a newer row, and a read-only `public.ping()` RPC
  granted to `anon` for the keep-alive workflow.
- **Client SDK (`src/lib/cloud.ts`)** — one client from the two build-time values. Sign-up, sign-in,
  session, sign-out; `select`/`upsert`/`delete` on `contracts`. Upserts use
  `onConflict: 'owner_id,id'` and send the signed-in user's own `owner_id`, so two accounts can hold
  the same client id without triggering RLS 42501 / 409 WRITE_CONFLICT.
- **Guest / account separation** — boards live under `cancelby:v2:guest` and
  `cancelby:v2:user:<userId>`. Signing in opens that account's own board; example rows and the
  guest board are never merged into it automatically. If the guest board has personal contracts
  there is an explicit **Copy N guest contracts into this account** button in Settings. Late pulls
  are keyed by a session generation so they cannot land in another account.
- **Keep-alive (`.github/workflows/keepalive.yml`)** — every 6 hours (`17 */6 * * *`) a GitHub
  Action curls the site and the backend's `/rest/rpc/ping` with the publishable key. On the Basic
  plan an unused backend pauses after 7 days and a visitor does not wake it; the workflow keeps it
  in use and emails on failure. Set repository variables `SITE_URL`, `BACKEND_URL`,
  `PUBLISHABLE_KEY`.
- **CI (`.github/workflows/ci.yml`)** — `npm ci`, `npm test`, `npm run build` on every push/PR.

### Data model

`public.contracts`, primary key `(owner_id, id)`: `name`, `provider`, `category`, `amount`,
`currency`, `cycle`, `start_date`, `first_renewal_date`, `notice_period_days`, `notice_method`,
`channel`, `jurisdiction`, `auto_renew`, `is_trial`, `cancel_url` (http/https only), `account_ref`,
`provider_address`, `notes`, `status`, `cancelled_on`, `checklist` (jsonb), `created_at`,
`updated_at`. The deadline is never stored; it is recomputed from the inputs and today's date.

## Run locally

Requirements: Node.js 24 or later.

```bash
npm ci
npm run dev        # http://localhost:5173, guest mode on localStorage
npm test           # 11 test files, 108 unit tests (Vitest)
npm run build      # tsc --noEmit, then Vite 8 production build into dist/
npm run preview    # serve the production build
```

## Deploy on AWS Amplify (Gen 3)

Requirements: AWS CLI v2.44.8 or later (it includes `aws amplifygen3`), Node.js 24+, an AWS account
on the Basic plan, and credentials (`aws login`). Use a region where Amplify Gen 3 exists (e.g.
`us-east-1`; Seoul `ap-northeast-2` is not one).

```bash
git add -A && git commit -m "PostmarkGap v2"
aws amplifygen3 deploy                              # preview: creates backend, applies migrations, builds
aws amplifygen3 db lint --env preview --fail-on error
aws amplifygen3 deploy --env production            # this is the URL judges should see
aws amplifygen3 app get --app postmarkgap           # usage and Last used
```

Then set the repository variables used by `keepalive.yml` (`SITE_URL`, `BACKEND_URL`,
`PUBLISHABLE_KEY`) and check the production URL in a private window. Amplify injects
`AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY` into the build; `vite.config.ts` passes
those two values through `define`. Without them the app runs in guest mode.

**Two-account test (before production):** sign in as A, add a contract, sign out; sign in as B on
the same browser → B sees none of A's rows; B uploads the same client id as A → both rows exist
(composite key). Signed-out requests to `/rest/contracts` return 401/42501.

The production deployment of 27 December 2026 was made from the Amplify console's GitHub
connection to `main` rather than with the CLI below (the deployment session had no `aws`
binary). The `aws amplifygen3` commands above are the documented CLI path and were not run for
that deployment; see "Live deployment" under Verification for what was measured.

## Verification (this build, 2026-12-26)

- `npm test`: **11 files, 108 tests passing** — dates, holidays (KR 2026/2027 substitutes, UK,
  US, California), per-statute calendars, deadline engine, second chance, forward proof, five-channel
  comparison, cooling-off, ICS (folding, escaping, UID/PRODID, way-out event, 9:00 alarms), notice
  templates, checklists, state/storage separation, import validation, rulebook integrity.
- `npm run build`: `tsc --noEmit` clean; Vite production build: JS 466.29 kB (143.78 kB gzip), CSS
  52.01 kB (12.53 kB gzip), bundled fonts (no third-party requests).
- Headless Chromium (CDP; `scripts/run-headless.sh`) against `vite preview`, **1280×900 and
  390×844, light and dark, 6 routes** (Board, Detail way-out, Detail missed, Rules, Settings, Add):
  **24/24 scenarios with 0 console errors, 0 page errors, 0 horizontal overflow**. Screenshots in
  `.verify/`.
- Interaction checks (`scripts/verify-interact.mjs`): **10/10** — channel strip changes the plan-by
  date (Tue 16 Nov → Sat 20 Nov 2027) and saves the method across a reload; forward proof renders;
  checklist tick survives reload; Add preview shows the 5-channel strip, Apr 6 and the forward
  check; saving adds a personal (non-example) contract; "Start my own" removes examples and keeps
  the personal contract; static HTML (no JS) has the `h1` and worked example.
- Rate-limit and offline messages are implemented with typed errors but were not exercised in
  the local runs above. Cloud sign-in, upsert and row level security were exercised against the
  live backend after deployment (see "Live deployment" below).

### Live deployment (2026-12-27)

- Deployed to AWS Amplify Gen 3 (`us-east-1`) on 27 December 2026 from the Amplify console's
  GitHub connection to `main` (commit `6b9b6fb`; deployment `powgukjfq1`; source, a 22 s
  migration of `20261226090000_create_contracts.sql`, a 6 s build and a 1 s deploy, 32 s
  total). The app is live at https://postmarkgap.amplify.app with backend
  https://postmarkgap.backend.amplify.app. Because the deployment session had no `aws` CLI,
  `aws amplifygen3 deploy` and `aws amplifygen3 db lint` were not run and there is no `db lint`
  output.
- `GET https://postmarkgap.amplify.app/` returned HTTP 200 (CloudFront) and the built JS bundle
  contained the injected backend URL and publishable key, so account sync is on in the build.
  `GET /rest/rpc/ping` returned `1`; a signed-out `GET /rest/contracts` returned HTTP 401 with
  `42501` (permission denied), as intended.
- On the live site (Chrome, 1920×1080): the board rendered the 8 example contracts; Example B
  opened with "Way out open" (13 days left, until Sat, Jan 9, 2027); Settings showed the sync
  form; no console errors while moving Board → Detail → Settings → Board → Add.
- Two-account test on the live backend: account A signed up in Settings, added one contract,
  and the row read back through the REST API with A's `owner_id`. Account B (separate session)
  read an empty list, and an insert carrying A's `owner_id` was refused with HTTP 409
  `WRITE_CONFLICT` (row level security). The test row was deleted (HTTP 204) afterwards; the
  two test accounts remain in the auth table.
- The `keepalive` workflow is `active`, its repository variables (`SITE_URL`, `BACKEND_URL`,
  `PUBLISHABLE_KEY`) are set, and manual run
  [52002640505](https://github.com/kmisuk9999-stack/postmarkgap/actions/runs/52002640505)
  passed the `Site answers` and `Backend answers` steps.
- Console metrics, 24 hours after launch: 17 requests, 0% web error rate, TTFB p99 536.8 ms,
  8.9 MB database storage. The 12.5% database error rate came from the signed-out 401 and the
  RLS-refused 409 probes above.

## What it does not do

- It does not cancel anything for you, read your contract, or give legal advice. It does date
  arithmetic and explains public rules; every rule links to its official text.
- It covers a handful of rules in eight places (US federal + CA/NY/FL/IL, EU, UK, KR), not a
  50-state survey. Rule text was last read on 26 December 2026.
- Holiday tables cover 2024–2028 for Korea; one-off temporary holidays declared later are not
  included. EU/OTHER use weekends only.
- `.ics` is a downloadable snapshot with 7-day and 1-day alarms at 09:00; there is no subscribable
  calendar feed (no Lambda/SAM stack).
- Sync uses `updated_at` last-write-wins plus tombstones-free hard delete; a delete made offline on
  one device can reappear from another device's stale copy. No conflict UI beyond a refetch.
- The GitHub repository is public and the app is live at https://postmarkgap.amplify.app
  (deployed 27 December 2026; see "Live deployment" above). The Builder Center article and demo
  video are **not published yet**; the video link is still a placeholder above. The backend was
  deployed from the Amplify console, not with the CLI, so `aws amplifygen3 db lint` has not been
  run.

## Cost

Amplify Basic is $0/month: 25 apps, 2 environments per app, 5 vCPU-hours + 400 GB-hours of compute
shared with builds, 100 backend compute hours, 1 GB database per backend, 1,000,000 requests and
100 GB transfer. Basic does not bill overage; a paused backend needs `backend resume`. A backend
with no use for 7 days pauses and a visitor does not wake it — `keepalive.yml` plus a manual
`aws amplifygen3 app get --app postmarkgap` check every few days through judging. No paid API,
font or domain.

## License

MIT. See [LICENSE](LICENSE).
