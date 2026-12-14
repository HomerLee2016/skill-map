import { useProfile } from '../contexts/ProfileContext';
import type { PageId } from '../types';
import { Avatar } from './Avatar';

interface MobileNavProps {
  currentPage: PageId;
  /** Where the Study tab goes: the last of Lessons or Tests that was open. */
  studyPage: 'lessons' | 'tests';
  onNavigate: (page: PageId) => void;
}

type TabId = 'roadmap' | 'study' | 'revision' | 'sharing' | 'me';

const ICONS: Record<Exclude<TabId, 'me'>, React.ReactNode> = {
  roadmap: <><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="12" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="M8.5 6h4a3 3 0 0 1 3 3v.5M8.5 18h4a3 3 0 0 0 3-3v-.5" /></>,
  study: <><path d="M3 9l9-5 9 5-9 5z" /><path d="M7 11.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5" /></>,
  revision: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M9 8h6" /></>,
  sharing: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
};

const LABELS: Record<TabId, string> = { roadmap: 'Roadmap', study: 'Study', revision: 'Revision', sharing: 'Share', me: 'Me' };
const ORDER: TabId[] = ['roadmap', 'study', 'revision', 'sharing', 'me'];

/** Which bottom tab a page belongs to. Lessons and Tests are Study; Admin is opened from Me. */
export function tabForPage(page: PageId): TabId {
  if (page === 'lessons' || page === 'tests') return 'study';
  if (page === 'admin') return 'me';
  return page;
}

/** Phone-only bar: five icons with a label underneath. Hidden above 768px (see mobileNav.css). */
export function MobileNav({ currentPage, studyPage, onNavigate }: MobileNavProps) {
  const { profile } = useProfile();
  const active = tabForPage(currentPage);
  const target = (tab: TabId): PageId => (tab === 'study' ? studyPage : tab);

  return (
    <nav className="mobile-nav" aria-label="Main">
      {ORDER.map((tab) => (
        <button
          key={tab}
          type="button"
          data-tour={`tab-${tab}`}
          className={active === tab ? 'mobile-nav-tab mobile-nav-tab--active' : 'mobile-nav-tab'}
          aria-current={active === tab ? 'page' : undefined}
          onClick={() => onNavigate(target(tab))}
        >
          <span className="mobile-nav-icon">
            {tab === 'me' ? (
              <Avatar avatar={profile.avatar} size={26} className={active === 'me' ? 'avatar--ring' : ''} />
            ) : (
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {ICONS[tab]}
              </svg>
            )}
          </span>
          <span className="mobile-nav-label">{LABELS[tab]}</span>
        </button>
      ))}
    </nav>
  );
}

/** Lessons | Tests switch shown above the Study pages on a phone. */
export function StudySwitch({ currentPage, onNavigate }: { currentPage: PageId; onNavigate: (page: PageId) => void }) {
  if (currentPage !== 'lessons' && currentPage !== 'tests') return null;
  return (
    <div className="study-switch" role="tablist" aria-label="Study">
      {(['lessons', 'tests'] as const).map((page) => (
        <button
          key={page}
          type="button"
          data-tour={`study-${page}`}
          role="tab"
          aria-selected={currentPage === page}
          className={currentPage === page ? 'study-switch-btn study-switch-btn--active' : 'study-switch-btn'}
          onClick={() => onNavigate(page)}
        >
          {page === 'lessons' ? 'Lessons' : 'Tests'}
        </button>
      ))}
    </div>
  );
}
