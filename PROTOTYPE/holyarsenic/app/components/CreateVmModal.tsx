"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ApiClientError,
  createIdempotencyKey,
  vmApi,
  type CatalogImage,
  type CreateComputerRequest,
  type PlanResponse,
} from "./api";
import { UiIcon } from "./UiIcon";

interface CreateVmModalProps {
  open: boolean;
  token: string;
  images: CatalogImage[];
  arm64Enabled: boolean;
  onClose: () => void;
  onCreated: (message: string, vmId?: string) => void;
}

export function CreateVmModal({
  open,
  token,
  images,
  arm64Enabled,
  onClose,
  onCreated,
}: CreateVmModalProps) {
  const [name, setName] = useState("dev-vm");
  const [image, setImage] = useState<"cirros-smoke" | "fedora-exchange-test">("cirros-smoke");
  const [architecture, setArchitecture] = useState<"amd64" | "arm64">("amd64");
  const [cpu, setCpu] = useState(1);
  const [memoryMiB, setMemoryMiB] = useState(512);
  const [persistent, setPersistent] = useState(false);
  const [systemGiB, setSystemGiB] = useState(4);
  const [exchangeGiB, setExchangeGiB] = useState(1);
  const [network, setNetwork] = useState<"isolated" | "private">("isolated");
  const [idleStopMinutes, setIdleStopMinutes] = useState("");
  const [planResult, setPlanResult] = useState<PlanResponse | null>(null);
  const [planning, setPlanning] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function applyImagePreset(nextImage: "cirros-smoke" | "fedora-exchange-test") {
    setImage(nextImage);
    setPlanResult(null);
    setError(null);
    setIssues([]);
    if (nextImage === "fedora-exchange-test") {
      setMemoryMiB((prev) => Math.max(prev, 1536));
      setPersistent(true);
      setSystemGiB((prev) => Math.max(prev, 4));
      setExchangeGiB((prev) => Math.max(prev, 1));
    } else {
      setMemoryMiB(512);
      setPersistent(false);
    }
  }

  function buildSpec(): CreateComputerRequest {
    const spec: CreateComputerRequest = {
      version: 1,
      name: name.trim().toLowerCase(),
      architecture,
      cpu,
      memoryMiB,
      image,
      network,
    };
    if (persistent || image === "fedora-exchange-test") {
      spec.storage = {
        systemGiB,
        exchangeGiB,
        ...(image === "fedora-exchange-test" ? { exchangeMode: "virtiofs" } : {}),
      };
    }
    const idleMins = Number(idleStopMinutes);
    if (idleStopMinutes.trim() !== "" && Number.isFinite(idleMins) && idleMins >= 1) {
      spec.idleStopSeconds = Math.min(86400, Math.round(idleMins * 60));
    }
    return spec;
  }

  function handleApiError(err: unknown) {
    if (err instanceof ApiClientError) {
      setError(err.message);
      setIssues(
        (err.issues ?? []).map((i) => {
          const path = Array.isArray(i.path) && i.path.length ? i.path.join(".") + ": " : "";
          return path + (i.message ?? "Invalid value");
        }),
      );
    } else {
      setError("Network error while communicating with /api/v1/computers.");
      setIssues([]);
    }
  }

  async function handlePlan() {
    setPlanning(true);
    setError(null);
    setIssues([]);
    setPlanResult(null);
    try {
      const result = await vmApi.planComputer(token, buildSpec());
      setPlanResult(result);
    } catch (err) {
      handleApiError(err);
    } finally {
      setPlanning(false);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setIssues([]);
    try {
      const receipt = await vmApi.createComputer(token, buildSpec(), createIdempotencyKey());
      const createdId = receipt.result?.id;
      onCreated(
        `VM creation submitted (operation ${receipt.operationId.slice(0, 8)}...).`,
        createdId,
      );
      setPlanResult(null);
      onClose();
    } catch (err) {
      handleApiError(err);
    } finally {
      setCreating(false);
    }
  }

  const fedoraSelected = image === "fedora-exchange-test";

  return (
    <dialog
      ref={dialogRef}
      className="modal vm-dialog"
      aria-labelledby="create-vm-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-box max-w-2xl">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h2 id="create-vm-title" className="text-xl font-bold">
              Create virtual machine
            </h2>
            <p className="mt-1 text-sm muted-text">
              VMs are created halted. Run a dry-run plan first to verify quota and spec.
            </p>
          </div>
          <button
            type="button"
            className="btn dashboard-button icon-button"
            onClick={onClose}
            aria-label="Close modal"
          >
            <UiIcon name="close" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Name</legend>
              <input
                type="text"
                required
                pattern={"[a-z0-9](?:[a-z0-9\\-]*[a-z0-9])?"}
                maxLength={63}
                aria-label="VM name"
                className="input input-bordered w-full font-mono text-sm"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setPlanResult(null);
                }}
                placeholder="example-smoke"
              />
              <p className="label text-sm muted-text">Lowercase letters, digits, and hyphens.</p>
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Profile / Image</legend>
              <select
                className="select select-bordered w-full"
                aria-label="VM image"
                value={image}
                onChange={(e) =>
                  applyImagePreset(e.target.value as "cirros-smoke" | "fedora-exchange-test")
                }
              >
                <option value="cirros-smoke">CirrOS Smoke (ephemeral test)</option>
                <option value="fedora-exchange-test">Fedora 44 Exchange Test (VirtioFS)</option>
              </select>
              {images.length > 0 && (
                <p className="label text-sm muted-text">
                  {images.find((i) => i.id === image)?.support ?? "Verified catalog image"}
                </p>
              )}
            </fieldset>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Architecture</legend>
              <select
                className="select select-bordered w-full"
                aria-label="Architecture"
                value={architecture}
                onChange={(e) => {
                  setArchitecture(e.target.value as "amd64" | "arm64");
                  setPlanResult(null);
                }}
              >
                <option value="amd64">amd64</option>
                <option value="arm64" disabled={!arm64Enabled}>
                  arm64 {arm64Enabled ? "(evaluation)" : "(unavailable)"}
                </option>
              </select>
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">CPU (cores)</legend>
              <input
                type="number"
                aria-label="CPU cores"
                min={1}
                max={4}
                className="input input-bordered w-full"
                value={cpu}
                onChange={(e) => {
                  setCpu(Math.max(1, Math.min(4, Number(e.target.value) || 1)));
                  setPlanResult(null);
                }}
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">RAM (MiB)</legend>
              <input
                type="number"
                aria-label="Memory in MiB"
                min={fedoraSelected ? 1536 : 256}
                max={4096}
                step={256}
                className="input input-bordered w-full"
                value={memoryMiB}
                onChange={(e) => {
                  setMemoryMiB(Math.max(256, Math.min(4096, Number(e.target.value) || 256)));
                  setPlanResult(null);
                }}
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Network</legend>
              <select
                className="select select-bordered w-full"
                aria-label="Network"
                value={network}
                onChange={(e) => {
                  setNetwork(e.target.value as "isolated" | "private");
                  setPlanResult(null);
                }}
              >
                <option value="isolated">Isolated</option>
                <option value="private">Private</option>
              </select>
            </fieldset>
          </div>

          <div className="rounded-lg border border-base-300 bg-base-200/50 p-3 flex flex-col gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-sm checkbox-primary"
                checked={persistent || fedoraSelected}
                disabled={fedoraSelected}
                onChange={(e) => {
                  setPersistent(e.target.checked);
                  setPlanResult(null);
                }}
              />
              <span className="text-sm font-medium">
                Attach persistent storage
                {fedoraSelected && " (required for Fedora VirtioFS)"}
              </span>
            </label>

            {(persistent || fedoraSelected) && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Boot disk (GiB)</legend>
                  <input
                    type="number"
                    aria-label="Boot disk in GiB"
                    min={fedoraSelected ? 4 : 1}
                    max={64}
                    className="input input-bordered input-sm w-full"
                    value={systemGiB}
                    onChange={(e) => {
                      setSystemGiB(Math.max(1, Number(e.target.value) || 1));
                      setPlanResult(null);
                    }}
                  />
                </fieldset>
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Exchange (GiB)</legend>
                  <input
                    type="number"
                    aria-label="Exchange disk in GiB"
                    min={1}
                    max={4}
                    className="input input-bordered input-sm w-full"
                    value={exchangeGiB}
                    onChange={(e) => {
                      setExchangeGiB(Math.max(1, Math.min(4, Number(e.target.value) || 1)));
                      setPlanResult(null);
                    }}
                  />
                </fieldset>
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Idle stop (min)</legend>
                  <input
                    type="number"
                    aria-label="Idle stop in minutes"
                    min={1}
                    max={1440}
                    placeholder="Optional"
                    className="input input-bordered input-sm w-full"
                    value={idleStopMinutes}
                    onChange={(e) => {
                      setIdleStopMinutes(e.target.value);
                      setPlanResult(null);
                    }}
                  />
                </fieldset>
              </div>
            )}
          </div>

          {planResult && (
            <div
              role="status"
              className="alert alert-success text-sm py-2.5 flex-col items-start gap-1"
            >
              <span className="font-semibold">Dry-run plan valid</span>
              {planResult.warning && <span>{planResult.warning}</span>}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="alert alert-error text-sm py-2.5 flex-col items-start gap-1"
            >
              <span className="font-semibold">{error}</span>
              {issues.length > 0 && (
                <ul className="list-disc pl-4">
                  {issues.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="modal-action mt-1">
            <button
              type="button"
              className="btn dashboard-button"
              onClick={onClose}
              disabled={creating || planning}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn dashboard-button"
              onClick={handlePlan}
              disabled={planning || creating}
            >
              {planning && <span className="loading loading-spinner loading-xs" />}
              Plan (dry-run)
            </button>
            <button
              type="submit"
              className="btn btn-primary dashboard-button"
              disabled={creating || planning}
            >
              {creating && <span className="loading loading-spinner loading-xs" />}
              Create VM
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
