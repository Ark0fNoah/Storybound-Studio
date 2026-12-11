import {
  dimensions,
  type Candidate,
  type OptimisationOptions,
} from "./optimisation";

//───────────────────────────────────────
// Function/feature: Encode a bounded candidate off the UI thread
//───────────────────────────────────────
async function encode(
  file: File,
  options: OptimisationOptions,
): Promise<Candidate> {
  const bitmap = await createImageBitmap(file);
  try {
    const originalWidth = bitmap.width;
    const originalHeight = bitmap.height;
    const { width, height } = dimensions(
      originalWidth,
      originalHeight,
      options.edge,
    );
    if (originalWidth * originalHeight > 40_000_000)
      throw new Error("Image exceeds the 40 megapixel limit.");
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas encoder unavailable.");
    context.drawImage(bitmap, 0, 0, width, height);
    if (options.format === "image/jpeg") {
      const pixels = context.getImageData(0, 0, width, height).data;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] !== 255)
          throw new Error(
            "This image has transparency. Select PNG or WebP to preserve it.",
          );
      }
    }
    const blob = await canvas.convertToBlob({
      type: options.format,
      quality: options.quality,
    });
    if (blob.type !== options.format)
      throw new Error("The selected format is unavailable in this webview.");
    return { blob, width, height, originalWidth, originalHeight };
  } finally {
    bitmap.close();
  }
}

self.onmessage = async (
  event: MessageEvent<{ file: File; options: OptimisationOptions }>,
) => {
  try {
    self.postMessage(await encode(event.data.file, event.data.options));
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
