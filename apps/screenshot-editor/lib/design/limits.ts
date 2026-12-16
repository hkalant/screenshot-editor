// Sizes are in design pixels unless the name says otherwise.

/** Screenshots are shrunk (never enlarged) so their longest side fits this. */
export const MAX_DESIGN_SIDE = 1600;

export const PADDING = { min: 0, max: 200, step: 4, default: 72 } as const;
export const RADIUS = { min: 0, max: 64, step: 1, default: 15 } as const;
export const ANGLE = { min: 0, max: 359, step: 1 } as const;

/** Size of the shot on a fixed canvas, relative to "fits inside the padding". */
export const SHOT_SCALE = {
  min: 0.2,
  max: 1.5,
  step: 0.01,
  default: 1,
} as const;
export const ROTATION = { min: -45, max: 45, step: 1, default: 0 } as const;

export const BORDER_WIDTH = { min: 0, max: 24, step: 1 } as const;
export const OPACITY = { min: 0, max: 1, step: 0.01 } as const;

/** Ranges for hand-tuned shadows. */
export const SHADOW_OFFSET = { min: -100, max: 100, step: 1 } as const;
export const SHADOW_BLUR = { min: 0, max: 120, step: 1 } as const;

export const BLUR = { min: 0, max: 40, step: 1 } as const;

/** How much a magnifier can enlarge, in the quarter steps of its slider. */
export const MAGNIFY_ZOOM = { min: 1.5, max: 4, step: 0.25 } as const;

/** A magnifier zoom kept within the limits, to the nearest quarter. */
export function clampMagnifyZoom(zoom: number): number {
  const kept = Math.min(Math.max(zoom, MAGNIFY_ZOOM.min), MAGNIFY_ZOOM.max);
  return Math.round(kept / MAGNIFY_ZOOM.step) * MAGNIFY_ZOOM.step;
}

/** Window title and address bar text. */
export const MAX_FRAME_TEXT = 120;

/** Alt text the user writes for the export. */
export const MAX_ALT_TEXT = 2000;

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Larger images are rejected before they are decoded, to protect memory. */
export const MAX_SOURCE_PIXELS = 50_000_000;

/** Safari refuses canvases larger than 4096 x 4096 pixels in area. */
export const MAX_CANVAS_AREA = 16_777_216;
export const MAX_CANVAS_SIDE = 16_384;

/**
 * The longest side a source of this size keeps when loaded: as large as still
 * fits one canvas in every browser, so a 2x export of a screenshot that fills
 * a fixed canvas keeps all of its pixels. Larger sources are downscaled.
 */
export function maxSourceSide(width: number, height: number): number {
  const long = Math.max(width, height, 1);
  const short = Math.max(Math.min(width, height), 1);
  // One pixel under, so rounding the short side can't push past the area.
  const byArea = Math.floor(Math.sqrt((MAX_CANVAS_AREA * long) / short)) - 1;
  return Math.min(MAX_CANVAS_SIDE, byArea);
}
