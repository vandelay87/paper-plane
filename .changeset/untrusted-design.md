---
"@akli-dev/paper-plane": minor
---

`validateDesign` now takes an `UntrustedDesign`, a design whose fields may hold anything, so a parsed JSON object can be checked without a cast. The same designs are valid as before; the one difference in the reasons is that a `noseFolds` that is not a number is only reported as out of range, and no longer counted towards the paper budget. The `UntrustedDesign` type is exported. `paperUsage` now needs only a design's `wing` and `noseFolds`.
