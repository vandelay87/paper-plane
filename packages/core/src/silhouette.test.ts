import { deriveSilhouette, type Design } from "@akli-dev/paper-plane";
import { describe, expect, it } from "vitest";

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

describe("deriveSilhouette", () => {
  it("outlines the wing with six points on a 10 mm grid", () => {
    // The leading and trailing edges are measured a sixth, a half and five
    // sixths of the way out along the 95 mm half-span, then placed at the
    // root, middle and tip.
    expect(deriveSilhouette(defaultDesign)).toEqual({
      wing: [
        { x: 0, y: 50 },
        { x: 50, y: 80 },
        { x: 100, y: 100 },
        { x: 100, y: 170 },
        { x: 50, y: 180 },
        { x: 0, y: 190 },
      ],
    });
  });

  it("always has six points, however many control points the wing has", () => {
    // A sawtooth leading edge of ten teeth.
    const sawtooth = [
      ...Array.from({ length: 10 }, (_, i) => ({
        x: i * 9 + 5,
        y: i % 2 === 0 ? 60 : 75,
      })),
      { x: 95, y: 170 },
      { x: 0, y: 190 },
      { x: 0, y: 60 },
    ];
    expect(deriveSilhouette({ ...defaultDesign, wing: sawtooth }).wing).toHaveLength(6);
  });

  it("gives the same silhouette for the same design every time", () => {
    const copy: Design = { ...defaultDesign, wing: defaultDesign.wing.map((p) => ({ ...p })) };
    expect(deriveSilhouette(copy)).toEqual(deriveSilhouette(defaultDesign));
  });

  it("cannot be traced back to the exact control points", () => {
    // Every control point moved by a millimetre or two.
    const nudged = {
      ...defaultDesign,
      wing: [
        { x: 0, y: 41 },
        { x: 96, y: 109 },
        { x: 95, y: 171 },
        { x: 0, y: 189 },
      ],
    };
    expect(deriveSilhouette(nudged)).toEqual(deriveSilhouette(defaultDesign));
  });

  it("hides control points that only add fine detail", () => {
    // A slight kink in the trailing edge, 3 mm behind the straight line.
    const kinked = defaultDesign.wing.toSpliced(3, 0, { x: 47, y: 183 });
    expect(deriveSilhouette({ ...defaultDesign, wing: kinked })).toEqual(
      deriveSilhouette(defaultDesign),
    );
  });

  it("leaves out the nose folds, elevator bend and wingtip fold", () => {
    const retrimmed = {
      ...defaultDesign,
      noseFolds: 0,
      elevatorBend: -4,
      wingtipFold: 12,
    };
    expect(deriveSilhouette(retrimmed)).toEqual(deriveSilhouette(defaultDesign));
  });

  it("tells clearly different planes apart", () => {
    const dart = {
      ...defaultDesign,
      wing: [
        { x: 0, y: 10 },
        { x: 60, y: 200 },
        { x: 0, y: 200 },
      ],
    };
    expect(deriveSilhouette(dart)).not.toEqual(deriveSilhouette(defaultDesign));
  });
});
