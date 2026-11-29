---
'@akli-dev/paper-plane': minor
---

Add `validateDesign`, `paperUsage` and `deriveSilhouette`. `validateDesign` returns `{ valid: true }` or every machine-readable reason a design cannot be flown: values out of range, too few or too many wing points, a self-intersecting outline, a wing detached from the body, or wings and nose folds over the A4 paper budget. `paperUsage` reports the paper a design uses and has left. `deriveSilhouette` snaps the wing outline to a coarse grid for display without exposing the exact design.
