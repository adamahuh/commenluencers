# PRD — Commenluencers

Status: draft v0.6 (pivot + aura leaderboard + brain-rot voice + video/question balance) · 2026-12-10 · owner: Adam (solo builder, build day only)

## 1. One-line

A platform where the **commenter is the star**. People post creations, comment on each other's work, and compete to be crowned the top **commenluencer**, overall and per platform (YouTube, TikTok, Reddit…). On build day it doubles as a live game for every hackathon participant: comment on the hackathon itself, in niche topics, and crown the **funniest**.

## 1a. Title and catch description

| | |
|---|---|
| **Title** | **Commenluencers** |
| **Tagline** | The comment section is the main stage. |
| **Catch description** (page `<meta>`, share cards, hero) | Post it. Comment on it. Get 🔥'd. Crown the top commenluencer on every platform, and find out who's actually funniest at Build Day. |
| Tagline alternates | "Everyone's a creator. Only a few are commenluencers." · "Say it better. Get crowned." |
| Voice | Short, loud, deadpan. No corporate. Empty wall: "Nobody's been crowned yet. Go say something." Taken handle: "That handle's taken. Be more original." |

## 2. Interpretation

The source idea has three bullets. This is how each is read.

| Source bullet | Interpretation | Label |
|---|---|---|
| Celebrates commenters as "commenluencers", highlighting the top commenters for platforms | Commenters get profiles, ranks and a stage. The ranking is the product. | assumption |
| Comment on each other's creations and compete for the top | Creations are posted natively here. Comments sit under them. Reactions on your comments earn your score. | assumption |
| Spotlight the top commenluencer from each other platform | A creation is tagged with the platform it lives on. Each platform tag gets its own champion: the top-scoring commenter on creations with that tag. **No scraping of other sites in v1.** | assumption, biggest call in this doc |
| *(added)* Communal activity: everyone at the hackathon engages, finds the best comment in a niche, comments on the hackathon, finds the funniest | Build Day is a live event room. Niche topics (#supabase, #demo-fails…) are arenas alongside platforms. A separate 😂 reaction crowns the **funniest** comment. | assumption |
| *(added)* Bonus: clicking a logo like Supabase leads to the founder's Instagram | Sponsor-logo easter egg: click, see a one-line "surprise" reveal, then `instagram.com/cognoscene` opens. | assumption (handle spelling to confirm, D6) |
| *(added)* Maybe a direct email pre-message: "what's your start-up?" | A "say hi" `mailto:` link with subject and body pre-filled, so the sender answers the question. Optional in-app form as an alternative. | assumption (address needed, D6) |

**The call that matters most:** "other platforms" could mean pulling real comment sections from YouTube, TikTok and others. That needs per-site APIs, terms-of-service review and rate limits, and it isn't a build-day job. v1 reads it as *platform = where the creation lives*, which delivers the same spotlight with data we own. External ingestion goes to `KIV.md`.

## 3. Users

| Who | Wants | v1 |
|---|---|---|
| Commenter | To be seen, ranked and crowned | core |
| Creator | Thoughtful comments on their work | core (posts creations, reacts to comments) |
| Visitor (signed out) | To see who's winning | read-only Spotlight Wall |

## 4. Scope

**In v1**
- Sign up, sign in, pick a `@handle`.
- Post a creation: title, platform tag, link to where it lives, optional image.
- Comment on a creation (≤ 500 chars) and reply one level deep.
- React 🔥 to someone else's comment.
- Scoring, overall leaderboard, per-platform spotlight, weekly seasons.
- Spotlight Wall home page, public profile page, hall of fame.
- Live **Build Day room**: realtime feed and leaderboard, niche arenas, a Funniest award (😂).
- Logo easter egg (Supabase first) that opens @cognoscene on Instagram; "say hi" email link.

**Not in v1** (→ `KIV.md`)
- Importing or scraping comments from other sites.
- Claiming or verifying an external-platform identity.
- Follows, DMs, notifications, moderation tooling, share cards.

## 5. Scoring (draft, change in D3)

For each comment: `points = (distinct reactors, excluding the commenter) + 3 if the creator reacted`.
Excluded from score: comments on your own creations, and reactions from yourself.
A commenluencer's score = sum of points on their comments within the window (default: this week; tab for all-time).
Volume alone earns nothing, so spamming doesn't climb.
Only 🔥 counts toward score. 😂 is a separate award: **Funniest** = the comment with the most distinct 😂 (per arena and overall). Reacting 😂 to your own comment is blocked too (D5).

## 6. Screens

1. **Spotlight Wall** (home): one champion card per platform plus the overall top 10. Defaults to "this week".
2. **Creation page**: the creation, then the comment thread with 🔥.
3. **Profile `/@handle`**: score, rank, best comments, platforms they win on.
4. **Post a creation** form.
5. **Hall of fame**: past weekly champions.
6. **Sign in / up**.
7. **Live room** (`/live`): during the event, the feed and a live leaderboard side by side, plus Funniest of the day.
8. **Logo strip** (footer and Wall header): sponsor logos; click = easter egg.

## 7. Data model (Supabase, all tables RLS-on)

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` (= auth user), `handle` unique, `display_name`, `avatar_url`, `bio` | auto-created by trigger on signup |
| `arenas` | `slug` pk, `name`, `kind` (`platform` or `niche`), `sort` | replaces `platforms` (M6). Platforms seeded: youtube, tiktok, instagram, reddit, x, twitch, other. Niches seeded: supabase, vercel, demo-fails, ideas, hot-takes |
| `creations` | `id`, `author_id`, `arena_slug` fk, `event_slug` fk null, `title`, `source_url`, `media_path`, `created_at` | public read, owner write |
| `comments` | `id`, `creation_id`, `author_id`, `parent_id` null, `body` (1–500), `created_at` | public read, authed insert as self |
| `reactions` | pk (`comment_id`, `user_id`, `kind`), `kind` (`fire` or `lol`), `created_at` | policy: cannot react to own comment (either kind) |
| `champions` | pk (`season_start`, `arena_slug`), `user_id`, `score` | weekly snapshot; arena `all` = overall |
| `events` | `slug` pk, `title`, `starts_at`, `ends_at` | seeded: `build-day` |
| `logo_clicks` | `id`, `logo`, `created_at` | anon insert-only; counts which logos get tapped |
| `startup_replies` | `id`, `name`, `startup`, `contact`, `created_at` | optional alternative to email (M9); anon insert-only, read via dashboard only |

Views or RPCs: `comment_points`, `leaderboard(window, arena)`, `spotlight(window)`, `funniest(window, arena)`. Realtime enabled on `comments` and `reactions`.
Storage: bucket `creations` (public read, owner write, 5 MB cap).

## 8. Stack (draft, change in D2)

Plain static site (HTML + ES modules + `supabase-js` from a CDN), no build step. Reason: until Vercel is linked to GitHub, each deploy is uploaded through the agent, and a small no-build site keeps that cheap and fast. Revisit (Next.js) once Git deploys are on.

## 8a. Design direction (proposal)

Sketch: `design/spotlight-wall-sketch.html` (sample data, desktop and phone checked for layout overflow).

- **Feel:** tabloid meets trading card. Huge condensed caps, hard 2px borders, offset shadows, "CHAMP" stickers. Loud on purpose.
- **Colour (two accents, each with one meaning):** background `#0b0b0c`, panel `#141416`, text `#f4f1ea`, dim `#8b8b93`. **Acid `#d4ff2a` = score, 🔥, primary buttons.** **Hot pink `#ff3d8b` = funniest, 😂, "live".**
- **Type:** display = an Impact-style system stack (no font download, fast on venue wifi); body = system UI; labels = monospace caps.
- **Components:** champion card, leaderboard row, Funniest card, comment bubble, 🔥/😂 buttons, segmented toggle (this week / all-time), logo strip, Join button.
- **Rules:** mobile-first (people join on phones), tap targets ≥ 44px, visible focus rings, reduced-motion respected, text contrast checked.
- **Phone vs big screen:** phone `/live` = tabs (Feed | Board). From 900px wide, feed and board sit side by side. A `?tv=1` mode (large type, no inputs) is for a projector.
- **Avatars:** generated from the handle (initial on a coloured block). No uploads in v1.

## 8b. How we bring it to life

**Files (no build step):** `index.html`, `css/tokens.css`, `css/app.css`, `js/main.js` (hash router: `#/`, `#/live`, `#/c/:id`, `#/@handle`, so Vercel needs no rewrites), `js/supabase.js` (client), `js/views/*.js`, `js/components/*.js`, `assets/`.
**Data:** `supabase-js` straight from the browser; row-level security does the protecting; scoring runs in the database (views and RPCs); Realtime for `/live`.
**Server code:** only the `signup` Edge Function (done) plus SQL functions. Everything else is database rules.
**Per-batch ritual:** build → test locally in headless Chromium against the real Supabase project (two browser contexts for realtime) → commit and push → deploy to Vercel → check the live page through Vercel's fetch tool (this container can't open `vercel.app` directly) → you click through a short manual script → record evidence.
**Test hygiene:** tests create `zz_test_*` accounts and delete them afterwards, and the database is checked clean.
**Known cost:** until Vercel is linked to GitHub, each deploy is uploaded through the agent. Keeping files small and splitting JS by view keeps that cheap; linking GitHub in Vercel removes the cost.

