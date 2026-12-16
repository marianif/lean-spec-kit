#!/usr/bin/env node
// Validate the skill frontmatter, version and bundled files.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

const skill = readFileSync(join(root, "SKILL.md"), "utf8");
const match = skill.match(/^---\n([\s\S]*?)\n---\n/);
if (!match) {
  errors.push("SKILL.md: missing YAML frontmatter");
} else {
  const frontmatter = match[1];
  const field = (name) => {
    const m = frontmatter.match(new RegExp(`^${name}:\\s*(.+)$`, "m"));
    return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
  };
  const name = field("name");
  const description = field("description");
  const license = field("license");
  const versionMatch = frontmatter.match(/^metadata:\s*\n(?:[ \t]+.*\n)*?[ \t]+version:\s*(.+)$/m);
  const version = versionMatch ? versionMatch[1].trim().replace(/^["']|["']$/g, "") : "";

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) {
    errors.push(`SKILL.md: invalid name "${name}"`);
  }
  if (!description || description.length > 1024) {
    errors.push(
      `SKILL.md: description must be 1-1024 characters (got ${description.length})`
    );
  }
  if (!license) errors.push("SKILL.md: missing license");
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    errors.push(`SKILL.md: metadata.version must be X.Y.Z (got "${version}")`);
  } else {
    const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
    if (!changelog.includes(`## [${version}]`)) {
      errors.push(`CHANGELOG.md: no section for version ${version}`);
    }
  }
  console.log(`skill: ${name || "(missing)"} version ${version || "(missing)"}`);
}

const required = [
  "LICENSE",
  "README.md",
  "CHANGELOG.md",
  "templates/PRODUCT.md",
  "templates/docs/README.md",
  "templates/specs/README.md",
  "templates/specs/TEMPLATE.md",
  "templates/AGENTS.snippet.md",
  "references/workflow.md",
  "references/example.md",
];
for (const file of required) {
  if (!existsSync(join(root, file))) errors.push(`missing file: ${file}`);
}

if (errors.length) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}
console.log("lean-spec-kit: skill validation passed");
