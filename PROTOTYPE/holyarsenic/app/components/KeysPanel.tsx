"use client";

import { useEffect, useState, type FormEvent } from "react";
import { StatusLabel } from "./StatusLabel";
import {
  ApiClientError,
  formatRelativeTime,
  vmApi,
  type AccountInfo,
  type AccountKeySummary,
  type IssuedAccountKey,
  type Permission,
} from "./api";

interface KeysPanelProps {
  token: string;
  account: AccountInfo;
  onNotify: (message: string) => void;
}

export function KeysPanel({ token, account, onNotify }: KeysPanelProps) {
  const [keys, setKeys] = useState<AccountKeySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [permission, setPermission] = useState<Permission>("read");
  const [ttlHours, setTtlHours] = useState(24);
  const [submitting, setSubmitting] = useState(false);
  const [issued, setIssued] = useState<IssuedAccountKey | null>(null);
  const [copied, setCopied] = useState(false);

  const isRoot = account.identity === "test-root";

  async function loadKeys() {
    if (!isRoot) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setKeys(await vmApi.listKeys(token));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load API keys.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadKeys();
  }, [token, isRoot]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    setSubmitting(true);
    setError(null);
    setIssued(null);
    setCopied(false);
    try {
      const created = await vmApi.createKey(token, {
        label: label.trim(),
        permission,
        ttlSeconds: Math.max(60, Math.min(2592000, Math.round(ttlHours * 3600))),
      });
      setIssued(created);
      setLabel("");
      onNotify(`Created API key "${created.label}".`);
      await loadKeys();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create key.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(key: AccountKeySummary) {
    setError(null);
    try {
      await vmApi.revokeKey(token, key.id);
      onNotify(`Revoked key "${key.label}".`);
      await loadKeys();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to revoke key.");
    }
  }

  async function handleRotate(key: AccountKeySummary) {
    setError(null);
    setIssued(null);
    setCopied(false);
    try {
      const rotated = await vmApi.rotateKey(token, key.id);
      setIssued(rotated);
      onNotify(`Rotated key "${rotated.label}".`);
      await loadKeys();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to rotate key.");
    }
  }

  async function copyIssuedToken() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.token);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (!isRoot) {
    return (
      <div className="alert alert-info text-sm">
        <span>
          Key administration requires a <strong>test-root</strong> account identity. You are
          currently signed in with a scoped <strong>account-key</strong> ({account.permission}).
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card dashboard-panel">
        <div className="card-body p-4 sm:p-5 gap-3">
          <h2 className="text-base font-semibold">Issue scoped account key</h2>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <fieldset className="fieldset sm:col-span-2">
              <legend className="fieldset-legend">Label</legend>
              <input
                type="text"
                required
                maxLength={80}
                aria-label="Key label"
                placeholder="ci-observer"
                className="input w-full"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </fieldset>
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Permission</legend>
              <select
                className="select w-full"
                aria-label="Key permission"
                value={permission}
                onChange={(e) => setPermission(e.target.value as Permission)}
              >
                <option value="read">read</option>
                <option value="manage">manage</option>
              </select>
            </fieldset>
            <fieldset className="fieldset">
              <legend className="fieldset-legend">TTL (hours)</legend>
              <input
                type="number"
                min={1}
                max={720}
                className="input w-full"
                aria-label="Key expiration in hours"
                value={ttlHours}
                onChange={(e) =>
                  setTtlHours(Math.max(1, Math.min(720, Number(e.target.value) || 1)))
                }
              />
            </fieldset>
            <div className="sm:col-span-4 flex justify-end">
              <button
                type="submit"
                className="btn btn-primary dashboard-button"
                disabled={submitting}
              >
                {submitting && <span className="loading loading-spinner loading-xs" />}
                Create key
              </button>
            </div>
          </form>
        </div>
      </div>

      {issued && (
        <div role="status" className="alert alert-warning flex-col items-start gap-2">
          <div className="font-semibold text-sm">
            Copy this key now — it will not be shown again
          </div>
          <div className="join w-full">
            <input
              type="text"
              readOnly
              aria-label="Issued API key"
              value={issued.token}
              className="input input-bordered input-sm join-item w-full font-mono text-xs"
            />
            <button
              type="button"
              className="btn btn-sm btn-neutral join-item"
              onClick={copyIssuedToken}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="alert alert-error text-sm py-2.5">
          <span>{error}</span>
        </div>
      )}

      <div className="card dashboard-panel">
        <div className="card-body p-4 sm:p-5 gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Account API keys</h2>
            <button
              type="button"
              className="btn dashboard-button"
              onClick={loadKeys}
              disabled={loading}
            >
              Refresh
            </button>
          </div>
          {loading ? (
            <div className="flex justify-center py-6">
              <span className="loading loading-spinner loading-sm" />
            </div>
          ) : keys.length === 0 ? (
            <p className="text-sm muted-text">No account keys issued yet.</p>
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
                      Label
                    </th>
                    <th scope="col" role="columnheader">
                      Permission
                    </th>
                    <th scope="col" role="columnheader">
                      Status
                    </th>
                    <th scope="col" role="columnheader">
                      Last used
                    </th>
                    <th scope="col" role="columnheader">
                      Expires
                    </th>
                    <th scope="col" role="columnheader" className="text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {keys.map((key) => {
                    const revoked = key.revokedAt !== null;
                    const expired = Date.parse(key.expiresAt) <= Date.now();
                    return (
                      <tr role="row" key={key.id}>
                        <td role="cell" data-label="Label" className="font-medium text-sm">
                          {key.label}
                        </td>
                        <td role="cell" data-label="Permission">
                          <StatusLabel icon="key">{key.permission}</StatusLabel>
                        </td>
                        <td role="cell" data-label="Status">
                          <StatusLabel>
                            {revoked ? "Revoked" : expired ? "Expired" : "Active"}
                          </StatusLabel>
                        </td>
                        <td role="cell" data-label="Last used" className="text-sm muted-text">
                          {formatRelativeTime(key.lastUsedAt)}
                        </td>
                        <td role="cell" data-label="Expires" className="text-sm muted-text">
                          {new Date(key.expiresAt).toLocaleString()}
                        </td>
                        <td role="cell" data-label="Actions" className="text-right">
                          {!revoked && !expired && (
                            <div className="flex flex-wrap justify-end gap-1">
                              <button
                                type="button"
                                className="btn dashboard-button"
                                onClick={() => handleRotate(key)}
                              >
                                Rotate
                              </button>
                              <button
                                type="button"
                                className="btn dashboard-button text-error"
                                onClick={() => handleRevoke(key)}
                              >
                                Revoke
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
