"use client";

import { useEffect, useRef, useState } from "react";
import {
  ApiClientError,
  createIdempotencyKey,
  extractVmArch,
  extractVmCpu,
  extractVmMemory,
  extractVmPhase,
  formatRelativeTime,
  vmApi,
  type AuditEvent,
  type OperationRecord,
  type StorageInfo,
  type VmDetail,
} from "./api";

import { UiIcon } from "./UiIcon";
import { StatusLabel } from "./StatusLabel";

type DetailTab = "overview" | "screenshot" | "storage" | "operations" | "audit";

interface VmDetailPanelProps {
  token: string;
  vmId: string;
  canManage: boolean;
  onClose: () => void;
  onMutated: (message: string) => void;
  onDeleted: (message: string) => void;
}

export function VmDetailPanel({
  token,
  vmId,
  canManage,
  onClose,
  onMutated,
  onDeleted,
}: VmDetailPanelProps) {
  const [tab, setTab] = useState<DetailTab>("overview");
  const [detail, setDetail] = useState<VmDetail | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [operations, setOperations] = useState<OperationRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteDisks, setDeleteDisks] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const screenshotUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    vmApi
      .getComputer(token, vmId)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load VM details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, vmId]);

  useEffect(() => {
    return () => {
      if (screenshotUrlRef.current) {
        URL.revokeObjectURL(screenshotUrlRef.current);
        screenshotUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (tab === "overview" || tab === "screenshot") return;
    let active = true;
    setTabLoading(true);
    setError(null);
    const load = async () => {
      try {
        if (tab === "storage") {
          const res = await vmApi.getStorage(token, vmId);
          if (active) setStorage(res);
        } else if (tab === "operations") {
          const all = await vmApi.listOperations(token);
          if (active) {
            setOperations(all.filter((op) => op.intent?.computerId === vmId));
          }
        } else if (tab === "audit") {
          const all = await vmApi.listAudit(token);
          if (active) {
            setAuditEvents(all.filter((ev) => ev.computerId === vmId));
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : `Failed to load ${tab}.`);
        }
      } finally {
        if (active) setTabLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [tab, token, vmId]);

  async function refreshDetail() {
    setLoading(true);
    setError(null);
    try {
      setDetail(await vmApi.getComputer(token, vmId));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to refresh VM.");
    } finally {
      setLoading(false);
    }
  }

  async function loadScreenshot() {
    setScreenshotLoading(true);
    setScreenshotError(null);
    try {
      const blob = await vmApi.fetchScreenshot(token, vmId);
      if (screenshotUrlRef.current) {
        URL.revokeObjectURL(screenshotUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(blob);
      screenshotUrlRef.current = nextUrl;
      setScreenshotUrl(nextUrl);
    } catch (err) {
      setScreenshotError(
        err instanceof ApiClientError
          ? err.message
          : "Screenshot unavailable. Ensure the VM is running.",
      );
    } finally {
      setScreenshotLoading(false);
    }
  }

  async function handleAction(action: "start" | "stop" | "restart") {
    setActionBusy(action);
    setError(null);
    try {
      const receipt = await vmApi.action(token, vmId, action, createIdempotencyKey());
      onMutated(
        `${action.toUpperCase()} submitted for ${vmId} (op ${receipt.operationId.slice(0, 8)}...).`,
      );
      await refreshDetail();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : `Failed to ${action} VM.`);
    } finally {
      setActionBusy(null);
    }
  }

  async function handleHardReset() {
    const uid = detail?.instance?.metadata?.uid;
    if (!uid) {
      setError("A running instance UID is required for hard reset.");
      setConfirmReset(false);
      return;
    }
    setActionBusy("reset");
    setError(null);
    try {
      const receipt = await vmApi.hardReset(token, vmId, uid, createIdempotencyKey());
      setConfirmReset(false);
      onMutated(
        `Hard reset submitted (op ${receipt.operationId.slice(0, 8)}...). Observe guest boot.`,
      );
      await refreshDetail();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Hard reset rejected.");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleDelete() {
    setActionBusy("delete");
    setError(null);
    try {
      const receipt = await vmApi.deleteComputer(token, vmId, deleteDisks, createIdempotencyKey());
      setConfirmDelete(false);
      onDeleted(`Delete submitted for ${vmId} (op ${receipt.operationId.slice(0, 8)}...).`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Delete rejected.");
      setConfirmDelete(false);
    } finally {
      setActionBusy(null);
    }
  }

  const phase = detail ? extractVmPhase(detail) : loading ? "Loading" : "Unavailable";
  const isRunning = detail?.instance?.status?.phase === "Running";
  const isStopped = detail?.instance === null && detail?.desired?.runStrategy === "Halted";

  return (
    <section className="card dashboard-panel" aria-label={`Details for ${vmId}`}>
      <div className="card-body gap-4 p-4 sm:p-6">
        <div className="vm-detail-heading">
          <div className="min-w-0">
            <div className="vm-detail-title">
              <h2 className="text-lg font-semibold data-text">{vmId}</h2>
              <StatusLabel>{phase}</StatusLabel>
            </div>
            {detail?.resourceVersion && (
              <p className="text-sm muted-text mt-0.5">
                Resource version: {detail.resourceVersion}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn dashboard-button"
              onClick={refreshDetail}
              disabled={loading}
            >
              Refresh
            </button>
            <button
              type="button"
              className="btn dashboard-button icon-button"
              onClick={onClose}
              aria-label="Close details"
            >
              <UiIcon name="close" />
            </button>
          </div>
        </div>

        <div role="group" className="panel-tabs" aria-label="VM details view">
          {(
            [
              ["overview", "Overview"],
              ["screenshot", "Screenshot"],
              ["storage", "Storage"],
              ["operations", "Operations"],
              ["audit", "Audit"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              className="btn dashboard-button"
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="alert alert-error text-sm py-2.5">
            <span>{error}</span>
          </div>
        )}

        <div className="workspace-view-enter" key={tab}>
          {tab === "overview" &&
            (loading && !detail ? (
              <div className="flex items-center gap-2 py-8 justify-center muted-text">
                <span className="loading loading-spinner loading-sm" />
                Loading VM state...
              </div>
            ) : detail ? (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-base-200/70 rounded-lg p-3">
                    <div className="text-sm muted-text">Desired run strategy</div>
                    <div className="font-semibold text-sm mt-0.5">
                      {detail.desired?.runStrategy ?? "—"}
                    </div>
                  </div>
                  <div className="bg-base-200/70 rounded-lg p-3">
                    <div className="text-sm muted-text">Architecture</div>
                    <div className="font-semibold text-sm mt-0.5">{extractVmArch(detail)}</div>
                  </div>
                  <div className="bg-base-200/70 rounded-lg p-3">
                    <div className="text-sm muted-text">CPU</div>
                    <div className="font-semibold text-sm mt-0.5">{extractVmCpu(detail)} vCPU</div>
                  </div>
                  <div className="bg-base-200/70 rounded-lg p-3">
                    <div className="text-sm muted-text">Memory</div>
                    <div className="font-semibold text-sm mt-0.5">{extractVmMemory(detail)}</div>
                  </div>
                </div>

                <div className="rounded-lg border border-base-300 p-4">
                  <h3 className="text-sm font-semibold mb-2">Observed instance</h3>
                  {detail.instance ? (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                      <div>
                        <dt className="text-sm muted-text">Phase</dt>
                        <dd className="font-medium">{detail.instance.status?.phase ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-sm muted-text">Node</dt>
                        <dd className="data-text text-sm">
                          {detail.instance.status?.nodeName ?? "—"}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-sm muted-text">Instance UID</dt>
                        <dd className="data-text text-sm break-all">
                          {detail.instance.metadata?.uid ?? "—"}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm muted-text">
                      No active instance (VM is currently halted or not yet scheduled).
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-base-300 p-4 flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Lifecycle controls</h3>
                  {!canManage && (
                    <p className="text-sm text-warning">
                      Your account key is read-only. Mutations are disabled.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-success"
                      disabled={!canManage || actionBusy !== null || isRunning}
                      onClick={() => handleAction("start")}
                    >
                      {actionBusy === "start" && (
                        <span className="loading loading-spinner loading-xs" />
                      )}
                      Start
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-warning"
                      disabled={!canManage || actionBusy !== null || isStopped}
                      onClick={() => handleAction("stop")}
                    >
                      {actionBusy === "stop" && (
                        <span className="loading loading-spinner loading-xs" />
                      )}
                      Stop
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      disabled={!canManage || actionBusy !== null || !isRunning}
                      onClick={() => handleAction("restart")}
                    >
                      {actionBusy === "restart" && (
                        <span className="loading loading-spinner loading-xs" />
                      )}
                      Restart
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline btn-error"
                      disabled={!canManage || actionBusy !== null || !isRunning}
                      onClick={() => setConfirmReset(true)}
                    >
                      Hard reset
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-error"
                      disabled={!canManage || actionBusy !== null}
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete VM
                    </button>
                  </div>

                  {confirmReset && (
                    <div className="alert alert-warning text-xs mt-2 flex-col items-start gap-2">
                      <span>
                        Hard reset immediately restarts the running guest instance without graceful
                        shutdown. Unsaved guest data may be lost.
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-xs btn-error"
                          onClick={handleHardReset}
                          disabled={actionBusy !== null}
                        >
                          Confirm hard reset
                        </button>
                        <button
                          type="button"
                          className="btn dashboard-button"
                          onClick={() => setConfirmReset(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {confirmDelete && (
                    <div className="alert alert-error text-xs mt-2 flex-col items-start gap-2">
                      <span className="font-semibold break-all">
                        Delete {vmId}? The VM should be stopped before deletion.
                      </span>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-xs"
                          checked={deleteDisks}
                          onChange={(e) => setDeleteDisks(e.target.checked)}
                        />
                        <span>Also destroy managed persistent disks (irreversible)</span>
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-xs btn-neutral"
                          onClick={handleDelete}
                          disabled={actionBusy !== null}
                        >
                          {actionBusy === "delete" && (
                            <span className="loading loading-spinner loading-xs" />
                          )}
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          className="btn dashboard-button"
                          onClick={() => setConfirmDelete(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null)}

          {tab === "screenshot" && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm muted-text">
                  Screenshots contain private guest display data. Capture only with consent.
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={loadScreenshot}
                  disabled={screenshotLoading}
                >
                  {screenshotLoading && <span className="loading loading-spinner loading-xs" />}
                  Capture screenshot
                </button>
              </div>
              {screenshotError && (
                <div role="alert" className="alert alert-warning text-sm py-2.5">
                  <span>{screenshotError}</span>
                </div>
              )}
              {screenshotUrl ? (
                <div className="rounded-lg overflow-hidden border border-base-300 bg-base-300 flex items-center justify-center">
                  <img
                    src={screenshotUrl}
                    alt={`Display screenshot for ${vmId}`}
                    className="max-w-full max-h-[480px] object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-base-300 p-6 text-center text-sm muted-text">
                  Click &ldquo;Capture screenshot&rdquo; to fetch the latest PNG from this VM&apos;s
                  display.
                </div>
              )}
            </div>
          )}

          {tab === "storage" &&
            (tabLoading ? (
              <div className="flex justify-center py-6">
                <span className="loading loading-spinner loading-sm" />
              </div>
            ) : storage && Array.isArray(storage.disks) && storage.disks.length > 0 ? (
              <div
                className="table-scroll"
                tabIndex={0}
                aria-label="Scrollable records"
                role="region"
              >
                <table className="table record-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">
                        Kind
                      </th>
                      <th scope="col" role="columnheader">
                        Name
                      </th>
                      <th scope="col" role="columnheader">
                        Mode
                      </th>
                      <th scope="col" role="columnheader">
                        Size
                      </th>
                      <th scope="col" role="columnheader">
                        Attached
                      </th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {storage.disks.map((disk) => (
                      <tr role="row" key={disk.name}>
                        <td role="cell" data-label="Kind">
                          <StatusLabel icon="disk">{disk.kind}</StatusLabel>
                        </td>
                        <td role="cell" data-label="Name" className="data-text text-sm">
                          {disk.name}
                        </td>
                        <td role="cell" data-label="Mode" className="text-sm">
                          {disk.mode ?? "block"}
                        </td>
                        <td role="cell" data-label="Size" className="text-sm">
                          {disk.sizeGiB ? `${disk.sizeGiB} GiB` : (disk.capacity ?? "—")}
                        </td>
                        <td role="cell" data-label="Attached" className="text-sm">
                          {disk.attached === undefined ? "Yes" : disk.attached ? "Yes" : "Detached"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <pre className="bg-base-200 rounded-lg p-3 text-sm whitespace-pre-wrap break-all">
                {storage ? JSON.stringify(storage, null, 2) : "No managed storage attached."}
              </pre>
            ))}

          {tab === "operations" &&
            (tabLoading ? (
              <div className="flex justify-center py-6">
                <span className="loading loading-spinner loading-sm" />
              </div>
            ) : operations.length === 0 ? (
              <p className="text-sm muted-text py-4">
                No durable operations recorded for this VM yet.
              </p>
            ) : (
              <div
                className="table-scroll"
                tabIndex={0}
                aria-label="Scrollable records"
                role="region"
              >
                <table className="table record-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">
                        Action
                      </th>
                      <th scope="col" role="columnheader">
                        Status
                      </th>
                      <th scope="col" role="columnheader">
                        Operation ID
                      </th>
                      <th scope="col" role="columnheader">
                        Updated
                      </th>
                      <th scope="col" role="columnheader">
                        Result
                      </th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {operations.map((op) => (
                      <tr role="row" key={op.id}>
                        <td role="cell" data-label="Action" className="font-medium text-sm">
                          {op.intent?.action ?? "other"}
                        </td>
                        <td role="cell" data-label="Status">
                          <StatusLabel>{op.status}</StatusLabel>
                        </td>
                        <td role="cell" data-label="Operation ID" className="data-text text-sm">
                          {op.id}
                        </td>
                        <td role="cell" data-label="Updated" className="text-sm muted-text">
                          {formatRelativeTime(op.updatedAt)}
                        </td>
                        <td role="cell" data-label="Result" className="text-sm muted-text">
                          {op.result?.error ?? op.result?.warning ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {tab === "audit" &&
            (tabLoading ? (
              <div className="flex justify-center py-6">
                <span className="loading loading-spinner loading-sm" />
              </div>
            ) : auditEvents.length === 0 ? (
              <p className="text-sm muted-text py-4">No audit events recorded for this VM yet.</p>
            ) : (
              <div
                className="table-scroll"
                tabIndex={0}
                aria-label="Scrollable records"
                role="region"
              >
                <table className="table record-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">
                        Method
                      </th>
                      <th scope="col" role="columnheader">
                        Group
                      </th>
                      <th scope="col" role="columnheader">
                        Actor
                      </th>
                      <th scope="col" role="columnheader">
                        Status
                      </th>
                      <th scope="col" role="columnheader">
                        Time
                      </th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {auditEvents.map((ev) => (
                      <tr role="row" key={ev.id}>
                        <td role="cell" data-label="Method" className="data-text text-sm">
                          {ev.method}
                        </td>
                        <td role="cell" data-label="Group" className="text-sm">
                          {ev.group}
                        </td>
                        <td role="cell" data-label="Actor" className="text-sm">
                          {ev.actor}
                        </td>
                        <td role="cell" data-label="Status">
                          <StatusLabel tone={ev.status >= 400 ? "failed" : "success"}>
                            {ev.status}
                          </StatusLabel>
                        </td>
                        <td role="cell" data-label="Time" className="text-sm muted-text">
                          {formatRelativeTime(ev.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}
