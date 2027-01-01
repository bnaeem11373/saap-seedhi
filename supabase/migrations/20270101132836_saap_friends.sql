-- 1. Saap Seedhi accounts outlive the shared login.
-- Deleting a Safarpolis account deletes the login (auth.users) both games use. The account row now has its
-- own id and remembers which Google account it belongs to, so it stays, and the same person gets it back
-- the next time they sign in here with Google.
alter table public.saap_profiles
  add column id uuid not null default gen_random_uuid(),
  add column google_id text,
  add column handle text check (handle ~ '^[a-z0-9._]{3,16}$');

update public.saap_profiles p
set google_id = (select i.provider_id from auth.identities i where i.user_id = p.user_id and i.provider = 'google' limit 1);

alter table public.saap_profiles
  alter column google_id set not null,
  drop constraint saap_profiles_pkey,
  drop constraint saap_profiles_user_id_fkey,
  add primary key (id),
  alter column user_id drop not null,
  add constraint saap_profiles_user_id_key unique (user_id),
  add constraint saap_profiles_google_id_key unique (google_id),
  add constraint saap_profiles_handle_key unique (handle),
  add constraint saap_profiles_user_id_fkey foreign key (user_id) references auth.users (id) on delete set null;

-- Players can set only these columns themselves. The Google id comes from the login server, and games and
-- wins only from saap_record_game.
revoke insert, update on public.saap_profiles from authenticated;
grant insert (user_id, name, seat, theme, sound, exact, handle) on public.saap_profiles to authenticated;
grant update (name, seat, theme, sound, exact, handle) on public.saap_profiles to authenticated;

create function public.saap_set_google_id() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.google_id := (select i.provider_id from auth.identities i
    where i.user_id = new.user_id and i.provider = 'google' limit 1);
  if new.google_id is null then raise exception 'Sign in with Google first.'; end if;
  return new;
end $$;
revoke execute on function public.saap_set_google_id() from public, anon, authenticated;

create trigger saap_set_google_id before insert on public.saap_profiles
  for each row execute function public.saap_set_google_id();

-- Gives the caller the account that lost its login, if their Google account owns one.
create function public.saap_reclaim() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or exists (select 1 from public.saap_profiles where user_id = auth.uid()) then
    return false;
  end if;
  update public.saap_profiles p set user_id = auth.uid()
  from auth.identities i
  where p.user_id is null and i.user_id = auth.uid() and i.provider = 'google' and i.provider_id = p.google_id;
  return found;
end $$;

create or replace function public.saap_record_game(won boolean) returns setof public.saap_profiles
language sql security definer set search_path = '' as $$
  update public.saap_profiles
  set games = games + 1, wins = wins + (case when won then 1 else 0 end)
  where user_id = (select auth.uid())
  returning *;
$$;

-- 2. Friends. Separate from Safarpolis friends. The table is reachable only through the functions below.
create table public.saap_friends (
  asker uuid not null references public.saap_profiles (id) on delete cascade,
  asked uuid not null references public.saap_profiles (id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (asker, asked),
  check (asker <> asked)
);
create unique index saap_friends_pair on public.saap_friends (least(asker, asked), greatest(asker, asked));
create index saap_friends_asked on public.saap_friends (asked);
alter table public.saap_friends enable row level security;
revoke all on public.saap_friends from anon, authenticated;

-- Friends, requests to answer ("asked_me") and requests sent ("waiting"). Scores only for friends.
create function public.saap_friend_list()
returns table (handle text, name text, seat text, games integer, wins integer, state text)
language sql stable security definer set search_path = '' as $$
  select p.handle, p.name, p.seat,
    case when f.accepted then p.games end, case when f.accepted then p.wins end,
    case when f.accepted then 'friend' when f.asked = me.id then 'asked_me' else 'waiting' end
  from public.saap_profiles me
  join public.saap_friends f on me.id in (f.asker, f.asked)
  join public.saap_profiles p on p.id = case when f.asker = me.id then f.asked else f.asker end
  where me.user_id = (select auth.uid())
  order by f.created_at;
$$;

-- Sends a request, or accepts one when that player already asked. Returns 'friend' or 'waiting'.
create function public.saap_add_friend(friend_handle text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me public.saap_profiles;
  other uuid;
  link public.saap_friends;
begin
  select * into me from public.saap_profiles where user_id = auth.uid();
  if me.id is null then raise exception 'Sign in first.'; end if;
  if me.handle is null then raise exception 'Pick your own username first.'; end if;
  select id into other from public.saap_profiles where handle = lower(ltrim(btrim(friend_handle), '@'));
  if other is null then raise exception 'Nobody has that username.'; end if;
  if other = me.id then raise exception 'That’s your own username.'; end if;
  if (select count(*) from public.saap_friends where asker = me.id and not accepted) >= 50 then
    raise exception 'You have too many requests waiting. Cancel a few first.';
  end if;
  insert into public.saap_friends (asker, asked) values (me.id, other) on conflict do nothing;
  if found then return 'waiting'; end if;
  update public.saap_friends set accepted = true where asker = other and asked = me.id;
  select * into link from public.saap_friends
    where (asker = me.id and asked = other) or (asker = other and asked = me.id);
  return case when link.accepted then 'friend' else 'waiting' end;
end $$;

-- Removes a friend, turns down a request, or cancels one that was sent.
create function public.saap_remove_friend(friend_handle text) returns void
language sql security definer set search_path = '' as $$
  delete from public.saap_friends f
  using public.saap_profiles me, public.saap_profiles p
  where me.user_id = (select auth.uid()) and p.handle = friend_handle
    and ((f.asker = me.id and f.asked = p.id) or (f.asker = p.id and f.asked = me.id));
$$;

revoke execute on function public.saap_reclaim(), public.saap_friend_list(),
  public.saap_add_friend(text), public.saap_remove_friend(text), public.saap_record_game(boolean) from public, anon;
grant execute on function public.saap_reclaim(), public.saap_friend_list(),
  public.saap_add_friend(text), public.saap_remove_friend(text), public.saap_record_game(boolean) to authenticated;
