---
"@akli-dev/paper-plane": minor
---

`validateDesign` now takes an `UntrustedDesign`, a design whose fields may hold anything, so a parsed JSON object can be checked without a cast. What it reports is unchanged. The `UntrustedDesign` type is exported.
