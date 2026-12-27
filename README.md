# Lean Spec Kit

[![Release](https://img.shields.io/github/v/release/marianif/lean-spec-kit)](https://github.com/marianif/lean-spec-kit/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![skills.sh](https://skills.sh/b/marianif/lean-spec-kit)](https://skills.sh/marianif/lean-spec-kit)

**Lean spec-driven development for coding agents: `docs/` is truth, `specs/` is work.**

A coding-agent skill that sets up and runs a light spec workflow in any repo:

- **Truth docs** — `PRODUCT.md` and a few `docs/NN-name.md` files, one owning
  topic each: one fact, one file, never copied.
- **Work specs** — one small vertical spec for the current increment, linking the
  truth it implements instead of restating it. One active spec at a time; future
  increments are pending rows in an index.
- **Fold-back** — durable facts from the work land in their owning doc in the same
  commit that closes the spec; verified specs become frozen history.
- **ADRs only when hard to reverse** — everything else stays in the spec.
- **Auto queue (opt-in)** — approved `Executor: agent` specs run unattended in a
  trusted CI orchestrator: queue, guard, independent verification, `Runs`
  handoff, integration train `auto/YYYY-MM-DD` and one morning PR. Opt-in per
  repo with `## Auto queue` in `specs/README.md`; the base method is unchanged.

Extracted from real use building [Lantern](https://github.com/marianif/lantern)
and Storyroom.

## Install

Works with the [skills](https://github.com/vercel-labs/skills) CLI (OpenCode,
Claude Code, Codex, Cursor and 75+ other agents):

```bash
# install for the current project
npx skills add marianif/lean-spec-kit

# install user-wide
npx skills add marianif/lean-spec-kit -g

# pick the agent explicitly
npx skills add marianif/lean-spec-kit -g -a opencode -a claude-code -a codex
```

Claude Code plugin marketplace:

```bash
claude plugin marketplace add marianif/lean-spec-kit
claude plugin install lean-spec-kit@lean-spec-kit
```

Manual install for OpenCode:

```bash
git clone https://github.com/marianif/lean-spec-kit ~/Developer/lean-spec-kit
ln -s ~/Developer/lean-spec-kit/skills/lean-spec-kit ~/.config/opencode/skills/lean-spec-kit
```

The skill lives at `skills/lean-spec-kit/` (`SKILL.md` + `templates/` +
`references/`), the layout understood by the `skills` CLI, GitHub CLI
`gh skill publish` and the Claude Code plugin marketplace.

## Use

Just ask in your own words, for example:

- "Bootstrap lean spec kit in this repo" — creates or adapts `PRODUCT.md`,
  `docs/`, `specs/README.md`, `specs/TEMPLATE.md` and the agent-file sections.
- "Open the next spec for <increment>" — writes `specs/NNNN-slug.md` from the
  template as a draft, one active spec at a time.
- "Work the active spec" — implementation within its scope, tasks checked off,
  findings appended.
- "Close the spec and fold back" — updates the owning docs, sets the spec
  `verified`, updates index and coverage map.
- "Audit docs and specs" — runs `scripts/spec-audit.mjs` for index, statuses,
  frozen specs and links, then reviews drift, coverage gaps and duplicated facts.
- "Set up Auto queue" — opt-in mode for approved `Executor: agent` specs; see
  `skills/lean-spec-kit/references/auto-queue.md` and the snippets under
  `skills/lean-spec-kit/templates/auto-queue/`.
- "Check the Auto queue setup" — `node skills/lean-spec-kit/scripts/auto-queue-check.mjs <repo>`
  (read-only preflight: wiring, workflow pins, OpenCode denies, queue and GitHub settings).

## What's in the repo

```
skills/lean-spec-kit/         the skill (canonical installable folder)
  SKILL.md                    frontmatter + modes
  templates/
    PRODUCT.md                product/why/scope skeleton
    docs/README.md            one-fact-one-file reading table
    specs/README.md           rules, index, coverage map
    specs/TEMPLATE.md         the spec template
    AGENTS.snippet.md         agent-file sections to paste
  references/
    workflow.md               lifecycle, fold-back checklist, commits, edge cases
    example.md                a complete slice from pending row to verified
    auto-queue.md             opt-in Auto queue mode: fields, queue, guard, trust boundary
  templates/ci/
    spec-audit.yml            GitHub Actions workflow for the audit
  templates/auto-queue/
    SPEC.snippet.md           optional Executor/Kind/Open questions/Runs fields
    specs-README.section.md   the opt-in ## Auto queue section
    AGENTS.snippet.md         commands and boundaries for auto runs
    opencode.json             root-owned OpenCode permissions for CI
    PROMPT.md                 agent prompt template
    ci/auto-queue.yml         trusted GitHub Actions workflow (pinned actions)
  scripts/
    spec-audit.mjs            zero-dependency audit: index, statuses, frozen specs, links
    auto-queue.mjs            zero-dependency trusted Auto queue orchestrator
    auto-queue-check.mjs      read-only setup check for Auto queue (local + GitHub)
.claude-plugin/
  plugin.json                 Claude Code plugin manifest
  marketplace.json            self-hosted marketplace entry
scripts/
  validate-skill.mjs          checks frontmatter, version, manifests, files
  release-notes.mjs           builds release notes from CHANGELOG for a tag
CHANGELOG.md                  release notes, Keep a Changelog format
RELEASING.md                  release checklist and SemVer policy
```

## The method in one screen

1. `PRODUCT.md` + `docs/NN-name.md` say what is true now, one owner per fact.
2. `specs/README.md` holds the rules, the index (`pending` / `verified` /
   `dropped` / active rows) and the coverage map (truth → specs).
3. Start the first pending increment: copy `specs/TEMPLATE.md` to
   `specs/NNNN-slug.md`, fill scope, `Covers`, contract delta, approach, tasks,
   verification.
4. Work the single active spec; `Findings` is append-only.
5. Close: fold durable facts into the owning docs in the same commit, set
   `verified`, update index and coverage. A verified spec is history.

## Releases

Versions follow [Semantic Versioning](https://semver.org) and are published as
[GitHub Releases](https://github.com/marianif/lean-spec-kit/releases) from
`v*.*.*` tags. Notes come from [CHANGELOG.md](CHANGELOG.md); see
[RELEASING.md](RELEASING.md) for the release checklist.

## License

[MIT](LICENSE) © 2026 Federica Mariani
