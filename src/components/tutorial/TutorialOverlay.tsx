import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TutorialControls } from '../../hooks/useTutorial';
import { placeCard, placeSkip, type Box } from '../../services/tutorialLayout';
import type { TutorialStep } from '../../services/tutorialSteps';

const PAD = 6;
const CARD_MAX = 340;

const isPhoneWidth = () => window.matchMedia?.('(max-width: 768px)').matches ?? false;

/** The first visible element for a selector (the same step can exist on a hidden page or a hidden bar). */
function findTarget(selector: string): HTMLElement | null {
  for (const element of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    if (element.getClientRects().length === 0) continue;
    if (getComputedStyle(element).visibility === 'hidden') continue;
    return element;
  }
  return null;
}

function sameBox(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return a === b;
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
}

interface Props extends Pick<TutorialControls, 'skip' | 'pressButton' | 'targetClicked' | 'continueWithoutTarget'> {
  step: TutorialStep;
}

/**
 * Darkens the whole screen except one highlighted element. The dark parts swallow every tap; only the highlighted element
 * (and this card) can be used. Without a target (or when the target cannot be shown) the card stands alone with a button.
 */
export function TutorialOverlay({ step, skip, pressButton, targetClicked, continueWithoutTarget }: Props) {
  const [box, setBox] = useState<Box | null>(null);
  const [barBottom, setBarBottom] = useState(48);
  const [skipSize, setSkipSize] = useState({ width: 130, height: 36 });
  const skipRef = useRef<HTMLButtonElement | null>(null);
  const [card, setCard] = useState({ width: CARD_MAX, height: 200 });
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [nudge, setNudge] = useState(false);
  const [targetDisabled, setTargetDisabled] = useState(false);
  const targetRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const phone = isPhoneWidth();
  const selector = step.target ? (phone ? step.target.phone : step.target.wide) : null;

  const measure = useCallback(() => {
    const element = selector ? findTarget(selector) : null;
    targetRef.current = element;
    if (element) {
      const rect = element.getBoundingClientRect();
      const next = { top: Math.round(rect.top - PAD), left: Math.round(rect.left - PAD), width: Math.round(rect.width + PAD * 2), height: Math.round(rect.height + PAD * 2) };
      setBox((current) => (sameBox(current, next) ? current : next));
      setTargetDisabled(element instanceof HTMLButtonElement && element.disabled);
    } else {
      setBox((current) => (current === null ? current : null));
      setTargetDisabled(false);
    }
    const bar = document.querySelector('.top-bar');
    setBarBottom(Math.round(bar?.getBoundingClientRect().bottom ?? 48));
    setViewport((current) => (current.width === window.innerWidth && current.height === window.innerHeight ? current : { width: window.innerWidth, height: window.innerHeight }));
  }, [selector]);

  // Follow the target: layout can change when a page opens, a list loads or the phone turns.
  useLayoutEffect(() => {
    measure();
    const timer = window.setInterval(measure, 150);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure, step.id]);

  useEffect(() => {
    targetRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [step.id, box !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clicking the highlighted element does what it normally does, then the tour moves on.
  const clickable = Boolean(box) && !targetDisabled && !step.blockTarget;
  const stepId = step.id;
  useEffect(() => {
    const element = targetRef.current;
    if (!element || !step.advanceOnClick || !clickable) return;
    const onClick = () => { window.setTimeout(() => targetClicked(stepId), 0); };
    element.addEventListener('click', onClick, true);
    return () => element.removeEventListener('click', onClick, true);
  }, [box !== null, clickable, step.advanceOnClick, stepId, targetClicked]); // eslint-disable-line react-hooks/exhaustive-deps

  // The keyboard cannot reach around the dark area either: Enter and Space only work on the highlighted element and the card.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as Node | null;
      if (target && (targetRef.current?.contains(target) || cardRef.current?.contains(target) || (target as HTMLElement).closest?.('.tutorial-skip'))) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  useLayoutEffect(() => {
    const element = skipRef.current;
    if (!element) return;
    const next = { width: element.offsetWidth, height: element.offsetHeight };
    setSkipSize((current) => (current.width === next.width && current.height === next.height ? current : next));
  });

  useLayoutEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    const next = { width: element.offsetWidth, height: element.offsetHeight };
    setCard((current) => (current.width === next.width && current.height === next.height ? current : next));
  });

  useEffect(() => { cardRef.current?.focus({ preventScroll: true }); }, [step.id]);

  const flashHint = () => {
    setNudge(true);
    window.setTimeout(() => setNudge(false), 600);
  };

  const skipAt = placeSkip(box, skipSize, viewport.width, barBottom);
  const position = placeCard(box, card, viewport, skipAt.top + skipSize.height + 8);
  const needsContinue = Boolean(step.target) && !box && !step.button;
  const mustTap = step.advanceOnClick && clickable;
  const verb = phone ? 'Tap' : 'Click';
  const dark = 'tutorial-dim';
  const stop = { onClick: flashHint, onPointerDown: (event: React.PointerEvent) => event.preventDefault() };

  return createPortal(
    <div className="tutorial-layer" data-testid="tutorial">
      {box ? (
        <>
          <div className={dark} style={{ top: 0, left: 0, right: 0, height: Math.max(0, box.top) }} {...stop} />
          <div className={dark} style={{ top: Math.max(0, box.top), left: 0, width: Math.max(0, box.left), height: box.height }} {...stop} />
          <div className={dark} style={{ top: Math.max(0, box.top), left: box.left + box.width, right: 0, height: box.height }} {...stop} />
          <div className={dark} style={{ top: box.top + box.height, left: 0, right: 0, bottom: 0 }} {...stop} />
          <div className="tutorial-ring" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />
          {step.blockTarget || targetDisabled ? <div className="tutorial-hole-block" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} {...stop} /> : null}
        </>
      ) : (
        <div className={`${dark} tutorial-dim--full`} {...stop} />
      )}
      <button ref={skipRef} type="button" className="tutorial-skip" style={{ top: skipAt.top, right: skipAt.right }} onClick={skip}>Skip tutorial</button>
      <div
        ref={cardRef}
        className="tutorial-card"
        role="dialog"
        aria-label={step.title}
        tabIndex={-1}
        style={{ top: position.top, left: position.left, width: Math.min(CARD_MAX, viewport.width - 24) }}
      >
        <h2 className="tutorial-title">{step.title}</h2>
        <p className="tutorial-body">{step.body}</p>
        {step.warning ? <p className="tutorial-warning" role="note">{step.warning}</p> : null}
        {mustTap ? <p className={nudge ? 'tutorial-hint tutorial-hint--nudge' : 'tutorial-hint'} role="status">{verb} the highlighted spot to continue.</p> : null}
        {needsContinue ? <p className="tutorial-hint">That spot is not visible at this screen size, so use Next.</p> : null}
        <div className="tutorial-actions">
          {step.button ? (
            <button type="button" className={step.id === 'login' ? 'toolbar-btn' : 'toolbar-btn toolbar-btn--primary'} onClick={pressButton}>{step.button}</button>
          ) : null}
          {(needsContinue || (step.target && box && targetDisabled && !step.button)) ? (
            <button type="button" className="toolbar-btn toolbar-btn--primary" onClick={continueWithoutTarget}>Next</button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
