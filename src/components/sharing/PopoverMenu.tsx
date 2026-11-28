import { useEffect, useRef, useState, type ReactNode } from 'react';

interface PopoverMenuProps {
  /** Accessible name and tooltip of the icon button. */
  label: string;
  icon: ReactNode;
  /** Small number on the icon, e.g. how many filters are on. 0 or undefined hides it. */
  badge?: number;
  children: ReactNode;
  /** Which edge of the button the panel lines up with. Use "right" for a button at the right edge of a card. */
  align?: 'left' | 'right';
  /** Close the panel after a button inside it is clicked (for action lists). */
  closeOnSelect?: boolean;
}

/** An icon button that opens a small panel under it; closes on outside click or Escape. */
export function PopoverMenu({ label, icon, badge, children, align = 'left', closeOnSelect = false }: PopoverMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent | TouchEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="popover-menu" ref={ref}>
      <button type="button" className={open ? 'icon-btn icon-btn--on' : 'icon-btn'} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon}
        {badge ? <span className="icon-badge" aria-label={`${badge} active`}>{badge}</span> : null}
      </button>
      {open ? (
        <div
          className={align === 'right' ? 'popover-panel popover-panel--right' : 'popover-panel'}
          role="group"
          aria-label={label}
          onClick={closeOnSelect ? (event) => { if ((event.target as HTMLElement).closest('button')) setOpen(false); } : undefined}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
