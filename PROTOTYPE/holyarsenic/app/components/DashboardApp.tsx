"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityPanel } from "./ActivityPanel";
import {
  ApiClientError,
  extractVmArch,
  extractVmCpu,
  extractVmMemory,
  extractVmPhase,
  loadSessionToken,
  saveSessionToken,
  vmApi,
  type AccountInfo,
  type CapabilitiesInfo,
  type CatalogImage,
  type CreateComputerRequest,
  type QuotaResponse,
  type VmSummary,
} from "./api";
import { CreateVmModal } from "./CreateVmModal";
import {
  DEMO_ACCOUNT,
  DEMO_CAPABILITIES,
  DEMO_IMAGES,
  DEMO_QUOTA,
  DEMO_VMS,
  isDemoToken,
} from "./demo";
import { KeysPanel } from "./KeysPanel";
import { BrandLogo, brandName } from "./BrandLogo";
import { QuotaPanel } from "./QuotaPanel";
import { SignInView } from "./SignInView";
import { VmDetailPanel } from "./VmDetailPanel";
import { UiIcon, type IconName } from "./UiIcon";
import { StatusLabel } from "./StatusLabel";
import { ThemeToggle } from "./ThemeToggle";

type MainTab = "vms" | "keys" | "activity";

const NAV_ITEMS: { id: MainTab; label: string; icon: IconName; description: string }[] = [
  {
    id: "vms",
    label: "Overview",
    icon: "server",
    description: "Manage virtual machines and monitor resource quotas.",
  },
  {
    id: "keys",
    label: "Access keys",
    icon: "key",
    description: "Issue and manage scoped API keys for this account.",
  },
  {
    id: "activity",
    label: "Activity",
    icon: "activity",
    description: "Review operations and audit events for this workspace.",
  },
];

