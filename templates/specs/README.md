# Specs — the work

**`PRODUCT.md` and `docs/` are truth. `specs/` is the work to get there.**

`PRODUCT.md` and `docs/NN-name.md` describe what is true about <PROJECT> and never
repeat each other. A spec is a **vertical slice of work**: it links the truth it
implements, and records only what the truth does not say — this slice's scope,
contract deltas, implementation approach, tasks, verification, findings.

## Rules

1. **One spec per increment, written when the increment starts.** Future
   increments exist here only as `pending` rows in the index. No spec is written
   for a later increment before the previous one closes.
2. **Specs never restate truth.** They cite the owning document and section; if a
   fact belongs to a doc, the spec links to it.
3. **Only the current spec is `approved` or `doing`.** One active spec at a time.
   Status lifecycle: `draft → approved → doing → verified` (or `dropped` with a
   reason).
4. **Findings are append-only during work.** What was learned, what the docs must
   say instead goes under `Findings` while the spec is `doing`.
5. **Fold back before closing.** Any durable fact (behavior, schema, UI copy,
   flags, versions) is updated in the owning document in the same commit as the
   work; then the spec is set to `verified` and frozen. A verified spec is history
   and is not edited again.
6. **Contract delta is explicit.** If nothing changes in the contracts, the spec
   says `None`. If something changes, the owning doc is updated at fold-back.
7. **ADR only for hard-to-reverse decisions.** A choice that is expensive to undo
   goes to `docs/adr/NNNN-slug.md`; everything else stays in the spec.
8. **Everything in specs is English**, like the rest of the repository.

## Index

| Spec | Status | Milestone | Covers |
|---|---|---|---|
| 0001-first-increment.md | pending | M0 | `docs/01-flow.md` (section) |

Pending rows become files when their milestone starts. The index is the thread:
status here and `Next step` in the active spec say what happens next.

## Coverage map (truth → specs)

| Truth | Covered by |
|---|---|
| `docs/01-flow.md` (section) | 0001 (pending) |

A section of truth with no spec in this table is either not yet planned or a gap:
add it to the right spec before closing that spec.

## Template

Copy [TEMPLATE.md](TEMPLATE.md) to `NNNN-slug.md`, fill it, add a row to the index.
