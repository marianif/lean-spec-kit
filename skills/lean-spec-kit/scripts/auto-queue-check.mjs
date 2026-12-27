#!/usr/bin/env node
// Lean Spec Kit — Auto queue setup check (read-only preflight).
//
// Verifies that a repository is ready to run Auto queue: repo wiring, trusted
// workflow, root-owned OpenCode permissions, queue eligibility, local git state
// and (unless --offline) the GitHub repository settings the workflow depends on.
// It never writes anything and never reads or prints secret values.
//
// Usage: node scripts/auto-queue-check.mjs [repo-root] [--offline] [--strict] [--json]

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rawArgs = process.argv.slice(2);
if (rawArgs.includes("--help") || rawArgs.includes("-h")) {
  console.log(`Usage: node scripts/auto-queue-check.mjs [repo-root] [--offline] [--strict] [--json]

Read-only check that an Auto queue repository is wired and configured correctly.

  --offline   skip the GitHub checks (no gh CLI or network needed)
  --strict    exit 1 also on warnings (default: only on errors)
  --json      machine-readable report

Exit codes: 0 ready (warnings allowed unless --strict), 1 errors (or warnings with
--strict), 2 unexpected failure.

Checks: specs/README.md marker, required files, AGENTS.md block, workflow
triggers/permissions/SHA pins/OpenCode pin, OpenCode deny rules and repo-level
overrides, queue spec eligibility, runs baseline syntax, git state, and on GitHub:
default branch, Actions, workflow permissions (including creating pull requests),
secrets by name, main protection, push protection, remote workflow files, open
auto PRs.`);
  process.exit(0);
}

const OFFLINE = rawArgs.includes("--offline");
const STRICT = rawArgs.includes("--strict");
const JSON_OUT = rawArgs.includes("--json");
const repoArg = rawArgs.find((a) => !a.startsWith("-"));
const REPO = resolve(repoArg || ".");
const KIT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const KIT_SCRIPT = join(KIT_DIR, "scripts", "auto-queue.mjs");

const checks = [];
const add = (severity, group, id, message, fix) => {
  checks.push({ severity, group, id, message, ...(fix ? { fix } : {}) });
};
const ok = (group, id, message) => add("ok", group, id, message);
const warn = (group, id, message, fix) => add("warn", group, id, message, fix);
const fail = (group, id, message, fix) => add("fail", group, id, message, fix);

const readText = (path) => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
};
const exists = (path) => existsSync(path);

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    cwd: opts.cwd || REPO,
    encoding: "utf8",
    input: opts.input,
    env: opts.env || process.env,
    maxBuffer: 32 * 1024 * 1024,
  });
  return {
    ok: !res.error && res.status === 0,
    code: res.error ? -1 : res.status,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
    error: res.error || null,
  };
}

// --- Spec parsing (tolerant: bare "Status:" and "- **Status:**" metadata) -----

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sectionBody(text, name) {
  const lines = text.split(/\r?\n/);
  const re = new RegExp(`^##\\s+${escapeRegExp(name)}\\s*$`, "i");
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i].trim())) {
      start = i;
      break;
    }
  }
  if (start === -1) return "";
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join("\n");
}

function verificationCommands(specText) {
  const body = sectionBody(specText, "Verification");
  const commands = [];
  const re = /```[ \t]*(bash|sh|shell|zsh)[ \t]*\r?\n([\s\S]*?)```/gi;
  let m;
  while ((m = re.exec(body))) {
    const command = m[2].trim();
    if (command) commands.push(command);
  }
  return commands;
}

function parseSpecText(text) {
  const meta = {};
  for (const raw of text.split(/\r?\n/).slice(0, 45)) {
    const line = raw.trim();
    let m = line.match(/^(Status|Milestone|Covers|Next step|Executor|Kind|Test changes|Date):\s*(.*)$/i);
    if (!m) m = line.match(/^-\s+\*\*(Status|Milestone|Covers|Next step|Executor|Kind|Test changes|Date):\*\*\s*(.*)$/i);
    if (m) {
      const key = m[1].toLowerCase().replace(/\s+/g, " ");
      if (meta[key] === undefined) meta[key] = m[2].trim();
    }
  }
  const openQuestions = [];
  for (const line of sectionBody(text, "Open questions").split(/\r?\n/)) {
    const m = line.match(/^\s*-\s*\[(blocking|non-blocking)\]\s+(.+)$/i);
    if (m) openQuestions.push({ blocking: m[1].toLowerCase() === "blocking", text: m[2].trim() });
  }
  const runs = [];
  for (const line of sectionBody(text, "Runs").split(/\r?\n/)) {
    const m = line.match(/^\s*-\s+(\d{4}-\d{2}-\d{2})\s+·\s+(agent|human)\s+·\s+(done|partial|blocked|failed)(?:\s+·\s*(.*))?$/i);
    if (m) runs.push({ date: m[1], by: m[2].toLowerCase(), outcome: m[3].toLowerCase(), details: (m[4] || "").trim() });
  }
  const tasksBody = sectionBody(text, "Tasks");
  const unchecked = tasksBody.split(/\r?\n/).filter((line) => /^\s*-\s*\[ \]\s+/.test(line)).map((line) => line.trim());
  return {
    status: (meta["status"] || "").toLowerCase(),
    executor: (meta["executor"] || "human").toLowerCase(),
    kind: (meta["kind"] || "").toLowerCase(),
    testChanges: (meta["test changes"] || "denied").toLowerCase(),
    openQuestions,
    blockingQuestions: openQuestions.filter((q) => q.blocking),
    runs,
    unchecked,
    verification: verificationCommands(text),
  };
}

