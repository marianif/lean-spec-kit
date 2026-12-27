## Auto queue (opt-in)

Only for repositories whose `specs/README.md` has a `## Auto queue` section. Read
that section and the active spec before touching anything.

Exact commands (fill these in for the repository):

- Typecheck: `<cd app && npx tsc --noEmit>`
- Scoped unit tests: `<cd app && npx vitest run src/…>`
- Full unit suite: `<cd app && npm test>`
- Build: `<cd app && npm run build>`

Boundaries for an auto-queue run:

- Never edit `.github/**`, `AGENTS.md`, `scripts/auto-queue*`, `opencode.json*`,
  `.opencode/**`, `specs/TEMPLATE.md`, `.trail/**`, or any `verified`/`dropped` spec.
- Never change the spec's `## Verification`, `Executor` or `Kind`.
- Never delete, skip, focus or weaken tests to pass. Correcting a wrong test is
  allowed only when the spec header says `Test changes: allowed`.
- Commit at each completed task or coherent unit as the configured bot identity.
  Never `git push` or change remotes; the trusted workflow pushes.
- Ambiguity that changes scope, contract or verification → add a `[blocking]`
  open question, set `Status: blocked`, add a `Runs` line, stop. Do not guess.
- Do not set `Status: verified` and do not edit the index status; the workflow
  runs independent verification and records the outcome in `Runs`.
- Everything in specs and docs stays in English.