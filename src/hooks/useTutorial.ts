import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { supabase } from '../lib/supabaseClient';
import { resolveStep, stepAfter, type TutorialContext, type TutorialStep } from '../services/tutorialSteps';
import { ACCOUNT_FLAG, isTutorialDone, markTutorialDone, readTutorialProgress, writeTutorialProgress } from '../services/tutorialState';
import type { PageId } from '../types';

function localStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const NO_STORE: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };

export interface TutorialControls {
  step: TutorialStep | null;
  /** Starts (or restarts) the tour from the first step. Does not change whether it counts as done. */
  start: () => void;
  /** Leaves the tour for good (it counts as done). */
  skip: () => void;
  /** The extra button of the current card. */
  pressButton: () => void;
  /** The highlighted element was clicked. */
  targetClicked: (stepId: string) => void;
  /** The highlighted element cannot be shown, so the card moves on by itself. */
  continueWithoutTarget: () => void;
}

/**
 * The first-time tutorial: starts once per account (signed in) or per device (signed out), remembers its step across reloads
 * (including the Google sign-in round trip), and ends for good when finished or skipped.
 */
export function useTutorial(currentPage: PageId, navigate: (page: PageId) => void): TutorialControls {
  const { user, ready, isConfigured } = useAuth();
  const { workspace, isLoading } = useWorkspace();
  const userId = user?.id ?? null;
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [skippedLogin, setSkippedLogin] = useState(false);
  const decided = useRef(false);
  const realStore = localStore();
  const store = realStore ?? NO_STORE;

  const finish = useCallback(() => {
    markTutorialDone(store, userId);
    setCurrentId(null);
    setSkippedLogin(false);
    if (supabase && userId) {
      void supabase.auth.updateUser({ data: { [ACCOUNT_FLAG]: true } }).catch(() => undefined);
    }
  }, [store, userId]);
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const context = useMemo<TutorialContext>(() => ({
    loginAvailable: isConfigured,
    signedIn: Boolean(user),
    skippedLogin,
    workspaceEmpty: workspace.lessons.length === 0 && workspace.tests.length === 0 && workspace.roadmaps.length === 0,
  }), [isConfigured, user, skippedLogin, workspace]);

  // Decide once, after the sign-in check and the first workspace load, whether this is a first launch.
  useEffect(() => {
    if (decided.current || !ready || isLoading) return;
    decided.current = true;
    // Without browser storage the tour could not remember that it was done and would nag on every load: Replay tutorial still works.
    if (!realStore) return;
    if (isTutorialDone(store, userId, user?.user_metadata)) {
      writeTutorialProgress(store, null);
      return;
    }
    const remembered = readTutorialProgress(store);
    // The warning only exists after "Skip login", so a reload on it keeps it.
    if (remembered === 'login-warning') setSkippedLogin(true);
    setCurrentId(remembered ?? 'welcome');
  }, [ready, isLoading, userId, user, store, realStore]);

  const step = currentId ? resolveStep(currentId, context) : null;
  const stepId = step?.id ?? null;

  // The remembered step moves on when the one it pointed at no longer applies (e.g. login after signing in).
  useEffect(() => {
    if (currentId && stepId && stepId !== currentId) setCurrentId(stepId);
  }, [currentId, stepId]);
  useEffect(() => {
    if (currentId && !step) finishRef.current();
  }, [currentId, step]);

  useEffect(() => {
    if (stepId) writeTutorialProgress(store, stepId);
  }, [stepId, store]);

  // Open the page the step talks about.
  const pageToOpen = step?.page;
  useEffect(() => {
    if (pageToOpen && pageToOpen !== currentPage) navigate(pageToOpen);
    // Only when the step changes: after that the user may move around (tab clicks) without being pulled back.
  }, [stepId]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback((fromId: string, next: TutorialContext = context) => {
    const nextId = stepAfter(fromId, next);
    if (nextId) setCurrentId(nextId);
    else finish();
  }, [context, finish]);

  const start = useCallback(() => {
    setSkippedLogin(false);
    setCurrentId('welcome');
  }, []);

  const pressButton = useCallback(() => {
    if (!step) return;
    if (step.id === 'login') {
      setSkippedLogin(true);
      advance(step.id, { ...context, skippedLogin: true });
    } else {
      advance(step.id);
    }
  }, [step, advance, context]);

  const continueWithoutTarget = useCallback(() => {
    if (!step) return;
    if (step.opens) navigate(step.opens);
    advance(step.id);
  }, [step, navigate, advance]);

  return { step, start, skip: finish, pressButton, targetClicked: advance, continueWithoutTarget };
}
