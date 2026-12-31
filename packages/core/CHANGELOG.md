# @akli-dev/paper-plane

## 0.4.0

### Minor Changes

- [#72](https://github.com/vandelay87/paper-plane/pull/72) [`ed5f9c6`](https://github.com/vandelay87/paper-plane/commit/ed5f9c6c93e4aae2303a9f2d019584fc3d7a4298) Thanks [@vandelay87](https://github.com/vandelay87)! - `validateDesign` now takes an `UntrustedDesign`, a design whose fields may hold anything, so a parsed JSON object can be checked without a cast. The same designs are valid as before; the one difference in the reasons is that a `noseFolds` that is not a number is only reported as out of range, and no longer counted towards the paper budget. The `UntrustedDesign` type is exported. `paperUsage` now needs only a design's `wing` and `noseFolds`.

## 0.3.0

### Minor Changes

- [#42](https://github.com/vandelay87/paper-plane/pull/42) [`7d4244d`](https://github.com/vandelay87/paper-plane/commit/7d4244d2205f96bb39eb36aaf2724fe7a5c71250) Thanks [@vandelay87](https://github.com/vandelay87)! - Add `releaseHeight` to `Throw`: how far above the hill-top the hand lets go, in whole centimetres from 50 to 220. `simulateFlight` starts the plane at the launch height plus the release height, and throws fastest from the shoulder (`SHOULDER_HEIGHT`, 140 cm), losing speed towards a crouch or an overhead release. Add `isValidThrow`, which checks an untrusted value is a throw with every value on its steps and in range, and `THROW_RANGES`. `SIMULATION_VERSION` is now 2, so stored entries need rescoring.

## 0.2.0

### Minor Changes

- [#23](https://github.com/vandelay87/paper-plane/pull/23) [`0a3c411`](https://github.com/vandelay87/paper-plane/commit/0a3c411547795924c520133e53ebc7f06944f2ad) Thanks [@vandelay87](https://github.com/vandelay87)! - Add `validateDesign`, `paperUsage` and `deriveSilhouette`. `validateDesign` returns `{ valid: true }` or machine-readable reasons a design cannot be flown, and reports malformed input rather than throwing on it: values out of range, too few or too many wing points, a self-intersecting outline, a wing detached from the body, or wings and nose folds over the A4 paper budget. `paperUsage` reports the paper a design uses and has left. `deriveSilhouette` reduces the wing to a fixed six-point outline on a 10 mm grid, enough to show its rough shape without exposing the design.

- [#27](https://github.com/vandelay87/paper-plane/pull/27) [`bae01bd`](https://github.com/vandelay87/paper-plane/commit/bae01bd2d4b58aaa509a4509898ff4cffb89a985) Thanks [@vandelay87](https://github.com/vandelay87)! - Export `FOLD_RANGES`, the whole-number `[min, max]` range `validateDesign` accepts for each fold setting (`noseFolds`, `elevatorBend`, `wingtipFold`), so editors can bound their controls by the same limits.

## 0.1.0

### Minor Changes

- [#19](https://github.com/vandelay87/paper-plane/pull/19) [`561bdcf`](https://github.com/vandelay87/paper-plane/commit/561bdcf144dacb7cb8e0ebf00252e7a448f1d242) Thanks [@vandelay87](https://github.com/vandelay87)! - Add `simulateFlight(design, throw, conditions)`, a deterministic 2D glider simulation that returns a flight's distance and a 30 Hz flight path, along with `CALM_CONDITIONS` and the `Design`, `Throw`, `Conditions`, `Flight`, `FlightSample` and `WingPoint` types.
