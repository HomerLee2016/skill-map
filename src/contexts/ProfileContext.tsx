import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthContext';
import { effectiveName, EMPTY_PROFILE, fetchProfile, saveProfile, type UserProfile } from '../services/userProfile';

interface ProfileContextValue {
  profile: UserProfile;
  /** Name shown to others: display name, else the Google name, else "Anonymous". */
  shownName: string;
  /** Saves the changes; throws with a plain message when the database refuses. */
  update: (changes: Partial<UserProfile>) => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue>({
  profile: EMPTY_PROFILE,
  shownName: effectiveName(EMPTY_PROFILE),
  update: async () => {},
});

/** Loads the signed-in user's display name and avatar once and shares them with the Me tab, bottom bar and sharing hub. */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string; profile: UserProfile } | null>(null);

  useEffect(() => {
    if (!supabase || !userId) return;
    let cancelled = false;
    fetchProfile(supabase, userId)
      .then((profile) => { if (!cancelled) setLoaded({ userId, profile }); })
      .catch((error: unknown) => console.error('Could not load the profile', error));
    return () => { cancelled = true; };
  }, [userId]);

  const profile = userId && loaded?.userId === userId ? loaded.profile : EMPTY_PROFILE;
  const googleName = (user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? null) as string | null;

  const update = useCallback(async (changes: Partial<UserProfile>) => {
    if (!supabase || !userId) return;
    const next = { ...profile, ...changes };
    await saveProfile(supabase, userId, next);
    setLoaded({ userId, profile: next });
  }, [profile, userId]);

  const value = useMemo(() => ({ profile, shownName: effectiveName(profile, googleName), update }), [profile, googleName, update]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  return useContext(ProfileContext);
}
