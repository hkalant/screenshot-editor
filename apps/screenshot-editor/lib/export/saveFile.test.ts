import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseSaveTarget, type SaveRequest } from "./saveFile";

const request: SaveRequest = {
  title: "Export image",
  action: "Export",
  description: "PNG at 2×.",
  stem: "shot",
  extension: ".png",
  mime: "image/png",
  typeLabel: "PNG image",
};

/** Stands in for Chrome's Save dialog, with a file of `size` bytes on disk. */
function fakePicker({ size = 0, failWrite = false, failRemove = false } = {}) {
  const calls = { written: 0, closed: 0, aborted: 0, removed: 0 };
  const handle = {
    name: "shot.png",
    createWritable: async () => ({
      write: async () => {
        if (failWrite) throw new Error("The file was moved");
        calls.written++;
      },
      close: async () => {
        calls.closed++;
      },
      abort: async () => {
        calls.aborted++;
      },
    }),
    getFile: async () => ({ size }),
    remove: async () => {
      if (failRemove) throw new DOMException("Gone", "NotFoundError");
      calls.removed++;
    },
  };
  vi.stubGlobal("window", { showSaveFilePicker: async () => handle });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("chooseSaveTarget with the system Save dialog", () => {
  it("writes and closes the file", async () => {
    const calls = fakePicker();
    const save = await chooseSaveTarget(request);
    await save!.write(new Blob(["png"]));
    expect(calls).toEqual({ written: 1, closed: 1, aborted: 0, removed: 0 });
  });

  it("removes the empty file when the write fails, and still reports it", async () => {
    const calls = fakePicker({ failWrite: true });
    const save = await chooseSaveTarget(request);
    await expect(save!.write(new Blob(["png"]))).rejects.toThrow(
      "The file was moved",
    );
    expect(calls).toMatchObject({ closed: 0, aborted: 1, removed: 1 });
  });

  it("discard removes the empty file the dialog made", async () => {
    const calls = fakePicker();
    const save = await chooseSaveTarget(request);
    await save!.discard();
    expect(calls.removed).toBe(1);
  });

  it("discard keeps a file that has something in it", async () => {
    const calls = fakePicker({ size: 1024 });
    const save = await chooseSaveTarget(request);
    await save!.discard();
    expect(calls.removed).toBe(0);
  });

  it("discard doesn't throw when the file is already gone", async () => {
    const calls = fakePicker({ failRemove: true });
    const save = await chooseSaveTarget(request);
    await expect(save!.discard()).resolves.toBeUndefined();
    expect(calls.removed).toBe(0);
  });
});
