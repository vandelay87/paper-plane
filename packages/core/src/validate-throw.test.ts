import { isValidThrow, THROW_RANGES } from "@akli-dev/paper-plane";
import { describe, expect, it } from "vitest";

const good = { angle: 12.5, power: 60, releaseHeight: 140 };

describe("isValidThrow", () => {
  it("accepts a throw with every value on its steps and in range", () => {
    expect(isValidThrow(good)).toBe(true);
    expect(isValidThrow({ angle: -30, power: 0, releaseHeight: 50 })).toBe(true);
    expect(isValidThrow({ angle: 60, power: 100, releaseHeight: 220 })).toBe(true);
  });

  it("publishes the range of each throw value", () => {
    expect(THROW_RANGES).toEqual({
      angle: [-30, 60],
      power: [0, 100],
      releaseHeight: [50, 220],
    });
  });

  it("accepts only release heights in whole centimetres from 50 to 220", () => {
    expect(isValidThrow({ ...good, releaseHeight: 49 })).toBe(false);
    expect(isValidThrow({ ...good, releaseHeight: 221 })).toBe(false);
    expect(isValidThrow({ ...good, releaseHeight: 140.5 })).toBe(false);
    expect(isValidThrow({ ...good, releaseHeight: "140" })).toBe(false);
    expect(isValidThrow({ angle: 12.5, power: 60 })).toBe(false);
  });

  it("accepts only angles in 0.5° steps from -30° to 60°", () => {
    expect(isValidThrow({ ...good, angle: -30.5 })).toBe(false);
    expect(isValidThrow({ ...good, angle: 60.5 })).toBe(false);
    expect(isValidThrow({ ...good, angle: 12.25 })).toBe(false);
    expect(isValidThrow({ ...good, angle: Number.NaN })).toBe(false);
  });

  it("accepts only powers in whole percent from 0 to 100", () => {
    expect(isValidThrow({ ...good, power: -1 })).toBe(false);
    expect(isValidThrow({ ...good, power: 101 })).toBe(false);
    expect(isValidThrow({ ...good, power: 50.5 })).toBe(false);
  });

  it("turns down anything that is not a throw", () => {
    expect(isValidThrow(null)).toBe(false);
    expect(isValidThrow("throw")).toBe(false);
    expect(isValidThrow([])).toBe(false);
  });
});
