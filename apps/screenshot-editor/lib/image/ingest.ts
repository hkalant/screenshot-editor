import { useEditorStore } from "@/lib/store/editor";
import { IMAGE_MESSAGES, validateImageFile } from "./accept";
import { CaptureCancelled, captureScreenFrame } from "./capture";
import { ImageLoadError, loadImageFromBlob, type LoadedImage } from "./load";

/** Where an incoming image goes: the screenshot, an uploaded background, or a second screenshot. */
export type IngestTarget = "shot" | "background" | "inset";

// Every attempt to bring in an image gets a number, per target. Only the newest
// attempt may change the store, so a slow decode can't overwrite an image
// added after it.
const latestAttempt: Record<IngestTarget, number> = {
  shot: 0,
  background: 0,
  inset: 0,
};

// The store has one loading flag (export waits for it). It stays on while any
// target has an image loading, or a screen capture taking its frame. The two
// are kept apart so a capture that ends without an image can't clear the flag
// for a file that is still loading.
const loading: Record<IngestTarget, boolean> = {
  shot: false,
  background: false,
  inset: false,
};
const takingFrame: Record<IngestTarget, number> = {
  shot: 0,
  background: 0,
  inset: 0,
};

function syncLoading() {
  const targets = Object.keys(loading) as IngestTarget[];
  useEditorStore
    .getState()
    .setLoading(targets.some((t) => loading[t] || takingFrame[t] > 0));
}

function setBusy(target: IngestTarget, value: boolean) {
  loading[target] = value;
  syncLoading();
}

function messageFor(error: unknown): string {
  if (error instanceof ImageLoadError && error.reason === "tooManyPixels")
    return IMAGE_MESSAGES.tooManyPixels;
  return IMAGE_MESSAGES.unreadable;
}

function apply(target: IngestTarget, image: LoadedImage) {
  const state = useEditorStore.getState();
  if (target === "shot") state.setImage(image);
  else if (target === "background") state.setBackgroundImage(image);
  else state.addScreenshot(image);
}

async function ingest(
  target: IngestTarget,
  load: () => Promise<LoadedImage>,
  failureMessage?: string,
): Promise<void> {
  const attempt = ++latestAttempt[target];
  const isLatest = () => attempt === latestAttempt[target];
  const { showError } = useEditorStore.getState();
  setBusy(target, true);
  try {
    const image = await load();
    if (!isLatest()) {
      image.release();
      return;
    }
    apply(target, image);
  } catch (error) {
    if (isLatest()) showError(failureMessage ?? messageFor(error));
  } finally {
    if (isLatest()) setBusy(target, false);
  }
}

/**
 * Validates and loads a file from the picker, a paste or a drop. Replaces the
 * screenshot, or with target "background" the background image; target
 * "inset" adds a second screenshot.
 */
export function ingestFile(
  file: File,
  target: IngestTarget = "shot",
): Promise<void> {
  const check = validateImageFile(file);
  if (!check.ok) {
    latestAttempt[target] += 1; // a newer action: drop any load still in flight
    setBusy(target, false);
    useEditorStore.getState().showError(check.message);
    return Promise.resolve();
  }
  return ingest(target, () => loadImageFromBlob(file, file.name));
}

export function ingestSample(
  url: string,
  name = "sample-screenshot.jpg",
): Promise<void> {
  return ingest(
    "shot",
    async () => {
      const response = await fetch(url);
      if (!response.ok)
        throw new Error(`Sample image request failed: ${response.status}`);
      return loadImageFromBlob(await response.blob(), name);
    },
    IMAGE_MESSAGES.sampleFailed,
  );
}

/**
 * Takes a screenshot through the browser's tab, window or screen picker and
 * brings it in as a file would be: target "inset" adds it as the second
 * screenshot. Closing the picker isn't an error. Call it straight from a
 * click: the picker needs the gesture.
 */
export async function ingestScreenCapture(
  target: IngestTarget = "shot",
): Promise<void> {
  // One picker at a time, whichever button opened it; both show it.
  const { capturing, setCapturing } = useEditorStore.getState();
  if (capturing) return;
  setCapturing(true);
  let file: File;
  let picked = false;
  try {
    // Loading from the moment something is picked: taking and encoding the
    // frame can take a few seconds, and an export then would miss it.
    file = await captureScreenFrame(() => {
      picked = true;
      takingFrame[target] += 1;
      syncLoading();
    });
  } catch (error) {
    // Only undo this capture's own part: an image still loading keeps the
    // flag on until it is done.
    if (picked) takingFrame[target] -= 1;
    syncLoading();
    if (!(error instanceof CaptureCancelled))
      useEditorStore.getState().showError(IMAGE_MESSAGES.captureFailed);
    return;
  } finally {
    setCapturing(false);
  }
  // The load below takes over the flag, so it doesn't flicker off in between.
  if (picked) takingFrame[target] -= 1;
  await ingestFile(file, target);
}
