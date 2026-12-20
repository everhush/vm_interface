# VM Interface — Prototype Submission (`holyarsenic`)

This document tracks the `[PROTOTYPE]` submission for `everhush/vm_interface` (`prototype-gsoc-2027`), focused on **Issue #15 — Responsive VM management dashboard**.

- **Implementation branch:** [holyarsenic/vm_interface — `feat/vm-dashboard`](https://github.com/holyarsenic/vm_interface/tree/feat/vm-dashboard) (commit `a533d89`)

## Status summary

| Area | Status | Notes |
| --- | --- | --- |
| Responsive dashboard UI (Vinext, Vite+, Tailwind CSS & daisyUI) | Implemented | Branch `feat/vm-dashboard` (commit `a533d89`) |
| Sign-in (`test-root` bearer token & scoped `vmk_...` keys) | Implemented | `sessionStorage` only; no secrets persisted to disk |
| Resource quota panel (VM slots, CPU, Memory, Storage) | Implemented | Consumes `GET /api/v1/account/quota` |
| VM list, search, status filter | Implemented | Consumes `GET /api/v1/computers` |
| Creation wizard + dry-run validation | Implemented | Consumes `POST /api/v1/computers/plan` and `POST /api/v1/computers` |
| Lifecycle controls (start, stop, restart, hard reset, delete) | Implemented | Explicit confirmations for hard reset & `deleteDisks=true` |
| VM detail tabs (overview, screenshot, storage, operations, audit) | Implemented | Authenticated PNG capture via `GET /api/v1/computers/:id/screenshot` |
| API key management (issue, rotate, revoke) | Implemented | Admin-only notice when using a scoped account key |
| Local Demo Preview mode | Implemented | Clearly labeled sample data; never claimed as live cluster proof |
| Typecheck (`npm run typecheck`) | Passed | 0 errors across 184 files |
| Production build (`npm run build`) | Passed | Vinext + Tailwind CSS + daisyUI 5.8.3 |
| Live KubeVirt / KVM cluster end-to-end validation | Not run yet | Requires authorized disposable KVM hardware |
| Two-account isolation & human-priority takeover (live) | Not run yet | Requires live backend + console gateway |
| Native Android ARM64 VM + APK upload/install/recording | Not run yet | Requires eligible native ARM64 KVM host |
| Native Windows x86-64 VM + licensed media/installer/recording | Not run yet | Requires eligible x86-64 KVM host & licensed media |
| AWS EKS + native KVM node pool assessment | Not run yet | Do not claim compatibility until tested |
| Showcase video & separate guest recordings | Pending | To be recorded after live cluster verification |

## Honest scope & limitations

- This submission currently delivers the **dashboard frontend** against the existing documented `/api/v1` contract.
- **No mocks are claimed as native guest success.** The local Demo Preview exists solely so reviewers can inspect UI states without provisioning a cluster.
- Unsupported or unverified profiles (ARM64 without operator opt-in, Windows-sized media, GPU passthrough, live resize, snapshots, public exposure) are kept clearly gated or labeled.

## Reproducible local verification

```bash
# Install locked dependencies (Node.js 24.11+)
npm install

# Typecheck
npm run typecheck

# Production build
npm run build

# Start dev server (http://localhost:5173)
npm run dev
```

## Live cluster verification checklist (to fill in with real evidence)

- [ ] **Environment details:** date, commit SHA, Kubernetes/KubeVirt/CDI version, host CPU/arch/RAM/disk.
- [ ] **Linux baseline:** create, plan, start, screenshot, file upload/download, stop, restart persistence, recording retrieval, cleanup.
- [ ] **Account isolation:** verify two isolated accounts cannot read or mutate each other's VMs, keys, disks, or screenshots.
- [ ] **Human-priority input takeover:** verify takeover revokes automation lease across browser and raw RFB.
- [ ] **Android ARM64:** image digest, API level, ABI, APK upload/install/launch, input/device limits, playable recording link.
- [ ] **Windows x86-64:** licensed media details, UEFI/Secure Boot/vTPM/drivers status, installer upload/launch, playable recording link.
- [ ] **Negative / error cases:** `401`, `403` (read-only key), `409` (quota / cold-state conflict), `422` (invalid spec).

## Adoption & blocker notes (Pre-evaluation 3/3)

- **Setup friction:** Full evaluation requires Linux, Node 24.11+, FFmpeg, Tesseract, and a disposable native KVM host; Windows developers hit symlink/path/CRLF differences in `npm test`.
- **Auth UX:** Current API uses bearer tokens / `vmk_` keys; production users will expect OIDC/OAuth workspaces (#14).
- **Console UX:** Live interactive browser console (noVNC / WSS ticket flow) is tracked separately in #16.
- **Next high-value gaps to test:** large file transfer UX (#27), disk growth conformance (#25), private TCP tunnel UI (#28), and live/cold hardware editors (#17).

## Artifacts

- **Showcase video:** *(add link once recorded)*
- **Guest recordings (separate from walkthrough):** *(add links once captured on native hardware)*
- **Outreach / feedback notes:** *(add dates and summarized findings)*
