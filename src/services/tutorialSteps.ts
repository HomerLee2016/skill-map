import type { PageId } from '../types';

/** What the tutorial needs to know to decide which steps apply right now. */
export interface TutorialContext {
  /** The cloud account exists in this build (login can be offered). */
  loginAvailable: boolean;
  signedIn: boolean;
  /** The user pressed "Skip login" during this run. */
  skippedLogin: boolean;
  /** The open workspace has no lessons, tests or roadmaps. */
  workspaceEmpty: boolean;
}

export interface TutorialStep {
  id: string;
  title: string;
  body: string;
  /** Extra line shown in a warning style (the "progress may be lost" notice). */
  warning?: string;
  /** Page to open when the step starts (the highlighted element lives there). */
  page?: PageId;
  /** CSS selector of the one clickable element, wide screens and phones; no selector = a centred card. */
  target?: { wide: string; phone: string };
  /** Page the highlighted tab opens; used to move on when the tab cannot be shown (narrow tablets). */
  opens?: PageId;
  /** Clicking the highlighted element moves to the next step (it still does what it normally does). */
  advanceOnClick?: boolean;
  /** The highlighted element is only shown, not clickable. */
  blockTarget?: boolean;
  /** Text of the extra button in the card; it moves on, except for `login` where it skips login. */
  button?: string;
  show: (context: TutorialContext) => boolean;
}

const always = () => true;
const nav = (name: string) => ({ wide: `[data-tour="nav-${name}"]`, phone: `[data-tour="tab-${name}"]` });

/** Every step in order; `visibleSteps` drops the ones that do not apply. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Skill Map',
    body: 'A one-minute tour. You will click the highlighted spot at each step, and nothing else is clickable until the tour ends. You can skip it at any time.',
    button: 'Start tour',
    show: always,
  },
  {
    id: 'login',
    title: 'Sign in to save your progress',
    body: 'Signing in keeps your progress, lessons and tests safe and shows them on all your devices.',
    page: 'me',
    target: { wide: '[data-tour="me-sign-in"]', phone: '[data-tour="me-sign-in"]' },
    advanceOnClick: true,
    button: 'Skip login',
    show: (context) => context.loginAvailable && !context.signedIn,
  },
  {
    id: 'login-warning',
    title: 'Without login, data stays in this browser',
    body: 'Your progress, lessons and tests are kept only in this browser\'s storage.',
    warning: 'They may be lost if you clear the browser cache or site data, or restart a browser that clears them.',
    page: 'me',
    button: 'I understand',
    show: (context) => context.loginAvailable && !context.signedIn && context.skippedLogin,
  },
  {
    id: 'demo',
    title: 'Try the demo workspace',
    body: 'Your workspace is empty. Tap Import copy to add the sample roadmaps, lessons and tests as your own copy. You can edit it freely.',
    page: 'sharing',
    target: { wide: '[data-tour="demo-action"]', phone: '[data-tour="demo-action"]' },
    advanceOnClick: true,
    show: (context) => context.workspaceEmpty,
  },
  {
    id: 'roadmap',
    title: 'Roadmap',
    body: 'Your skill tree: each node is a goal that links to lessons and tests. Tick nodes as you finish them.',
    target: nav('roadmap'),
    opens: 'roadmap',
    advanceOnClick: true,
    show: always,
  },
  {
    id: 'lessons',
    title: 'Lessons',
    body: 'Read your lessons here, organised in folders. Add your own with ＋ Add lesson.',
    target: { wide: '[data-tour="nav-lessons"]', phone: '[data-tour="tab-study"]' },
    opens: 'lessons',
    advanceOnClick: true,
    show: always,
  },
  {
    id: 'tests',
    title: 'Tests',
    body: 'Quizzes with instant feedback. Every answer is saved so wrong ones come back for review.',
    target: { wide: '[data-tour="nav-tests"]', phone: '[data-tour="study-tests"]' },
    opens: 'tests',
    advanceOnClick: true,
    show: always,
  },
  {
    id: 'revision',
    title: 'Revision',
    body: 'Spaced repetition: questions you answered come back at the right time so you remember them.',
    target: nav('revision'),
    opens: 'revision',
    advanceOnClick: true,
    show: always,
  },
  {
    id: 'sharing',
    title: 'Share',
    body: 'Browse workspaces other people shared, import the Demo, or share your own.',
    target: { wide: '[data-tour="nav-sharing"]', phone: '[data-tour="tab-sharing"]' },
    opens: 'sharing',
    advanceOnClick: true,
    show: always,
  },
  {
    id: 'me',
    title: 'Me',
    body: 'Your profile, sync and theme settings live here.',
    target: { wide: '[data-tour="nav-me"]', phone: '[data-tour="tab-me"]' },
    opens: 'me',
    advanceOnClick: true,
    show: (context) => context.loginAvailable,
  },
  {
    id: 'replay',
    title: 'Replay any time',
    body: 'You can run this tour again from the Me tab with Replay tutorial.',
    page: 'me',
    target: { wide: '[data-tour="replay-tutorial"]', phone: '[data-tour="replay-tutorial"]' },
    blockTarget: true,
    button: 'Done',
    show: always,
  },
];

export function visibleSteps(context: TutorialContext): TutorialStep[] {
  return TUTORIAL_STEPS.filter((step) => step.show(context));
}

/**
 * The step to show for a remembered step id. When that step no longer applies (for example login, once the user has signed in)
 * the next applicable one in the master order is used; null = the tour is over.
 */
export function resolveStep(currentId: string, context: TutorialContext): TutorialStep | null {
  const start = TUTORIAL_STEPS.findIndex((step) => step.id === currentId);
  if (start < 0) return visibleSteps(context)[0] ?? null;
  return TUTORIAL_STEPS.slice(start).find((step) => step.show(context)) ?? null;
}

/** The id of the step after `fromId` (null = the tour is over). */
export function stepAfter(fromId: string, context: TutorialContext): string | null {
  const index = TUTORIAL_STEPS.findIndex((step) => step.id === fromId);
  return TUTORIAL_STEPS.slice(index + 1).find((step) => step.show(context))?.id ?? null;
}