## 9. Done means (build day)

All of this works on the live Vercel URL, signed in as two different test users:
1. User A posts a creation tagged YouTube.
2. User B comments; User A reacts 🔥 (counts 3 points).
3. The Spotlight Wall shows User B as YouTube champion with the right score.
4. User B reacting to their own comment changes nothing (rejected).
5. A signed-out visitor can see the wall but can't post.

## 10. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Fake accounts farm reactions | Leaderboard is meaningless | only distinct reactors count; per-user comment rate limit (B6); manual hide |
| Supabase built-in email is heavily rate-limited | Signups stall during the demo | no email at all: handle + password through an Edge Function (D1) |
| Empty wall looks dead | Weak first impression | labelled demo seed data, easy to wipe |
| Free plan: 2 active projects | No room to spare | note only |

## 11. Open decisions (defaults let us start now)

| # | Decision | Default |
|---|---|---|
| D1 | Auth method | **Decided:** handle + password, no email. The Supabase project is under a different account from Adam's dashboard login, so no dashboard settings are used. A `signup` Edge Function creates confirmed users. No password recovery for build day. |
| D2 | Stack | Plain static site, no build |
| D3 | Score weights | 1 per other reactor, 3 for creator reaction, weekly window |
| D4 | Public or private product | Public read, signup to participate |
| D5 | Does 😂 count toward the commenluencer score? | No. 🔥 = score, 😂 = Funniest award only |
| D6 | Logo and email details | Instagram `https://instagram.com/cognoscene`. **I need the email address you want on the link.** I won't use one from your account unless you say so. Logos: a text wordmark, or a file you give me; I won't pull brand assets from the web. |
| D7 | Easter-egg honesty | Show a one-line reveal ("psst, this one goes to @cognoscene") before opening, and label the link for screen readers. Your call. |
| D8 | Title and tagline | **Commenluencers** / "The comment section is the main stage." (adopted; alternates in 1a) |
| D9 | Display font | Impact-style system stack, no download. A web font is a later upgrade. |

