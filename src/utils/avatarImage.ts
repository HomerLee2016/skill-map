/** Longest side, in pixels, of an uploaded avatar. Bigger pictures are shrunk to fit. */
export const AVATAR_MAX_SIZE = 720;
/** The database column holds at most this many characters. */
export const AVATAR_MAX_CHARS = 400_000;

/** Size that fits inside max x max, keeping the shape. Never enlarges. */
export function fitWithin(width: number, height: number, max: number = AVATAR_MAX_SIZE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Reads an image file and returns a JPEG data URL no bigger than 720x720 and small enough for the database. */
export async function resizeImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Pick an image file.');
  const bitmap = await createImageBitmap(file);
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot resize pictures.');
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  // Lower the quality until the picture fits the database limit.
  for (const quality of [0.85, 0.7, 0.55, 0.4]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= AVATAR_MAX_CHARS) return url;
  }
  throw new Error('That picture is too detailed to store. Try a smaller one.');
}
