# Batches — Commenluencers

Source: `PRD.md` v0.4 (moves M1–M12). Loop and proof rules: `.claude/skills/build/SKILL.md`.
Status words: **planned · in progress · done · blocked**. A batch is done only with all three proofs: **source** (commit), **deploy** (Vercel id, `READY`), **behaviour** (checked on the live URL).

Supabase project: `build-day` (`pjuypnsqgpgalbzvhqdm`, ap-southeast-1) · Vercel project: `build-day` (manual deploys until GitHub is linked) · Repo: `adamahuh/build-day`

## Overview

| Batch | Working result | Status |
|---|---|---|
| B0 | Infra: repo, Supabase, Vercel, skills, PRD | **done** (placeholder live, `dpl_38d8EGNXt6PseDfQ8RNiVDyb2ZaB`) |
| B1 | Schema + RLS + seeds | **done** (database only, no deploy needed) |
| B2 | Design system + public shell: look, copy, logo easter egg, "say hi" (no login needed) | **done** (`dpl_CDvasKu7CKfKoqJnhaJXsf4WETNf`, public, 25/25 on the live URL); email address still pending |
| B3 | Auth (handle + password via server function) + profile | **in progress**: server side done and tested, screens pending |
| B4 | Post and browse creations | planned |
| B5 | Comment and react (🔥 and 😂) | planned |
| B6 | Scoring, leaderboard, Funniest, Spotlight Wall | planned |
| B7 | Live Build Day room (realtime, niche arenas) | planned |
| B8 | Guardrails, hall of fame, polish, ANA | planned |

Order is strict except B8, whose items can slip to KIV if time runs short. B2 comes before auth on purpose: it needs no login, it's the quickest visible win, and it proves a real deploy with real content. Each `+1` delta from the forecast is rolled into the batch named.

## B1 — Schema + RLS

**Result:** the database exists and is locked down correctly.
**Supabase:** one migration creating `profiles`, `arenas` (platforms and niches seeded), `events` (seed `build-day`), `creations`, `comments`, `reactions` (with `kind`), `logo_clicks`, `startup_replies`; trigger creating a profile on signup; RLS on every table; Storage bucket `creations`. Run `get_advisors` (security + performance) afterwards.
**Forecast deltas pulled in:** profile trigger (M1), comments/creations (M2), self-reaction block (M3), arenas + fk (M4, M6), events (M6), `reactions.kind` (M7), `logo_clicks` (M8), `startup_replies` (M9).
**Done-check (SQL, as each role):**
- anon can `select` creations and comments, cannot insert them.
- anon can insert into `logo_clicks` and `startup_replies` but cannot read them.
- authenticated can insert a comment as themselves, not as someone else.
- authenticated cannot react to their own comment, with either kind.
- advisors show no RLS or security errors.
**Rollback:** drop the migration's objects (new project, no real data).

## B2 — Design system + public shell

**Result:** the live site looks like the product and the bonus works. Replaces the grey placeholder.
**Needs from you (D6):** the email address for the link, confirmation of the Instagram handle (`cognoscene`), and a Supabase logo file, or I use a text wordmark.
**Build:**
- `css/tokens.css` (colours, type, spacing from PRD 8a) and `css/app.css` (header, hero, cards, buttons, toggle, footer).
- Static shell with hash router and the Wall layout, wired to Supabase for arenas and showing the deadpan empty states (no champions yet).
- Title, meta description, share tags, favicon, generated avatars helper.
- Logo strip: click shows the one-line reveal, logs to `logo_clicks`, then opens `https://instagram.com/cognoscene` in a new tab. "Say hi" link with subject and "What's your start-up?" body. `aria-label` names the real destination.
**Done-check:**
- Local headless Chromium at 390px and 1280px: no horizontal overflow, screenshots reviewed, focus rings visible, reduced motion respected.
- Live HTML has the right title, description and link targets (via Vercel's fetch tool); a `logo_clicks` row appears after a click test.
- **Manual batch for you:** open the live URL on your phone, tap the logo once, check the email link opens a draft.

## B3 — Auth + profile

**Result:** sign up, sign in, pick a handle, see your profile.
**D1 changed:** you can't open the Supabase dashboard (it's under a different account), so no email setting is touched. Sign-up is a Supabase Edge Function that creates the account already confirmed from a handle and password (no email). No "forgot password" for build day.
**Server side (done):** `signup` Edge Function (validates handle, rate-limits per hashed IP, creates a confirmed user) + `signup_log` table.
**Screens (pending):** sign-up and sign-in forms; handle picker; `/@handle` view; nav; Supabase client uses the project URL and publishable key (public by design).
**Done-check (live URL):** sign up a test user with handle and password, reload, still signed in; a `profiles` row exists with that handle; a duplicate or invalid handle is refused with a clear message.

