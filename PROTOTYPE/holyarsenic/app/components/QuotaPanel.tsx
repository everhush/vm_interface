import type { QuotaResponse, ResourceUsage } from "./api";
import { UiIcon, type IconName } from "./UiIcon";

const RESOURCES: { key: keyof ResourceUsage; label: string; unit: string; icon: IconName }[] = [
  { key: "computers", label: "VM slots", unit: "VMs", icon: "server" },
  { key: "cpu", label: "CPU", unit: "vCPU", icon: "chip" },
  { key: "memoryMiB", label: "Memory", unit: "GiB", icon: "memory" },
  { key: "storageGiB", label: "Storage", unit: "GiB", icon: "disk" },
];

const numberFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

export function QuotaPanel({ quota, loading }: { quota: QuotaResponse | null; loading: boolean }) {
  return (
    <section className="quota-section" aria-labelledby="quota-title" aria-busy={loading}>
      <div className="quota-heading">
        <h2 id="quota-title">Resource quotas</h2>
        <span className="muted-text">Allocated / limit</span>
      </div>
      <div className="quota-grid">
        {RESOURCES.map(({ key, label, unit, icon }) => {
          const used = quota?.usage[key];
          const limit = quota?.limits[key];
          const divisor = key === "memoryMiB" ? 1024 : 1;
          const hasQuota = used !== undefined && limit !== undefined;
          const percent = hasQuota && limit > 0 ? Math.round((used / limit) * 100) : null;
          return (
            <div key={key} className="dashboard-panel quota-card" data-resource={key}>
              <div className="quota-card-heading">
                <span className="inline-icon">
                  <UiIcon name={icon} />
                </span>
                <h3>{label}</h3>
              </div>
              {hasQuota ? (
                <>
                  <div className="quota-value data-text">
                    <strong>{numberFormat.format(used / divisor)}</strong>
                    <span className="muted-text">
                      {" "}
                      / {numberFormat.format(limit / divisor)} {unit}
                    </span>
                  </div>
                  <div
                    className={`quota-meter ${percent !== null && percent >= 100 ? "quota-at-limit" : ""}`}
                  >
                    <div className="quota-meter-track" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, Math.max(0, percent ?? 0))}%` }} />
                    </div>
                    <span className="data-text">{percent === null ? "—" : `${percent}%`}</span>
                  </div>
                </>
              ) : (
                <p className="quota-missing muted-text">{loading ? "Loading…" : "Unavailable"}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
