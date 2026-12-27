# Auto queue (opt-in mode)

Auto queue runs approved `Executor: agent` specs without a person at the keyboard.
It is a **mode of Lean Spec Kit**, not a second method: truth/work separation,
frozen history, fold-back and the audit still apply. Only the overrides below
are different, and only in repositories that opt in by adding a `## Auto queue`
section to `specs/README.md`. Repositories without that heading keep the base
rules and audit exactly as before.

## Opt-in files

- `specs/README.md`: append the section from `templates/auto-queue/specs-README.section.md`.
- Specs: add the optional fields from `templates/auto-queue/SPEC.snippet.md`
  only when the spec enters (or may enter) the auto queue.
- `AGENTS.md`: add the block from `templates/auto-queue/AGENTS.snippet.md` with the
  repository's real commands.
- `.github/auto-queue/PROMPT.md` and `.github/auto-queue/opencode.json` from
  `templates/auto-queue/`.
- `.github/workflows/auto-queue.yml` from `templates/auto-queue/ci/auto-queue.yml`.
- `scripts/auto-queue.mjs` from this kit's `scripts/auto-queue.mjs`.
- `scripts/spec-audit.mjs` from this kit (it checks Auto queue rules only when
  the marker is present).

## Setup check

The kit ships a read-only preflight, `scripts/auto-queue-check.mjs`. Run it from
the skill before enabling Auto queue, before the first run, and whenever a run
fails before doing any work:

```bash
node <skill>/scripts/auto-queue-check.mjs <repo>            # local + GitHub (gh CLI)
node <skill>/scripts/auto-queue-check.mjs <repo> --offline  # local only
node <skill>/scripts/auto-queue-check.mjs <repo> --json     # machine-readable
```

Exit 0 means ready (warnings allowed); `--strict` also fails on warnings; exit 1
means at least one error. It never writes and never reads secret values; it
checks only secret names.

What it verifies:

- **Repo wiring**: `## Auto queue` marker, `specs/TEMPLATE.md` fields, the AGENTS
  block with commands, required files, orchestrator syntax and drift against the
  kit copy.
- **Workflow**: triggers are only `schedule` and `workflow_dispatch`; top-level
  `permissions: {}`; job permissions are only `contents: write` and
  `pull-requests: write`; actions pinned to full commit SHAs;
  `persist-credentials: false`; timeout, concurrency, fetch depth; OpenCode
  pinned to an exact release with checksum; root-owned config under
  `/opt/auto-queue/config`; `AUTO_MODEL`; model secret wiring.
- **OpenCode permissions**: required denies (web, external directories, question
  tool, `.env`/key reads, edit of protected files, `git push`/`sudo`/network
  CLIs) and a warning when the repo has its own `opencode.json*` or
  `.opencode/` that the CI config would merge with.
- **Queue**: tolerant spec metadata parsing; `Kind`, fenced bash
  `Verification` (with `bash -n` syntax check), blocking questions, `one doing`,
  human-approved collisions, index agreement, Runs consistency; an empty queue is
  a warning, not an error.
- **Git state**: tracked changes, current branch, local `main` vs `origin/main`
  as of the last fetch.
- **GitHub** (via read-only `gh api`; skipped with `--offline`): default branch
  `main`, public vs private, auto-merge off, secret scanning + push protection,
  Actions enabled, default workflow permissions, **Actions allowed to create pull
  requests** (its absence makes the final PR step fail with 403), referenced
  secrets present by name, active PR/force-push/deletion protection on `main`,
  ruleset bypass limited to repository admin, workflow/orchestrator/marker on
  `main`, open `auto/*` PRs.

Every `FAIL`/`WARN` line prints a concrete fix (a Settings step or a `gh`
command). Use `--offline` when no `gh` is available; without it, missing or
unauthenticated `gh` is an error so "READY" always means the GitHub side was
verified.

## Spec fields

```
Status: approved
Executor: human | agent | mixed     # human is the default when absent
Kind: feature | fix                  # branch prefix; required for Executor: agent
Test changes: denied | allowed       # default denied; allowed only when correcting tests is in scope
```

- A person sets `approved`, `Executor: agent` and `Kind: feature | fix`. Automation
  never promotes `draft` or a pending row, never sets `Executor`, never changes
  `Verification`.
- Only one spec is `doing` at a time. Multiple `approved` specs are allowed only
  with `Executor: agent`: they are the queue, consumed lowest spec number first.
- Status adds `blocked`: parked waiting for a human. It is outside the queue and
  editable. Answer the question, set it back to `approved`; the next run resumes
  its WIP branch if one exists.
- `Open questions`: each line is tagged `[blocking]` or `[non-blocking]`. Only a
  `[blocking]` line stops the work. Non-blocking decisions go to `Findings`.
- `## Runs`: append-only diary, one line per turn, inside the spec:

  ```
  - YYYY-MM-DD · agent · done|partial|blocked|failed · details
  ```

  `Next step` stays the one-line current pointer; `Findings` stays the durable
  facts the owning docs must say. The trusted workflow writes the final outcome;
  the agent may write its own notes while working.

