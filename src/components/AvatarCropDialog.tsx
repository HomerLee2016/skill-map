import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clampCropOffset, CROP_MAX_ZOOM, cropScale, cropToDataUrl, type CropView } from '../utils/avatarImage';

interface AvatarCropDialogProps {
  image: ImageBitmap;
  busy?: boolean;
  onCancel: () => void;
  /** Gets the cropped 256x256 JPEG data URL. */
  onConfirm: (dataUrl: string) => void;
}

const STEP = 16;

/** Review a new profile picture under a round mask: drag to move, slider / pinch / wheel to zoom. */
export function AvatarCropDialog({ image, busy = false, onCancel, onConfirm }: AvatarCropDialogProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [circle, setCircle] = useState(240);
  const [box, setBox] = useState(272);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const [src, setSrc] = useState('');
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  const viewOf = useCallback((nextZoom: number, nextCircle = circle): CropView => ({ width: image.width, height: image.height, circle: nextCircle, zoom: nextZoom }), [image, circle]);

  // Show the bitmap through an <img> so the browser does the drawing.
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')?.drawImage(image, 0, 0);
    canvas.toBlob((blob) => { if (blob) setSrc(URL.createObjectURL(blob)); }, 'image/png');
  }, [image]);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  // The circle is as wide as the stage allows (keeps it usable on small phones and with large text).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      // Also capped by the screen height so short phones with large text still show Save and Cancel.
      const side = Math.max(152, Math.min(320, Math.floor(stage.clientWidth), Math.floor(window.innerHeight * 0.36)));
      const next = side - 32;
      setBox(side);
      setCircle(next);
      setOffset((current) => clampCropOffset(viewOf(zoom, next), current));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const changeZoom = (next: number) => {
    const clamped = Math.min(CROP_MAX_ZOOM, Math.max(1, next));
    setZoom(clamped);
    setOffset((current) => clampCropOffset(viewOf(clamped), current));
  };
  const move = (dx: number, dy: number) => setOffset((current) => clampCropOffset(viewOf(zoom), { x: current.x + dx, y: current.y + dy }));

  const onPointerDown = (event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.distance > 0) changeZoom(pinch.current.zoom * (distance / pinch.current.distance));
    } else if (pointers.current.size === 1) {
      move(event.clientX - previous.x, event.clientY - previous.y);
    }
  };
  const onPointerUp = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    pinch.current = null;
  };

  // Wheel needs a non-passive listener so the page does not scroll.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((current) => {
        const next = Math.min(CROP_MAX_ZOOM, Math.max(1, current * Math.exp(-event.deltaY * 0.0015)));
        setOffset((o) => clampCropOffset(viewOf(next), o));
        return next;
      });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [viewOf]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const keys: Record<string, [number, number]> = { ArrowLeft: [STEP, 0], ArrowRight: [-STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
    const delta = keys[event.key];
    if (!delta) return;
    event.preventDefault();
    move(delta[0], delta[1]);
  };

  const confirm = () => {
    try {
      onConfirm(cropToDataUrl(image, viewOf(zoom), offset));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not crop that picture');
    }
  };

  const scale = cropScale(viewOf(zoom));
  const clamped = clampCropOffset(viewOf(zoom), offset);

  return createPortal(
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Crop profile picture">
      <div className="modal-dialog crop-dialog">
        <h3 className="modal-title">Crop profile picture</h3>
        <p className="sharing-muted crop-help">Drag to move, pinch or scroll to zoom. The circle is what others will see.</p>
        <div className="crop-stage-wrap" ref={stageRef}>
          <div
            className="crop-stage"
            style={{ width: box, height: box, '--crop-circle': `${circle}px` } as React.CSSProperties}
            tabIndex={0}
            role="group"
            aria-label="Picture position. Use the arrow keys to move."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            {src ? (
              <img
                className="crop-image"
                src={src}
                alt=""
                draggable={false}
                style={{ width: image.width * scale, height: image.height * scale, transform: `translate(calc(-50% + ${clamped.x}px), calc(-50% + ${clamped.y}px))` }}
              />
            ) : null}
            <div className="crop-mask" aria-hidden="true" />
            <div className="crop-ring" aria-hidden="true" style={{ width: circle, height: circle }} />
          </div>
        </div>
        <label className="crop-zoom">
          <span>Zoom</span>
          <input type="range" min={1} max={CROP_MAX_ZOOM} step={0.01} value={zoom} aria-label="Zoom" onChange={(event) => changeZoom(Number(event.target.value))} />
        </label>
        {error ? <p className="tree-error" role="alert">{error}</p> : null}
        <div className="modal-actions">
          <button type="button" className="modal-btn-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="toolbar-btn toolbar-btn--primary" onClick={confirm} disabled={busy || !src}>{busy ? 'Saving…' : 'Save picture'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
