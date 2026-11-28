import type { SupabaseClient } from '@supabase/supabase-js';

/** Ready-made avatars; a picture upload is the alternative. */
export const PRESET_AVATARS = ['🐼', '🦊', '🐙', '🦉', '🌱'] as const;

export interface UserProfile {
  displayName: string;
  /** 'emoji:🦊', a 'data:image/...' picture, or '' for none. */
  avatar: string;
}

export const EMPTY_PROFILE: UserProfile = { displayName: '', avatar: '' };
export const ANONYMOUS_NAME = 'Anonymous';

export type AvatarView = { kind: 'emoji'; emoji: string } | { kind: 'image'; src: string } | { kind: 'none' };

export function avatarFromEmoji(emoji: string): string {
  return `emoji:${emoji}`;
}

/** Splits the stored avatar string into something the screen can draw. Unknown values draw nothing. */
export function parseAvatar(avatar: string): AvatarView {
  if (avatar.startsWith('emoji:') && avatar.length > 6) return { kind: 'emoji', emoji: avatar.slice(6) };
  if (/^data:image\/(jpeg|png|webp);base64,/.test(avatar)) return { kind: 'image', src: avatar };
  return { kind: 'none' };
}

/** The name others see: your display name, else the Google name, else "Anonymous". The email is never used. */
export function effectiveName(profile: UserProfile, googleName?: string | null): string {
  return profile.displayName.trim().slice(0, 100) || googleName?.trim().slice(0, 100) || ANONYMOUS_NAME;
}

interface ProfileRow {
  display_name: string | null;
  avatar: string | null;
}

export async function fetchProfile(client: SupabaseClient, userId: string): Promise<UserProfile> {
  const { data, error } = await client.from('user_profiles').select('display_name,avatar').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as ProfileRow | null;
  return { displayName: row?.display_name ?? '', avatar: row?.avatar ?? '' };
}

export async function saveProfile(client: SupabaseClient, userId: string, profile: UserProfile): Promise<void> {
  const { error } = await client.from('user_profiles').upsert({
    user_id: userId,
    display_name: profile.displayName.trim().slice(0, 100) || null,
    avatar: profile.avatar || null,
  }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

/** Latest display names for the given owners. Owners without a profile are missing from the map. */
export async function fetchDisplayNames(client: SupabaseClient, userIds: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return names;
  const { data, error } = await client.from('user_profiles').select('user_id,display_name').in('user_id', unique);
  if (error) throw new Error(error.message);
  for (const row of (data ?? []) as { user_id: string; display_name: string | null }[]) {
    if (row.display_name?.trim()) names.set(row.user_id, row.display_name.trim());
  }
  return names;
}

/** Puts each owner's latest display name on their shared workspaces; others keep the name stored at publish time. */
export function applyDisplayNames<T extends { ownerId: string; ownerLabel: string }>(items: readonly T[], names: ReadonlyMap<string, string>): T[] {
  return items.map((item) => {
    const name = names.get(item.ownerId);
    return name ? { ...item, ownerLabel: name } : item;
  });
}
