import Konva from "konva";
import type { Box } from "@/lib/design/annotations";
import { blurRadius } from "@/lib/design/blur";

/** The longest side the blur is worked out at, in px, so it stays quick. */
const MAX_SIDE = 900;
/** Konva's stack blur goes no further than this radius. */
const MAX_RADIUS = 180;

/**
 * The screenshot under `area` (inside the screenshot, in image widths),
 * blurred. Only the area's own pixels are blurred (see `blurPixels`), so what
 * lies just outside the box never bleeds into one of its edges.
 */
export function blurredPatch(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  area: Box,
  intensity: number,
): HTMLCanvasElement | null {
  if (!(sourceWidth > 0) || !(sourceHeight > 0)) return null;
  // Source pixels per image width.
  const perUnit = sourceWidth;
  const sx = Math.max(0, area.x * perUnit);
  const sy = Math.max(0, area.y * perUnit);
  const sw = Math.min(sourceWidth, (area.x + area.width) * perUnit) - sx;
  const sh = Math.min(sourceHeight, (area.y + area.height) * perUnit) - sy;
  if (!(sw >= 1) || !(sh >= 1)) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(sw * scale));
  out.height = Math.max(1, Math.round(sh * scale));
  const context = out.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height);
  const pixels = context.getImageData(0, 0, out.width, out.height);
  const radius = blurRadius(intensity) * perUnit * scale;
  blurPixels(pixels, Math.round(radius));
  context.putImageData(pixels, 0, 0);
  return out;
}

/**
 * Blurs `image` in place, reading only its own pixels: it is mirrored out
 * across each edge first, so an edge blurs like the middle does.
 */
export function blurPixels(image: ImageData, radius: number): void {
  const { width, height } = image;
  const r = Math.min(MAX_RADIUS, Math.max(1, Math.round(radius)));
  // The mirrored margin: past it (on a box thinner than the blur) the stack
  // blur repeats the last pixel.
  const padX = Math.min(width - 1, Math.ceil(r * 1.5));
  const padY = Math.min(height - 1, Math.ceil(r * 1.5));
  const padded = mirrorPad(image.data, width, height, padX, padY);
  const work = {
    data: padded,
    width: width + 2 * padX,
    height: height + 2 * padY,
  };
  // Konva's stack blur reads its radius from the node it filters.
  const blur = Konva.Filters.Blur as unknown as (
    this: { blurRadius: () => number },
    data: typeof work,
  ) => void;
  blur.call({ blurRadius: () => r }, work);
  for (let y = 0; y < height; y++) {
    const from = ((y + padY) * work.width + padX) * 4;
    image.data.set(padded.subarray(from, from + width * 4), y * width * 4);
  }
}

/**
 * RGBA `pixels` (`width` by `height`) with `padX` columns and `padY` rows
 * added on each side, mirrored from the image (its edge pixel not repeated).
 * Pads must be smaller than the image's side.
 */
export function mirrorPad(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  padX: number,
  padY: number,
): Uint8ClampedArray {
  const outWidth = width + 2 * padX;
  const out = new Uint8ClampedArray(outWidth * (height + 2 * padY) * 4);
  const reflect = (i: number, size: number) =>
    i < 0 ? -i : i >= size ? 2 * (size - 1) - i : i;
  for (let y = 0; y < height + 2 * padY; y++) {
    const sy = reflect(y - padY, height);
    for (let x = 0; x < outWidth; x++) {
      const sx = reflect(x - padX, width);
      const from = (sy * width + sx) * 4;
      const to = (y * outWidth + x) * 4;
      out[to] = pixels[from];
      out[to + 1] = pixels[from + 1];
      out[to + 2] = pixels[from + 2];
      out[to + 3] = pixels[from + 3];
    }
  }
  return out;
}
