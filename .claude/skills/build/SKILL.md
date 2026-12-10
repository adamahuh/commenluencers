---
name: build
description: Use when the user types a build-day command (LD, plan, go/Automata, change, resume, test, ANA, SS, visualise, vis3, Vision, placeholder, manual batch, KIV) or is planning, building, checkpointing, testing or shipping a feature in this Supabase + Vercel repo.
---

# Build-day commands

Solo build: Supabase backend, Vercel hosting, GitHub source. Command meanings are adapted from
`adamahuh/founder-agent-handover` @ `7315dbb`. Multi-agent commands (cross-resume, borealis,
access) and the model-routing workflows were dropped. Read `PREFERENCES.md` first.

## Commands

| Command | What to do | Allowed to change |
|---|---|---|
| `LD` | Inspect, diagnose and plan. Report what's true now and the next useful action. | Nothing (read-only) |
| `plan` | Inspect the baseline, then run **forecast** move by move. Output the scope, sections, batches, the done-check for each batch, and open decisions. Update `BATCHES.md`. | Docs only |
| `Automata` / `go` | Do every approved batch in order: build → focused check → commit + push → confirm the Vercel deploy is `READY` → check the live URL. Keep going without asking per batch. If a batch is blocked, save it as blocked and continue with independent batches. | Code, Supabase migrations, push, Vercel deploy |
| `change` | Checkpoint: commit and push all work, including unfinished work. Update `BATCHES.md` with done / in progress / pending / blocked, the evidence, and the next action, and update `AGENTS.md` (status, waiting-on, gotchas, handoff log) and `PREFERENCES.md` (any new preference). Read back the remote commit. | Repo + docs |
| `resume` | Read `BATCHES.md`, compare it with git, the Supabase schema and the latest Vercel deploy, reconcile the differences, and name the next action. | Status docs only |
| `test` | Test the real surface: the live Vercel URL, or the preview deploy. List the build, the starting state and the expected result. Cover the normal, error and repeated-action paths, and mark each feature pass / fail / blocked / not tested. | Nothing in prod data |
| `ANA` | After a section's last batch: one combined review of source, behaviour and rendered states. Verdict is **meets standard**, **needs correction** or **not verified**, plus what's missing and what could be cut. | Nothing (review only) |
| `SS` | Screenshot the actual page and show it inline. | Nothing |
| `visualise` | Short structure plan, then a sketch: Mermaid for flows and data, HTML/CSS for layout. | Nothing |
| `vis3` | `visualise` as three static frames (start / middle / finish), labelled as proposals. | Nothing |
| `Vision` | Show real rendered evidence, before and after if both exist. Mockups only prove intent. | Nothing |
| `placeholder` | Build the template with labelled fill-in fields. Keep supplied copy and mark sample copy. | Code |
| `manual batch` | Give me a test script (starting state → steps → expected result). Record the results once I report them. | Nothing |
| `KIV` | Add the idea to `KIV.md`, with the decision that would bring it back. | `KIV.md` |

A narrower instruction from me always wins, e.g. "local only" or "don't deploy".

## Batch loop (Automata)

For each batch in `BATCHES.md`:

1. **Forecast check.** Re-read the cumulative forecast. Pull in the `+1` deltas, and drop anything that is now invalidated.
2. **Build.** Make the smallest complete change. Reuse what exists. Handle the error and empty states.
3. **Supabase.** Schema changes go through a migration, never ad-hoc DDL. Every new table gets RLS enabled with explicit policies. Run the advisors after DDL.
4. **Check.** Build or typecheck locally, and run any SQL the batch depends on.
5. **Ship.** Commit and push, wait for the Vercel deployment to reach `READY`, then open the live URL and exercise the batch's done-check.
6. **Record.** Mark the batch in `BATCHES.md` with its evidence (commit, deploy id, what was checked) and status. Update `AGENTS.md` and `PREFERENCES.md` in the same commit.

After the last batch, run a validation pass covering every shipped feature on the live URL, then run `ANA`.

## Proof per batch

Report these separately for every batch: **source** (commit) · **deploy** (Vercel id + `READY`) ·
**behaviour** (what was clicked or queried on the live URL, and the result). Something missing
means the batch isn't done.
