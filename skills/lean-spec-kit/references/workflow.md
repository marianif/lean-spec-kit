# Workflow reference

Details behind the modes in `SKILL.md`: lifecycle, fold-back checklist, commit
guidance and edge cases.

> Opt-in exception: repositories with `## Auto queue` in `specs/README.md` run
> approved `Executor: agent` specs unattended. Those repos follow
> `references/auto-queue.md` for the extra status `blocked`, several approved
> agent specs, `Runs`, branches and the guard; every other rule here still applies.

## Truth vs work

| | Truth (`PRODUCT.md`, `docs/`) | Work (`specs/`) |
|---|---|---|
| Answers | what is true now | how this slice gets there |
| Lifetime | updated forever as facts change | frozen once verified or dropped |
| Scope | one owning topic per file | one vertical increment per file |
| Links | links to other truth docs | `Covers` links to truth |
| Change | edited when a fact changes | `Findings` append-only while `doing` |

The test for where a fact belongs: if someone reading the repo six months from
now needs it to understand the product as it is, it is truth. If it only explains
this slice's choices, work, verification or lessons, it is a spec.

## Lifecycle

```
draft ──approve──► approved ──start──► doing ──fold back──► verified
  │                    │                 │
  └──────drop──────────┴─────────────────┴──► dropped (with reason)
```

- `draft`: written, not yet agreed. Only one `draft` at a time in practice; do not
  pile drafts for future rows — future work stays a `pending` index row only.
- `approved`: the user agreed to the slice; work has not started.
- `doing`: the single active spec. Exactly one repo-wide.
- `verified`: completed, fold-back done, index and coverage updated, frozen.
- `dropped`: abandoned or superseded; record why in one line. Frozen too.

## Bootstrap in an existing repo

1. Inventory what exists: README, manifests, config, directory layout, entry
   points, data shapes, tests, CI, recent history. Prefer `trail` if the repo has
   a code map.
2. Write the truth docs as **as-is**, not as aspiration. A brownfield project
   often needs a first spec that inventories the current state and prunes old
   docs (a disposable `AS-IS.md` can help during that spec).
3. Keep the doc map small. Start with `PRODUCT.md` plus 2–4 `docs/NN-name.md`
   files; add a file only when it owns a distinct topic someone would look up.
4. Seed the index with the known increments as `pending` rows. Do not write their
   spec files.
5. If the repo has no `PRODUCT.md`, create one from the templates; if it has an
   existing doc that already owns a topic, keep the file and fold its content into
   the right owner instead of creating a duplicate.

Suggested doc topics (use only what fits):

| Topic | Typical file |
|---|---|
| user flow, behavior, states, errors | `docs/01-flow.md` |
| entities, rules, validation, storage | `docs/02-model.md` |
| screens, controls, UI copy | `docs/03-surfaces.md` |
| routes, jobs, events, external integrations | `docs/04-api.md` |
| stack, directories, commands, milestones, acceptance | `docs/05-build.md` |
| design system, styles, looks | `docs/06-style.md` |
| ideas decided but not in scope | `docs/08-later.md` |

## Opening a spec

- Number sequentially: `0001-slug.md`, `0002-slug.md`, … Slug is kebab-case and
  describes the slice, not the milestone code.
- `Covers` must cite real sections. Open the truth doc and copy the exact heading
  or identifier (`docs/01-flow.md` F3–F5, `docs/02-model.md` V1–V12).
- `Contract delta`: list each new or changed field, flag, copy string, route or
  decision. If nothing outside the implementation changes, write `None`.
- `Verification` must be observable: the exact commands to run and the exit
  criteria, plus manual checks when relevant.
- `Next step` is one line, always current: "implement T1–T3", "verify with the
  user", "fold findings into `docs/02-model.md` and close".

## Closing and fold-back checklist

Run through this before setting `verified`:

- [ ] All tasks are checked, or the remainder is moved to `Out of scope` /
      pending row / `dropped` with a reason.
- [ ] Every durable fact from the work and from `Findings` is now in its owning
      doc — not in the spec, not only in code.
- [ ] `Contract delta` was applied to the docs (or is `None`) and matches reality.
- [ ] Hard-to-reverse choices have an ADR `docs/adr/NNNN-slug.md` (status,
      context, decision, consequences).