## B4 — Creations

**Result:** post a creation and see it in a feed.
**Build:** post form (title, arena picker, source link, optional image to Storage, `event_slug` = `build-day`); feed; creation page shell.
**Done-check (live URL):** post with an image, reload, it's in the feed with image and arena tag; a different user cannot edit it; a signed-out visitor can see it.

## B5 — Comments and reactions

**Result:** comment under a creation, reply once, react 🔥 or 😂.
**Build:** thread on the creation page; reply one level deep; two reaction buttons; counts update without reload.
**Done-check (live URL, two users):** B comments on A's creation; A reacts 🔥; B's own reaction on their comment is rejected with a clear message; a 501-character comment is refused.

## B6 — Scoring, leaderboard, Funniest, Spotlight Wall

**Result:** the product's main screen works.
**Supabase:** view `comment_points` (🔥 only); RPCs `leaderboard(window, arena)`, `spotlight(window)`, `funniest(window, arena)`; indexes.
**Build:** home = Spotlight Wall (champion card per arena, overall top 10, Funniest of the day); window toggle (this week / all-time); profile gains score and rank.
**Seed:** a clearly labelled demo seed (several fake users, creations across arenas, reactions of both kinds) so the wall isn't empty. Handles prefixed `demo_`, trivially removable.
**Done-check:** ranks match a hand-calculated expectation on the seed (creator 🔥 = 3, self-reactions excluded, own-creation comments excluded, 😂 never changes rank); the wall on the live URL shows the same champions as the SQL.

## B7 — Live Build Day room

**Result:** a communal screen the whole hackathon can use at once.
**Build:** `/live` page: feed and live leaderboard side by side, niche arena filter, Funniest of the day; Realtime subscriptions on `comments` and `reactions`; join link.
**Done-check (two browsers):** a comment and a reaction made in one window appear in the other within a few seconds without reload; the leaderboard reorders; arena filter works.

## B8 — Guardrails, hall of fame, polish

**Result:** safe to show people.
**Build (priority order, cut from the bottom):**
1. Per-user comment rate limit (trigger).
2. Empty, error and loading states on every screen.
3. `champions` snapshot table + function + Hall of fame page.
4. Arena pages.
5. `startup_replies` form (alternative to email).
6. Remove the demo seed or keep it behind a flag.
**Finish:** validation pass over every shipped feature on the live URL (`test`), then `ANA` for the verdict.

## Re-plan after the pivot (M13–M17, 2026-12-10)

Replaces the old B3–B8. B0–B2 stay as done.

| Batch | Working result | Status |
|---|---|---|
| B3 | Schema for the pivot: `items` (video/question, approved, sensitivity), anonymous comments and reactions (visitor id + nickname), `reports`, moderation trigger, rate limits, RLS, seeds | **done** (database only; 27/27 API checks) |
| B4 | Item page: blurred tap-to-play video or big question; name required (type or 🎲 generate); comment; 🔥 / 😂; report; brain-rot copy (M19); "Next" alternates video/question (M20) | **done** (live, 47/47) |
| B5 | Spotlight Wall for real: interleaved video/question grid with each top comment (MAIN CHARACTER), **Aura Leaderboard** (🔥 from others + 5 per spotlight held), MOST COOKED 💀, dead-chat badges + "feed the void"; sample data removed | **done** (live, 47/47) |
| B6 | Realtime + big-screen mode; validation pass; ANA | planned |

Retired: `signup` Edge Function and `signup_log` (no sign-up), creations/arenas/Storage (no user posts). They stay in the old project unused; the fresh build won't have them.

## Delivery ritual (every batch)

1. Build locally. 2. Test in headless Chromium against the real Supabase project (clean up `zz_test_*` data). 3. Commit and push. 4. Deploy to Vercel. 5. Verify the live page through Vercel's fetch tool. 6. Give you a short manual script when something needs your eyes or phone. 7. Record the evidence below.

## Evidence log

Filled in as batches land. One row per batch.