function parseIndex(readme) {
  const lines = readme.split(/\r?\n/);
  let header = -1;
  let statusCol = -1;
  let specCol = -1;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim().startsWith("|")) continue;
    const cells = lines[i].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim().toLowerCase());
    if (cells.includes("status") && cells.some((c) => c.includes("spec"))) {
      header = i;
      statusCol = cells.indexOf("status");
      specCol = cells.findIndex((c) => c.includes("spec"));
      break;
    }
  }
  const rows = new Map();
  if (header < 0) return rows;
  for (let i = header + 2; i < lines.length; i++) {
    if (!lines[i].trim().startsWith("|")) break;
    const cells = lines[i].trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
    if (cells.length <= Math.max(statusCol, specCol)) continue;
    const link = cells[specCol].match(/\]\(([^)]+)\)/);
    const file = link ? link[1].trim() : cells[specCol].trim();
    if (!file.endsWith(".md")) continue;
    rows.set(file.replace(/^\.\//, ""), cells[statusCol].trim().toLowerCase());
  }
  return rows;
}

// --- Local checks: repo wiring ----------------------------------------------

const specsReadmePath = join(REPO, "specs", "README.md");
const specsReadme = readText(specsReadmePath);
if (!exists(join(REPO, "specs"))) {
  fail("Repo & wiring", "specs", "specs/ directory not found", "Bootstrap the kit first (lean-spec-kit Bootstrap).");
} else if (!specsReadme) {
  fail("Repo & wiring", "specs-readme", "specs/README.md not found", "Add specs/README.md from the kit template.");
} else if (!/^##\s+Auto queue\s*$/im.test(specsReadme)) {
  fail("Repo & wiring", "auto-queue-marker", "specs/README.md has no `## Auto queue` section", "Append templates/auto-queue/specs-README.section.md to specs/README.md (the mode is opt-in).");
} else {
  ok("Repo & wiring", "auto-queue-marker", "specs/README.md declares `## Auto queue`");
}

const templatePath = join(REPO, "specs", "TEMPLATE.md");
const templateText = readText(templatePath);
if (!templateText) {
  warn("Repo & wiring", "spec-template", "specs/TEMPLATE.md not found", "Copy templates/specs/TEMPLATE.md and add the Auto queue fields.");
} else {
  const missing = ["Executor", "Kind", "Verification"].filter((k) => !new RegExp(`\\b${k}\\b`, "i").test(templateText));
  if (missing.length) warn("Repo & wiring", "spec-template", `specs/TEMPLATE.md does not mention: ${missing.join(", ")}`, "Add the Auto queue header fields (Executor, Kind, Test changes) and Open questions/Runs notes from templates/auto-queue/SPEC.snippet.md.");
  else ok("Repo & wiring", "spec-template", "specs/TEMPLATE.md mentions the Auto queue fields");
}

