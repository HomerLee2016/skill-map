-- User profiles: one display name and avatar per user, shown everywhere (the Me tab, the Sharing hub).
--
-- NOT RUN AUTOMATICALLY. Paste into the Supabase SQL Editor and click Run. Re-running is safe.
--
-- Why a table: the Sharing hub used to store a name inside every published snapshot (owner_label), so a rename
-- never reached older posts. The hub now looks the name up here, so the latest name always shows.
-- Read: every signed-in user (names are shown to other people). Write: the owner only.
-- avatar is either 'emoji:<one emoji>' or a 'data:image/jpeg;base64,...' picture the app shrinks to 720x720 first.

create table if not exists public.user_profiles (
  user_id      uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text        check (display_name is null or char_length(display_name) between 1 and 100),
  avatar       text        check (avatar is null or char_length(avatar) <= 400000),
  updated_at   timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "user_profiles read" on public.user_profiles;
create policy "user_profiles read" on public.user_profiles
  for select to authenticated using (true);

drop policy if exists "user_profiles insert own" on public.user_profiles;
create policy "user_profiles insert own" on public.user_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "user_profiles update own" on public.user_profiles;
create policy "user_profiles update own" on public.user_profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "user_profiles delete own" on public.user_profiles;
create policy "user_profiles delete own" on public.user_profiles
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.user_profiles from anon;
grant select, insert, update, delete on public.user_profiles to authenticated;

create or replace function public.user_profiles_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists user_profiles_touch on public.user_profiles;
create trigger user_profiles_touch before update on public.user_profiles
  for each row execute function public.user_profiles_touch();

insert into public.migration_log (filename) values ('20261128000000_user_profiles.sql') on conflict do nothing;
