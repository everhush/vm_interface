import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { database, migrate, sessions, users, workspaceMembers, workspaces } from "./db";
import { ApiError } from "./kube";

export const WORKSPACE_ROLES = ["owner", "admin", "member", "viewer"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const registerSchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12).max(256),
  displayName: z.string().trim().min(1).max(80),
  workspaceName: z.string().trim().min(1).max(63),
});

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(256),
});

export const createWorkspaceSchema = z.strictObject({
  name: z.string().trim().min(1).max(63),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(63)
    .regex(/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/),
});

export const memberSchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(WORKSPACE_ROLES),
});

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionTokenFromHeader(authorization: string | null): string | null {
  return /^Bearer (vms_[A-Za-z0-9_-]{43})$/.exec(authorization ?? "")?.[1] ?? null;
}

export function generateSessionToken(): string {
  return "vms_" + randomBytes(32).toString("base64url");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  if (!salt || !hex || !/^[0-9a-f]{128}$/.test(hex)) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export function rolePermission(role: WorkspaceRole): "read" | "manage" {
  return role === "viewer" ? "read" : "manage";
}

export function canAdminWorkspace(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin";
}

export function slugifyWorkspaceName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = randomBytes(3).toString("hex");
  return base ? `${base}-${suffix}` : `ws-${suffix}`;
}

// Issue #14: test bearer identities are disabled by default in production mode.
export function testIdentitiesAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "production") {
    return env.VM_ALLOW_TEST_IDENTITIES === "true";
  }
  return true;
}

export type SessionIdentity = {
  account: string;
  kind: "session";
  permission: "read" | "manage";
  userId: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  sessionId: string;
  workspaceId: string;
};

export async function registerUser(input: z.infer<typeof registerSchema>) {
  await migrate();
  const parsed = registerSchema.parse(input);
  const passwordHash = hashPassword(parsed.password);
  const userId = randomUUID();
  const workspaceId = randomUUID();
  const sessionId = randomUUID();
  const token = generateSessionToken();
  const slug = slugifyWorkspaceName(parsed.workspaceName);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await database().transaction(async (tx) => {
    const existing = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parsed.email))
      .limit(1);
    if (existing.length > 0) {
      throw new ApiError(409, "An account with this email already exists");
    }

    await tx.insert(users).values({
      id: userId,
      email: parsed.email,
      displayName: parsed.displayName,
      passwordHash,
    });
    await tx.insert(workspaces).values({
      id: workspaceId,
      slug,
      name: parsed.workspaceName,
    });
    await tx.insert(workspaceMembers).values({
      workspaceId,
      userId,
      role: "owner",
    });
    await tx.insert(sessions).values({
      id: sessionId,
      userId,
      workspaceId,
      tokenHash: hashToken(token),
      expiresAt,
    });
  });

  return {
    token,
    sessionId,
    expiresAt: expiresAt.toISOString(),
    user: { id: userId, email: parsed.email, displayName: parsed.displayName },
    workspace: { id: workspaceId, slug, name: parsed.workspaceName, role: "owner" as const },
  };
}

export async function loginUser(input: z.infer<typeof loginSchema>) {
  await migrate();
  const parsed = loginSchema.parse(input);
  const [user] = await database()
    .select()
    .from(users)
    .where(eq(users.email, parsed.email))
    .limit(1);

  if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
    throw new ApiError(401, "Invalid email or password");
  }

  const memberships = await listUserWorkspaces(user.id);
  if (memberships.length === 0) {
    throw new ApiError(403, "No active workspace membership for this user");
  }

  const active = memberships[0];
  const sessionId = randomUUID();
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await database().insert(sessions).values({
    id: sessionId,
    userId: user.id,
    workspaceId: active.id,
    tokenHash: hashToken(token),
    expiresAt,
  });

  return {
    token,
    sessionId,
    expiresAt: expiresAt.toISOString(),
    user: { id: user.id, email: user.email, displayName: user.displayName },
    workspace: active,
    workspaces: memberships,
  };
}