const agentsPath = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"].map((f) => join(REPO, f)).find((p) => exists(p));
if (!agentsPath) {
  warn("Repo & wiring", "agents-file", "No AGENTS.md / CLAUDE.md / GEMINI.md found", "Add the Auto queue instruction block from templates/auto-queue/AGENTS.snippet.md.");
} else {
  const agents = readText(agentsPath) || "";
  const idx = agents.search(/^##\s+Auto queue\b/im);
  if (idx === -1) {
    fail("Repo & wiring", "agents-block", `${agentsPath.split("/").pop()} has no "## Auto queue" section`, "Add the block from templates/auto-queue/AGENTS.snippet.md with the repository's real commands.");
  } else {
    const rest = agents.slice(idx + 3);
    const end = rest.search(/^##\s+/m);
    const block = end === -1 ? rest : rest.slice(0, end);
    const hasCommand = /`[^`]*(?:npm|npx|pnpm|yarn|bun|cargo|cargo test|pytest|go test|make|tsc|vitest)[^`]*`/i.test(block);
    if (!hasCommand) warn("Repo & wiring", "agents-commands", "Auto queue block in AGENTS.md has no backticked command", "List the repo's exact typecheck/test/build commands, as in templates/auto-queue/AGENTS.snippet.md.");
    else ok("Repo & wiring", "agents-block", `${agentsPath.split("/").pop()} has the Auto queue block with commands`);
  }
}

const workflowPath = join(REPO, ".github", "workflows", "auto-queue.yml");
const workflowText = readText(workflowPath);
const promptPath = join(REPO, ".github", "auto-queue", "PROMPT.md");
const promptText = readText(promptPath);
const opencodePath = join(REPO, ".github", "auto-queue", "opencode.json");
const opencodeText = readText(opencodePath);
const orchestratorPath = join(REPO, "scripts", "auto-queue.mjs");
const orchestratorText = readText(orchestratorPath);

for (const [label, text, path, fix] of [
  ["workflow", workflowText, workflowPath, "Copy templates/auto-queue/ci/auto-queue.yml to .github/workflows/auto-queue.yml."],
  ["prompt", promptText, promptPath, "Copy templates/auto-queue/PROMPT.md to .github/auto-queue/PROMPT.md."],
  ["OpenCode config", opencodeText, opencodePath, "Copy templates/auto-queue/opencode.json to .github/auto-queue/opencode.json."],
  ["orchestrator", orchestratorText, orchestratorPath, "Copy scripts/auto-queue.mjs from the kit into scripts/auto-queue.mjs."],
]) {
  if (!text) fail("Repo & wiring", label, `missing ${path.replace(`${REPO}/`, "")}`, fix);
}

if (orchestratorText) {
  const syntax = run(process.execPath, ["--check", orchestratorPath], { cwd: REPO });
  if (!syntax.ok) fail("Repo & wiring", "orchestrator-syntax", `scripts/auto-queue.mjs has a syntax error: ${syntax.stderr.split("\n")[0]}`, "Copy the current scripts/auto-queue.mjs from the kit.");
  else ok("Repo & wiring", "orchestrator-syntax", "scripts/auto-queue.mjs parses");
  const kitScript = readText(KIT_SCRIPT);
  if (kitScript && kitScript !== orchestratorText) {
    warn("Repo & wiring", "orchestrator-drift", "scripts/auto-queue.mjs differs from the kit's current copy", "Copy skills/lean-spec-kit/scripts/auto-queue.mjs into scripts/auto-queue.mjs (then review custom changes, if any).");
  } else if (kitScript) {
    ok("Repo & wiring", "orchestrator-drift", "scripts/auto-queue.mjs matches the kit copy");
  }
}

if (promptText && !/\{\{\s*SPEC_FILE\s*\}\}/.test(promptText)) {
  warn("Repo & wiring", "prompt-placeholders", "PROMPT.md does not reference {{SPEC_FILE}}", "Use the kit's PROMPT.md so the orchestrator can fill in the spec, branch and bot identity.");
}

// --- Workflow checks ---------------------------------------------------------

function checkWorkflow(yaml) {
  const group = "Workflow";
  const lines = yaml.split(/\r?\n/);

  // Triggers: only schedule and workflow_dispatch.
  let onIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^on:\s*$/.test(lines[i]) || /^"on":\s*$/.test(lines[i])) {
      onIndex = i;
      break;
    }
  }
  if (onIndex === -1) {
    fail(group, "triggers", "workflow has no block-style `on:` trigger list", "Use only `schedule` and `workflow_dispatch` (see templates/auto-queue/ci/auto-queue.yml).");
  } else {
    const keys = [];
    for (let i = onIndex + 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim() || line.trim().startsWith("#")) continue;
      if (/^\S/.test(line)) break;
      const m = line.match(/^\s{2}([A-Za-z_][\w-]*):/);
      if (m) keys.push(m[1]);
    }
    const extra = keys.filter((k) => !["schedule", "workflow_dispatch"].includes(k));
    if (!keys.includes("schedule") || !keys.includes("workflow_dispatch")) {
      warn(group, "triggers-list", "workflow should include both `schedule` and `workflow_dispatch`", "Add the missing trigger(s).");
    }
    if (extra.length) fail(group, "triggers-extra", `unexpected workflow triggers: ${extra.join(", ")}`, "Auto queue must trigger only on schedule and workflow_dispatch; comments/issues/push are untrusted or loop-prone.");
    else if (keys.includes("schedule") && keys.includes("workflow_dispatch")) ok(group, "triggers", "triggers are only schedule and workflow_dispatch");
  }

  if (/pull_request_target/.test(yaml.replace(/#.*$/gm, ""))) {
    fail(group, "pull-request-target", "workflow uses pull_request_target", "Remove it; it runs with a write token on untrusted input.");
  }
  if (!/^permissions:\s*\{\s*\}\s*$/m.test(yaml)) {
    fail(group, "top-permissions", "workflow lacks top-level `permissions: {}`", "Add `permissions: {}` at the top and grant only contents: write + pull-requests: write to the job.");
  } else {
    ok(group, "top-permissions", "top-level permissions are empty");
  }

  // Job permissions: only contents: write and pull-requests: write.
  const jobsIndex = lines.findIndex((l) => /^jobs:\s*$/.test(l));
  let jobPerms = null;
  let inlineJobPerms = "";
  if (jobsIndex >= 0) {
    for (let i = jobsIndex + 1; i < lines.length; i++) {
      const m = lines[i].match(/^(\s+)permissions:\s*(.*)$/);
      if (!m) continue;
      const indent = m[1].length;
      if (m[2].trim()) {
        inlineJobPerms = m[2].trim();
        jobPerms = null;
      } else {
        jobPerms = {};
        for (let j = i + 1; j < lines.length; j++) {
          const line = lines[j];
          if (!line.trim() || line.trim().startsWith("#")) continue;
          const ind = (line.match(/^\s*/) || [""])[0].length;
          if (ind <= indent) break;
          const pm = line.trim().match(/^([A-Za-z-]+):\s*(\S+)\s*$/);
          if (pm) jobPerms[pm[1]] = pm[2];
        }
      }
      break;
    }
  }
  if (inlineJobPerms) {
    fail(group, "job-permissions", `job permissions should be scoped, not \`${inlineJobPerms}\``, "Use contents: write and pull-requests: write only.");
  } else if (!jobPerms) {
    fail(group, "job-permissions", "job has no explicit permissions block", "Add permissions: contents: write + pull-requests: write.");
  } else {
    const allowed = { contents: "write", "pull-requests": "write" };
    const extra = Object.entries(jobPerms).filter(([k, v]) => allowed[k] !== v);
    if (extra.length) fail(group, "job-permissions", `job permissions wider than needed: ${extra.map(([k, v]) => `${k}: ${v}`).join(", ")}`, "Grant only contents: write and pull-requests: write.");
    else if (!jobPerms.contents || !jobPerms["pull-requests"]) fail(group, "job-permissions", "job permissions miss contents: write or pull-requests: write", "Both are required to push branches and open the PR.");
    else ok(group, "job-permissions", "job permissions are contents: write + pull-requests: write only");
  }

  // Actions pinned to full commit SHAs.
  const uses = [];
  for (const line of lines) {
    const m = line.match(/^\s*-?\s*uses:\s*([^\s#]+)/);
    if (m) uses.push(m[1].replace(/^["']|["']$/g, ""));
  }
  if (!uses.length) {
    warn(group, "actions", "no `uses:` actions found (expected actions/checkout and actions/setup-node)", "Use the pinned template.");
  } else {
    const unpinned = uses.filter((u) => !/^[^@\s]+@[0-9a-f]{40}$/.test(u));
    if (unpinned.length) fail(group, "actions-pinned", `actions not pinned to a full commit SHA: ${unpinned.join(", ")}`, "Pin every action to a 40-char commit SHA (for example actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803).");
    else ok(group, "actions-pinned", `${uses.length} action reference(s) pinned to full commit SHAs`);
  }
  if (!/persist-credentials:\s*false/.test(yaml)) {
    fail(group, "persist-credentials", "checkout does not set `persist-credentials: false`", "Set it so the workflow token is not left in .git/config.");
  } else {
    ok(group, "persist-credentials", "checkout has persist-credentials: false");
  }
  if (!/^\s+timeout-minutes:\s*\d+/m.test(yaml)) fail(group, "timeout", "job has no timeout-minutes", "Set a job timeout below GitHub's 6h ceiling and a matching AUTO_BUDGET_MINUTES.");
  if (!/^concurrency:\s*$/m.test(yaml)) warn(group, "concurrency", "workflow has no concurrency group", "Add concurrency: group: auto-queue, cancel-in-progress: false.");
  if (!/fetch-depth:\s*0/.test(yaml)) warn(group, "fetch-depth", "checkout does not set fetch-depth: 0", "Use fetch-depth: 0 so frozen-spec history is available.");

  if (!/opencode\/releases\/download\/v\d+\.\d+\.\d+/.test(yaml) || !/sha256sum\s+-c/.test(yaml)) {
    fail(group, "opencode-pin", "OpenCode install is not pinned to an exact release with a sha256 checksum", "Download an exact release URL and verify its sha256 (see the template).");
  } else {
    ok(group, "opencode-pin", "OpenCode is pinned to an exact release with checksum verification");
  }
  if (!/scripts\/auto-queue\.mjs/.test(yaml)) fail(group, "orchestrator-call", "workflow never invokes scripts/auto-queue.mjs", "Run the orchestrator from the workflow as root, as in the template.");
  else if (!/\bsudo\b/.test(yaml)) fail(group, "orchestrator-root", "orchestrator is not run as root", "Run it through sudo so it can drop the agent/verification to the unprivileged user.");
  else ok(group, "orchestrator-root", "workflow runs scripts/auto-queue.mjs through sudo");
  if (!/AUTO_MODEL:\s*[^\s#]+\/[^\s#]+/.test(yaml)) fail(group, "model", "AUTO_MODEL is missing or not in provider/model form", "Set AUTO_MODEL, for example opencode-go/deepseek-v4.1-flash.");
  if (!/\/opt\/auto-queue\/config/.test(yaml) || !/chown\s+-R\s+root:root/.test(yaml)) {
    fail(group, "root-owned-config", "workflow does not install the OpenCode config root-owned outside the repo", "Install .github/auto-queue/opencode.json under /opt/auto-queue/config and chown -R root:root.");
  } else {
    ok(group, "root-owned-config", "OpenCode config is installed root-owned under /opt/auto-queue/config");
  }
  if (/OPENCODE_API_KEY:\s*\$\{\{\s*secrets\.OPENCODE_API_KEY\s*\}\}/.test(yaml)) {
    ok(group, "secret-wired", "OPENCODE_API_KEY comes from repository secrets");
  } else {
    warn(group, "secret-wired", "workflow does not read OPENCODE_API_KEY from secrets", "Pass OPENCODE_API_KEY: ${{ secrets.OPENCODE_API_KEY }} to the orchestrator step.");
  }
}

if (workflowText) {
  checkWorkflow(workflowText);
  const refs = new Set();
  for (const m of workflowText.matchAll(/secrets\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
    if (m[1] !== "GITHUB_TOKEN") refs.add(m[1]);
  }
  if (!refs.size) warn("Workflow", "secret-refs", "no custom secret reference found in the workflow", "Reference the model key as ${{ secrets.OPENCODE_API_KEY }}.");
}

// --- OpenCode permission checks ---------------------------------------------

function checkOpencode(text) {
  const group = "OpenCode permissions";
  let config;
  try {
    config = JSON.parse(text);
  } catch (error) {
    fail(group, "json", `.github/auto-queue/opencode.json is not valid JSON: ${error.message}`, "Copy templates/auto-queue/opencode.json.");
    return;
  }
  const rules = Array.isArray(config.permissions) ? config.permissions : [];
  if (!rules.length) {
    fail(group, "rules", "permissions array is missing or empty", "Copy the permissions array from templates/auto-queue/opencode.json.");
    return;
  }
  const denies = rules.filter((r) => String(r.effect).toLowerCase() === "deny");
  const hasDeny = (action, includes) =>
    denies.some((r) => String(r.action) === action && String(r.resource).includes(includes));
  for (const [action, label] of [
    ["webfetch", "web fetch"],
    ["websearch", "web search"],
    ["external_directory", "external directory access"],
    ["question", "the blocking question tool"],
  ]) {
    if (!hasDeny(action, "")) fail(group, action, `no deny rule for ${label}`, "Add { \"action\": \"" + action + "\", \"resource\": \"*\", \"effect\": \"deny\" }.");
  }
  const readDenies = denies.filter((r) => r.action === "read").map((r) => String(r.resource));
  if (!readDenies.some((r) => r.includes(".env"))) {
    fail(group, "read-env", "no deny rule for reading .env files", "Deny reading *.env and *.env.* (OpenCode's default only asks, and --auto would approve it).");
  } else {
    ok(group, "read-env", ".env reads are denied");
  }
  for (const pattern of ["*.pem", "*.key"]) {
    if (!readDenies.some((r) => r.includes(pattern))) warn(group, "read-keys", `no deny rule for reading ${pattern} files`, `Add a read deny for ${pattern}.`);
  }
  const editDenies = denies.filter((r) => r.action === "edit").map((r) => String(r.resource));
  for (const [needle, label] of [
    [".github", ".github/**"],
    ["AGENTS.md", "AGENTS.md"],
    ["scripts/auto-queue", "scripts/auto-queue*"],
    ["specs/TEMPLATE.md", "specs/TEMPLATE.md"],
    [".opencode", ".opencode/**"],
  ]) {
    if (!editDenies.some((r) => r.includes(needle))) {
      fail(group, "edit-" + needle, `no edit deny for ${label}`, `Add an edit deny rule covering ${label}.`);
    }
  }
  if (!denies.some((r) => r.action === "shell" && String(r.resource).includes("git push"))) {
    warn(group, "shell-push", "no shell deny for git push", "Add a shell deny for git push* as a speed bump.");
  }
  if (!denies.some((r) => r.action === "shell" && String(r.resource).includes("sudo"))) {
    warn(group, "shell-sudo", "no shell deny for sudo", "Add a shell deny for sudo*.");
  }
  for (const tool of ["curl", "wget", "nc"]) {
    if (!denies.some((r) => r.action === "shell" && String(r.resource).includes(tool))) {
      warn(group, "shell-net", `no shell deny for ${tool}`, `Add a shell deny for ${tool}*.`);
    }
  }
  ok(group, "denies", "required deny rules are present");
  // Project-level OpenCode config can merge with the root-owned one.
  for (const rel of ["opencode.json", "opencode.jsonc", ".opencode"]) {
    if (exists(join(REPO, rel))) {
      warn(group, "project-config", `repo has a project-level ${rel}`, "It is merged with the root-owned CI config and can add plugins/MCP/allow rules; review it or keep OpenCode config out of the repo.");
    }
  }
}

if (opencodeText) checkOpencode(opencodeText);

// --- Queue checks ------------------------------------------------------------

const specsDir = join(REPO, "specs");
let queueState = { specs: [], approvedAgent: [], doingAgent: [], blockedAgent: [], index: new Map() };
if (exists(specsDir)) {
  const files = readdirSync(specsDir)
    .filter((name) => /^\d{4}-[a-z0-9][a-z0-9-]*\.md$/.test(name))
    .sort();
  const index = specsReadme ? parseIndex(specsReadme) : new Map();
  const specs = files.map((file) => {
    const text = readText(join(specsDir, file)) || "";
    return { file, text, ...parseSpecText(text) };
  });
  const approvedAgent = specs.filter((s) => s.executor === "agent" && s.status === "approved");
  const doingAgent = specs.filter((s) => s.executor === "agent" && s.status === "doing");
  const blockedAgent = specs.filter((s) => s.executor === "agent" && s.status === "blocked");
  const agentSpecs = specs.filter((s) => s.executor === "agent");
  const humanApproved = specs.filter((s) => s.status === "approved" && s.executor !== "agent");
  queueState = { specs, approvedAgent, doingAgent, blockedAgent, index };

  const validStatuses = ["draft", "approved", "doing", "verified", "blocked", "dropped"];
  for (const s of specs) {
    if (!validStatuses.includes(s.status)) {
      // Legacy human specs may carry annotations in Status; only agent specs must be machine-clean.
      const report = s.executor === "agent" ? fail : warn;
      report("Queue", "status", `${s.file}: invalid Status "${s.status}"`, "Use draft, approved, doing, verified, blocked or dropped.");
    }
    if (index.size && !index.has(s.file)) {
      (s.executor === "agent" ? fail : warn)("Queue", "index-missing", `${s.file} is not in the specs/README.md index`, "Add/repair the index row.");
    } else if (index.has(s.file) && index.get(s.file) !== s.status) {
      (s.executor === "agent" ? fail : warn)("Queue", "index-mismatch", `${s.file}: spec Status "${s.status}" does not match index "${index.get(s.file)}"`, "Make spec and index agree.");
    }
  }
  if (doingAgent.length > 1) fail("Queue", "doing", `more than one agent spec is doing: ${doingAgent.map((s) => s.file).join(", ")}`, "Leave a single doing spec; the others must be approved or blocked.");
  if (humanApproved.length > 1) fail("Queue", "human-approved", `more than one approved spec without Executor: agent: ${humanApproved.map((s) => s.file).join(", ")}`, "Only one human-approved active spec; agent specs use Executor: agent.");
  else if (humanApproved.length && (approvedAgent.length || doingAgent.length)) {
    fail("Queue", "human-approved-collision", `approved spec ${humanApproved[0].file} (human) coexists with agent queue specs`, "Finish or drop the human spec, or set Executor: agent on it deliberately.");
  }
  for (const s of [...approvedAgent, ...doingAgent]) {
    if (!["feature", "fix"].includes(s.kind)) fail("Queue", "kind", `${s.file}: Executor: agent requires Kind: feature | fix`, "Add `Kind: feature` or `Kind: fix` to the spec metadata.");
    if (!s.verification.length) {
      fail("Queue", "verification", `${s.file}: Verification has no fenced bash/sh block`, "Add a bash code fence with the exact scoped commands.");
    } else {
      for (const block of s.verification) {
        const syntax = run("bash", ["-n"], { input: block, cwd: REPO });
        if (syntax.error) {
          warn("Queue", "verification-syntax", `${s.file}: cannot run bash -n to verify the shell syntax`);
        } else if (!syntax.ok) {
          fail("Queue", "verification-syntax", `${s.file}: Verification bash block has a syntax error: ${syntax.stderr.split("\n")[0]}`, "Fix the shell syntax; note that `cd dir && cmd` persists inside a multi-line block — use `(cd dir && cmd)`.");
        }
      }
    }
    if (s.status === "approved" && s.blockingQuestions.length) {
      fail("Queue", "blocking-question", `${s.file}: approved spec has ${s.blockingQuestions.length} open [blocking] question(s)`, "Answer them, remove the [blocking] tags, or move the spec to blocked.");
    }
    const body = s.text;
    for (const line of sectionBody(body, "Open questions").split(/\r?\n/)) {
      const t = line.trim();
      if (t.startsWith("- ") && !/^- \[(blocking|non-blocking)\]/i.test(t)) {
        warn("Queue", "untagged-question", `${s.file}: open question is not tagged [blocking]/[non-blocking]: "${t.slice(2, 50)}"`, "Tag every question; only [blocking] stops the work.");
      }
    }
    if (s.status === "doing" && !s.runs.length) {
      warn("Queue", "doing-runs", `${s.file}: doing agent spec has no Runs entry yet`, "The workflow normally appends Runs; keep the handoff diary in the spec.");
    }
  }
  for (const s of blockedAgent) {
    if (index.has(s.file) && index.get(s.file) !== "blocked") {
      fail("Queue", "blocked-index", `${s.file}: blocked spec index status is "${index.get(s.file)}"`, "Set the index row to blocked.");
    }
  }
  for (const s of agentSpecs) {
    if (s.status === "verified") {
      const last = s.runs.at(-1);
      if (!last || last.outcome !== "done") fail("Queue", "verified-runs", `${s.file}: agent-verified spec does not end with a done Runs entry`, "Repair Runs from the workflow run that verified it.");
    }
  }
  const queueCount = approvedAgent.length + doingAgent.length;
  if (queueCount === 0) {
    warn("Queue", "empty", "queue is empty: no approved (or doing) Executor: agent spec", "Ready when you approve one: set Status: approved, Executor: agent, Kind: feature|fix and a bash Verification block; a person always approves.");
  } else {
    ok("Queue", "ready", `queue: ${approvedAgent.length} approved + ${doingAgent.length} doing agent spec(s)${blockedAgent.length ? `, ${blockedAgent.length} blocked` : ""}`);
    for (const s of [...doingAgent, ...approvedAgent]) {
      const label = s.status === "doing" ? "doing (resumes first)" : "queued";
      if (["feature", "fix"].includes(s.kind) && s.verification.length && !(s.status === "approved" && s.blockingQuestions.length)) {
        ok("Queue", "eligible-" + s.file, `${s.file} — eligible, ${label}, branch ${s.kind}/${s.file.replace(/\.md$/, "")}`);
      }
    }
  }
}

// --- Local git state ---------------------------------------------------------

const insideGit = run("git", ["rev-parse", "--is-inside-work-tree"], { cwd: REPO });
if (!insideGit.ok) {
  warn("Git", "git", "repo root is not a git repository", "Auto queue needs git and a GitHub remote.");
} else {
  const tracked = run("git", ["status", "--porcelain", "--untracked-files=no"], { cwd: REPO });
  if (tracked.ok && tracked.stdout) {
    warn("Git", "dirty", "tracked files have uncommitted changes", "Commit and push before running; the workflow starts from origin/main or the open auto train.");
  } else if (tracked.ok) {
    ok("Git", "clean", "no tracked uncommitted changes");
  }
  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: REPO });
  if (branch.ok && branch.stdout !== "main") {
    warn("Git", "branch", `current branch is "${branch.stdout}", not main`, "The workflow runs from main; merge/push your work there first.");
  }
  const originMain = run("git", ["rev-parse", "--verify", "origin/main"], { cwd: REPO });
  if (originMain.ok) {
    const counts = run("git", ["rev-list", "--left-right", "--count", "origin/main...HEAD"], { cwd: REPO });
    if (counts.ok) {
      const [behind, ahead] = counts.stdout.split(/\s+/).map(Number);
      if (ahead > 0) warn("Git", "ahead", `local main is ${ahead} commit(s) ahead of origin/main`, "Push to main so the workflow on GitHub sees the files.");
      if (behind > 0) warn("Git", "behind", `local main is ${behind} commit(s) behind origin/main (as of last fetch)`, "Pull/fetch and review before enabling or approving specs.");
      if (ahead === 0 && behind === 0) ok("Git", "sync", "local main matches origin/main (as of last fetch)");
    }
  } else {
    warn("Git", "origin-main", "origin/main not found locally", "Fetch the remote (git fetch origin) so the check can compare your branch.");
  }
}

// --- GitHub checks (read-only, via gh) ---------------------------------------

function remoteRepo() {
  const url = run("git", ["remote", "get-url", "origin"], { cwd: REPO });
  if (!url.ok) return null;
  const m = url.stdout.match(/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

function ghGet(path) {
  const res = run("gh", ["api", path], { cwd: REPO });
  if (!res.ok) return { ok: false, status: 0, error: res.stderr || res.stdout || "gh api failed", data: null };
  try {
    return { ok: true, status: 200, data: JSON.parse(res.stdout) };
  } catch {
    return { ok: true, status: 200, data: res.stdout };
  }
}

function decodeContent(payload) {
  if (!payload || typeof payload !== "object" || typeof payload.content !== "string") return null;
  return Buffer.from(payload.content.replace(/\n/g, ""), "base64").toString("utf8");
}

function checkGithub() {
  const group = "GitHub";
  if (OFFLINE) {
    add("skip", group, "offline", "GitHub checks skipped (--offline)");
    return;
  }
  const ghVersion = run("gh", ["--version"], { cwd: "/" });
  if (ghVersion.error) {
    fail(group, "gh-missing", "GitHub CLI (gh) is not installed", "Install gh and run `gh auth login`, or run this check with --offline for local-only checks.");
    return;
  }
  const auth = run("gh", ["auth", "status"], { cwd: "/" });
  if (!auth.ok) {
    fail(group, "gh-auth", "gh is not authenticated", "Run `gh auth login`, or run this check with --offline.");
    return;
  }
  const repo = remoteRepo();
  if (!repo) {
    fail(group, "remote", "cannot resolve a github.com owner/repo from `git remote origin`", "Add an origin remote on github.com and retry (or use --offline).");
    return;
  }
  ok(group, "remote", `GitHub repository ${repo}`);
  const api = (path) => ghGet(`repos/${repo}${path}`);

  const info = api("");
  if (!info.ok) {
    fail(group, "repo-api", `cannot read repository settings: ${info.error.split("\n")[0]}`, "Check that the repo exists and your gh token can read it (repo scope).");
    return;
  }
  const r = info.data;
  if (r.default_branch !== "main") {
    fail(group, "default-branch", `default branch is "${r.default_branch}", but the workflow expects main`, "Rename the default branch to main or adapt AUTO branches and the workflow to the real default branch.");
  } else {
    ok(group, "default-branch", "default branch is main");
  }
  if (r.private) {
    warn(group, "private", "repository is private: on GitHub Free private repos get limited Actions minutes and no server-side branch protection", "Use a public repo for the pilot or a paid GitHub plan; the workflow boundary still keeps the bot off main.");
  } else {
    ok(group, "public", "repository is public (standard Actions runners are free)");
  }
  if (r.allow_auto_merge) warn(group, "auto-merge", "auto-merge is enabled on the repository", "Disable auto-merge: merging the morning PR is a human decision.");
  else ok(group, "auto-merge", "auto-merge is disabled");
  const pushProtection = r.security_and_analysis?.secret_scanning_push_protection?.status === "enabled";
  const secretScanning = r.security_and_analysis?.secret_scanning?.status === "enabled";
  if (!pushProtection || !secretScanning) {
    warn(group, "secret-scanning", `secret scanning/push protection is not fully enabled (secret scanning: ${secretScanning ? "on" : "off"}, push protection: ${pushProtection ? "on" : "off"})`, "Enable both in Settings → Code security (free on public repos).");
  } else {
    ok(group, "secret-scanning", "secret scanning and push protection are enabled");
  }

  const actions = api("/actions/permissions");
  if (!actions.ok) {
    fail(group, "actions", `cannot read Actions permissions: ${actions.error.split("\n")[0]}`, "Ensure Actions are enabled and your gh token has admin access.");
  } else if (!actions.data.enabled) {
    fail(group, "actions", "GitHub Actions are disabled for this repository", "Enable Actions in Settings → Actions → General.");
  } else {
    ok(group, "actions", "GitHub Actions are enabled");
  }

  const wf = api("/actions/permissions/workflow");
  if (!wf.ok) {
    fail(group, "workflow-perms", `cannot read workflow permissions: ${wf.error.split("\n")[0]}`, "Use an admin gh token.");
  } else {
    if (wf.data.default_workflow_permissions !== "read") {
      warn(group, "workflow-default", `default workflow permissions are "${wf.data.default_workflow_permissions}"`, "Prefer read-only defaults; the auto-queue job requests writes explicitly.");
    } else {
      ok(group, "workflow-default", "default workflow permissions are read-only");
    }
    if (wf.data.can_approve_pull_request_reviews !== true) {
      fail(group, "pr-create-permission", "GitHub Actions is not permitted to create pull requests → the workflow would fail at the final POST /pulls with 403", "Enable Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests, or run: gh api -X PUT repos/" + repo + "/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true");
    } else {
      ok(group, "pr-create-permission", "GitHub Actions may create pull requests");
    }
  }

  const secretRefs = new Set();
  if (workflowText) {
    for (const m of workflowText.matchAll(/secrets\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
      if (m[1] !== "GITHUB_TOKEN") secretRefs.add(m[1]);
    }
  }
  const secrets = api("/actions/secrets");
  if (!secrets.ok) {
    fail(group, "secrets-api", `cannot list Actions secrets: ${secrets.error.split("\n")[0]}`, "Use an admin gh token (repo admin) or check the repository secrets manually.");
  } else {
    const names = new Set((secrets.data.secrets || []).map((s) => s.name));
    if (!secretRefs.size) {
      warn(group, "secrets", "no secret referenced by the workflow");
    }
    for (const name of secretRefs) {
      if (names.has(name)) ok(group, "secret-" + name, `secret ${name} exists (value not read)`);
      else fail(group, "secret-" + name, `secret ${name} is missing from repository Actions secrets`, `Add it: gh secret set ${name} -R ${repo} (or confirm an organization secret is available to this repo).`);
    }
    if (!secretRefs.size) warn(group, "secrets-missing", "expected at least OPENCODE_API_KEY in the workflow", "Reference the model key as ${{ secrets.OPENCODE_API_KEY }}.");
  }

  const rules = api("/rules/branches/main");
  let protectedMain = false;
  let ruleTypes = new Set();
  if (rules.ok && Array.isArray(rules.data)) {
    ruleTypes = new Set(rules.data.map((x) => x.type));
    protectedMain = ruleTypes.size > 0;
  }
  if (!protectedMain) {
    const bp = api("/branches/main/protection");
    if (bp.ok && bp.data) {
      protectedMain = true;
      if (bp.data.required_pull_request_reviews) ruleTypes.add("pull_request");
      if (bp.data.allow_force_pushes && bp.data.allow_force_pushes.enabled === false) ruleTypes.add("non_fast_forward");
      if (bp.data.allow_deletions && bp.data.allow_deletions.enabled === false) ruleTypes.add("deletion");
    }
  }
  if (!protectedMain) {
    fail(group, "main-protection", "main has no active ruleset/branch protection (direct pushes are allowed)", "Add a ruleset on main: require a pull request, block force pushes and deletions, bypass only repository admin (see the Auto queue docs).");
  } else {
    if (!ruleTypes.has("pull_request")) fail(group, "main-pr-rule", "main protection does not require a pull request", "Enable the Require a pull request before merging rule so the bot can never push main directly.");
    else ok(group, "main-pr-rule", "main requires a pull request");
    if (!ruleTypes.has("non_fast_forward")) warn(group, "main-force", "main protection does not block force pushes", "Add the non_fast_forward rule.");
    if (!ruleTypes.has("deletion")) warn(group, "main-delete", "main protection does not block deletion", "Add the deletion rule.");
  }
  const rulesets = api("/rulesets?includes_parents=true");
  if (rulesets.ok && Array.isArray(rulesets.data)) {
    let foundRuleset = false;
    let bypassSummary = [];
    for (const rs of rulesets.data) {
      if (rs.target !== "branch" || rs.enforcement !== "active") continue;
      foundRuleset = true;
      let actors = rs.bypass_actors || [];
      if (!actors.length && rs.id) {
        const detail = api(`/rulesets/${rs.id}`);
        if (detail.ok && detail.data) actors = detail.data.bypass_actors || [];
      }
      for (const a of actors) bypassSummary.push(`${a.actor_type}${a.actor_id ? ":" + a.actor_id : ""}${a.bypass_mode ? " (" + a.bypass_mode + ")" : ""}`);
    }
    const uniqueBypass = [...new Set(bypassSummary)];
    if (!foundRuleset) {
      // branch protection may be a classic rule; bypass is not applicable there
    } else if (uniqueBypass.some((b) => !b.startsWith("RepositoryRole:5"))) {
      warn(group, "bypass-actors", `ruleset bypass list is wider than repository admin: ${uniqueBypass.join(", ")}`, "Restrict bypass to Repository admin only (actor_id 5).");
    } else if (!uniqueBypass.length) {
      warn(group, "bypass-actors", "no ruleset bypass actor: even you cannot push main directly (only merge PRs)", "Add Repository admin (actor_id 5) to the bypass list if you want to keep direct pushes for yourself.");
    } else {
      ok(group, "bypass-actors", "ruleset bypass is limited to repository admin");
    }
  } else {
    add("skip", group, "rulesets", "ruleset bypass details not verified (API unavailable or no access)");
  }

  // Remote files on main: workflow and the opt-in marker must be pushed.
  const workflowRemote = api("/contents/.github/workflows/auto-queue.yml?ref=main");
  if (!workflowRemote.ok) {
    fail(group, "workflow-remote", "auto-queue workflow is not on main on GitHub", "Commit and push .github/workflows/auto-queue.yml to main; scheduled and dispatched runs use the default branch.");
  } else {
    const remoteText = decodeContent(workflowRemote.data);
    if (workflowText && remoteText && workflowText.trim() !== remoteText.trim()) {
      warn(group, "workflow-drift", "local auto-queue workflow differs from main on GitHub", "Push the workflow change before running.");
    } else if (remoteText && workflowText) {
      ok(group, "workflow-remote", "auto-queue workflow is on main and matches the local copy");
    } else {
      ok(group, "workflow-remote", "auto-queue workflow exists on main");
    }
  }
  const orchRemote = api("/contents/scripts/auto-queue.mjs?ref=main");
  if (!orchRemote.ok) fail(group, "orchestrator-remote", "scripts/auto-queue.mjs is not on main on GitHub", "Commit and push scripts/auto-queue.mjs.");
  else ok(group, "orchestrator-remote", "scripts/auto-queue.mjs is on main");
  const readmeRemote = api("/contents/specs/README.md?ref=main");
  if (!readmeRemote.ok) {
    fail(group, "marker-remote", "specs/README.md not found on main on GitHub");
  } else {
    const remoteReadme = decodeContent(readmeRemote.data) || "";
    if (!/^##\s+Auto queue\s*$/im.test(remoteReadme)) fail(group, "marker-remote", "specs/README.md on main has no `## Auto queue` section", "Push the opt-in commit to main.");
    else ok(group, "marker-remote", "specs/README.md on main has the Auto queue section");
  }

  const openPrs = api("/pulls?state=open&per_page=100");
  if (openPrs.ok && Array.isArray(openPrs.data)) {
    const autoPrs = openPrs.data.filter((p) => String(p.head?.ref || "").startsWith("auto/"));
    if (autoPrs.length) {
      warn(group, "open-auto-pr", `open Auto queue PR(s): ${autoPrs.map((p) => `#${p.number} (${p.head.ref})`).join(", ")}`, "While an auto PR is open, the next run works on that train and does not see new commits on main; merge it before approving new specs.");
    } else {
      ok(group, "open-auto-pr", "no open Auto queue PR");
    }
  }
}

try {
  checkGithub();
} catch (error) {
  fail("GitHub", "check-crash", `GitHub checks failed unexpectedly: ${error.message}`, "Check gh authentication and retry, or run --offline.");
}

// --- Report ------------------------------------------------------------------

const fails = checks.filter((c) => c.severity === "fail");
const warns = checks.filter((c) => c.severity === "warn");
const oks = checks.filter((c) => c.severity === "ok");
const skipped = checks.filter((c) => c.severity === "skip");
const ready = fails.length === 0 && !(STRICT && warns.length);
const repoLabel = remoteRepo() || REPO;

if (JSON_OUT) {
  console.log(JSON.stringify({
    repo: repoLabel,
    mode: OFFLINE ? "offline" : "online",
    ready,
    counts: { ok: oks.length, warn: warns.length, fail: fails.length, skipped: skipped.length },
    checks,
  }, null, 2));
} else {
  console.log(`Auto queue setup check — ${repoLabel} (${OFFLINE ? "offline" : "online, read-only"})\n`);
  const order = ["Repo & wiring", "Workflow", "OpenCode permissions", "Queue", "Git", "GitHub"];
  const groups = [...new Set(checks.map((c) => c.group))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const mark = { ok: "OK  ", warn: "WARN", fail: "FAIL", skip: "SKIP" };
  for (const group of groups) {
    const items = checks.filter((c) => c.group === group);
    console.log(group);
    for (const c of items) {
      console.log(`  ${mark[c.severity]}  ${c.message}`);
      if (c.fix && (c.severity === "warn" || c.severity === "fail")) console.log(`        fix: ${c.fix}`);
    }
    console.log("");
  }
  console.log(`${oks.length} ok, ${warns.length} warning(s), ${fails.length} error(s)${skipped.length ? `, ${skipped.length} skipped` : ""} — ${ready ? "READY" : "NOT READY"}`);
  if (OFFLINE) console.log("Note: GitHub checks were skipped (--offline); run without --offline before enabling.");
}

process.exit(ready ? 0 : 1);