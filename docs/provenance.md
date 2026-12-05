# Source provenance and chronology correction

Recorded 2026-12-05 after direct comparison of the original source repository with this repository's imported objects.

This repository contains imports of public source snapshots from [rtu0/test_vm](https://github.com/rtu0/test_vm). The earliest imported commit timestamps in the present history are incorrect: they predate the source repository's recorded creation (2026-11-24 UTC), its matching source commits and releases of dependencies present in the imports. They must not be presented as evidence of development in March or April 2025.

| Imported object | Matching source | Source timestamp (UTC) | Verification |
| --- | --- | --- | --- |
| [be4396bd](https://github.com/everhush/vm_interface/commit/be4396bd44d5dd2f2e163053506f1186d2c871d9), recorded 2025-03-04 | [3d663024](https://github.com/rtu0/test_vm/commit/3d663024bf2f89827754b85009169bfab5075971) | 2026-11-24 12:48:21 | Identical README Git blob `72454c64571e91587ab78c55d282574e007f8ab6` |
| [0e2cd2e5](https://github.com/everhush/vm_interface/commit/0e2cd2e5102f76556a87a51409bde41580469d0a), recorded 2025-03-05 | [e6cfc4d5](https://github.com/rtu0/test_vm/commit/e6cfc4d5d949abcf5a619fb3d547812959ae77e8) | 2026-11-25 04:59:14 | Identical tree `35af7b52328ae4d312713ab824adcf83bf154b18`; 71/71 file blobs equal |
| [5215b27c](https://github.com/everhush/vm_interface/commit/5215b27c41f7a16db6f1ab6a3069b2794b95078e), recorded 2025-04-28 | [5084938a](https://github.com/rtu0/test_vm/commit/5084938af5dbb09732fd18af9af1737f78e2c7c9) | 2026-11-25 07:40:06 | Identical tree `1afbc149594b8d36cb9c3260c98358c826122b5c`; 121 file blobs |

These source commit timestamps are the corroborated source record, not a reconstruction of the exact time the destination imports were performed. GitHub reports the destination repository was created at 2026-11-25T10:23:07Z UTC. Do not infer an earlier project start or claim older contribution activity from the destination's inconsistent timestamps.

No commit history was rewritten. Retain the original objects and this correction so the discrepancy is reviewable. Qualification claims are tied to the exact source revisions and dated workflow evidence in [validation.md](validation.md), not to the imported dates.

The repository's [license](../LICENSE), [NOTICE](../NOTICE) and [third-party terms](../THIRD_PARTY.md) govern the current public distribution. Matching source objects are evidence of provenance, not independent legal certification of every contribution, third-party dependency or guest image.
