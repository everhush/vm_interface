import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  canAdminWorkspace,
  createWorkspaceSchema,
  generateSessionToken,
  hashPassword,
  hashToken,
  registerSchema,
  rolePermission,
  sessionTokenFromHeader,
  slugifyWorkspaceName,
  testIdentitiesAllowed,
  verifyPassword,
} from "../src/workspaces.ts";

test("password hashing uses random salt and rejects wrong passwords", () => {
  const h1 = hashPassword("correct-horse-battery-staple");
  const h2 = hashPassword("correct-horse-battery-staple");
  assert.notEqual(h1, h2);
  assert.equal(verifyPassword("correct-horse-battery-staple", h1), true);
  assert.equal(verifyPassword("wrong-password", h1), false);
  assert.equal(verifyPassword("anything", "invalid-format"), false);
});

test("session tokens have vms_ prefix and hash deterministically", () => {
  const token = generateSessionToken();
  assert.match(token, /^vms_[A-Za-z0-9_-]{43}$/);
  assert.equal(sessionTokenFromHeader(`Bearer ${token}`), token);
  assert.equal(sessionTokenFromHeader("Bearer vmk_not_a_session"), null);
  assert.equal(hashToken(token).length, 64);
  assert.equal(hashToken(token), hashToken(token));
});

test("workspace roles map cleanly to read/manage and admin privileges", () => {
  assert.equal(rolePermission("viewer"), "read");
  assert.equal(rolePermission("member"), "manage");
  assert.equal(rolePermission("admin"), "manage");
  assert.equal(rolePermission("owner"), "manage");

  assert.equal(canAdminWorkspace("owner"), true);
  assert.equal(canAdminWorkspace("admin"), true);
  assert.equal(canAdminWorkspace("member"), false);
  assert.equal(canAdminWorkspace("viewer"), false);
});

test("test identities are disabled by default in production mode", () => {
  assert.equal(testIdentitiesAllowed({ NODE_ENV: "production" }), false);
  assert.equal(
    testIdentitiesAllowed({ NODE_ENV: "production", VM_ALLOW_TEST_IDENTITIES: "true" }),
    true,
  );
  assert.equal(testIdentitiesAllowed({ NODE_ENV: "development" }), true);
});

test("registration and workspace schemas validate inputs strictly", () => {
  assert.equal(
    registerSchema.safeParse({
      email: "user@example.com",
      password: "short",
      displayName: "Dev",
      workspaceName: "Main",
    }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({
      email: "user@example.com",
      password: "a-strong-password-1234",
      displayName: "Dev",
      workspaceName: "Main",
    }).success,
    true,
  );
  assert.equal(createWorkspaceSchema.safeParse({ name: "Lab", slug: "BAD SLUG" }).success, false);
  assert.equal(createWorkspaceSchema.safeParse({ name: "Lab", slug: "my-lab-1" }).success, true);
  assert.match(slugifyWorkspaceName("My Workspace!"), /^my-workspace-[0-9a-f]{6}$/);
});
