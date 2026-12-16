# Docs

**One fact, one file.** Each document below owns a topic; the others link to it
and never copy it. If a fact changes, update its owning document.

| Topic | File |
|---|---|
| what/why/for whom/scope/principles/metrics/risks | [`PRODUCT.md`](../PRODUCT.md) |
| <behavior, flows, states, errors> | `01-flow.md` |
| <entities, validation, storage> | `02-model.md` |
| <surfaces and UI copy> | `03-surfaces.md` |
| <routes, jobs, integrations> | `04-api.md` |
| <stack, layout, commands, milestones, acceptance> | `05-build.md` |
| why we decided this way | [`adr/`](adr/) |
| specs: rules, index, coverage, active slice | [`specs/README.md`](../specs/README.md) |

Keep only the rows for files that exist. Add a row when a topic gets its own
document; split a file when it starts owning two unrelated kinds of fact.
