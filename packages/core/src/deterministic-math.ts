// Deterministic maths. The built-in Math.sin, Math.cos, Math.atan2,
// Math.sqrt and friends are "implementation-approximated" by the
// ECMAScript spec, so two engines may disagree in the last bit. These use
// only +, -, *, / and comparisons, which IEEE 754 makes exact everywhere,
// so the browser and Lambda produce bit-identical flights.

export const PI = 3.141592653589793
const HALF_PI = PI / 2
const QUARTER_PI = PI / 4

// sin and cos of r in [-π/4, π/4], by Taylor series. The truncation error
// is below 1e-16 at the ends of the range.
const sinKernel = (r: number): number => {
  const r2 = r * r
  return (
    r *
    (1 -
      (r2 / 6) *
        (1 -
          (r2 / 20) *
            (1 -
              (r2 / 42) *
                (1 -
                  (r2 / 72) *
                    (1 - (r2 / 110) * (1 - (r2 / 156) * (1 - r2 / 210)))))))
  )
}

const cosKernel = (r: number): number => {
  const r2 = r * r
  return (
    1 -
    (r2 / 2) *
      (1 -
        (r2 / 12) *
          (1 -
            (r2 / 30) *
              (1 -
                (r2 / 56) *
                  (1 - (r2 / 90) * (1 - (r2 / 132) * (1 - r2 / 182))))))
  )
}

export const sin = (x: number): number => {
  const k = Math.round(x / HALF_PI)
  const r = x - k * HALF_PI
  const quadrant = ((k % 4) + 4) % 4
  if (quadrant === 0) return sinKernel(r)
  if (quadrant === 1) return cosKernel(r)
  if (quadrant === 2) return -sinKernel(r)
  return -cosKernel(r)
}

export const cos = (x: number): number => sin(x + HALF_PI)

// atan of t in [-tan(π/8), tan(π/8)], by Taylor series. 24 terms keep the
// truncation error below 1e-17.
const atanKernel = (t: number): number => {
  const t2 = t * t
  let sum = 0
  for (let n = 23; n >= 0; n--) {
    sum = 1 / (2 * n + 1) - t2 * sum
  }
  return t * sum
}

const TAN_PI_OVER_8 = 0.41421356237309503

const atan = (x: number): number => {
  if (x < 0) return -atan(-x)
  if (x > 1) return HALF_PI - atan(1 / x)
  if (x > TAN_PI_OVER_8) return QUARTER_PI + atanKernel((x - 1) / (x + 1))
  return atanKernel(x)
}

/** The angle of the vector (x, y) from the positive x axis, in (-π, π]. */
export const atan2 = (y: number, x: number): number => {
  if (x > 0) return atan(y / x)
  if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI
  if (y > 0) return HALF_PI
  if (y < 0) return -HALF_PI
  return 0
}

/** Square root by Newton's method from a scaled starting guess. */
export const sqrt = (x: number): number => {
  if (x <= 0) return 0
  // Scale x into [0.25, 1) by exact powers of 4, so a fixed number of
  // Newton steps converges for any input.
  let scaled = x
  let factor = 1
  while (scaled >= 1) {
    scaled /= 4
    factor *= 2
  }
  while (scaled < 0.25) {
    scaled *= 4
    factor /= 2
  }
  let root = 0.5 + scaled / 2
  for (let i = 0; i < 6; i++) {
    root = (root + scaled / root) / 2
  }
  return root * factor
}
