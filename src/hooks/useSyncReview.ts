import { useCallback, useRef, useState } from 'react';
import {
  readRememberedBlocks,
  writeRememberedBlocks,
  type RevisionChangeKey,
  type RevisionChangeRow,
  type RevisionGuard,
} from '../services/revisionGuard';
import type { ReviewItem } from '../services/contentReview';

type RevisionAnswer = { blocked: Set<RevisionChangeKey>; remember: boolean };

/** A sync waiting for the user: lessons/tests on one side only, or a large revision change. */
export type PendingReview =
  | { type: 'content'; items: ReviewItem[]; answer: (keep: Set<string> | null) => void }
  | { type: 'revision'; rows: RevisionChangeRow[]; answer: (result: RevisionAnswer | null) => void; ignoreLocal: () => void };

/** Thrown out of a paused revision sync when the user chose "Ignore this device": the sync stops, then the reset runs. */
export class IgnoreLocalRequested extends Error {}
const IGNORE_LOCAL = Symbol('ignore-local');

/** The question a paused sync is waiting on (content review or large revision change), and how to ask and cancel it. */
export function useSyncReview() {
  const [review, setReview] = useState<PendingReview | null>(null);
  const reviewRef = useRef<PendingReview | null>(null);

  /** Shows a review dialog and waits for the answer; the sync stays paused until then. */
  const askReview = useCallback(<T,>(build: (answer: (value: T | null) => void) => PendingReview): Promise<T | null> =>
    new Promise((resolve) => {
      const next = build((value) => {
        reviewRef.current = null;
        setReview(null);
        resolve(value);
      });
      reviewRef.current = next;
      setReview(next);
    }), []);

  const askContentReview = useCallback(
    (items: ReviewItem[]) => askReview<Set<string>>((resolve) => ({ type: 'content', items, answer: resolve })),
    [askReview],
  );

  /** Pauses a sync that would add or delete many revision rows; "Ignore this device" abandons it by throwing. */
  const buildRevisionGuard = useCallback((userId: string, key: string): RevisionGuard => ({
    remembered: readRememberedBlocks(userId, key),
    ask: async (rows) => {
      const answer = await askReview<RevisionAnswer | typeof IGNORE_LOCAL>((resolve) => ({
        type: 'revision', rows, answer: resolve, ignoreLocal: () => resolve(IGNORE_LOCAL),
      }));
      if (answer === IGNORE_LOCAL) throw new IgnoreLocalRequested();
      if (answer?.remember) writeRememberedBlocks(userId, key, new Set([...readRememberedBlocks(userId, key), ...answer.blocked]));
      return answer;
    },
  }), [askReview]);

  /** A review for the workspace being left no longer applies; answering "cancel" lets its paused sync finish. */
  const cancelReview = useCallback(() => { reviewRef.current?.answer(null); }, []);

  return { review, askContentReview, buildRevisionGuard, cancelReview };
}
