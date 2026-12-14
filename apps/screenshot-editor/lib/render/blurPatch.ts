import Konva from "konva";
import type { Box } from "@/lib/design/annotations";
import { blurRadius } from "@/lib/design/blur";

/** The longest side the blur is worked out at, in px, so it stays quick. */
const MAX_SIDE = 900;
/** Konva's stack blur goes no further than this radius. */
const MAX_RADIUS = 180;

/**
 * The screenshot under `area` (inside the screenshot, in image widths),
 * blurred.
 *
 * Only the area's own pixels are blurred. Around it, the area is mirrored
 * out across each edge, so an edge blurs like the middle does: what lies just
 * outside the box (a dark bar above it, say) never bleeds in as a band along
 * one side.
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
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  const radius = blurRadius(intensity) * perUnit * scale;
  const r = Math.min(MAX_RADIUS, Math.max(1, Math.round(radius)));
  // The mirrored margin: past it (on a box thinner than the blur) the stack
  // blur repeats the last pixel.
  const padX = Math.min(width, Math.ceil(r * 1.5));
  const padY = Math.min(height, Math.ceil(r * 1.5));

  const inner = document.createElement("canvas");
  inner.width = width;
  inner.height = height;
  const innerContext = inner.getContext("2d");
  if (!innerContext) return null;
  innerContext.imageSmoothingQuality = "high";
  innerContext.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);

  const work = document.createElement("canvas");
  work.width = width + 2 * padX;
  work.height = height + 2 * padY;
  const context = work.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(inner, padX, padY);
  // Left and right: the area's edge columns, flipped outwards.
  context.setTransform(-1, 0, 0, 1, 2 * padX, 0);
  context.drawImage(inner, 0, 0, padX, height, padX, padY, padX, height);
  context.setTransform(-1, 0, 0, 1, 2 * (padX + width), 0);
  context.drawImage(
    inner,
    width - padX,
    0,
    padX,
    height,
    width,
    padY,
    padX,
    height,
  );
  // Top and bottom: whole rows (corners too), flipped outwards.
  context.setTransform(1, 0, 0, -1, 0, 2 * padY);
  context.drawImage(work, 0, padY, work.width, padY, 0, padY, work.width, padY);
  context.setTransform(1, 0, 0, -1, 0, 2 * (padY + height));
  context.drawImage(
    work,
    0,
    height,
    work.width,
    padY,
    0,
    height,
    work.width,
    padY,
  );
  context.setTransform(1, 0, 0, 1, 0, 0);
  Konva.Util.releaseCanvas(inner);

  const pixels = context.getImageData(0, 0, work.width, work.height);
  // Konva's stack blur reads its radius from the node it filters.
  const blur = Konva.Filters.Blur as unknown as (
    this: { blurRadius: () => number },
    data: ImageData,
  ) => void;
  blur.call({ blurRadius: () => r }, pixels);
  context.putImageData(pixels, 0, 0);

  // Just the area itself.
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  out
    .getContext("2d")
    ?.drawImage(work, padX, padY, width, height, 0, 0, width, height);
  Konva.Util.releaseCanvas(work);
  return out;
}
