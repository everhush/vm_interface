export type Permission = "read" | "manage";

export interface AccountInfo {
  account: string;
  identity: "test-root" | "account-key";
  permission: Permission;
}

export interface ResourceUsage {
  computers: number;
  cpu: number;
  memoryMiB: number;
  storageGiB: number;
}

export interface QuotaResponse {
  limits: ResourceUsage;
  usage: ResourceUsage;
}

export interface VmDesiredSpec {
  runStrategy?: string;
  template?: {
    metadata?: {
      annotations?: Record<string, string>;
      labels?: Record<string, string>;
    };
    spec?: {
      architecture?: string;
      domain?: {
        cpu?: { cores?: number };
        resources?: { requests?: { memory?: string } };
      };
    };
  };
  dataVolumeTemplates?: {
    metadata?: { name?: string };
    spec?: {
      storage?: {
        resources?: { requests?: { storage?: string } };
      };
    };
  }[];
}

export interface VmStatus {
  printableStatus?: string;
  ready?: boolean;
  created?: boolean;
  conditions?: { type?: string; status?: string; message?: string; reason?: string }[];
}

export interface VmSummary {
  id: string;
  desired?: VmDesiredSpec;
  status?: VmStatus;
}

export interface VmInstance {
  metadata?: {
    uid?: string;
    name?: string;
    creationTimestamp?: string;
  };
  status?: {
    phase?: string;
    nodeName?: string;
    interfaces?: { name?: string; ipAddress?: string }[];
  };
}

export interface VmDetail {
  id: string;
  resourceVersion?: string;
  desired?: VmDesiredSpec;
  status?: VmStatus;
  instance: VmInstance | null;
}

export interface StorageDisk {
  kind: "boot" | "exchange" | "installer" | "auxiliary" | "data";
  name: string;
  mode?: "virtiofs";
  diskName?: string;
  attached?: boolean;
  sizeGiB?: number;
  source?: string;
  phase?: string;
  capacity?: string;
}

export interface StorageInfo {
  disks?: StorageDisk[];
  [key: string]: unknown;
}

export interface CatalogImage {
  id: string;
  os: string;
  version: string | null;
  architecture: string;
  format: string;
  support: string;
  source: string;
}

export interface AccountKeySummary {
  id: string;
  label: string;
  permission: Permission;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
}

export interface IssuedAccountKey extends AccountKeySummary {
  token: string;
}

export interface OperationRecord {
  id: string;
  status: string;
  intent?: {
    action?: string;
    computerId?: string | null;
    [key: string]: unknown;
  };
  result?: {
    id?: string;
    error?: string;
    warning?: string;
    [key: string]: unknown;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  account: string;
  actor: string;
  method: string;
  group: string;
  computerId: string | null;
  status: number;
  createdAt: string;
}

export interface CreateComputerRequest {
  version: 1;
  name: string;
  architecture: "amd64" | "arm64";
  cpu: number;
  memoryMiB: number;
  image: "cirros-smoke" | "fedora-exchange-test";
  network?: "isolated" | "private";
  idleStopSeconds?: number;
  storage?: {
    systemGiB: number;
    exchangeGiB: number;
    exchangeMode?: "block" | "virtiofs";
  };
}

export interface PlanResponse {
  validated: CreateComputerRequest;
  warning?: string;
}

export interface MutationReceipt {
  operationId: string;
  status: string;
  result?: { id?: string; warning?: string; [key: string]: unknown };
}

export interface CapabilitiesInfo {
  phase: string;
  verified: string[];
  implementedUnverified: string[];
  conditional: string[];
  unsupported: string[];
  qualification?: {
    arm64EvaluationEnabled?: boolean;
    storageClass?: string;
    diskExpansionEvaluationEnabled?: boolean;
    diskExpansionCertified?: boolean;
    liveResizeCertified?: boolean;
    secureBootCertified?: boolean;
    persistentTpmCertified?: boolean;
    publicExposureCertified?: boolean;
  };
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string,
    public issues?: { path?: (string | number)[]; message?: string }[],
  ) {
    super(message);
  }
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return "ui-" + crypto.randomUUID();
  }
  return "ui-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const TOKEN_STORAGE_KEY = "vm_interface_session_token";

export function loadSessionToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveSessionToken(token: string): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

