import { describe, expect, it, vi } from "vitest";
import { createDefaultDesign } from "@/lib/design/defaults";
import type { Design } from "@/lib/design/schema";
import type { LoadedImage } from "@/lib/image/load";
import { fakeImage } from "@/lib/testing/fakeImage";

// Small "large" images, so the files stay a few megabytes: the limits scale
// with MAX_FILE_BYTES all the same.
vi.mock("@/lib/design/limits", async (original) => ({
  ...(await original<typeof import("@/lib/design/limits")>()),
  MAX_FILE_BYTES: 3 * 1024 * 1024,
}));

const {
  MAX_PROJECT_BYTES,
  MAX_PROJECT_IMAGES,
  parseProject,
  PROJECT_MESSAGES,
  projectBytesFor,
  serializeProject,
} = await import("./project");
const { MAX_FILE_BYTES } = await import("@/lib/design/limits");

const load = vi.fn(async (blob: Blob, name: string): Promise<LoadedImage> => ({
  ...fakeImage(name),
  blob,
  name,
}));

/** An image as large as an upload may be. */
const largest = (id: string) => ({
  ...fakeImage(id),
  name: `${id}.png`,
  blob: new Blob([new Uint8Array(MAX_FILE_BYTES).fill(7)], {
    type: "image/png",
  }),
});

/** A design that draws its screenshot, a second one and an uploaded background. */
function designWithEveryImage(): Design {
  const design = createDefaultDesign();
  return {
    ...design,
    layers: [{ ...design.layers[0], imageId: "shot" }],
    background: {
      kind: "image",
      source: { type: "upload", imageId: "bg" },
    } as Design["background"],
    annotations: [
      {
        id: "s1",
        kind: "screenshot",
        imageId: "second",
        x: 0.5,
        y: 0.5,
        width: 0.3,
        height: 0.2,
        crop: null,
        frame: "none",
        title: "",
        url: "",
      },
    ],
  };
}

describe("project file size", () => {
  it("has room for every image a design can draw", () => {
    expect(MAX_PROJECT_IMAGES).toBe(3);
    expect(MAX_PROJECT_BYTES).toBe(projectBytesFor(3));
  });

  it("reopens a saved project with every image as large as an upload", async () => {
    const text = await serializeProject(designWithEveryImage(), {
      shot: largest("shot"),
      second: largest("second"),
      bg: largest("bg"),
    });
    // Larger than the two images the limit used to allow for.
    expect(text.length).toBeGreaterThan(projectBytesFor(2));

    const { images } = await parseProject(text, load);
    expect(images.map((image) => image.name)).toEqual([
      "shot.png",
      "second.png",
      "bg.png",
    ]);
  });

  it("refuses a file larger than the images its design draws", async () => {
    const design = createDefaultDesign();
    const text = await serializeProject(
      { ...design, layers: [{ ...design.layers[0], imageId: "shot" }] },
      { shot: largest("shot") },
    );
    // Padding where the other images would be.
    const padded = text.replace(
      '"images":{',
      `"images":{"unused":{"name":"x.png","type":"image/png","data":"${"A".repeat(
        projectBytesFor(1) - text.length + 4,
      )}"},`,
    );
    expect(padded.length).toBeGreaterThan(projectBytesFor(1));
    expect(padded.length).toBeLessThan(MAX_PROJECT_BYTES);
    await expect(parseProject(padded, load)).rejects.toThrow(
      PROJECT_MESSAGES.tooLarge,
    );
  });
});
