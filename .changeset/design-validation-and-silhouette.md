---
'@akli-dev/paper-plane': minor
---

Add `validateDesign`, `paperUsage` and `deriveSilhouette`. `validateDesign` returns `{ valid: true }` or machine-readable reasons a design cannot be flown, and reports malformed input rather than throwing on it: values out of range, too few or too many wing points, a self-intersecting outline, a wing detached from the body, or wings and nose folds over the A4 paper budget. `paperUsage` reports the paper a design uses and has left. `deriveSilhouette` reduces the wing to a fixed six-point outline on a 10 mm grid, enough to show its rough shape without exposing the design.
