import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const PHONE_QUERY = '(max-width: 768px)';

/** True while `ref` is scrolled out of view inside its `.tests-content` pane, on phones only. */
function useOffscreenOnPhone(el: HTMLElement | null, scroller: Element | null) {
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    if (!el || !scroller || typeof IntersectionObserver === 'undefined') return undefined;
    const media = window.matchMedia(PHONE_QUERY);
    let visible = true;
    const update = () => setOffscreen(media.matches && !visible);
    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      update();
    }, { root: scroller, threshold: 0.99 });
    observer.observe(el);
    media.addEventListener('change', update);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', update);
    };
  }, [el, scroller]);
  return offscreen;
}

/**
 * A primary button that stays inline. On phones, when it is scrolled out of view, a copy slides up docked
 * right above the bottom bar (hidden by default). Desktop never shows the dock. The copy is aria-hidden so
 * assistive tech and tests see one button.
 */
export function PhoneDockedButton({ label, onClick, className = '' }: { label: string; onClick: () => void; className?: string }) {
  const [el, setEl] = useState<HTMLButtonElement | null>(null);
  const [scroller, setScroller] = useState<Element | null>(null);
  const setRef = useCallback((node: HTMLButtonElement | null) => {
    setScroller(node?.closest('.tests-content') ?? null);
    setEl(node);
  }, []);
  const offscreen = useOffscreenOnPhone(el, scroller);
  const cls = `toolbar-btn toolbar-btn--primary ${className}`.trim();
  // The dock lives directly in the scroll pane so it can stick to the pane's bottom edge (right above the bottom bar).
  const dock = (
    <div className="phone-dock-anchor" aria-hidden="true">
      <div className={`phone-dock${offscreen ? ' phone-dock--shown' : ''}`} data-testid="phone-dock">
        <button type="button" className="toolbar-btn toolbar-btn--primary" tabIndex={-1} onClick={onClick}>{label}</button>
      </div>
    </div>
  );
  return (
    <>
      <button type="button" ref={setRef} className={cls} onClick={onClick}>{label}</button>
      {scroller ? createPortal(dock, scroller) : null}
    </>
  );
}
