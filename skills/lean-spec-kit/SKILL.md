---
name: lean-spec-kit
description: Lean Spec Kit — lean spec-driven development where docs are truth and specs are work. Keeps one-fact-one-file product docs (PRODUCT.md, docs/) that describe what is true, and small vertical spec files (specs/) that record the current increment, with an explicit fold-back that turns shipped work back into updated docs. Includes an opt-in Auto queue mode for unattended Executor: agent specs (queue, branches, guard, independent verification). Use when the user mentions "lean spec kit", "spec kit", spec-driven development, "docs as truth", "auto queue", or wants to bootstrap product docs and a specs folder, open or verify a spec, close a spec by folding findings back into docs, run approved agent specs unattended, or audit docs/specs coverage and drift.
license: MIT
metadata:
  author: marianif
  version: "1.3.1"
---

# Lean Spec Kit

**`docs/` is truth. `specs/` is work.**

A project keeps its durable truth in a few short owning documents and its current
increment in one small spec. Specs never restate truth; they link it, record the
scope, contract delta, approach, tasks, verification and findings of one vertical
slice, then fold durable facts back into the owning docs before closing.

Works in any repo and any coding agent (OpenCode, Claude Code, Codex, Cursor,
Gemini CLI). Everything the method produces is in English.

## Pick the mode