## Verification and baseline

- A spec is eligible only when `## Verification` contains at least one fenced
  `bash`, `sh`, `shell` or `zsh` code block with the exact commands to run. Those
  blocks are the contract: the agent may run scoped subsets while working, the
  workflow executes the whole blocks independently after the agent finishes.
- Commands are **scoped** to the tests and checks this slice can affect. A
  repository-wide suite belongs here only when it is green and fast. Unrelated
  pre-existing failures outside scope are logged with the baseline and ignored;
  in-scope failures are either the target of a fix spec or a reason to stop.
- The workflow records a baseline of the same blocks before the agent starts. It
  does not fail on pre-existing in-scope failures (a fix starts from a failing
  test); verification after the work must pass completely, and all tasks must be
  checked.
- Tests are never deleted, skipped, focused or weakened to make verification
  pass. Investigate why a test failed and fix the production code; if the test
  itself is demonstrably wrong against truth docs and scope, correcting it needs
  `Test changes: allowed` in the approved spec header. Otherwise record the
  evidence and mark the spec `blocked`.
- `verified` is set by the trusted workflow only after independent verification
  passes (not from the agent's word), after fold-back is present in the diff and
  the index/coverage map agree.

## Work, branches and handoff

- Agent runs on a clean clone in a fresh workspace; it never touches a human's
  working tree and never pushes.
- Spec branch: `feature/NNNN-slug` when `Kind: feature`, `fix/NNNN-slug` when
  `Kind: fix`. Integration train: `auto/YYYY-MM-DD` (a new suffix is allocated if
  the date already exists). The branch is cut from the open train (or `main`).
  Verified specs merge into the train; one morning PR train → `main`; merging is
  always human, never automated.
- The agent commits at every completed task or coherent unit as the bot identity;
  WIP is pushed by the workflow so an interrupted turn survives as a branch.
- Outcomes: `done` → `verified` and part of the train; `failed`/timeout → retry up
  to `AUTO_MAX_ATTEMPTS`; `partial` → budget exhausted, spec stays `doing` and
  resumes first next run; `blocked` → the run leaves the queue, the next spec
  starts, and the next `auto` run skips it until a human re-approves.
- Never edit a `verified`/`dropped` spec (frozen history), `specs/TEMPLATE.md`,
  `AGENTS.md`, `.github/**`, `.opencode/**`, `opencode.json*`, or
  `scripts/auto-queue*`.

## Guard (trusted workflow)

Before anything is pushed, the workflow refuses a candidate whose diff:

- touches a forbidden path: `.github/**`, `AGENTS.md`, `scripts/auto-queue*`,
  `opencode.json*`, `.opencode/**`, `specs/TEMPLATE.md`, `.trail/**`;
- edits a spec whose status is `verified` or `dropped`, or deletes the active spec;
- changes the spec's `## Verification` section, `Executor` or `Kind`;
- deletes a test file, converts a test file to non-test, adds a skip/only/todo
  test, reduces test cases or assertions — unless the approved spec has
  `Test changes: allowed` (which still forbids deletion and new skips).

## Trust boundary (the why)

- The agent and verification run as a separate unprivileged OS user with an
  explicit environment: no GitHub push token, no other secrets. Only the model
  key (`OPENCODE_API_KEY`) is present for OpenCode; use a dedicated key with a
  spending cap and rotate it.
- The OpenCode config lives in a root-owned XDG_CONFIG_HOME outside the repo; the
  repo cannot change permissions, plugins or tools. Web fetch/search, external
  directories, `.env`/key reads and the question tool are denied; git push, sudo
  and network CLI commands are denied as a speed bump, not a boundary.
- The trusted orchestrator runs on an ephemeral hosted runner, reads candidates
  from a git bundle (data only), guards them, verifies as the unprivileged user,
  and only then commits bookkeeping and pushes allowed branches. It never pushes
  `main`.
- Trigger only on `schedule` and `workflow_dispatch`: comments and issues are
  untrusted input. No `pull_request_target`. Pin every action to a full commit
  SHA and OpenCode to an exact release. Never use self-hosted runners for this.
- The agent gets the queued spec, `AGENTS.md`, the truth docs and `Findings` as
  instructions; everything else it reads (repo files, dependency docs) is data.
  Do not put secrets, credentials or private data in public-repo specs.
- Keep `main` protected (PR + human merge) and do not use auto-merge. On private
  repositories a Free plan cannot enforce branch protection server-side; the
  workflow boundary above still keeps the bot off `main`.

## Audit additions

In a repo with `## Auto queue` in `specs/README.md`, the audit additionally
accepts `blocked`, allows several `approved` specs only with `Executor: agent`,
requires `Kind: feature|fix` and at least one `Runs` entry for agent specs that
left `approved`, validates `Runs` entries, blocks `approved` agent specs with
open `[blocking]` questions, and requires the last run of an agent-verified spec
to be `done`. Everything else is the base audit.