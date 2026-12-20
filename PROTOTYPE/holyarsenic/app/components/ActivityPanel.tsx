"use client";

import { useEffect, useState } from "react";
import { StatusLabel } from "./StatusLabel";
import {
  ApiClientError,
  formatRelativeTime,
  vmApi,
  type AuditEvent,
  type OperationRecord,
} from "./api";

interface ActivityPanelProps {
  token: string;
}

export function ActivityPanel({ token }: ActivityPanelProps) {
  const [subTab, setSubTab] = useState<"operations" | "audit">("operations");
  const [operations, setOperations] = useState<OperationRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      if (subTab === "operations") {
        setOperations(await vmApi.listOperations(token));
      } else {
        setAuditEvents(await vmApi.listAudit(token));
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : `Failed to load ${subTab}.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [subTab, token]);

  return (
    <div className="card dashboard-panel">
      <div className="card-body p-4 sm:p-5 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" className="panel-tabs" aria-label="Activity view">
            <button
              type="button"
              aria-pressed={subTab === "operations"}
              className="btn dashboard-button"
              onClick={() => setSubTab("operations")}
            >
              Operations
            </button>
            <button
              type="button"
              aria-pressed={subTab === "audit"}
              className="btn dashboard-button"
              onClick={() => setSubTab("audit")}
            >
              Audit log
            </button>
          </div>
          <button type="button" className="btn dashboard-button" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>

        {error && (
          <div role="alert" className="alert alert-error text-sm py-2.5">
            <span>{error}</span>
          </div>
        )}

        <div className="workspace-view-enter" key={subTab}>
          {loading ? (
            <div className="flex justify-center py-8">
              <span className="loading loading-spinner loading-sm" />
            </div>
          ) : subTab === "operations" ? (
            operations.length === 0 ? (
              <p className="text-sm muted-text">No operations recorded yet.</p>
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
                        Computer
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
                        <td role="cell" data-label="Computer" className="data-text text-sm">
                          {op.intent?.computerId ?? "—"}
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
            )
          ) : auditEvents.length === 0 ? (
            <p className="text-sm muted-text">No audit events recorded yet.</p>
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
                      Computer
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
                      <td role="cell" data-label="Computer" className="data-text text-sm">
                        {ev.computerId ?? "—"}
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
          )}
        </div>
      </div>
    </div>
  );
}
