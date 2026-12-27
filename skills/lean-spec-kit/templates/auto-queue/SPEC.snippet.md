# Auto queue fields (only in repos with `## Auto queue` in `specs/README.md`)

Add these optional fields to a spec that enters the auto queue:

```
Executor: agent                      # human | agent | mixed — default human
Kind: feature                        # feature | fix — branch prefix
Test changes: denied                 # denied | allowed — allowed only to correct wrong tests in scope
```

Each line goes in the metadata block at the top of the spec (bare `Executor: …`
or `- **Executor:** …`, matching the file's existing style).

Add this section when there are questions the author cannot settle now:

```markdown
## Open questions

- [non-blocking] Button copy: use "Save", easy to change later
- [blocking] Does this route need authentication?
```

Only a `[blocking]` item stops the work: the spec is not eligible while one is
open, and the agent records any new blocking question the same way and sets
`Status: blocked`. Non-blocking items are decided and logged under `Findings`.

The trusted workflow appends the handoff diary; keep it inside the spec:

```markdown
## Runs

- 2026-12-27 · agent · partial · branch feature/0089-slug · 2 of 4 tasks, checks green, budget ended
- 2026-12-28 · agent · done · verification passed · branch feature/0089-slug · run https://github.com/owner/repo/actions/runs/123
```

Outcomes: `done`, `partial`, `blocked`, `failed`. `Next step` stays the current
one-line pointer; `Findings` stays the durable facts to fold into owning docs.

The `## Verification` section must contain at least one fenced block with the
exact commands, scoped to what this slice can affect:

````markdown
## Verification

```bash
(cd app && npx tsc --noEmit)
(cd app && npx vitest run src/model/example.test.ts)
```
````