import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeImage } from "@/lib/testing/fakeImage";
import { croppedImage, releaseImage, shownImage } from "./crop";

const left = { x: 0, y: 0, width: 0.5, height: 1 };
const right = { x: 0.5, y: 0, width: 0.5, height: 1 };

type FakeCanvas = { width: number; height: number };

describe("cropped copies", () => {
  let canvases: FakeCanvas[];

  beforeEach(() => {
    canvases = [];
    // Just enough of a DOM for croppedImage to draw a copy.
    vi.stubGlobal("HTMLImageElement", class {});
    vi.stubGlobal("document", {
      createElement: () => {
        const canvas = { width: 0, height: 0, getContext: () => null };
        canvases.push(canvas);
        return canvas;
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  const original = () => {
    const image = fakeImage("img-1", 1200, 600);
    image.source = { width: 1200, height: 600 } as HTMLCanvasElement;
    return image;
  };

  it("makes one copy per crop and gives back the same one", () => {
    const image = original();
    const copy = croppedImage(image, left);
    expect(copy.width).toBe(600);
    expect(croppedImage(image, { ...left })).toBe(copy);
    expect(canvases).toHaveLength(1);
  });

  it("frees the copy for the old crop when the crop changes", () => {
    const image = original();
    croppedImage(image, left);
    croppedImage(image, right);
    expect(canvases).toHaveLength(2);
    expect(canvases[0]).toMatchObject({ width: 0, height: 0 });
    expect(canvases[1]).toMatchObject({ width: 600, height: 600 });
    expect(image.release).not.toHaveBeenCalled();
  });

  it("frees the cropped copy along with the original", () => {
    const image = original();
    croppedImage(image, left);
    releaseImage(image);
    expect(canvases[0]).toMatchObject({ width: 0, height: 0 });
    expect(image.release).toHaveBeenCalledTimes(1);
  });

  it("frees just the original when it was never cropped", () => {
    const image = original();
    expect(shownImage(image, null)).toBe(image);
    releaseImage(image);
    expect(canvases).toHaveLength(0);
    expect(image.release).toHaveBeenCalledTimes(1);
  });
});