| The user wants to… | Mode |
|---|---|
| set the method up in a new or existing repo | [Bootstrap](#bootstrap) |
| write the next increment as a spec | [Open the next spec](#open-the-next-spec) |
| implement or continue the active spec | [Work the active spec](#work-the-active-spec) |
| finish an increment and update the docs | [Close and fold back](#close-and-fold-back) |
| run approved agent specs unattended (opt-in repositories) | [Auto queue](#auto-queue) |
| verify the Auto queue setup is ready for this repo | [Auto queue](#auto-queue) |
| find drift, gaps or broken rules | [Audit](#audit) |

Read `references/workflow.md` when a mode needs more detail, edge cases or commit
guidance. Read `references/example.md` for a complete worked slice.

## The contract

- **Truth**: `PRODUCT.md` (what, why, for whom, scope, principles, metrics, risks)
  plus `docs/NN-name.md`, one owning topic per file (flow, model, surfaces, API,
  build, style…). One fact lives in exactly one file; other files link to it.
- **Work**: `specs/README.md` (rules, index, coverage map) and
  `specs/TEMPLATE.md`, plus a spec file per started increment.
- **One active spec at a time**: only one spec is `approved` or `doing`. Future
  increments are `pending` rows in the index only — no spec file yet.
- **Lifecycle**: `draft → approved → doing → verified`, or `dropped` with a reason.
  `verified` and `dropped` are frozen history and are never edited again.
- **Auto queue is opt-in**: only a repo with `## Auto queue` in `specs/README.md`
  uses the unattended mode (`Executor: agent`, multiple approved agent specs,
  `blocked`, `Runs`). Every other repo follows the base rules unchanged.
- **Covers**: each spec lists the truth it touches, citing document and section.
- **Findings** are append-only while `doing`: what was learned and what the docs
  must say instead.
- **Contract delta** is explicit: what changes relative to the truth docs, or `None`.
- **Fold-back**: durable facts (behavior, schema, UI copy, flags, versions,
  commands) go into the owning doc in the same commit as the work; then the spec
  becomes `verified` and the index and coverage map are updated.
- **ADR only for hard-to-reverse decisions**: `docs/adr/NNNN-slug.md`. Everything
  else stays in the spec.

## Bootstrap

Set the method up in a new or existing repository.

1. **Inspect the repo first.** Read the README, manifest, existing docs and recent
   commits. Never invent facts: if something is unknown, ask or leave it out.
2. **Propose the doc map.** Agree on the topics that deserve their own owning file
   (for example `01-flow.md`, `02-model.md`, `03-surfaces.md`, `04-api.md`,
   `05-build.md`). A small project needs fewer files; do not create empty docs.
   In an existing repo, document what is true today before planning changes;
   record a brownfield inventory as a spec if the current state is not yet written
   down.
3. **Create the truth docs** from `templates/PRODUCT.md` and
   `templates/docs/README.md`, filling them from the real repo. Put the
   one-fact-one-file reading table in `docs/README.md` and link it from the agent
   file.
4. **Create the work docs.** Copy `templates/specs/README.md` to `specs/README.md`
   and `templates/specs/TEMPLATE.md` to `specs/TEMPLATE.md`. Replace `<PROJECT>`
   and replace the sample index/coverage rows with the real plan: future
   increments are `pending` rows only.
5. **Update the agent file** (`AGENTS.md`, or `CLAUDE.md`/`GEMINI.md` if that is
   what the repo uses) using `templates/AGENTS.snippet.md`: the "Reading the docs"
   table and the "Spec-driven work (lean)" rules. Link, never duplicate, across
   multiple agent files.
6. **Wire the audit (optional, recommended).** Copy `scripts/spec-audit.mjs` from
   this skill to the repo's `scripts/spec-audit.mjs` and
   `templates/ci/spec-audit.yml` to `.github/workflows/spec-audit.yml`. Run
   `node scripts/spec-audit.mjs` and fix any error before closing bootstrap.
7. **Check the result**: every doc listed exists, links resolve, no fact appears in
   two docs, no spec file exists for a pending row, audit passes.

## Open the next spec

1. Confirm there is no `approved`/`doing` spec. If there is one, stop and resolve
   it first (finish it, or mark it `dropped` with a reason); there is only one
   active spec.
2. Take the first `pending` row in `specs/README.md` or the increment the user
   named. Do not open a later row.
3. Copy `specs/TEMPLATE.md` to `specs/NNNN-slug.md` using the next number.
4. Fill `Goal`, `Scope`, `Out of scope`, `Covers`, `Contract delta`, `Approach`
   (3–5 bullets), `Tasks` and `Verification`. Keep it a slice, not an essay.
   Everything the docs already say is linked under `Covers`, not repeated.
5. Add or replace the index row with a link to the file and status `draft`, and
   fill the coverage-map row for the truth this slice implements.
6. Set `approved` when the user approves, `doing` when work starts. Keep
   `Next step` on one line and update it as the slice moves.

## Work the active spec

- Work only within the active spec's scope. A new idea goes into `Out of scope`
  or the index as a pending row; it does not expand the slice silently.
- Check off tasks as they are actually done; keep `Next step` current.
- Add to `Findings` (append-only) as you learn: what changed, what the docs must
  say instead. Do not edit earlier findings.
- Keep the spec free of copied truth: if a fact changes, the owning doc is where
  it gets written (at fold-back). If the contract delta changes while working,
  update the spec's `Contract delta` and note it in `Findings`.
- If a decision is expensive to reverse, write `docs/adr/NNNN-slug.md` now; do not
  turn the spec into an ADR.

## Close and fold back

1. Every task is done or the remaining scope is explicitly moved out (pending row
   or dropped, with a reason).
2. Fold every durable fact into its owning doc: behavior, states, errors, schema
   fields, routes, flags, UI copy, versions, commands. Done in the same commit as
   the work or the closing commit.
3. `Contract delta` matches what was actually folded into the docs.
4. Hard-to-reverse choices have an ADR in `docs/adr/`.
5. Set the spec `Status: verified` and make `Next step` say the slice is complete.
   From now on the file is frozen history: never edit it again.
6. Update the index row status and the coverage map in `specs/README.md`.
7. Verify: links resolve, the same fact is not stated twice across docs, the
   coverage map has no orphan truth section that this slice should have covered.
8. Report what changed in docs, spec and index.

## Auto queue

Only for repositories that opted in with a `## Auto queue` section in
`specs/README.md`. It is a mode of this kit, not a second method: the base rules
still apply except the explicit overrides in `references/auto-queue.md`.

- A person approves specs with `Executor: agent` and `Kind: feature | fix`; several
  `approved` agent specs form the queue (lowest number first), only one is
  `doing`, `blocked` parks a spec for a human. Only `[blocking]` open questions
  stop work; non-blocking decisions go to `Findings`.
- `Verification` must contain fenced `bash`/`sh` blocks with scoped commands.
  Tests are never weakened to pass; correcting a wrong test needs
  `Test changes: allowed` in the approved spec header.
- A trusted workflow runs the agent in an isolated workspace without the push
  token, guards the diff, re-runs verification as an unprivileged user, then
  finalizes `verified`/`blocked`/`partial` and appends `Runs`:
  `- YYYY-MM-DD · agent · done|partial|blocked|failed · details`.
- Git: spec branch `feature/NNNN-slug` or `fix/NNNN-slug` from the integration
  train `auto/YYYY-MM-DD`; one morning PR to `main`; merge is human only.
- Wiring files live in `templates/auto-queue/` and `scripts/auto-queue.mjs`; the
  full rules, guard, trust boundary and audit additions are in
  `references/auto-queue.md`.
- Before enabling or before the first run, run the read-only setup check:
  `node scripts/auto-queue-check.mjs <repo>` (from this skill; `--offline` skips
  GitHub, `--json` for machines, `--strict` fails on warnings). It verifies repo
  wiring, workflow pins and permissions, OpenCode denies, queue eligibility, git
  state and the GitHub settings (Actions PR creation, secrets by name, main
  protection) with a concrete fix for every failure.

## Audit

Start with the mechanical checks. If the repo has `scripts/spec-audit.mjs`, run
`node scripts/spec-audit.mjs`; otherwise run this skill's copy with the repo root
as argument: `node <this-skill>/scripts/spec-audit.mjs <repo-root> [--strict]`.
It checks the index, statuses, one active spec, pending rows vs files, `Covers`
docs, every coverage map, frozen verified/dropped specs, the reading table and
local links. Metadata is accepted as bare `Status:` lines or `- **Status:**`
bullets; frozen verified/dropped specs are not held to the current template or
`Covers` links (history is not edited). A real post-verification edit is
acknowledged explicitly, with spec, commit and reason, in an optional
`specs/audit-exceptions.json`: `{ "frozenEdits": [ … ] }`. Fix every error;
handle warnings or explain why they are intentional.

Then review what a script cannot see. Read `specs/README.md`, every `specs/*.md`
and the truth docs; report concrete findings with file paths:

- durable facts in code or findings that never reached the owning doc;
- a truth section with no spec in the coverage map (gap), or a spec whose
  `Covers` points to nothing;
- the same fact copied into two docs, or specs restating truth instead of linking;
- docs that no longer match the code (drift);
- a hard-to-reverse decision with no ADR.

Propose the smallest fixes; do not rewrite history to make an audit pass.

## Files in this kit

- `templates/PRODUCT.md` — truth doc skeleton for product/why/scope.
- `templates/docs/README.md` — one-fact-one-file reading table.
- `templates/specs/README.md` — rules, index, coverage map.
- `templates/specs/TEMPLATE.md` — the spec template.
- `templates/AGENTS.snippet.md` — agent-file sections to paste.
- `templates/ci/spec-audit.yml` — GitHub Actions workflow template for the audit.
- `scripts/spec-audit.mjs` — zero-dependency mechanical audit (copy it into a
  repo's `scripts/` or run it with the repo root as argument).
- `references/workflow.md` — lifecycle, fold-back checklist, commit guidance and
  edge cases.
- `references/example.md` — a complete worked slice from open to verified.
- `references/auto-queue.md` — the opt-in Auto queue mode: fields, queue, guard,
  branches, trust boundary and audit additions.
- `templates/auto-queue/` — opt-in snippets (spec fields, specs README section,
  agent block, OpenCode config, prompt, workflow).
- `scripts/auto-queue.mjs` — zero-dependency trusted orchestrator for Auto queue
  (copy into the repo's `scripts/`).
- `scripts/auto-queue-check.mjs` — read-only setup check for Auto queue (run from
  the skill against the repo; `--offline`, `--json`, `--strict`).
