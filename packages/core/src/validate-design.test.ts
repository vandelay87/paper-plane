import { paperUsage, validateDesign, type Design } from "@akli-dev/paper-plane";
import { describe, expect, it } from "vitest";

// A plain swept wing with some nose weight and a little up-elevator: the
// kind of plane a new player would make.
const defaultDesign: Design = {
  wing: [
    { x: 0, y: 40 },
    { x: 95, y: 110 },
    { x: 95, y: 170 },
    { x: 0, y: 190 },
  ],
  noseFolds: 3,
  elevatorBend: 6,
  wingtipFold: 0,
};

describe("validateDesign", () => {
  it("accepts a sensible default design", () => {
    expect(validateDesign(defaultDesign)).toEqual({ valid: true });
  });

  it.each([
    ["too few nose folds", { noseFolds: -1 }, "noseFolds"],
    ["too many nose folds", { noseFolds: 5 }, "noseFolds"],
    ["a part nose fold", { noseFolds: 1.5 }, "noseFolds"],
    ["too much down-elevator", { elevatorBend: -11 }, "elevatorBend"],
    ["too much up-elevator", { elevatorBend: 11 }, "elevatorBend"],
    ["a fractional elevator bend", { elevatorBend: 2.5 }, "elevatorBend"],
    ["a negative wingtip fold", { wingtipFold: -1 }, "wingtipFold"],
    ["too deep a wingtip fold", { wingtipFold: 21 }, "wingtipFold"],
    ["a non-number wingtip fold", { wingtipFold: Number.NaN }, "wingtipFold"],
  ] as const)("rejects %s as out of range", (_, change, field) => {
    expect(validateDesign({ ...defaultDesign, ...change })).toEqual({
      valid: false,
      reasons: [{ code: "out-of-range", field }],
    });
  });

  it.each([
    ["the body line", { x: -1, y: 110 }],
    ["the sheet edge", { x: 106, y: 110 }],
    ["the front of the sheet", { x: 95, y: -1 }],
    ["the back of the sheet", { x: 95, y: 298 }],
    ["the millimetre grid", { x: 95.5, y: 110 }],
  ])("rejects a wing point off %s as out of range", (_, point) => {
    const wing = defaultDesign.wing.with(1, point);
    expect(validateDesign({ ...defaultDesign, wing })).toEqual({
      valid: false,
      reasons: [{ code: "out-of-range", field: "wing", point: 1 }],
    });
  });

  it("accepts every value at the edges of its range", () => {
    const edges: Design = {
      wing: [
        { x: 0, y: 0 },
        { x: 105, y: 0 },
        { x: 105, y: 20 },
        { x: 0, y: 20 },
      ],
      noseFolds: 4,
      elevatorBend: -10,
      wingtipFold: 20,
    };
    expect(validateDesign(edges)).toEqual({ valid: true });
    expect(
      validateDesign({
        ...edges,
        noseFolds: 0,
        elevatorBend: 10,
        wingtipFold: 0,
      }),
    ).toEqual({ valid: true });
  });

  it("returns every reason together", () => {
    expect(validateDesign({ ...defaultDesign, noseFolds: 9, wingtipFold: 30 })).toEqual({
      valid: false,
      reasons: [
        { code: "out-of-range", field: "noseFolds" },
        { code: "out-of-range", field: "wingtipFold" },
      ],
    });
  });

  describe("paper budget", () => {
    // A wide rectangular wing: 2 × 105 mm span by 250 mm chord, 52 500 mm².
    const bigWing: Design["wing"] = [
      { x: 0, y: 20 },
      { x: 105, y: 20 },
      { x: 105, y: 270 },
      { x: 0, y: 270 },
    ];

    it("accepts a big wing with no nose folds", () => {
      expect(validateDesign({ ...defaultDesign, wing: bigWing, noseFolds: 0 })).toEqual({
        valid: true,
      });
    });

    it("rejects the same wing as over budget once the nose is folded four times", () => {
      expect(validateDesign({ ...defaultDesign, wing: bigWing, noseFolds: 4 })).toEqual({
        valid: false,
        reasons: [{ code: "over-budget" }],
      });
    });

    it("rejects a wing that alone covers more than the sheet", () => {
      const whole: Design["wing"] = [
        { x: 0, y: 0 },
        { x: 105, y: 0 },
        { x: 105, y: 297 },
        { x: 0, y: 297 },
      ];
      expect(validateDesign({ ...defaultDesign, wing: whole, noseFolds: 1 })).toEqual({
        valid: false,
        reasons: [{ code: "over-budget" }],
      });
    });
  });

  describe("self-intersection", () => {
    const withWing = (wing: Design["wing"]): Design => ({
      ...defaultDesign,
      wing,
    });
    const selfIntersecting = {
      valid: false,
      reasons: [{ code: "self-intersecting" }],
    };

    it("rejects an outline whose edges cross", () => {
      const bowTie = [
        { x: 0, y: 40 },
        { x: 95, y: 170 },
        { x: 95, y: 110 },
        { x: 0, y: 190 },
      ];
      expect(validateDesign(withWing(bowTie))).toEqual(selfIntersecting);
    });

    it("rejects an outline that touches itself at a point", () => {
      const pinched = [
        { x: 0, y: 40 },
        { x: 95, y: 110 },
        { x: 0, y: 150 },
        { x: 50, y: 190 },
        { x: 0, y: 190 },
      ];
      expect(validateDesign(withWing(pinched))).toEqual(selfIntersecting);
    });

    it("rejects an outline that doubles back along itself", () => {
      const doubledBack = [
        { x: 0, y: 40 },
        { x: 80, y: 40 },
        { x: 40, y: 40 },
        { x: 40, y: 100 },
        { x: 0, y: 100 },
      ];
      expect(validateDesign(withWing(doubledBack))).toEqual(selfIntersecting);
    });

    it("rejects two control points on top of each other", () => {
      const stacked = defaultDesign.wing.toSpliced(1, 0, { x: 95, y: 110 });
      expect(validateDesign(withWing(stacked))).toEqual(selfIntersecting);
    });

    it("accepts a control point partway along a straight edge", () => {
      // (57, 178) lies exactly on the trailing edge from (95, 170) to (0, 190).
      const straight = defaultDesign.wing.toSpliced(3, 0, { x: 57, y: 178 });
      expect(validateDesign(withWing(straight))).toEqual({ valid: true });
    });

    it("accepts concave outlines", () => {
      const forwardSwept = [
        { x: 0, y: 60 },
        { x: 50, y: 100 },
        { x: 95, y: 60 },
        { x: 95, y: 120 },
        { x: 0, y: 180 },
      ];
      expect(validateDesign(withWing(forwardSwept))).toEqual({ valid: true });
    });
  });

  describe("attachment to the body", () => {
    const detached = { valid: false, reasons: [{ code: "detached-wing" }] };

    it("rejects a wing that floats clear of the body", () => {
      const floating = defaultDesign.wing.map((p) => ({ ...p, x: p.x + 5 }));
      expect(validateDesign({ ...defaultDesign, wing: floating })).toEqual(detached);
    });

    it("rejects a wing that touches the body at only one point", () => {
      const pointedRoot = [
        { x: 0, y: 100 },
        { x: 95, y: 60 },
        { x: 95, y: 170 },
      ];
      expect(validateDesign({ ...defaultDesign, wing: pointedRoot })).toEqual(detached);
    });

    it("accepts a wing joined to the body along a root edge", () => {
      const shortRoot = [
        { x: 0, y: 100 },
        { x: 95, y: 60 },
        { x: 95, y: 170 },
        { x: 0, y: 101 },
      ];
      expect(validateDesign({ ...defaultDesign, wing: shortRoot })).toEqual({
        valid: true,
      });
    });
  });

  describe("control point count", () => {
    const tooFew = [
      { x: 0, y: 40 },
      { x: 0, y: 190 },
    ];

    it("rejects an outline of fewer than three points", () => {
      expect(validateDesign({ ...defaultDesign, wing: tooFew })).toEqual({
        valid: false,
        reasons: [{ code: "out-of-range", field: "wingPoints" }],
      });
    });

    it("rejects an outline of more than sixteen points", () => {
      // A sawtooth leading edge: 14 teeth, the tip, the trailing root and the
      // leading root make 17 points.
      const sawtooth = [
        ...Array.from({ length: 14 }, (_, i) => ({
          x: i * 6 + 6,
          y: i % 2 === 0 ? 60 : 70,
        })),
        { x: 95, y: 170 },
        { x: 0, y: 190 },
        { x: 0, y: 60 },
      ];
      expect(validateDesign({ ...defaultDesign, wing: sawtooth })).toEqual({
        valid: false,
        reasons: [{ code: "out-of-range", field: "wingPoints" }],
      });
      expect(validateDesign({ ...defaultDesign, wing: sawtooth.slice(1) })).toEqual({
        valid: true,
      });
    });
  });

  describe("untrusted input", () => {
    // The server validates designs straight from submitted JSON.

    it("reports a missing wing instead of throwing", () => {
      expect(validateDesign({ ...defaultDesign, wing: undefined })).toEqual({
        valid: false,
        reasons: [{ code: "out-of-range", field: "wingPoints" }],
      });
    });

    it("reports a wing point that is not a point instead of throwing", () => {
      const wing = [...defaultDesign.wing.slice(0, 3), null];
      expect(validateDesign({ ...defaultDesign, wing })).toEqual({
        valid: false,
        reasons: [{ code: "out-of-range", field: "wing", point: 3 }],
      });
    });

    it("does not count nose folds that are not a number towards the paper", () => {
      const wing = [
        { x: 0, y: 0 },
        { x: 105, y: 0 },
        { x: 105, y: 297 },
        { x: 0, y: 297 },
      ];
      expect(validateDesign({ ...defaultDesign, wing, noseFolds: "4" })).toEqual({
        valid: false,
        reasons: [{ code: "out-of-range", field: "noseFolds" }],
      });
    });

    it("reports a non-number value instead of trusting it", () => {
      expect(validateDesign({ ...defaultDesign, noseFolds: "2" })).toEqual({
        valid: false,
        reasons: [{ code: "out-of-range", field: "noseFolds" }],
      });
    });
  });
});

describe("paperUsage", () => {
  it("reports the A4 sheet as the budget", () => {
    expect(paperUsage(defaultDesign).budget).toBe(210 * 297);
  });

  it("counts both wings and every nose fold", () => {
    // Trapezoid half-wing: 95 mm span, 150 mm root and 60 mm tip chords, so
    // 9 975 mm² a side. Each nose fold draws 3 000 mm².
    expect(paperUsage(defaultDesign)).toEqual({
      budget: 62_370,
      used: 2 * 9_975 + 3 * 3_000,
      remaining: 62_370 - 28_950,
    });
  });

  it("goes negative when the design is over budget", () => {
    const wing: Design["wing"] = [
      { x: 0, y: 0 },
      { x: 105, y: 0 },
      { x: 105, y: 297 },
      { x: 0, y: 297 },
    ];
    expect(paperUsage({ ...defaultDesign, wing, noseFolds: 2 }).remaining).toBe(-6_000);
  });

  it("does not depend on which way round the outline is drawn", () => {
    const reversed = { ...defaultDesign, wing: defaultDesign.wing.toReversed() };
    expect(paperUsage(reversed)).toEqual(paperUsage(defaultDesign));
  });
});
