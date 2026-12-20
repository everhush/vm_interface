import type {
  AccountInfo,
  AccountKeySummary,
  AuditEvent,
  CapabilitiesInfo,
  CatalogImage,
  OperationRecord,
  QuotaResponse,
  VmSummary,
} from "./api";

export const DEMO_TOKEN = "__demo_preview__";

export const DEMO_ACCOUNT: AccountInfo = {
  account: "demo-workspace",
  identity: "test-root",
  permission: "manage",
};

export const DEMO_IMAGES: CatalogImage[] = [
  {
    id: "cirros-smoke",
    os: "CirrOS",
    version: null,
    architecture: "amd64",
    format: "oci-container-disk",
    support: "Lightweight Linux test",
    source: "https://quay.io/repository/kubevirt/cirros-container-disk-demo",
  },
  {
    id: "fedora-exchange-test",
    os: "Fedora",
    version: "44",
    architecture: "amd64",
    format: "oci-container-disk",
    support: "Persistent Linux with VirtioFS",
    source: "https://quay.io/repository/kubevirt/fedora-with-test-tooling-container-disk",
  },
];

export const DEMO_CAPABILITIES: CapabilitiesInfo = {
  phase: "demo preview",
  verified: ["Linux lifecycle, storage, console & screenshots"],
  implementedUnverified: ["File exchange, recording, private tunnels"],
  conditional: ["ARM64 evaluation (requires compatible hardware)"],
  unsupported: ["Windows live migration", "GPU passthrough", "Public exposure"],
  qualification: {
    arm64EvaluationEnabled: false,
    storageClass: "vm-expandable",
    diskExpansionEvaluationEnabled: true,
    diskExpansionCertified: false,
    liveResizeCertified: false,
    secureBootCertified: false,
    persistentTpmCertified: false,
    publicExposureCertified: false,
  },
};

export const DEMO_QUOTA: QuotaResponse = {
  limits: { computers: 4, cpu: 8, memoryMiB: 8192, storageGiB: 40 },
  usage: { computers: 2, cpu: 3, memoryMiB: 2048, storageGiB: 10 },
};

const nowIso = (offsetMinutes: number) =>
  new Date(Date.now() - offsetMinutes * 60_000).toISOString();

export const DEMO_VMS: VmSummary[] = [
  {
    id: "vm-a1b2c3d4e5f60718293a4b5c6d7e8f90",
    desired: {
      runStrategy: "Always",
      template: {
        spec: {
          architecture: "amd64",
          domain: {
            cpu: { cores: 2 },
            resources: { requests: { memory: "1536Mi" } },
          },
        },
      },
    },
    status: { printableStatus: "Running", ready: true, created: true },
  },
  {
    id: "vm-9f8e7d6c5b4a39281706f5e4d3c2b1a0",
    desired: {
      runStrategy: "Halted",
      template: {
        spec: {
          architecture: "amd64",
          domain: {
            cpu: { cores: 1 },
            resources: { requests: { memory: "512Mi" } },
          },
        },
      },
    },
    status: { printableStatus: "Stopped", ready: false, created: true },
  },
];

export const DEMO_KEYS: AccountKeySummary[] = [
  {
    id: "key-demo-01",
    label: "ci-read-observer",
    permission: "read",
    createdAt: nowIso(1440),
    expiresAt: new Date(Date.now() + 86_400_000 * 14).toISOString(),
    revokedAt: null,
    lastUsedAt: nowIso(18),
  },
];

export const DEMO_OPERATIONS: OperationRecord[] = [
  {
    id: "op-8812aabb-ccdd-4411-9922-001122334455",
    status: "succeeded",
    intent: { action: "start", computerId: DEMO_VMS[0].id },
    createdAt: nowIso(43),
    updatedAt: nowIso(42),
  },
];

export const DEMO_AUDIT: AuditEvent[] = [
  {
    id: "aud-1",
    account: "demo-workspace",
    actor: "key",
    method: "GET",
    group: "screenshot",
    computerId: DEMO_VMS[0].id,
    status: 200,
    createdAt: nowIso(4),
  },
];

export function isDemoToken(token: string): boolean {
  return token === DEMO_TOKEN;
}