async function apiRequest<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) {
    headers.set("Authorization", "Bearer " + token);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch("/api/v1" + path, {
    ...init,
    headers,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let issues: { path?: (string | number)[]; message?: string }[] | undefined;
    try {
      const payload = (await res.json()) as {
        error?: string;
        issues?: { path?: (string | number)[]; message?: string }[];
      };
      if (typeof payload.error === "string" && payload.error.length > 0) {
        message = payload.error;
      }
      if (Array.isArray(payload.issues)) {
        issues = payload.issues;
      }
    } catch {
      // Keep status fallback message
    }
    throw new ApiClientError(res.status, message, issues);
  }
  return (await res.json()) as T;
}

export const vmApi = {
  health: () => apiRequest<{ ready: boolean }>("", "/health"),
  account: (token: string) => apiRequest<AccountInfo>(token, "/account"),
  quota: (token: string) => apiRequest<QuotaResponse>(token, "/account/quota"),
  images: (token: string) => apiRequest<CatalogImage[]>(token, "/images"),
  capabilities: (token: string) => apiRequest<CapabilitiesInfo>(token, "/capabilities"),
  listComputers: (token: string) => apiRequest<VmSummary[]>(token, "/computers"),
  getComputer: (token: string, id: string) =>
    apiRequest<VmDetail>(token, "/computers/" + encodeURIComponent(id)),
  getStorage: (token: string, id: string) =>
    apiRequest<StorageInfo>(token, "/computers/" + encodeURIComponent(id) + "/storage"),
  planComputer: (token: string, spec: CreateComputerRequest) =>
    apiRequest<PlanResponse>(token, "/computers/plan", {
      method: "POST",
      body: JSON.stringify(spec),
    }),
  createComputer: (token: string, spec: CreateComputerRequest, idempotencyKey: string) =>
    apiRequest<MutationReceipt>(token, "/computers", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(spec),
    }),
  action: (
    token: string,
    id: string,
    action: "start" | "stop" | "restart",
    idempotencyKey: string,
  ) =>
    apiRequest<MutationReceipt>(token, "/computers/" + encodeURIComponent(id) + "/" + action, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: "{}",
    }),
  hardReset: (token: string, id: string, instanceUid: string, idempotencyKey: string) =>
    apiRequest<MutationReceipt>(token, "/computers/" + encodeURIComponent(id) + "/reset", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ confirmHardReset: true, instanceUid }),
    }),
  deleteComputer: (token: string, id: string, deleteDisks: boolean, idempotencyKey: string) =>
    apiRequest<MutationReceipt>(
      token,
      "/computers/" + encodeURIComponent(id) + (deleteDisks ? "?deleteDisks=true" : ""),
      {
        method: "DELETE",
        headers: { "Idempotency-Key": idempotencyKey },
      },
    ),
  fetchScreenshot: async (token: string, id: string): Promise<Blob> => {
    const res = await fetch("/api/v1/computers/" + encodeURIComponent(id) + "/screenshot", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    if (!res.ok) {
      let message = `Screenshot unavailable (${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (typeof body.error === "string") message = body.error;
      } catch {
        // Keep status message
      }
      throw new ApiClientError(res.status, message);
    }
    return res.blob();
  },
  listKeys: (token: string) => apiRequest<AccountKeySummary[]>(token, "/keys"),
  createKey: (token: string, spec: { label: string; permission: Permission; ttlSeconds: number }) =>
    apiRequest<IssuedAccountKey>(token, "/keys", {
      method: "POST",
      body: JSON.stringify(spec),
    }),
  revokeKey: (token: string, id: string) =>
    apiRequest<AccountKeySummary>(token, "/keys/" + encodeURIComponent(id), {
      method: "DELETE",
    }),
  rotateKey: (token: string, id: string) =>
    apiRequest<IssuedAccountKey>(token, "/keys/" + encodeURIComponent(id) + "/rotate", {
      method: "POST",
    }),
  listOperations: (token: string) => apiRequest<OperationRecord[]>(token, "/operations"),
  listAudit: (token: string) => apiRequest<AuditEvent[]>(token, "/audit"),
  authRegister: (body: {
    email: string;
    password: string;
    displayName: string;
    workspaceName: string;
  }) =>
    apiRequest<{
      token: string;
      user: { id: string; email: string; displayName: string };
      workspace: { id: string; slug: string; name: string; role: string };
    }>("", "/auth/register", { method: "POST", body: JSON.stringify(body) }),
  authLogin: (body: { email: string; password: string }) =>
    apiRequest<{
      token: string;
      user: { id: string; email: string; displayName: string };
      workspace: { id: string; slug: string; name: string; role: string };
    }>("", "/auth/login", { method: "POST", body: JSON.stringify(body) }),
  authLogout: (token: string) =>
    apiRequest<{ loggedOut: boolean }>(token, "/auth/logout", { method: "POST" }),
  authProviders: () =>
    apiRequest<{ google: boolean; github: boolean }>("", "/auth/providers"),
};

export function extractVmPhase(vm: VmSummary | VmDetail): string {
  if ("instance" in vm && vm.instance?.status?.phase) {
    return vm.instance.status.phase;
  }
  const printable = vm.status?.printableStatus;
  if (printable) return printable;
  if (vm.desired?.runStrategy === "Halted") return "Stopped";
  return "Unknown";
}

export function extractVmCpu(vm: VmSummary): number {
  return vm.desired?.template?.spec?.domain?.cpu?.cores ?? 0;
}

export function extractVmMemory(vm: VmSummary): string {
  return vm.desired?.template?.spec?.domain?.resources?.requests?.memory ?? "—";
}

export function extractVmArch(vm: VmSummary): string {
  return vm.desired?.template?.spec?.architecture ?? "—";
}

export function formatRelativeTime(value: string | null): string {
  if (!value) return "Never";
  const ts = Date.parse(value);
  if (Number.isNaN(ts)) return value;
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (Math.abs(diffSec) < 60) return `${Math.max(0, diffSec)}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (Math.abs(diffHr) < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString();
}