export function DashboardApp() {
  const [token, setToken] = useState("");
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<MainTab>("vms");
  const [vms, setVms] = useState<VmSummary[]>([]);
  const [quota, setQuota] = useState<QuotaResponse | null>(null);
  const [images, setImages] = useState<CatalogImage[]>([]);
  const [capabilities, setCapabilities] = useState<CapabilitiesInfo | null>(null);
  const [selectedVmId, setSelectedVmId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const selectedButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 900px)");
    const handleResize = () => {
      if (desktop.matches) menuRef.current?.close();
    };
    desktop.addEventListener("change", handleResize);
    return () => desktop.removeEventListener("change", handleResize);
  }, []);

  useEffect(() => {
    const details = detailsRef.current;
    if (!selectedVmId || !details) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    details.focus({ preventScroll: true });
    details.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
  }, [selectedVmId]);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadWorkspace = useCallback(async (authToken: string) => {
    setLoading(true);
    setError(null);
    if (isDemoToken(authToken)) {
      setWorkspaceLoaded(true);
      setVms(DEMO_VMS);
      setQuota(DEMO_QUOTA);
      setImages(DEMO_IMAGES);
      setCapabilities(DEMO_CAPABILITIES);
      setLoading(false);
      return;
    }
    try {
      const [vmList, quotaInfo, imageList, caps] = await Promise.all([
        vmApi.listComputers(authToken),
        vmApi.quota(authToken),
        vmApi.images(authToken).catch(() => [] as CatalogImage[]),
        vmApi.capabilities(authToken).catch(() => null),
      ]);
      setWorkspaceLoaded(true);
      setVms(vmList);
      setQuota(quotaInfo);
      setImages(imageList);
      setCapabilities(caps);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        saveSessionToken("");
        setToken("");
        setAccount(null);
        setError("Session expired. Please sign in again.");
      } else {
        setError(err instanceof ApiClientError ? err.message : "Failed to load workspace data.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthSession = params.get("session");
    if (oauthSession) {
      saveSessionToken(oauthSession);
      params.delete("session");
      const clean = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (clean ? "?" + clean : ""));
    }
    const saved = oauthSession || loadSessionToken();
    if (!saved) {
      setBooting(false);
      return;
    }
    if (isDemoToken(saved)) {
      setToken(saved);
      setAccount(DEMO_ACCOUNT);
      setBooting(false);
      return;
    }
    vmApi
      .account(saved)
      .then((info) => {
        setToken(saved);
        setAccount(info);
      })
      .catch(() => {
        saveSessionToken("");
      })
      .finally(() => {
        setBooting(false);
      });
  }, []);

  useEffect(() => {
    if (token && account) {
      void loadWorkspace(token);
    }
  }, [token, account, loadWorkspace]);

  function handleSignedIn(nextToken: string, info: AccountInfo) {
    saveSessionToken(nextToken);
    setToken(nextToken);
    setAccount(info);
    setActiveTab("vms");
    setSelectedVmId(null);
    setSearch("");
    setPhaseFilter("all");
  }

  function handleSignOut() {
    saveSessionToken("");
    setToken("");
    setAccount(null);
    setVms([]);
    setWorkspaceLoaded(false);
    setQuota(null);
    setSelectedVmId(null);
    setError(null);
  }

  const runningCount = useMemo(
    () => vms.filter((vm) => extractVmPhase(vm) === "Running").length,
    [vms],
  );

  const stoppedCount = vms.filter((vm) => /^(stopped|halted)$/i.test(extractVmPhase(vm))).length;

  const filteredVms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vms.filter((vm) => {
      const phase = extractVmPhase(vm).toLowerCase();
      if (phaseFilter === "running" && phase !== "running") return false;
      if (phaseFilter === "stopped" && phase !== "stopped" && phase !== "halted") {
        return false;
      }
      if (!q) return true;
      return (
        vm.id.toLowerCase().includes(q) ||
        extractVmArch(vm).toLowerCase().includes(q) ||
        phase.includes(q)
      );
    });
  }, [vms, search, phaseFilter]);

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <BrandLogo size={48} />
        <span className="muted-text" role="status">
          Opening workspace…
        </span>
      </div>
    );
  }

  if (!token || !account) {
    return <SignInView onSignedIn={handleSignedIn} />;
  }

  const canManage = account.permission === "manage";
  const demo = isDemoToken(token);
  const arm64Enabled = capabilities?.qualification?.arm64EvaluationEnabled === true;

  function handleCreated(msg: string, vmId?: string, spec?: CreateComputerRequest) {
    notify(msg);
    if (demo && vmId && spec) {
      const newVm: VmSummary = {
        id: vmId,
        desired: {
          runStrategy: "Halted",
          template: {
            spec: {
              architecture: spec.architecture,
              domain: {
                cpu: { cores: spec.cpu },
                resources: { requests: { memory: `${spec.memoryMiB}Mi` } },
              },
            },
          },
        },
        status: { printableStatus: "Stopped", ready: false, created: true },
      };
      setVms((prev) => [newVm, ...prev]);
      setQuota((prev) =>
        prev
          ? {
              ...prev,
              usage: {
                computers: prev.usage.computers + 1,
                cpu: prev.usage.cpu + spec.cpu,
                memoryMiB: prev.usage.memoryMiB + spec.memoryMiB,
                storageGiB:
                  prev.usage.storageGiB +
                  (spec.storage ? spec.storage.systemGiB + spec.storage.exchangeGiB : 0),
              },
            }
          : prev,
      );
      setSelectedVmId(vmId);
      return;
    }
    if (vmId) setSelectedVmId(vmId);
    void loadWorkspace(token);
  }

  function closeMenu() {
    menuRef.current?.close();
  }

  function navigate(tab: MainTab) {
    setActiveTab(tab);
    closeMenu();
  }

  function closeDetails() {
    const returnTarget = selectedButtonRef.current ?? document.getElementById("workspace-content");
    setSelectedVmId(null);
    returnTarget?.focus();
  }

  const navItem = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];
  const sidebar = (
    <>
      <div className="workspace-sidebar-header">
        <button type="button" className="workspace-brand" onClick={() => navigate("vms")}>
          <BrandLogo size={36} />
          <span>{brandName}</span>
        </button>
      </div>

      <nav className="workspace-nav" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className="workspace-nav-item"
            aria-current={activeTab === id ? "page" : undefined}
            onClick={() => navigate(id)}
          >
            <UiIcon name={icon} />
            <span>{label}</span>
            {id === "vms" && workspaceLoaded && (
              <span className="workspace-nav-count data-text" aria-hidden="true">
                {vms.length}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="workspace-account">
        <div className="workspace-identity">
          <UiIcon name="user" />
          <div className="min-w-0">
            <div className="workspace-account-name">{account.account}</div>
            <div className="muted-text">{canManage ? "Manage access" : "Read-only access"}</div>
          </div>
        </div>
        <button
          type="button"
          className="btn dashboard-button icon-button workspace-sign-out"
          aria-label="Sign out"
          title="Sign out"
          onClick={handleSignOut}
        >
          <UiIcon name="exit" />
        </button>
      </div>
    </>
  );

  return (
    <div className="workspace-shell">
      <a className="skip-link" href="#workspace-content">
        Skip to content
      </a>
      <aside className="workspace-sidebar" aria-label="Workspace sidebar">
        {sidebar}
      </aside>
      <dialog
        ref={menuRef}
        className="workspace-drawer"
        aria-label="Workspace navigation"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
      >
        <div className="workspace-drawer-inner">
          <button
            type="button"
            className="btn dashboard-button icon-button drawer-close"
            onClick={closeMenu}
            aria-label="Close navigation"
          >
            <UiIcon name="close" />
          </button>
          {sidebar}
        </div>
      </dialog>

      <div className="workspace-body">
        <header className="workspace-topbar">
          <div className="workspace-breadcrumb">
            <button
              type="button"
              className="btn dashboard-button icon-button menu-toggle"
              onClick={() => menuRef.current?.showModal()}
              aria-label="Open navigation"
              aria-haspopup="dialog"
            >
              <UiIcon name="menu" />
            </button>
            <span className="workspace-mobile-logo">
              <BrandLogo size={26} />
            </span>
            <span className="workspace-breadcrumb-root">Workspace</span>
            <span className="workspace-breadcrumb-separator">
              <UiIcon name="chevron" />
            </span>
            <span className="workspace-breadcrumb-current">{navItem.label}</span>
          </div>
          <div className="workspace-topbar-actions">
            <StatusLabel tone={demo ? "preview" : "info"}>
              {demo ? "Demo preview" : "Live API"}
            </StatusLabel>
            <ThemeToggle />
          </div>
        </header>

        <main className="workspace-content" id="workspace-content" tabIndex={-1}>
          <div className="workspace-heading">
            <div key={activeTab} className="workspace-view-enter">
              <h1>{navItem.label}</h1>
              <p className="muted-text">{navItem.description}</p>
            </div>
            {activeTab === "vms" && (
              <div className="workspace-actions">
                <button
                  type="button"
                  className="btn dashboard-button"
                  onClick={() => void loadWorkspace(token)}
                  disabled={loading}
                  aria-busy={loading}
                >
                  <UiIcon name="refresh" />
                  {loading ? "Refreshing…" : "Refresh"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary dashboard-button"
                  onClick={() => setCreateOpen(true)}
                  disabled={!canManage}
                  aria-describedby={canManage ? undefined : "vm-permission-note"}
                >
                  <UiIcon name="plus" />
                  Create VM
                </button>
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="alert alert-error">
              {error}
            </div>
          )}

          {activeTab === "vms" && (
            <>
              {!canManage && (
                <p id="vm-permission-note" className="muted-text text-sm">
                  Your account has read-only access. Creating a VM requires manage permission.
                </p>
              )}

              <QuotaPanel quota={quota} loading={loading} />

              <section
                className="dashboard-panel fleet-panel"
                aria-labelledby="fleet-title"
                aria-busy={loading}
              >
                <div className="fleet-heading">
                  <div>
                    <h2 id="fleet-title">Virtual machines</h2>
                    <p className="muted-text">
                      {loading && !workspaceLoaded ? (
                        "Loading computers…"
                      ) : workspaceLoaded ? (
                        <>
                          {vms.length} total <span aria-hidden="true">·</span> {runningCount}{" "}
                          running <span aria-hidden="true">·</span> {stoppedCount} stopped
                        </>
                      ) : (
                        "Inventory unavailable"
                      )}
                    </p>
                  </div>
                  <div className="fleet-filters">
                    <label className="input fleet-search">
                      <UiIcon name="search" />
                      <input
                        type="search"
                        placeholder="Search virtual machines"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        aria-label="Search virtual machines"
                      />
                    </label>
                    <select
                      className="select fleet-select"
                      value={phaseFilter}
                      onChange={(event) => setPhaseFilter(event.target.value)}
                      aria-label="Filter by status"
                    >
                      <option value="all">All statuses</option>
                      <option value="running">Running</option>
                      <option value="stopped">Stopped</option>
                    </select>
                  </div>
                </div>

                {filteredVms.length === 0 ? (
                  <div className="fleet-empty">
                    <div className="inline-icon">
                      <UiIcon name="server" />
                    </div>
                    <p>
                      {loading
                        ? "Loading virtual machines…"
                        : search.trim() || phaseFilter !== "all"
                          ? "No virtual machines match your filters."
                          : workspaceLoaded
                            ? "No virtual machines yet."
                            : "Unable to load virtual machines."}
                    </p>
                    {!loading && (search.trim() || phaseFilter !== "all") && (
                      <button
                        type="button"
                        className="btn dashboard-button"
                        onClick={() => {
                          setSearch("");
                          setPhaseFilter("all");
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <table className="fleet-table" role="table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th scope="col" role="columnheader">
                          Computer ID
                        </th>
                        <th scope="col" role="columnheader">
                          Status
                        </th>
                        <th scope="col" role="columnheader">
                          vCPU
                        </th>
                        <th scope="col" role="columnheader">
                          Memory
                        </th>
                        <th scope="col" role="columnheader">
                          <span className="sr-only">Details</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {filteredVms.map((vm) => {
                        const phase = extractVmPhase(vm);
                        const selected = selectedVmId === vm.id;
                        const cpu = extractVmCpu(vm);
                        return (
                          <tr
                            key={vm.id}
                            role="row"
                            className={selected ? "fleet-row-selected" : undefined}
                          >
                            <th scope="row" role="rowheader">
                              <div className="fleet-computer">
                                <span className="inline-icon">
                                  <UiIcon name="server" />
                                </span>
                                <div className="min-w-0">
                                  <span className="data-text fleet-id">{vm.id}</span>
                                  <span className="fleet-arch muted-text">{extractVmArch(vm)}</span>
                                </div>
                              </div>
                            </th>
                            <td role="cell" className="fleet-status">
                              <StatusLabel>{phase}</StatusLabel>
                            </td>
                            <td role="cell" className="fleet-spec">
                              <span className="fleet-mobile-label muted-text" aria-hidden="true">
                                vCPU
                              </span>
                              <span className="data-text">{cpu || "—"}</span>
                            </td>
                            <td role="cell" className="fleet-spec">
                              <span className="fleet-mobile-label muted-text" aria-hidden="true">
                                Memory
                              </span>
                              <span className="data-text">{extractVmMemory(vm)}</span>
                            </td>
                            <td role="cell" className="fleet-action">
                              <button
                                ref={
                                  selected
                                    ? (node) => {
                                        selectedButtonRef.current = node;
                                      }
                                    : undefined
                                }
                                type="button"
                                className="btn dashboard-button fleet-details-button"
                                aria-label={`${selected ? "Close" : "View"} details for ${vm.id}`}
                                aria-expanded={selected}
                                aria-controls={selected ? "vm-details" : undefined}
                                onClick={() => (selected ? closeDetails() : setSelectedVmId(vm.id))}
                              >
                                {selected ? "Close" : "Details"}
                                <UiIcon name={selected ? "close" : "arrow"} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </section>

              {selectedVmId && (
                <div ref={detailsRef} id="vm-details" tabIndex={-1} className="vm-details">
                  <VmDetailPanel
                    key={selectedVmId}
                    token={token}
                    vmId={selectedVmId}
                    canManage={canManage}
                    onClose={closeDetails}
                    onMutated={(msg) => {
                      notify(msg);
                      void loadWorkspace(token);
                    }}
                    onDeleted={(msg) => {
                      notify(msg);
                      closeDetails();
                      if (demo) {
                        setVms((prev) => prev.filter((vm) => vm.id !== selectedVmId));
                        return;
                      }
                      void loadWorkspace(token);
                    }}
                  />
                </div>
              )}
            </>
          )}

          {activeTab === "keys" && <KeysPanel token={token} account={account} onNotify={notify} />}

          {activeTab === "activity" && <ActivityPanel token={token} />}
        </main>
      </div>

      <CreateVmModal
        open={createOpen}
        token={token}
        images={images}
        arm64Enabled={arm64Enabled}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />

      {toast && (
        <div role="status" className="workspace-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
