/** Fail closed on repository-owned legacy tooling; external OCI registry names are not CLIs. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isMain } from "./tooling.ts";
export function migrationViolations(path: string, content: string) {
  const errors: string[] = [];
  if (
    /(?:^|\/)(?:Dockerfile(?:\.[^/]*)?|\.dockerignore|docker-compose(?:\.[^/]*)?|compose\.ya?ml|__pycache__)(?:$|\/)|\.(?:py|pyc|pyo)$/i.test(
      path,
    )
  )
    errors.push("legacy tracked file");
  if (/(?:^|\/)(?:eslint\.config\.[^/]+|\.eslintrc(?:\.[^/]+)?|\.eslintignore)$/.test(path))
    errors.push("legacy lint config");
  if (path === "package.json") {
    const pkg = JSON.parse(content) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      scripts?: Record<string, string>;
    };
    const vite = { ...pkg.dependencies, ...pkg.devDependencies }.vite;
    if (vite && !vite.startsWith("npm:@voidzero-dev/vite-plus-core@"))
      errors.push("standalone Vite dependency");
    for (const name of ["eslint", "typescript-eslint", "tsx", "vitest", "oxlint", "oxfmt"])
      if (name in { ...pkg.dependencies, ...pkg.devDependencies })
        errors.push("standalone tool dependency: " + name);
    for (const command of Object.values(pkg.scripts ?? {}))
      if (/(?:^|[;&|]\s*)(?:eslint|tsx|tsc|vite|vitest|oxlint|oxfmt)(?:\s|$)/.test(command))
        errors.push("standalone tool command: " + command);
  }
  if (path === "package-lock.json") {
    const lock = JSON.parse(content) as { packages?: Record<string, unknown> };
    for (const name of Object.keys(lock.packages ?? {}))
      if (/(?:^|\/)node_modules\/(?:eslint|typescript-eslint|tsx)$/.test(name))
        errors.push("legacy installed dependency: " + name);
  }
  if (
    !/^(?:scripts\/|tests\/|src\/|app\/|infra\/|showcases\/|\.github\/workflows\/|package\.json$)/.test(
      path,
    ) ||
    !/\.(?:ts|tsx|sh|ps1|json|ya?ml|m?js)$/.test(path)
  )
    return errors;
  if (path === "scripts/check-source-migration.ts" || path === "tests/source-migration.test.ts")
    return errors;
  const checks: [RegExp, string][] = [
    [
      /\bTSX_DISABLE_CACHE\b|\bnode\s+--import(?:\s+|=)tsx\b|["']--import["']\s*,\s*["']tsx["']|\bfrom\s+["']node:test["']/,
      "legacy loader or test runner",
    ],
    [
      /(?:^|[;&|]\s*)[ \t]*(?:sudo[ \t]+)?(?:[^\s;|&]+\/)?python(?:2|3(?:\.\d+)?)?(?=[ \t\r\n;&|]|$)/im,
      "shell interpreter command",
    ],
    [
      /\b(?:execFile(?:Sync)?|spawn(?:Sync)?|execa(?:Sync)?)\s*\(\s*["'\x60](?:[^"'\x60\n]+\/)?python(?:2|3(?:\.\d+)?)?["'\x60]/i,
      "programmatic interpreter command",
    ],
    [
      /\b(?:execFile(?:Sync)?|spawn(?:Sync)?|execa(?:Sync)?)\s*\(\s*["'\x60](?:[^"'\x60\n]+\/)?docker["'\x60]/i,
      "programmatic daemon command",
    ],
    [
      /\b(?:apt(?:-get)?|dnf|yum|apk)\s+[^\r\n;|&]*\b(?:install|add)\s+[^\r\n;|&]*\bpython(?:2|3(?:\.\d+)?)?(?=[\s;|&"'\\]|$)/i,
      "explicit interpreter package dependency",
    ],
    [
      /\bpython(?:2|3(?:\.\d+)?)?\s+(?:-\w|[^\s"'\x60]+\.py\b)|\b(?:setup-python|python-version)\b|#![^\n]*\bpython[23]?\b/i,
      "interpreter invocation or CI dependency",
    ],
    [
      /\b(?:sudo\s+)?docker\s+(?:buildx|build|run|compose|pull|push|load|save|exec|inspect|system|image|container|network|volume|login|version|info|ps|rm|rmi|tag|start|stop)\b|\bdocker-compose\b|\/var\/run\/docker\.sock|\bDOCKER_HOST\b|\b(?:docker\/setup-buildx-action|docker\/build-push-action|docker\/login-action)\b/i,
      "daemon-specific tooling",
    ],
    [/\b(?:scripts|showcases)\/[^\s"'\x60]+\.py\b/i, "legacy script reference"],
  ];
  // The organization-wide submission gate is independent of the VM toolchain.
  // Only its exact reviewed SHA-256 content (shared with everhush/test_devops) is
  // allowed to invoke the interpreter. A changed workflow must be reviewed again.
  const isSharedGate =
    path === ".github/workflows/prototype-auto-merge.yml" &&
    createHash("sha256").update(content, "utf8").digest("hex") ===
      "5d942bc831e64d9ec2b7b831c6e7a5118e80d1e0f8e36f6ab5ba8300b6b35257";
  for (const [pattern, reason] of checks) {
    if (!pattern.test(content)) continue;
    if (isSharedGate && reason === "shell interpreter command") continue;
    errors.push(reason);
  }
  return errors;
}
if (isMain(import.meta.url)) {
  const paths = execFileSync("git", ["ls-files", "-z"])
    .toString("utf8")
    .split("\0")
    .filter(Boolean);
  const errors = paths.flatMap((path) =>
    migrationViolations(path, readFileSync(path, "utf8")).map((reason) => path + ": " + reason),
  );
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "Verified tracked source migration: " +
      paths.length +
      " files, no legacy interpreter or daemon-specific tooling.",
  );
}