| Batch | Commit | Deploy id | Live check | Result |
|---|---|---|---|---|
| B0 | `92c3017` | `dpl_38d8EGNXt6PseDfQ8RNiVDyb2ZaB` | placeholder returns 200 | pass |
| B1 | `ddbbaeb` | n/a (database only) | 33 role-based checks as visitor / user A / user B, run inside a rolled-back transaction: all matched expected results. Security advisors: 0 findings. Performance advisors: 9 "unused index" notes (INFO, expected on an empty database). Cleanup verified: 0 users, 0 test rows left. | pass |
| B3 (server side) | `21084c9` | n/a (Edge Function `signup` v1, `ACTIVE`) | Against the live project: valid sign-up 200; duplicate handle 409; bad handle 422; short password 422; reserved handle 422; bad JSON 400; CORS preflight 200; sign-in with the new password returns a session; wrong password rejected; profile row created with lowercase handle and display name; account confirmed. Test account and rate-limit rows deleted; database back to 0 users. Security advisor: 1 INFO (`signup_log` has RLS and no policies, intended). Screens not built yet. | pass (server side only) |
| B2 (first iteration) | `4e3bb62` | `dpl_CDvasKu7CKfKoqJnhaJXsf4WETNf` (`READY`, production) | Local headless Chromium against real Supabase: 25/25 checks (arenas load 200; 12 cards = 4 sample champions + 8 unclaimed; sample banner; no overflow at 390/1280px; tap targets ≥ 44px; window toggle; routes `#/live` `#/join` and back; focus ring; Supabase wordmark opens instagram.com/cognoscene + wink toast; aria-label names destination; say-hi falls back to Instagram; error state when data call fails; reduced motion; no console errors). Deployed files' SHA-1s match the tested files exactly (10/10). Live URL serves the new HTML and JS (200, via Vercel fetch). Not yet seen rendered on the live URL by a browser from here (production is behind Vercel Authentication and `vercel.app` is blocked in this container): **manual batch for Adam pending**. Test clicks removed from `logo_clicks`. | pass (live render pending Adam) |
| B2 (live verification) | (same) | `dpl_CDvasKu7CKfKoqJnhaJXsf4WETNf` | Vercel Authentication turned off; anonymous GET 200 with the right title. `tests/b2.cjs` run against https://build-day-adamahuh.vercel.app: 25/25 on desktop and phone, including arenas read from Supabase and a real `logo_clicks` insert from the live origin (test row deleted). | pass |
| B3 (pivot schema) | `1707680` | n/a (database only, migration `b3_pivot_items_anon_comments_moderation`) | `tests/b3_api.py` against the real REST API with only the public key: 27/27 (12 approved items; Shia marked mild; host answers seeded; comment without sign-up; 10-second rate limit; swear masked to ***; slur blocked; rude nickname refused; 281 chars refused; bad visitor key refused; self-react blocked; fire/lol toggle and public counts; my_reactions / my_comments; can't report own; 2 reports blur, 5 hide, hidden unreadable; visitor/IP hashes, reactions' hashes and reports unreadable; direct table insert refused; internal helpers not callable). Network-based limit sees a hashed IP (checked). Test comments deleted; 6 host answers remain. Advisors: 5 WARN "anonymous can execute security-definer function" for the five write/read-mine RPCs (intended: they are the only write path and validate, rate-limit and moderate); 2 INFO tables with RLS and no policy (`item_reports`, `signup_log`, intended). | pass |
| B4 + B5 | `41cc15a` (code), `75194a2` (deploy config) | `dpl_79PgTuecLCEfSt62L3mGKZeV47YV` (`READY`, production, **deployed from GitHub**, no file upload) | `tests/b45.cjs` against https://build-day-adamahuh.vercel.app with four separate visitors + phone: 47/47. Covers: 12 items alternating video/question; host answers shown as fresh; dead-chat badges; NPC states; feed-the-void lands on the quietest item; blurred cover then privacy-mode YouTube embed; next alternates kind; comment with no sign-up; name required, 🎲 generate gives word_digits and a new name each tap; own comment tagged "you" without react buttons; brain-rot rate-limit and reserved-name messages; 🔥 and 😂 toggles; MAIN CHARACTER on thread and wall; leaderboard +6 aura (1 🔥 + 5 spotlight) and #1 chip; Most Cooked; swear masked + censored tag; report toast; 2 reports blur behind tap-to-see; blurred comment loses spotlight and aura; LOUD label on Shia; phone 390px no overflow and tap targets ≥ 44px; easter egg; focus ring; reduced motion; error state; no console errors. Live site serves only site files (docs, tests, migrations, design → 404). Generator words all pass the nickname filter (20/20). Test data deleted; database back to the 6 host answers. Advisors: 7 WARN for the intended public RPCs, 2 INFO no-policy tables (intended). | pass |
| Pre-submit check | `299d1d6` | `dpl_79PgTuecLCEfSt62L3mGKZeV47YV` | `tests/items_live.cjs` on the live URL: 12/12 items open with name field, answer box and thread; a visitor posted an answer to a question and saw it appear (deleted afterwards). Repo and full history scanned: no secrets or personal emails. | pass |
