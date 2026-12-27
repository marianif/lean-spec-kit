#!/usr/bin/env node
// Validate the skill frontmatter, version, plugin manifests and bundled files.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skillDir = join(root, "skills", "lean-spec-kit");
const errors = [];

const skill = readFileSync(join(skillDir, "SKILL.md"), "utf8");
const match = skill.match(/^---\n([\s\S]*?)\n---\n/);
let version = "";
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
  version = versionMatch ? versionMatch[1].trim().replace(/^["']|["']$/g, "") : "";

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) {
    errors.push(`SKILL.md: invalid name "${name}"`);
  }
  if (name !== "lean-spec-kit") {
    errors.push(`SKILL.md: name must match the folder name (got "${name}")`);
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
  "README.md",
  "CHANGELOG.md",
  "LICENSE",
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  "skills/lean-spec-kit/SKILL.md",
  "skills/lean-spec-kit/templates/PRODUCT.md",
  "skills/lean-spec-kit/templates/docs/README.md",
  "skills/lean-spec-kit/templates/specs/README.md",
  "skills/lean-spec-kit/templates/specs/TEMPLATE.md",
  "skills/lean-spec-kit/templates/AGENTS.snippet.md",
  "skills/lean-spec-kit/templates/ci/spec-audit.yml",
  "skills/lean-spec-kit/templates/auto-queue/SPEC.snippet.md",
  "skills/lean-spec-kit/templates/auto-queue/specs-README.section.md",
  "skills/lean-spec-kit/templates/auto-queue/AGENTS.snippet.md",
  "skills/lean-spec-kit/templates/auto-queue/opencode.json",
  "skills/lean-spec-kit/templates/auto-queue/PROMPT.md",
  "skills/lean-spec-kit/templates/auto-queue/ci/auto-queue.yml",
  "skills/lean-spec-kit/scripts/spec-audit.mjs",
  "skills/lean-spec-kit/scripts/auto-queue.mjs",
  "skills/lean-spec-kit/scripts/auto-queue-check.mjs",
  "skills/lean-spec-kit/references/workflow.md",
  "skills/lean-spec-kit/references/example.md",
  "skills/lean-spec-kit/references/auto-queue.md",
];
for (const file of required) {
  if (!existsSync(join(root, file))) errors.push(`missing file: ${file}`);
}

for (const file of [".claude-plugin/plugin.json", ".claude-plugin/marketplace.json"]) {
  try {
    const json = JSON.parse(readFileSync(join(root, file), "utf8"));
    if (version && json.version && json.version !== version) {
      errors.push(`${file}: version "${json.version}" does not match SKILL.md "${version}"`);
    }
    if (file.endsWith("marketplace.json")) {
      const entry = json.plugins?.find((p) => p.name === "lean-spec-kit");
      if (!entry) errors.push(`${file}: missing lean-spec-kit plugin entry`);
      else if (version && entry.version && entry.version !== version) {
        errors.push(`${file}: plugin version "${entry.version}" does not match SKILL.md "${version}"`);
      }
    }
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error.message})`);
  }
}

if (errors.length) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}
console.log("lean-spec-kit: skill validation passed");
