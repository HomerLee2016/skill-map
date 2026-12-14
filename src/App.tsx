import { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { FolderReconnectBanner } from './components/FolderReconnectBanner';
import Roadmap from './Roadmap';
import Lessons from './Lessons';
import Tests from './Tests';
import Revision from './Revision';
import Sharing from './Sharing';
import Admin from './Admin';
import Me from './Me';
import { MobileNav, StudySwitch } from './components/MobileNav';
import { SyncDialogs } from './components/SyncDialogs';
import { CloudSyncProvider } from './contexts/CloudSyncContext';
import { ProfileProvider } from './contexts/ProfileContext';
import { isDarkTheme, readThemePreference, writeThemePreference, type ThemePreference } from './utils/themePreference';
import { useIsAdmin } from './hooks/useIsAdmin';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { useWorkspace, WorkspaceProvider } from './contexts/WorkspaceContext';
import type { PageId } from './types';
import { NavigationContext } from './contexts/NavigationContext';
import { useTutorial } from './hooks/useTutorial';
import { TutorialOverlay } from './components/tutorial/TutorialOverlay';
import { shouldPromptBeforeNavigation } from './utils/unsavedChanges';

function AppContent() {
  const { workspaceVersion } = useWorkspace();
  const { user } = useAuth();
  const isAdmin = useIsAdmin(user?.id ?? null);
  const [page, setPage] = useState<PageId>('roadmap');
  const [hasUnsavedRoadmapChanges, setHasUnsavedRoadmapChanges] = useState(false);
  const [themePreference, setThemePreference] = useState<ThemePreference>(readThemePreference);
  const [deviceIsDark, setDeviceIsDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  const darkMode = isDarkTheme(themePreference, deviceIsDark);
  // The phone's Study tab reopens whichever of Lessons or Tests was used last.
  const [studyPage, setStudyPage] = useState<'lessons' | 'tests'>('lessons');
  const changeTheme = (preference: ThemePreference) => {
    writeThemePreference(preference);
    setThemePreference(preference);
  };
  // The desktop toggle is a shortcut for choosing Light or Dark.
  const setDarkMode = (value: boolean) => changeTheme(value ? 'dark' : 'light');

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!query) return;
    const onChange = (event: MediaQueryListEvent) => setDeviceIsDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  const [selectedLessonId, setSelectedLessonId] = useState<string | undefined>();
  const [selectedTestId, setSelectedTestId] = useState<string | undefined>();

  useEffect(() => {
    setSelectedLessonId(undefined);
    setSelectedTestId(undefined);
  }, [workspaceVersion]);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;

    root.classList.toggle('app-shell-dark', darkMode);
    root.classList.toggle('app-shell-light', !darkMode);
    body.classList.toggle('app-shell-dark', darkMode);
    body.classList.toggle('app-shell-light', !darkMode);
    root.style.colorScheme = darkMode ? 'dark' : 'light';

    return () => {
      root.classList.remove('app-shell-dark', 'app-shell-light');
      body.classList.remove('app-shell-dark', 'app-shell-light');
      root.style.colorScheme = '';
    };
  }, [darkMode]);

  const handleNavigate = (nextPage: PageId) => {
    if (shouldPromptBeforeNavigation(hasUnsavedRoadmapChanges, page, nextPage)) {
      const confirmLeave = window.confirm('You have unsaved roadmap changes. Do you want to leave without saving?');
      if (!confirmLeave) return;
    }

    if (nextPage === 'lessons' || nextPage === 'tests') setStudyPage(nextPage);
    setPage(nextPage);
  };

  const goToLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    handleNavigate('lessons');
  };

  const goToTest = (testId: string) => {
    setSelectedTestId(testId);
    handleNavigate('tests');
  };

  const tutorial = useTutorial(page, handleNavigate);

  return (
    <NavigationContext.Provider value={handleNavigate}>
      <div className={darkMode ? 'app-layout app-shell-dark' : 'app-layout app-shell-light'}>
        <TopBar
          currentPage={page}
          onNavigate={handleNavigate}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          isAdmin={isAdmin}
        />
        <FolderReconnectBanner />
        <StudySwitch currentPage={page} onNavigate={handleNavigate} />
        <main className="app-main">
          <div
            className={page === 'roadmap' ? 'page-panel page-panel--active' : 'page-panel'}
            aria-hidden={page !== 'roadmap'}
          >
            <Roadmap
              darkMode={darkMode}
              onGoToLesson={goToLesson}
              onGoToTest={goToTest}
              onUnsavedChangesChange={setHasUnsavedRoadmapChanges}
            />
          </div>
          <div
            className={page === 'lessons' ? 'page-panel page-panel--active' : 'page-panel'}
            aria-hidden={page !== 'lessons'}
          >
            <Lessons
              selectedLessonId={selectedLessonId}
              onSelectedLessonIdChange={setSelectedLessonId}
            />
          </div>
          <div
            className={page === 'tests' ? 'page-panel page-panel--active' : 'page-panel'}
            aria-hidden={page !== 'tests'}
          >
            <Tests selectedTestId={selectedTestId} onSelectedTestIdChange={setSelectedTestId} />
          </div>
          <div
            className={page === 'revision' ? 'page-panel page-panel--active' : 'page-panel'}
            aria-hidden={page !== 'revision'}
          >
            <Revision />
          </div>
          <div
            className={page === 'sharing' ? 'page-panel page-panel--active' : 'page-panel'}
            aria-hidden={page !== 'sharing'}
          >
            <Sharing active={page === 'sharing'} />
          </div>
          <div
            className={page === 'me' ? 'page-panel page-panel--active' : 'page-panel'}
            aria-hidden={page !== 'me'}
          >
            <Me
              isAdmin={isAdmin}
              themePreference={themePreference}
              onThemePreferenceChange={changeTheme}
              onNavigate={handleNavigate}
              onReplayTutorial={tutorial.start}
            />
          </div>
          {isAdmin ? (
            <div
              className={page === 'admin' ? 'page-panel page-panel--active' : 'page-panel'}
              aria-hidden={page !== 'admin'}
            >
              <Admin active={page === 'admin'} />
            </div>
          ) : null}
        </main>
        <MobileNav currentPage={page} studyPage={studyPage} onNavigate={handleNavigate} />
        <SyncDialogs />
        {tutorial.step ? (
          <TutorialOverlay
            step={tutorial.step}
            skip={tutorial.skip}
            pressButton={tutorial.pressButton}
            targetClicked={tutorial.targetClicked}
            continueWithoutTarget={tutorial.continueWithoutTarget}
          />
        ) : null}
      </div>
    </NavigationContext.Provider>
  );
}

function App() {
  return (
    <AuthProvider>
    <WorkspaceProvider>
      <CloudSyncProvider>
        <ProfileProvider>
          <AppContent />
        </ProfileProvider>
      </CloudSyncProvider>
    </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
