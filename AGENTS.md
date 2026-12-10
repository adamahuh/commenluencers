# AGENTS.md — Commenluencers (build-day)

Read this first if you are an AI agent (ChatGPT, Codex, Claude, anything else) picking this project up. It is the shared source of truth for state, facts and gotchas. Then read `PREFERENCES.md` (how Adam works) and `PRD.md` / `BATCHES.md` (what and in what order).

Last updated: 2026-12-10 · by: Claude · after: B4 + B5 live (item pages, aura leaderboard, brain-rot voice)

## What this is

**Commenluencers**: "The comment section is the main stage." A web app where people post creations, comment on each other's, react 🔥 (score) and 😂 (funniest), and compete to be the top commenluencer overall and per arena (platform tags like YouTube, niche tags like #supabase). Built in one day for a Supabase Builder Day hackathon, with a live room for everyone at the event. Solo builder: Adam. Personal project.

## Status (see `BATCHES.md` for evidence)

| Batch | State |
|---|---|
| B0 infra (repo, Supabase, Vercel) | done |
| B1 database, RLS, storage, seeds | done, 33 role checks passed |
| B3 (pivot) schema: items, anonymous comments/reactions/reports via RPC, moderation, rate limits | done, 27/27 API checks |
| Old `signup` function, creations/arenas/Storage | retired by the pivot (still in this project, unused; B2's wall still reads `arenas` until B5 replaces it) |
| B2 design system + public shell (look, logo easter egg, "say hi") | **deployed** to production (`dpl_CDvasKu7CKfKoqJnhaJXsf4WETNf`), 25/25 local checks; waiting on Adam's phone check |
| B4 item page + B5 Spotlight Wall, Aura Leaderboard, Most Cooked | **done, live**, 47/47 end-to-end on the live URL |
| B6 realtime + big screen | next |

**Waiting on Adam:**
- Email address for "say hi" (set `SAY_HI_EMAIL` in `js/config.js`; until then the link opens Instagram). Do not use any email you happen to know about; ask.
- Which city / when Adam's 90-minute window starts (decides whether we rebuild fresh; see Builder Day rules below).
- Phone check of the live page (optional now: the live URL passed 25/25 browser checks).
**Decided:** production is public (Vercel Authentication turned off 2026-12-10, at Adam's request). Supabase logo = plain text wordmark. Instagram handle `cognoscene`. Design direction approved (2026-12-10).

## Where things live

| Thing | Where |
|---|---|
| Source | GitHub `adamahuh/build-day` (**public** since 2026-12-10, made public by Adam), branch `main` |
| Supabase | project `build-day`, ref `pjuypnsqgpgalbzvhqdm`, region ap-southeast-1, URL `https://pjuypnsqgpgalbzvhqdm.supabase.co` |
| Public (publishable) client key | `sb_publishable_JPwzVCuAkoxU6W7GNSQ2nw_rTQBhbHG` (designed to be in browser code; safe to commit) |
| Vercel | team `adamahuh` (`team_rT1Xt7V6NJhDP0iR2AYCnF2N`), project `build-day` (`prj_mjvU5P1uMwBdAUReAIC8xTK7PzL9`) |
| Live URL | `https://build-day-adamahuh.vercel.app` (also `build-day-eight.vercel.app`); B2 first iteration with labelled sample data |
| DB migrations | `supabase/migrations/` (001 schema + RLS + seeds, 002 signup log) |
| Edge Function | `supabase/functions/signup/index.ts` (deployed as `signup`, `verify_jwt` off) |
| Site code | `index.html`, `css/`, `js/` (hash router; `js/config.js` holds public settings) |
| Tests | `tests/b2.cjs` (headless Chromium; `node tests/b2.cjs http://localhost:8123 <outdir>` with `python3 -m http.server 8123` running in the repo) |
| Design | `design/spotlight-wall-sketch.html` (original proposal), `design/b2-*.png` (screenshots of the deployed build) |

## Stack and architecture

Plain static site, no build step: `index.html`, `css/`, `js/` (hash router), `supabase-js` loaded in the browser. Row-level security protects data; scoring runs in SQL (views/RPCs, B6); Realtime for the live room (B7). Full file plan: `PRD.md` section 8b.

## Data model (public schema, RLS on every table)

`profiles` · `arenas` (kind: platform | niche; 12 seeded) · `events` (seed `build-day`) · `creations` · `comments` (≤500 chars, replies one level deep) · `reactions` (pk comment+user+kind; kind `fire`|`lol`; cannot react to own comment) · `logo_clicks` and `startup_replies` (anon insert-only, not readable via API) · `signup_log` (service role only). Storage bucket `creations` (public by URL, 5 MB, images only, owner-folder writes).

**Scoring (B6, not built yet):** per comment, points = distinct 🔥 from others + 3 if the creator reacted 🔥. Own-creation comments and self-reactions excluded. 😂 never affects score; it drives the Funniest award. Default window: this week.

## Pivot API (B3) — how the browser talks to the database

No accounts. The browser makes a random **visitor key** (keep it in `localStorage`, 32+ chars) and a nickname. Only the key's SHA-256 is stored.
- Read: `GET /rest/v1/items?order=sort` (approved only) · `GET /rest/v1/comment_cards?item_id=eq.<id>` (id, nickname, body, masked, status, fire, lol; hidden comments never returned; `status=blurred` means show behind a tap-to-reveal).
- Write (RPC, `POST /rest/v1/rpc/<name>`): `post_comment(p_item, p_key, p_nickname, p_body)` → comment id · `toggle_reaction(p_comment, p_key, p_kind 'fire'|'lol')` → fire, lol, reacted · `report_comment(p_comment, p_key)` → status · `my_reactions(p_item, p_key)` · `my_comments(p_item, p_key)`.
- Errors come back as HTTP 400 with a human `message` (already in the voice): show it as-is.
- Moderation in SQL (`_moderate`): swears masked to `***` (comment kept, `masked=true`, excluded from spotlights), slurs rejected, rude nicknames rejected. Reports: 2 → blurred, 5 → hidden. Limits: 1 comment / 10 s and 40 / hour per visitor, 400 / hour per network (hashed IP), 60 reactions / minute.
- Videos: `provider` `youtube` or `tiktok`, `media_id`, `sensitivity` `mild` = show a "loud" label; every video starts behind a blurred tap-to-play cover.
- Host answers: 6 comments with nickname `host` are Adam's own answers (verbatim). Visitors can't use `host`, `admin`, `mod`, `moderator`, `supabase`, `official`, `commenluencers` (trigger `_reserve_names`, API calls only).
- Read RPCs (B5): `spotlights()` (per item: comments count + top eligible comment; `is_spotlight` when it has ≥ 1 🔥, else it's "fresh") · `leaderboard(p_limit)` (rank, nickname, aura = 🔥 from others + 5 per spotlight held; host excluded) · `my_aura(p_key)` · `most_cooked(p_limit)` (most 😂).
- Front end: `js/views/wall.js`, `js/views/item.js` (`#/i/<id>`), `#/void` jumps to the quietest item; `js/copy.js` holds the brain-rot copy and maps server errors; `js/names.js` generates nicknames (word + 3–5 digits); visitor key/nickname in `localStorage` (`cl_key`, `cl_nick`).

## Old auth model (retired by the pivot)

No email. Sign-up calls the `signup` Edge Function with `{handle, password, display_name?}`; it creates an already-confirmed user with the synthetic email `<handle>@users.commenluencers.invalid` (never mailed). The client signs in with `supabase.auth.signInWithPassword({ email: '<handle>@users.commenluencers.invalid', password })`. A database trigger creates the `profiles` row from the handle in user metadata. No password recovery (build day only).

## Gotchas (learned the hard way)

- **Adam cannot open the Supabase dashboard for this project.** It lives in a different Supabase account from the one he is logged into. Do not tell him to change dashboard settings. Do everything through SQL, migrations and Edge Functions, and read data out for him on request (e.g. `startup_replies`, `logo_clicks`).
- **Deploy from GitHub:** the Vercel GitHub app is installed on `adamahuh`. Deploy with `create_deployment` using `gitSource: {type: github, org: adamahuh, repo: build-day, ref: main, sha: <commit>}`, target production. No file upload. `.vercelignore` keeps docs, tests, migrations, design and `.claude` off the site. A plain push does not deploy by itself (the project was created before the GitHub link); trigger the deploy per batch.
- A Claude cloud session's container only reaches hosts on its allowlist. Added so far: the GitHub plugin host and this Supabase project host. `vercel.app` is not reachable from it; verify live pages with Vercel's fetch tool.
- New GitHub repos created after a session starts are not visible to that session's repo tools. The GitHub REST API from the container can create repos when the request sets `Content-Type: application/json`.
- Edge Functions: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically. Never print, log or commit the service role key.
- Production is **public** (Vercel Authentication off). New Vercel projects default to protected: check `ssoProtection` on any new project.
- **Builder Day rules (supabase.com/builderday/rules), read 2026-12-10:** 90 minutes per city; solo; "You have to build your project during the event. Come with an idea, not with a plan. No code, no screens, no tables, no diagrams, no prompts written before today."; must use at least one of Database, Auth, Storage, Edge Functions, Realtime; submit a live public URL + **public** GitHub repo + **your own connected Supabase account and project**; automatic check looks at whether commits are from today and whether the project existed before today; commit every feature; preview = auto video + the page's title, description and icon (set them before submitting); one entry, re-submitting resets votes. **Implication:** this repo and Supabase project were built before Adam's window and the project sits in an account he can't open, so the safe path is a fresh public repo + fresh Supabase project in Adam's own account at minute 0, rebuilt from the idea (no copying files). Adam's host has the final say.
- **Verify a manual deploy byte-for-byte:** `list_deployment_files` returns each file's SHA-1 as `uid`; compare with `sha1sum` of the local files.
- The site uses plain `fetch` to Supabase REST for B2 (no `supabase-js` yet). Auth and Realtime batches will add the client library.
- Test data convention: accounts named `zz_test_*`, deleted after each test, database checked back to clean.

## Rules for any agent working here

1. Follow `PREFERENCES.md`. Short version: lead with the outcome, label fact vs assumption, confirm before anything destructive or external, never commit secrets.
2. Schema changes go through a migration file in `supabase/migrations/` plus applying it; every new table gets RLS and explicit policies; run security and performance advisors after.
3. A batch is done only with three proofs: source commit, Vercel deploy `READY`, behaviour checked on the live page. Record them in `BATCHES.md`.
4. Plan with the forecast method in `.claude/skills/forecast/SKILL.md` (after each interpretation, forecast 1–3 moves ahead: ADD / REMOVE / ENHANCE, cumulative). Put forecasts in `PRD.md` section 12.
5. **Keep this file and `PREFERENCES.md` current.** At every checkpoint, and whenever a decision, constraint or preference changes, update both in the same commit as the work. Update "Last updated", Status, Waiting-on, Gotchas, and add a Handoff log line.
6. Don't invent product scope. Park ideas in `KIV.md`.

## Open decisions (defaults in `PRD.md` section 11)

D5 😂 not in score (default) · D6 email/handle/logo inputs (blocking B2) · D7 show a one-line reveal before the Instagram redirect (default yes) · D8 title and tagline adopted · D9 Impact-style system font stack.

## Handoff log (newest first)

- 2026-12-10 · Claude · Adam made the repo public (verified: GitHub API `visibility: public`, page opens signed out). Remaining submission items: connect the Supabase project from the account that owns it; Adam's city/window.
- 2026-12-10 · Claude · Pre-submit check: 12/12 live items answerable (`tests/items_live.cjs`), repo history clean of secrets/emails. Submission blockers told to Adam: repo must be public (awaiting his OK), Supabase project must be connected from the account that owns it, and the build-during-the-event rule depends on his city/window.
- 2026-12-10 · Claude · B4 + B5 built and deployed from GitHub (`dpl_79PgTuecLCEfSt62L3mGKZeV47YV`). Name is required: type it or 🎲 generate (Adam's request). 47/47 end-to-end on the live URL; test data removed. Next: B6 (realtime + big screen). Still open: TikTok links, Adam's city/window, `host` nickname/typos.
- 2026-12-10 · Claude · Adam added an aura leaderboard and a brain-rot voice for commenting, and asked how to keep videos and questions balanced. Planned as PRD M18–M20 (interleaved grid, equal per-item spotlight bonus, dead-chat steering). B4/B5 scopes updated. Waiting on Adam's go.
- 2026-12-10 · Claude · B3 pivot schema applied and verified (27/27 API checks, IP limit seen, test data removed). Adam approved the 6 videos + 6 questions and answered the questions himself (seeded as `host`). TikTok: Claude can't reliably find or watch specific TikToks; asked Adam for links; schema already supports `provider='tiktok'`. Next: B4 item page.
- 2026-12-10 · Claude · Pivot agreed with Adam: no sign-up (nickname + browser id), content = curated weird short videos + questions for the hackers, each with its top 🔥 comment spotlighted, plus moderation (blurred tap-to-play videos, filtered and reportable comments). Plan in PRD M13–M17 and BATCHES re-plan; content proposal in `CONTENT.md` awaiting Adam's approval. Still waiting on Adam's city/window.
- 2026-12-10 · Claude · Turned off Vercel Authentication (production public, anonymous GET 200). Ran `tests/b2.cjs` against the live URL: 25/25, including a real write to `logo_clicks` (test row deleted). Read the Builder Day rules: see Gotchas; asked Adam for his city/window.
- 2026-12-10 · Claude · B2 first iteration built (design system, Spotlight Wall with labelled sample data, live/join placeholders, Supabase-wordmark easter egg, say-hi fallback), 25/25 local checks, deployed and byte-verified. Open: production visibility decision, email address, Adam's phone check. Next: B3 screens (sign-up/sign-in).
- 2026-12-10 · Claude · B1 database done and verified; `signup` Edge Function deployed and tested; design direction, title/tagline and delivery plan written (PRD v0.4); `AGENTS.md` and standing update rule added. Next: B2, once Adam supplies the three inputs.
