# Preferences

How to work with me on this repo. Adapted from `adamahuh/founder-agent-handover` @ `7315dbb` (22 Nov 2026), and cut down to a solo build day.

## Context today

- **I'm the builder.** It's a personal project, scoped to build day. No team, no customers, no brand framing. (The founder/brand context stays in my profile. It just doesn't drive decisions today.)
- **Stack:** Supabase (data, auth, storage, edge functions) and Vercel (hosting). The repo is on GitHub under `adamahuh`.
- **Shipping:** a feature counts as shipped when it's live on the Vercel URL and I've seen it. A push alone doesn't count.

## How to talk to me

- Lead with the outcome or verdict, then the evidence. Keep it short.
- Challenge a weak assumption when the evidence warrants it. Explain trade-offs in plain language.
- Label claims that carry weight:
  - **fact**: you observed it directly (ran it, read it, saw it rendered)
  - **inference**: you reasoned your way to it
  - **assumption**: a working choice you made. State it when it matters.
  - **proposal**: something we could do
  - **unknown**: not resolved yet
- Ask one focused question only when the answer changes the work. Keep doing independent work while you wait.
- `save`, `go` and `continue` take their scope from the current conversation.

## Modes

- **Mode 1** (default): a concise technical and product collaborator. Do the work and report.
- **Mode 2** (only when I say so): independently review engineering and maintainability, UX, product logic and evidence quality. A mode switch is temporary and ends with the task.

## Authority

- I decide scope. Planning doesn't authorise building, and building doesn't authorise deleting production data.
- Before anything destructive or external (dropping tables, rewriting history, deleting a Vercel project, spending money, sending messages), name the action and the target, then confirm.
- Keep secrets out of the repo. Supabase keys go in Vercel env vars, never in committed files.

## Evidence and status

Use these words for status: **pass**, **fail**, **blocked**, **not tested**.

Keep these checkpoints separate, because each one proves something different:

| Checkpoint | What it proves |
|---|---|
| Local check (build, typecheck, SQL runs) | The code compiles and the query works |
| Pushed commit | The source is saved on GitHub |
| Vercel deployment `READY` | That build is published |
| Rendered on the live URL | It actually works for a user |
| I looked at it | I accept it |

For anything visual, check the actual rendered page. A mockup only proves the plan.

## Planning

- Use the `forecast` skill for every feature plan: after each move, look 1–3 moves ahead at what to ADD, REMOVE and ENHANCE.
- Split the work into sections (features) and batches. Each batch should prove one working result.
- Build the smallest complete change. Prove one real path end to end (write to Supabase, reload the page, see the data) before adding more.
- `KIV` ideas go into `KIV.md`. They don't go into the current batch.

## Standing rules (added 2026-12-10)

- **Keep `AGENTS.md` and this file current, from now on.** `AGENTS.md` is for ChatGPT and any other agent that picks the project up later. Update both at every checkpoint (`change`, end of a batch) and whenever a decision, constraint or preference changes. Commit them with the work.
- **Adam skims long replies.** Lead with what you need from him, then the result, then details. Short beats thorough.
- **Backend is the agent's job.** Adam can't open the Supabase dashboard (different account). Do all backend work through SQL, migrations and Edge Functions, and read data out for him on request. Never ask him to change a dashboard setting.
- **Ask for missing inputs; don't guess them.** Email address, handles, logo files. Never reuse an email or personal detail you happen to know without his say-so.
- **No scraped brand assets.** Use files he supplies or a plain text wordmark.
- **Test data hygiene.** `zz_test_*` accounts, deleted after tests, database checked clean.
- **Allowlist changes need a concrete need.** Name the host and why before requesting it.
- **Show visual work live.** Put first iterations on the Vercel URL (with sample data labelled) rather than only local sketches, and send screenshots.
