# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- README: added cover image, terminal demo GIF, "Why Lean Spec Kit" and
  comparison sections, and a Community section linking GitHub Discussions.

## [1.3.1] - 2026-12-27

### Fixed

- `scripts/spec-audit.mjs`: spec metadata is accepted both as bare `Status:` lines
  and as `- **Status:**` bullets, and trailing parenthetical annotations on a
  status are ignored; spec filenames may contain version dots (`0084-…-v0.1.1.md`).
- `scripts/spec-audit.mjs`: frozen verified/dropped specs are history — the audit
  no longer asks them for the current template, `Covers` links, `Next step` or
  checked tasks. Real post-verification edits are accepted only when listed with
  spec, commit and reason in an optional `specs/audit-exceptions.json`
  (`{ "frozenEdits": [ … ] }`); malformed or unused entries are reported.
- `scripts/spec-audit.mjs`: all `Truth | Covered by` tables in `specs/README.md`
  are merged; coverage cells that say pending / no spec yet are accepted as
  intentional; years in dates and numbers with units (`1024px`) are no longer
  mistaken for spec ids; a dropped index row without a spec file is complete.
- Documentation: `SKILL.md` and `references/workflow.md` describe the tolerant
  audit rules and the exceptions file.

## [1.3.0] - 2026-12-27

### Added

- `scripts/auto-queue-check.mjs`: read-only Auto queue setup preflight with
  `--offline`, `--json` and `--strict`. Checks repo wiring, workflow triggers,
  permissions, SHA pins, OpenCode pin and root-owned config, OpenCode deny rules,
  queue/spec eligibility, git state, and via `gh api` on GitHub: default branch,
  Actions, default permissions, whether Actions may create pull requests,
  referenced secret names, main protection/ruleset bypass, remote workflow and
  Auto queue marker, and open auto PRs. Never reads secret values.
- Opt-in **Auto queue** mode (a mode of this kit, not a separate skill):
  `references/auto-queue.md` with `Executor`/`Kind`/`Open questions`/`Runs`
  fields, `blocked` status, queue rules, guard, integration train and trust
  boundary; snippets in `templates/auto-queue/` (spec fields, specs README
  section, agent block, root-owned OpenCode config, prompt template, pinned
  GitHub Actions workflow).
- `scripts/auto-queue.mjs`: zero-dependency trusted orchestrator. Runs OpenCode
  as an unprivileged user without the push token, guards the diff (forbidden
  paths, frozen specs, Verification/Executor/Kind, test weakening), runs
  independent scoped verification, finalizes `verified`/`blocked`/`partial`
  and appends `Runs`, pushes spec branches and the train without touching
  `main`, and opens or updates the morning PR.
- `scripts/spec-audit.mjs`: Auto queue checks, active only when
  `specs/README.md` contains `## Auto queue`.

## [1.2.0] - 2026-12-16

### Added

- `scripts/spec-audit.mjs`: zero-dependency audit for index/files agreement, one
  active spec, pending rows, `Covers` and coverage-map references, frozen
  verified/dropped specs via git history, reading table and local links.
- `templates/ci/spec-audit.yml`: GitHub Actions workflow template for the audit.
- Skill instructions for wiring the audit during bootstrap and running it in
  Audit mode; workflow reference section on what it checks.

### Changed

- README: skills.sh badge and link.

## [1.1.0] - 2026-12-16

### Added

- Claude Code plugin manifest: install with
  `claude plugin marketplace add marianif/lean-spec-kit` then
  `claude plugin install lean-spec-kit@lean-spec-kit`.
- Canonical skill layout `skills/lean-spec-kit/`, compatible with the `skills`
  CLI, GitHub CLI `gh skill publish` and the Claude Code plugin marketplace.
- Validation now checks the plugin manifests and their versions against
  `SKILL.md`.

## [1.0.0] - 2026-12-16

### Added

- `lean-spec-kit` agent skill with five modes: bootstrap, open the next spec,
  work the active spec, close and fold back, audit docs and specs.
- Templates for `PRODUCT.md`, the one-fact-one-file docs map, the specs index
  with coverage map, the spec template and the agent-file sections.
- References: full workflow (lifecycle, fold-back checklist, commits, ADR
  criteria, edge cases) and a complete worked slice from pending row to verified.
- Installable with the `skills` CLI: `npx skills add marianif/lean-spec-kit`.
- Release automation: version validation, changelog-driven GitHub Releases and
  release checklist.

[Unreleased]: https://github.com/marianif/lean-spec-kit/compare/v1.3.1...HEAD
[1.3.1]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.3.1
[1.3.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.3.0
[1.2.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.2.0
[1.1.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.1.0
[1.0.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.0.0
