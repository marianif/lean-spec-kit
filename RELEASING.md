# Releasing

Releases are SemVer tags `vX.Y.Z` published as GitHub Releases by the
`release` workflow. The version has one owner: `metadata.version` in
`SKILL.md`. `CHANGELOG.md` holds the notes for that version.

## Checklist

1. Move the `[Unreleased]` entries in `CHANGELOG.md` under a new
   `## [X.Y.Z] - YYYY-MM-DD` heading (Keep a Changelog sections: Added, Changed,
   Fixed, Removed). Add the comparison links at the bottom of the file.
2. Set `metadata.version` in `SKILL.md` to `X.Y.Z` (keep `version` quoted as a
   string) and confirm the description still reads well.
3. Run the checks locally:

   ```bash
   node scripts/validate-skill.mjs
   TAG=vX.Y.Z node scripts/release-notes.mjs
   ```

4. Commit the change (`release: vX.Y.Z` is fine).
5. Tag and push:

   ```bash
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin main --follow-tags
   ```

6. The `Release` workflow verifies that the tag matches `SKILL.md`, extracts the
   `CHANGELOG.md` section for `X.Y.Z` and creates the GitHub Release. Check it
   under the repository's Releases page.

If the workflow fails because the tag does not match the changelog or the
version, fix `main`, delete the tag locally and remotely, and tag again.

## Versioning

- **MAJOR** — a breaking change to the method or to the template/spec format
  that existing repos must migrate to.
- **MINOR** — a new mode, template, reference or workflow capability.
- **PATCH** — wording fixes, clarifications, typo fixes that change no behavior.
