-- Saap Seedhi accounts. The login (auth.users) is shared with Safarpolis, but a person only has a
-- Saap Seedhi account once they create a row here themselves. Nothing creates one automatically.
create table public.saap_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 16),
  seat text not null default 'gold' check (seat in ('gold', 'jade', 'coral', 'ivory', 'violet', 'amber')),
  theme text not null default 'night' check (char_length(theme) between 1 and 24),
  sound boolean not null default true,
  exact boolean not null default true,
  games integer not null default 0 check (games >= 0),
  wins integer not null default 0 check (wins >= 0 and wins <= games),
  created_at timestamptz not null default now()
);

alter table public.saap_profiles enable row level security;

revoke all on public.saap_profiles from anon, authenticated;
grant select, insert, update, delete on public.saap_profiles to authenticated;

create policy "saap: read own account" on public.saap_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saap: create own account" on public.saap_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saap: edit own account" on public.saap_profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "saap: delete own account" on public.saap_profiles
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Counts a finished game in one step, so two phones finishing together cannot overwrite each other.
create function public.saap_record_game(won boolean)
returns setof public.saap_profiles
language sql
security invoker
set search_path = ''
as $$
  update public.saap_profiles
  set games = games + 1, wins = wins + (case when won then 1 else 0 end)
  where user_id = (select auth.uid())
  returning *;
$$;

revoke execute on function public.saap_record_game(boolean) from public, anon;
grant execute on function public.saap_record_game(boolean) to authenticated;