- [ ] The spec is set to `Status: verified` (or `dropped` with reason).
- [ ] `specs/README.md` index row is updated, coverage map rows reflect the
      truth this slice implemented.
- [ ] No fact is copied across two docs; links resolve; links use real paths.
- [ ] Agent file's "Reading the docs" table still lists only existing files.
- [ ] The final commit includes the code, the folded docs, the spec and the index
      update.

After closing, the file is history: corrections go to the owning doc or a new
spec, never by editing the verified spec. If a later slice contradicts it, note
that in the later spec's `Findings`.

## Commits

Recommended shape:

- one commit for the increment (code + folded docs + spec + index), or
- one commit per meaningful step while `doing`, with a final commit that folds
  back and closes. Either way the work and the folded docs land in the same
  closing commit so no durable fact exists only in unfinished work.

Commit messages describe the change, not the workflow ceremony ("add reminders
to notes", not "close spec 0003").

## ADR criteria

Write an ADR only when a choice is expensive to reverse, for example:

- stack, storage engine, hosting or external provider;
- a data contract or compatibility break;
- a security, privacy or billing decision;
- an architecture boundary others must build against.

Not ADR-worthy: naming, file layout inside a module, a flag default, copy, the
choice between two local implementations. Those live in the spec (or nowhere if
ordinary).

## Automated audit

Copy `scripts/spec-audit.mjs` from the skill into the repo's `scripts/` and run
`node scripts/spec-audit.mjs` (add `--strict` to fail on warnings too; `--help`
prints usage). In CI, copy
`templates/ci/spec-audit.yml` to `.github/workflows/spec-audit.yml`; `fetch-depth: 0`
is required so the frozen-spec git history check can see the full log.

What the script checks mechanically:

- spec file naming (`NNNN-slug.md`, version dots allowed), required headers
  (`Status`, `Covers`, `Next step`) in either bare form or `- **Field:** …`
  bullets, missing template sections, unchecked tasks; a trailing parenthetical
  on a status annotation is ignored;
- at most one `approved`/`doing` spec; index ↔ files agreement; pending rows
  without a file; missing files for non-pending rows (a dropped row without a
  file is complete); status mismatches;
- `Covers` and coverage-map doc references exist; all `Truth | Covered by`
  tables are merged; coverage map ids exist in the index; non-pending specs
  absent from the coverage map (warning); a covered cell that says pending /
  no spec yet is intentional; dates and numbers with units are not spec ids;
- **frozen verified/dropped specs are history**: the audit no longer asks them
  for the current template, `Next step`, `Covers` links or checked tasks. Real
  post-verification edits, including uncommitted ones, are accepted only when
  listed in optional `specs/audit-exceptions.json`:
  `{ "frozenEdits": [ { "spec": "NNNN-slug.md", "commit": "<7-40 hex>", "reason": "…" } ] }`
  (needs git for the history check; malformed or unused entries warn/fail);
- the `Reading the docs` table in `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` points
  to existing files;
- relative Markdown links in truth docs, `specs/README.md` and spec files resolve.

What only the agent review can judge: duplicated facts across docs, drift of docs
from code, specs restating truth, coverage gaps that have no spec yet, and
missing ADRs. The script exits 1 on errors, 0 otherwise; `--strict` makes warnings
fail too.

## Edge cases

- **A new fact appears mid-work**: append it to `Findings`; fold it into the
  owning doc at close. If it changes the slice, update `Scope` and `Contract delta`
  in the active spec and note that in `Findings`.
- **A second idea arrives while a spec is doing**: put it as a `pending` row (or
  append it to an existing pending row's `Covers`), do not open a second spec.
- **The active spec is blocked**: set `Status: dropped` with the reason and move
  the remaining scope to the index, or leave it `doing` only if work will resume
  before anything else starts.
- **Discovery was wrong and the slice must change shape**: edit the active spec,
  record the change in `Findings`; do not rewrite earlier findings.
- **The truth doc is missing a topic**: add a doc when the slice first needs it,
  update the reading table and link it from `docs/README.md`.
- **Small project**: one `PRODUCT.md`, one `docs/01-build.md` and one spec file is
  a valid full setup. The method is lean, not bureaucratic.
