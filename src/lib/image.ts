/**
 * Browser-side image preparation for uploads.
 *
 * Redrawing the photo onto a canvas and re-encoding it as JPEG:
 * - removes all EXIF metadata (including GPS location),
 * - applies the camera's rotation so the photo shows upright,
 * - shrinks large phone photos before they are uploaded.
 */
export async function prepareImage(
  file: File,
  { maxSize = 1600, square = false, quality = 0.85 }: { maxSize?: number; square?: boolean; quality?: number } = {},
): Promise<Blob> {
  if (!file.type.startsWith("image/") && !HEIC_NAME.test(file.name)) {
    throw new Error("Please choose an image file.");
  }

  const bitmap = await decode(file);

  // Source rectangle: the whole image, or a centred square crop.
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (square) {
    const side = Math.min(sw, sh);
    sx = (sw - side) / 2;
    sy = (sh - side) / 2;
    sw = side;
    sh = side;
  }

  const scale = Math.min(1, maxSize / Math.max(sw, sh));
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process this image.");
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't process this image."))),
      "image/jpeg",
      quality,
    );
  });
}

const HEIC_NAME = /\.(heic|heif)$/i;

/**
 * Decodes the photo. Most browsers other than Safari can't read iPhone HEIC
 * photos, so those are decoded with libheif (loaded only when needed).
 */
async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (err) {
    const { heicTo, isHeic } = await import("heic-to");
    if (!HEIC_NAME.test(file.name) && !/hei[cf]/i.test(file.type) && !(await isHeic(file))) throw err;
    return heicTo({ blob: file, type: "bitmap", options: { imageOrientation: "from-image" } });
  }
}
