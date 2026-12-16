#!/usr/bin/env node
// Build the GitHub Release notes for TAG from CHANGELOG.md and verify they
// match SKILL.md metadata.version. Run as: TAG=v1.2.3 node scripts/release-notes.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tag = process.env.TAG || "";
const version = tag.replace(/^v/, "");

if (!/^v\d+\.\d+\.\d+$/.test(tag)) {
  console.error(`error: TAG must look like vX.Y.Z (got "${tag}")`);
  process.exit(1);
}

const skill = readFileSync(
  join(root, "skills", "lean-spec-kit", "SKILL.md"),
  "utf8"
);
const frontmatter = skill.match(/^---\n([\s\S]*?)\n---\n/)?.[1] || "";
const versionMatch = frontmatter.match(
  /^metadata:\s*\n(?:[ \t]+.*\n)*?[ \t]+version:\s*(.+)$/m
);
const skillVersion = versionMatch
  ? versionMatch[1].trim().replace(/^["']|["']$/g, "")
  : "";
if (skillVersion !== version) {
  console.error(
    `error: tag ${tag} does not match SKILL.md metadata.version "${skillVersion}"`
  );
  process.exit(1);
}

const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
const heading = `## [${version}]`;
const start = changelog.indexOf(heading);
if (start === -1) {
  console.error(`error: CHANGELOG.md has no section for ${version}`);
  process.exit(1);
}
const afterHeading = changelog.slice(start + heading.length);
const cuts = [
  afterHeading.search(/\n## \[/),
  afterHeading.search(/\n\[[^\]]+\]:\s*http/),
].filter((i) => i !== -1);
const end = cuts.length ? Math.min(...cuts) : afterHeading.length;
const body = afterHeading
  .slice(0, end)
  .replace(/^\s*-\s*\d{4}-\d{2}-\d{2}\s*/, "")
  .trim();
if (!body) {
  console.error(`error: CHANGELOG.md section for ${version} is empty`);
  process.exit(1);
}

const notes = `${body}

---

**Install or update**

\`\`\`bash
npx skills add marianif/lean-spec-kit -g
\`\`\`

**Full changelog**: https://github.com/marianif/lean-spec-kit/blob/main/CHANGELOG.md
`;

const out = join(root, "release-notes.md");
writeFileSync(out, notes);
console.log(`wrote ${out} for ${tag}`);