## 12. Forecast log

Each move is one interpretation. After each, the forecast looks 1–3 moves ahead from **all moves so far**. `✓` = absorbed into the plan and assigned to a batch.

### M1 — The commenter is the star: profiles and ranks centre on commenters, not creators
Cumulative: M1

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `profiles` (handle, avatar, bio) + signup trigger; public page `/@handle` | creator-centric features (follower counts, creator dashboards): never build | — |
| +2 | `comments` table; commenter stats on profile | — | handle uniqueness + format check |
| +3 (speculative) | rank badges ("Top 3 this week") | — | — |

Next move: M2 — where do comments live?

### M2 — Creations are posted natively here, and comments live under them
Cumulative: M1 + M2

Reconcile
- ✓ `profiles` and trigger → B1/B2
- → `comments` table → B1

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `creations` (title, source_url, media_path); `comments` (≤500, `parent_id`); Storage bucket `creations` | "my creations" as the main profile content (M1: commenter is the star, so demote to a tab) | RLS: owner-only edit/delete on creations |
| +2 | `reactions`; feed of creations | — | comments index on `(creation_id, created_at)` |
| +3 (speculative) | reply notifications; report/hide comment | — | — |

Collisions: none. Next move: M3 — what makes someone *top*?

### M3 — Rank = reactions your comments earn from others (creator's counts 3×), not volume; self-reactions and own-creation comments excluded
Cumulative: M1 + M2 + M3