export async function lookupSession(authorization: string | null): Promise<SessionIdentity | null> {
  const token = sessionTokenFromHeader(authorization);
  if (!token) return null;

  const now = new Date();
  const [row] = await database()
    .select({
      sessionId: sessions.id,
      userId: sessions.userId,
      workspaceId: sessions.workspaceId,
      email: users.email,
      displayName: users.displayName,
      slug: workspaces.slug,
      role: workspaceMembers.role,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(workspaces, eq(workspaces.id, sessions.workspaceId))
    .innerJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.workspaceId, sessions.workspaceId),
        eq(workspaceMembers.userId, sessions.userId),
        isNull(workspaceMembers.revokedAt),
      ),
    )
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now),
      ),
    )
    .limit(1);

  if (!row) return null;
  const role = row.role as WorkspaceRole;
  return {
    account: row.slug,
    kind: "session",
    permission: rolePermission(role),
    userId: row.userId,
    email: row.email,
    displayName: row.displayName,
    role,
    sessionId: row.sessionId,
    workspaceId: row.workspaceId,
  };
}

export async function revokeSession(sessionId: string): Promise<void> {
  await database()
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
}

export async function listUserWorkspaces(userId: string) {
  return database()
    .select({
      id: workspaces.id,
      slug: workspaces.slug,
      name: workspaces.name,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(and(eq(workspaceMembers.userId, userId), isNull(workspaceMembers.revokedAt)));
}

export async function createWorkspaceForUser(
  userId: string,
  input: z.infer<typeof createWorkspaceSchema>,
) {
  const parsed = createWorkspaceSchema.parse(input);
  const id = randomUUID();

  await database().transaction(async (tx) => {
    const existing = await tx
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, parsed.slug))
      .limit(1);
    if (existing.length > 0) {
      throw new ApiError(409, "Workspace slug already exists");
    }
    await tx.insert(workspaces).values({ id, slug: parsed.slug, name: parsed.name });
    await tx.insert(workspaceMembers).values({ workspaceId: id, userId, role: "owner" });
  });

  return { id, slug: parsed.slug, name: parsed.name, role: "owner" as const };
}

export async function revokeMember(workspaceId: string, targetUserId: string) {
  await database()
    .update(workspaceMembers)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, targetUserId),
        isNull(workspaceMembers.revokedAt),
      ),
    );
}

export function createOAuthState(): string {
  return randomBytes(24).toString("base64url");
}

export function oauthCookieValue(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=") || null;
  }
  return null;
}

export function verifyOAuthState(actual: string | null, expected: string | null): boolean {
  if (!actual || !expected || actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export async function oauthLoginOrRegister(email: string, displayName: string) {
  await migrate();
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    throw new ApiError(400, "Verified email address required from OAuth provider");
  }
  const safeName = displayName.trim().slice(0, 80) || normalized.split("@")[0] || "Developer";

  const [existing] = await database()
    .select()
    .from(users)
    .where(eq(users.email, normalized))
    .limit(1);

  if (!existing) {
    return registerUser({
      email: normalized,
      password: randomBytes(24).toString("base64url"),
      displayName: safeName,
      workspaceName: `${safeName} Workspace`,
    });
  }

  const memberships = await listUserWorkspaces(existing.id);
  if (memberships.length === 0) {
    throw new ApiError(403, "No active workspace membership for this user");
  }

  const active = memberships[0];
  const sessionId = randomUUID();
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await database().insert(sessions).values({
    id: sessionId,
    userId: existing.id,
    workspaceId: active.id,
    tokenHash: hashToken(token),
    expiresAt,
  });

  return {
    token,
    sessionId,
    expiresAt: expiresAt.toISOString(),
    user: { id: existing.id, email: existing.email, displayName: existing.displayName },
    workspace: active,
    workspaces: memberships,
  };
}
