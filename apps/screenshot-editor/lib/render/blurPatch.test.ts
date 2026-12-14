import { describe, expect, it } from "vitest";
import { blurPixels, mirrorPad } from "./blurPatch";

const DARK = [20, 30, 60, 255];
const LIGHT = [245, 246, 248, 255];

/** An RGBA image filled by `color(x, y)`. */
function image(
  width: number,
  height: number,
  color: (x: number, y: number) => number[],
): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(color(x, y), (y * width + x) * 4);
  return { data, width, height, colorSpace: "srgb" } as ImageData;
}

const pixel = (img: ImageData, x: number, y: number) =>
  Array.from(
    img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4),
  );

describe("mirrorPad", () => {
  it("mirrors each edge outward without repeating the edge pixel", () => {
    // One row: 0 1 2 3, padded by 2 each side -> 2 1 | 0 1 2 3 | 2 1
    const row = image(4, 1, (x) => [x, 0, 0, 255]);
    const out = mirrorPad(row.data, 4, 1, 2, 0);
    const reds = Array.from({ length: 8 }, (_, i) => out[i * 4]);
    expect(reds).toEqual([2, 1, 0, 1, 2, 3, 2, 1]);
  });

  it("fills corners from the diagonal", () => {
    const img = image(3, 3, (x, y) => [x, y, 0, 255]);
    const out = mirrorPad(img.data, 3, 3, 1, 1);
    // Top-left corner of the 5x5 result mirrors (1, 1).
    expect(Array.from(out.subarray(0, 2))).toEqual([1, 1]);
    // Bottom-right corner mirrors (1, 1) too.
    expect(
      Array.from(out.subarray((5 * 5 - 1) * 4, (5 * 5 - 1) * 4 + 2)),
    ).toEqual([1, 1]);
  });
});

describe("blurPixels", () => {
  it("keeps a uniform box uniform at all four edges", () => {
    // The box's own pixels are all light; the source's dark bar is outside
    // it, so it must not show up anywhere, top edge included.
    const box = image(60, 40, () => LIGHT);
    blurPixels(box, 12);
    for (const [x, y] of [
      [30, 0],
      [30, 39],
      [0, 20],
      [59, 20],
      [0, 0],
      [59, 39],
    ])
      expect(pixel(box, x, y)).toEqual(LIGHT);
  });

  it("blurs every edge the same way", () => {
    // A dark stripe through the middle: the result is symmetric, so no edge
    // darkens or lightens more than its opposite.
    const box = image(41, 41, (x, y) => (y === 20 || x === 20 ? DARK : LIGHT));
    blurPixels(box, 6);
    expect(pixel(box, 20, 0)).toEqual(pixel(box, 20, 40));
    expect(pixel(box, 0, 20)).toEqual(pixel(box, 40, 20));
    expect(pixel(box, 10, 0)).toEqual(pixel(box, 10, 40));
  });

  it("copes with a box thinner than the blur and a 1px box", () => {
    const thin = image(3, 50, () => LIGHT);
    blurPixels(thin, 40);
    expect(pixel(thin, 0, 0)).toEqual(LIGHT);
    expect(pixel(thin, 2, 49)).toEqual(LIGHT);

    const dot = image(1, 1, () => DARK);
    blurPixels(dot, 20);
    expect(pixel(dot, 0, 0)).toEqual(DARK);
  });
});
