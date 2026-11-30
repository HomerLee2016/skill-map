/** Side, in pixels, of the square a cropped avatar is saved as. */
export const AVATAR_EXPORT_SIZE = 256;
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

/** Most the picture can be zoomed in, as a multiple of the "fills the circle" size. */
export const CROP_MAX_ZOOM = 4;

export interface CropView {
  /** Natural size of the picture. */
  width: number;
  height: number;
  /** Diameter of the circle on screen, in CSS pixels. */
  circle: number;
  /** 1 = the picture just fills the circle; up to CROP_MAX_ZOOM. */
  zoom: number;
}

/** On-screen size of the picture: the short side fills the circle at zoom 1. */
export function cropScale({ width, height, circle, zoom }: CropView): number {
  return (circle / Math.min(width, height)) * Math.min(CROP_MAX_ZOOM, Math.max(1, zoom));
}

/** Keeps the picture covering the whole circle. Offset is the picture centre relative to the circle centre. */
export function clampCropOffset(view: CropView, offset: { x: number; y: number }): { x: number; y: number } {
  const scale = cropScale(view);
  const limitX = Math.max(0, (view.width * scale - view.circle) / 2);
  const limitY = Math.max(0, (view.height * scale - view.circle) / 2);
  return { x: Math.min(limitX, Math.max(-limitX, offset.x)), y: Math.min(limitY, Math.max(-limitY, offset.y)) };
}

/** The square of the original picture (in its own pixels) that sits inside the circle. */
export function cropSourceRect(view: CropView, offset: { x: number; y: number }): { x: number; y: number; size: number } {
  const scale = cropScale(view);
  const { x, y } = clampCropOffset(view, offset);
  const size = view.circle / scale;
  return { x: view.width / 2 - x / scale - size / 2, y: view.height / 2 - y / scale - size / 2, size };
}

/** Loads a picture file for cropping. */
export async function loadImageForCrop(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith('image/')) throw new Error('Pick an image file.');
  return createImageBitmap(file);
}

/** Cuts the chosen square out of the picture and returns a 256x256 JPEG data URL (shown round by the avatar). */
export function cropToDataUrl(image: ImageBitmap, view: CropView, offset: { x: number; y: number }): string {
  const rect = cropSourceRect(view, offset);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_EXPORT_SIZE;
  canvas.height = AVATAR_EXPORT_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot crop pictures.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, AVATAR_EXPORT_SIZE, AVATAR_EXPORT_SIZE);
  context.drawImage(image, rect.x, rect.y, rect.size, rect.size, 0, 0, AVATAR_EXPORT_SIZE, AVATAR_EXPORT_SIZE);
  for (const quality of [0.9, 0.8, 0.6, 0.4]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= AVATAR_MAX_CHARS) return url;
  }
  throw new Error('That picture is too detailed to store. Try a smaller one.');
}
