export interface Box { top: number; left: number; width: number; height: number }

const GAP = 14;

/** Tooltip position: next to the highlighted box, below or above it, never off screen and clear of the Skip button. */
export function placeCard(box: Box | null, card: { width: number; height: number }, viewport: { width: number; height: number }, reservedTop: number): { top: number; left: number } {
  const margin = 12;
  if (!box) {
    return { top: Math.max(margin, (viewport.height - card.height) / 2), left: Math.max(margin, (viewport.width - card.width) / 2) };
  }
  const below = box.top + box.height + GAP;
  const above = box.top - GAP - card.height;
  let top: number;
  if (below + card.height <= viewport.height - margin) top = below;
  else if (above >= margin) top = above;
  else top = viewport.height - card.height - margin;
  if (box.top < reservedTop) top = Math.max(top, reservedTop);
  top = Math.min(Math.max(top, margin), Math.max(margin, viewport.height - card.height - margin));
  const centre = box.left + box.width / 2;
  const left = Math.min(Math.max(centre - card.width / 2, margin), Math.max(margin, viewport.width - card.width - margin));
  return { top, left };
}


/**
 * Where the Skip button goes: top right, level with the top bar. When the highlighted element sits there (the Me avatar,
 * Sync, or a phone's Lessons | Tests switch under a short bar) it drops to just below the top bar instead, so it never covers the target.
 */
export function placeSkip(box: Box | null, skip: { width: number; height: number }, viewportWidth: number, barBottom: number): { top: number; right: number } {
  const right = 12;
  const inBand = { top: 8, right };
  if (!box) return inBand;
  const left = viewportWidth - right - skip.width;
  const overlaps = (top: number) => box.left < viewportWidth - right && box.left + box.width > left && box.top < top + skip.height && box.top + box.height > top;
  if (!overlaps(inBand.top)) return inBand;
  return { top: barBottom + 8, right };
}
