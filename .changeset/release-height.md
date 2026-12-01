---
'@akli-dev/paper-plane': minor
---

Add `releaseHeight` to `Throw`: how far above the hill-top the hand lets go, in whole centimetres from 50 to 220. `simulateFlight` starts the plane at the launch height plus the release height, and throws fastest from the shoulder (`SHOULDER_HEIGHT`, 140 cm), losing speed towards a crouch or an overhead release. Add `isValidThrow`, which checks an untrusted value is a throw with every value on its steps and in range, and `THROW_RANGES`. `SIMULATION_VERSION` is now 2, so stored entries need rescoring.