Reconcile
- ✓ `creations`, `comments`, `reactions`, bucket → B1, B3, B4
- → feed → B3

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | view `comment_points`; RLS policy blocking self-reactions | comment count as a *ranking* field (keep as a stat only) | `comments` insert policy: authed as self only |
| +2 | `leaderboard(window)` RPC; indexes on `comments(author_id)`, `reactions(comment_id)` | — | — |
| +3 (speculative) | per-user comment rate limit trigger; time-decay on old reactions | — | — |

Collisions: none. Next move: M4 — what are the "platforms"?

### M4 — A platform is a tag for where a creation lives; each platform's spotlight is its top-scoring commenter; no scraping in v1
Cumulative: M1 + M2 + M3 + M4

Reconcile
- ✓ `comment_points`, `leaderboard` → B5
- → rate limit → B6

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `platforms` seeded; `creations.platform_slug` NOT NULL fk; platform picker on post form | external comment scraping / ingestion (parked to KIV) | `leaderboard(window, platform)` gets a platform filter |
| +2 | `spotlight(window)` (rank 1 per platform, window function); platform pages | global-only board as the sole board (becomes the "Overall" tab) | index on `creations(platform_slug)` |
| +3 (speculative) | external-handle claiming; YouTube/Reddit comment import | — | — |

