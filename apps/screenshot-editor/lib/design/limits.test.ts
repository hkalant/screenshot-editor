import { describe, expect, it } from "vitest";
import { fitWithin } from "./layout";
import { MAX_CANVAS_AREA, MAX_CANVAS_SIDE, maxSourceSide } from "./limits";

describe("maxSourceSide", () => {
  it("keeps Retina and 5K screenshots at full size", () => {
    // A window on a Retina Mac, and a full 5K screen.
    expect(maxSourceSide(3660, 1910)).toBeGreaterThanOrEqual(3660);
    expect(maxSourceSide(5120, 2880)).toBeGreaterThanOrEqual(5120);
    expect(maxSourceSide(1910, 3660)).toBeGreaterThanOrEqual(3660);
  });

  it("shrinks a larger source to fit one canvas in every browser", () => {
    for (const [width, height] of [
      [6016, 3384],
      [6000, 3750],
      [8000, 8000],
      [16000, 900],
      [40000, 1000],
    ]) {
      const side = maxSourceSide(width, height);
      const fitted = fitWithin({ width, height }, side);
      expect(fitted.width * fitted.height).toBeLessThanOrEqual(MAX_CANVAS_AREA);
      expect(Math.max(fitted.width, fitted.height)).toBeLessThanOrEqual(
        MAX_CANVAS_SIDE,
      );
    }
  });
});
