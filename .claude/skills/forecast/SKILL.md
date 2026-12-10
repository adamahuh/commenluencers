---
name: forecast
description: Use when planning a new feature, writing a PRD or batch plan, or making any multi-step product/build decision. After every interpretation ("move") of the feature, forecast 1–3 moves ahead what will need to be ADDED, REMOVED and ENHANCED, cumulatively (move 1 → forecast; move 2 → forecast from 1+2; and so on). Triggers on "plan this feature", "forecast", "what's next", "PRD", "batch plan", "spec this out".
---

# Forecast

Plan features like chess: every time you commit to an interpretation, look 1–3 moves ahead
and say what the board will need next. The forecast is cumulative — each new one is computed
from **all moves so far**, not just the latest.

## Vocabulary

- **Move** — one interpretation or decision about the feature. Examples: "drops are time-boxed",
  "auth is magic-link only", "media lives in Supabase Storage, not Cloudinary".
  One move = one sentence. If you need two sentences, it's two moves.
- **Horizon** — how far ahead you look: `+1` (next move, high confidence), `+2` (medium),
  `+3` (speculative — call it out as such).
- **Delta** — a forecasted change, always one of:
  - `ADD` — new table, column, policy, function, route, component, job, env var, doc
  - `REMOVE` — something that the moves so far make dead, redundant or wrong
  - `ENHANCE` — something existing that has to get stronger (index, RLS rule, validation, UX state, test)

## Loop

For each move, in order:

1. **State the move.** `M<n>: <one sentence>`
2. **Reconcile the last forecast.** For every delta forecast at the previous step, mark it
   `✓ landed`, `→ still pending`, `✗ invalidated (why)`. Skip on M1.
3. **Forecast from the cumulative state (M1…Mn).** Look 1–3 moves ahead. For each horizon
   list ADD / REMOVE / ENHANCE. Empty buckets are fine — write `—`, don't invent work.
4. **Flag collisions.** If this move contradicts or undoes an earlier move, say so in one line
   and name which earlier move loses.
5. **Pick the next move.** Recommend the `+1` move you'd make next and why (one line).

Stop forecasting at `+3`. Beyond that it's guessing; say "horizon exhausted".

## Output format

```
### M2 — <move in one sentence>
Cumulative: M1 + M2

Reconcile (from M1 forecast)
- ✓ ADD drops table
- → ENHANCE RLS on media (not yet)
- ✗ ADD cron for drop close — invalidated: M2 makes close manual

Forecast
| Horizon | ADD | REMOVE | ENHANCE |
|---|---|---|---|
| +1 | `drop_items` join table | `projects.status` enum (superseded) | index on `drops.opens_at` |
| +2 | waitlist edge function | — | RLS: owner-only writes on drop_items |
| +3 (speculative) | Realtime channel for live stock | manual refresh button | — |

Collisions: none
Next move: M3 — define who can see a drop before it opens (gates +1 RLS work).
```

## Rules

- Be concrete: name the table, column, policy, route, component, or file. "Improve security" is
  not a delta; "ENHANCE: RLS on `media` — owner-only update/delete" is.
- REMOVE is mandatory to consider every move. Most plans only grow; this skill exists to catch
  what each new decision kills.
- Forecasts are cumulative: when M3 lands, re-read M1–M3 together. A delta that looked right
  after M1 may be wrong after M3 — that's the point of reconciling.
- Keep confidence honest. `+1` should be near-certain, `+3` must be labelled speculative.
- When used inside a PRD or batching doc, put each move's forecast under the section it affects
  and roll every `+1` delta into the next batch.
- Don't pad. 3–8 deltas per move is typical; 15 means the move was really several moves — split it.
