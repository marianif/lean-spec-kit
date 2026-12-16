# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/marianif/lean-spec-kit/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.2.0
[1.1.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.1.0
[1.0.0]: https://github.com/marianif/lean-spec-kit/releases/tag/v1.0.0