Collisions: **M4 narrows source bullet 3.** The literal reading (champions of other sites' own comment sections) loses and is parked. Next move: M5 — how does the competition stay fresh?

### M5 — Competition runs in weekly seasons; the home page is the Spotlight Wall; past champions are kept
Cumulative: M1 + M2 + M3 + M4 + M5

Reconcile
- ✓ `spotlight`, platform filter → B5
- → platform pages → B5/B6

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `champions` snapshot table; Spotlight Wall home; `window` = `date_trunc('week', reaction.created_at)` | all-time-only default (default becomes "this week", all-time is a tab) | index on `reactions(created_at)` |
| +2 | Hall of fame page; weekly snapshot job (pg_cron if available, otherwise an on-demand function) | — | — |
| +3 (speculative) | share card per champion; streaks | — | — |

Collisions: none. Next move: M6 (added by Adam: the hackathon itself).

### M6 — Build Day is a live event room: every participant posts and comments on the hackathon itself, in niche topics (arenas like #supabase or #demo-fails) alongside platforms
Cumulative: M1–M6

Reconcile (from M5)
- ✓ `champions` snapshot, Spotlight Wall → B6
- → hall of fame, snapshot job → B8

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `events` (seed `build-day`); `creations.event_slug`; Realtime on `comments` and `reactions` so the room updates live | — | `spotlight` and `leaderboard` take an event filter |
| +2 | `arenas` (`kind`: platform or niche) with niche seeds; arena picker; `/live` room (feed + live leaderboard side by side) | **`platforms` table** (renamed to `arenas`, rows migrated) | index on `creations(arena_slug, event_slug)` |
| +3 (speculative) | host/moderator role; join-by-QR on the day | — | per-event comment rate limit |

Collisions: M6 renames M4's `platforms` to `arenas`. M4's meaning (a tag with its own champion) stands, only the table name changes. Next move: M7 — the "funniest" part.

### M7 — Funniest is a second award: a separate 😂 reaction crowns the funniest comment per arena and overall
Cumulative: M1–M7

Reconcile (from M6)
- ✓ `events`, Realtime → B7
- ✓ `arenas` replaces `platforms` → B1 (built that way from the start, no migration needed)

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `reactions.kind` (`fire`, `lol`); `funniest(window, arena)` RPC; 😂 button | single-kind reaction primary key (becomes comment + user + kind) | `comment_points` counts only `fire`; self-react block covers both kinds |
| +2 | "Funniest of the day" card on the Wall and in `/live` | — | index on `reactions(kind, created_at)` |
| +3 (speculative) | timed reveal at the end of the event ("and the funniest is…"); funniest *person* award | — | — |

Collisions: M7 narrows M3. Rank is now 🔥 only, so 😂 never inflates the commenluencer score (D5). Next move: M8 — the logo bonus.

### M8 — Logos on the page are an easter egg: clicking a sponsor logo (Supabase first) opens @cognoscene on Instagram, after a one-line reveal
Cumulative: M1–M8

Reconcile (from M7)
- ✓ `reactions.kind`, `funniest` → B5, B6
- → timed reveal (speculative) → KIV

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | logo strip component driven by a small config (name, image, destination); click handler shows the reveal, then opens `instagram.com/cognoscene` in a new tab | — | footer and Wall-header placement |
| +2 | `logo_clicks` table (anon insert-only) to count taps per logo | — | link `aria-label` names the real destination; keyboard-focusable |
| +3 (speculative) | more logos (Vercel…), each with its own destination; random logo per load | — | — |

Collisions: a link that looks like Supabase but goes to your Instagram is a trust trade-off. The reveal and the aria-label keep it playful rather than deceptive (D7). Logos use a text wordmark or a file you supply, not scraped brand assets (D6). Next move: M9 — the email.

### M9 — Visitors can email the founder from a pre-filled "what's your start-up?" message
Cumulative: M1–M9

Reconcile (from M8)
- ✓ `logo_clicks`, aria-label → B2
- → more logos → KIV

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | "Say hi" `mailto:` link: subject "Hello from Build Day", body "What's your start-up?" for the sender to answer; sits next to the logo reveal | — | — |
| +2 | optional `startup_replies` form (name, start-up, contact) saved to Supabase, as an alternative to email | the raw email address in the page source, if you choose the form (spam harvesters read page source) | RLS: anon insert-only; you read replies in the Supabase dashboard |
| +3 (speculative) | CSV export of replies; auto-thank-you | — | — |

Collisions: none. Next move: M10 (design, added by Adam).

### M10 — Design is mobile-first: participants join on phones at the event, and the same app also works on a projector
Cumulative: M1–M10

Reconcile (from M9)
- ✓ logo strip, say-hi → B2
- → `startup_replies` form → B8

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `css/tokens.css`; responsive grid; 44px tap targets; comment composer pinned to the bottom on phones | hover-only interactions (tooltips); replaced by tap and visible labels | `/live` layout: tabs (Feed / Board) on phone, side by side from 900px |
| +2 | `?tv=1` big-screen mode (large type, no inputs, auto-refresh) | — | safe-area insets, sticky header height |
| +3 (speculative) | home-screen install (web manifest); QR poster page to join | — | — |

Collisions: none. Next move: M11 — what does it look like?

### M11 — Visual identity: tabloid meets trading card, dark base, acid green = score, hot pink = funniest, display caps type
Cumulative: M1–M11

Reconcile (from M10)
- ✓ tokens → B2
- → big-screen mode → B7

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | component styles (champion card, leaderboard row, Funniest card, comment bubble, reaction buttons); favicon | the grey placeholder page now live on Vercel (replaced in B2) | contrast and visible focus rings checked in the browser |
| +2 | generated avatars (initial on a coloured block, from the handle) | avatar upload; `profiles.avatar_url` stays unused in v1 | `prefers-reduced-motion` handling on the live pulse and any reveal |
| +3 (speculative) | animated "CROWNED" reveal; sticker set | — | — |

Collisions: M11 makes avatar upload unnecessary, so `profiles.avatar_url` is parked. Next move: M12 — how does it sound?

### M12 — Voice: short, loud, deadpan; title "Commenluencers", tagline "The comment section is the main stage."
Cumulative: M1–M12

Reconcile (from M11)
- ✓ favicon, components → B2
- → "CROWNED" reveal → KIV

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `<title>`, meta description, share tags (OG), microcopy for empty, error and success states | placeholder copy ("placeholder · live from Vercel · Supabase next") | sign-up and form messages rewritten in the voice (keep them clear first) |
| +2 | static share image (1200×630) | — | — |
| +3 (speculative) | per-champion share text | — | — |

Collisions: none. Next move: M13 (added by Adam).

### M13 — No sign-up: you type a nickname and go; the browser remembers you
Cumulative: M1–M13

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `visitor_id` (random, kept in the browser) + `nickname` on comments and reactions | `signup` Edge Function, sign-in screens, password accounts (D1 reversed) | RLS: anonymous visitors may insert comments and reactions, with checks |
| +2 | per-visitor and per-IP rate limits | `profiles` as the identity source | one reaction per visitor per comment per kind |
| +3 (speculative) | "claim your nickname" | — | — |

Collisions: **M13 reverses D1** (handle + password). M3's "distinct reactors" now means distinct browsers, which someone can fake by clearing storage. Accepted for a room game; limits make it costly.

### M14 — Content is short weird videos; each gets a comment thread, and its top 🔥 comment is spotlighted big
Cumulative: M1–M14

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `items` table (videos for now); item page with embedded player, comments, 🔥/😂; spotlight card per item | user-posted creations, image uploads (Storage), arenas/platform tags, weekly seasons | Spotlight Wall = one card per item showing its top comment |
| +2 | big-screen mode with every item's top comment | overall commenluencer ranking as the headline (kept as a small "most 🔥 overall" list) | Realtime so spotlights change in front of the room |
| +3 (speculative) | vote for the next video | — | — |

Collisions: M14 replaces M2 (creations) and narrows M4/M6 (arenas). Much smaller build.

### M15 — Questions for the hackers sit alongside the videos; answers are comments, and the top 🔥 answer is spotlighted
Cumulative: M1–M15

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `items.kind` (`video` or `question`); seeded questions | — | item page renders a big question instead of a player |
| +2 | "What's your start-up, in 5 words?" as a question (covers the old "say hi" intent) | `startup_replies` form (superseded) | — |
| +3 (speculative) | host rotates a "question of the moment" on a timer | — | — |

### M16 — More videos and questions, each with its own spotlight
Cumulative: M1–M16

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | 5–6 videos + 6 questions seeded | autoplay | embeds load only on tap (fast on venue wifi) |
| +2 | next/previous item navigation, swipe on phone | — | Wall grid scales to ~12 items |
| +3 (speculative) | hidden admin page to add items | — | — |

### M17 — Keep it appropriate: curated, approved videos behind a blurred cover; comments filtered and reportable; the big screen never shows a flagged comment
Cumulative: M1–M17

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `items.approved` (Adam signs off each video) and `items.sensitivity` (`none` or `mild`); tap-to-play blurred cover, "loud" label on mild ones; `youtube-nocookie` embeds; moderation trigger: masks profanity, rejects slurs; `reports` table | showing raw user text with no filter | spotlight and Funniest exclude reported or masked comments |
| +2 | comment auto-blurs (tap to reveal) at 2 reports, hidden at 5 | — | host hide (done by the agent via SQL on request) |
| +3 (speculative) | AI moderation | — | — |

Collisions: none. Next move: M18 (added by Adam).

### M18 — A leaderboard of commenters: aura = 🔥 your comments earn from others, plus a bonus for every spotlight you hold
Cumulative: M1–M18

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `leaderboard()` RPC grouped by visitor (shows latest nickname): aura = distinct 🔥 from others + **5 per item where you hold the top comment**; `most_cooked()` = most 😂 comments | per-arena champion cards (arenas are gone) | masked, blurred and hidden comments earn no aura |
| +2 | "your rank" chip for the current visitor | sample-data wall (replaced by real data) | tie-break: earlier comment wins |
| +3 (speculative) | per-item mini leaderboards | — | — |

Collisions: M18 brings back M1's "commenter is the star" in a simpler form (no profiles, no seasons).

### M19 — The whole commenting experience speaks brain rot (kept playful, never crude)
Cumulative: M1–M19

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | copy deck: **Aura Leaderboard**, "+aura", **MAIN CHARACTER** sticker on spotlights, **MOST COOKED 💀** (funniest), "dead chat 💀" empty states, "say something with rizz…" placeholder, "this ain't it" (report), "negative aura" (self-react), "chill, you're speedrunning" (rate limit) | tabloid-only wording on comment UI ("CHAMP", "pts") | server error messages rewritten in the voice; every button keeps a plain-English `aria-label` |
| +2 | rotating brain-rot loading lines | — | — |
| +3 (speculative) | sound bite on a new spotlight | — | — |

Guardrails: no sexual or slur-adjacent slang (e.g. no "gyatt"); clarity beats slang when a message tells someone what to do.

### M20 — Videos and questions stay balanced: equal space, equal rewards, and the app steers people to whichever side is quiet
Cumulative: M1–M20

| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | one interleaved grid (video, question, video, question…), same card size, each card showing its top comment; "Next" alternates kinds | separate video and question sections | spotlight bonus (+5 aura) is per item, so a top video comment is worth as much as a top answer |
| +2 | "dead chat 💀" badge on the least-commented items and a "feed the void" button that jumps to the quietest item; per-kind comment counts in an agent query | — | comment box sits right under the video so people comment while it plays |
| +3 (speculative) | big screen alternates video and question every 20 s | — | host pins an underdog item |

Collisions: none. Horizon exhausted. Next: B4 with the M19 copy and M20 layout.
