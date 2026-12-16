# Agent notes — Lean Spec Kit sections

Add these two sections to the repo's agent file (`AGENTS.md`, or `CLAUDE.md` /
`GEMINI.md` if that is what the repo uses). Keep one owner: if several agent files
exist, the others link here rather than repeating.

## Reading the docs

One fact, one file:

| Topic | File |
|---|---|
| what/why/for whom/scope/principles/metrics/risks | `PRODUCT.md` |
| <behavior, flows, states, errors> | `docs/01-flow.md` |
| <entities, validation, storage> | `docs/02-model.md` |
| <surfaces and UI copy> | `docs/03-surfaces.md` |
| <routes, jobs, integrations> | `docs/04-api.md` |
| <stack, layout, commands, milestones, acceptance> | `docs/05-build.md` |
| specs: workflow, index, coverage, active slice | `specs/README.md` |

Keep only the rows for files that exist. If a fact changes, update its owning
document; the others link to it, never copy it.

## Spec-driven work (lean)

- **`PRODUCT.md` and `docs/` are truth, `specs/` is work.** Read
  `specs/README.md` for the rules, index and coverage map; start from the active
  spec or the first `pending` row.
- One spec per increment, written when the increment starts; later increments are
  `pending` rows in the index only. Only one spec is `approved` or `doing` at a
  time.
- Specs link truth (`Covers`) and never restate it. Contract deltas and approach
  live in the spec; tasks are checked off while working; `Findings` is
  append-only.
- Before closing a spec, fold every durable fact into the owning doc in the same
  commit, set the spec `verified`, update the index/coverage. A verified spec is
  frozen history.
- Hard-to-reverse choices go to `docs/adr/NNNN-slug.md`; nothing else needs an
  ADR.
- Everything in specs is English, like the rest of the repository.
