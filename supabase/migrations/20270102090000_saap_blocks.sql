-- Blocking a player. Reached only through the functions below. Reports go to report_player, which all three
-- apps share (server/supabase/migrations/0006_safety.sql in the wayfarer repository).
create table public.saap_blocks (
  blocker uuid not null references public.saap_profiles (id) on delete cascade,
  blocked uuid not null references public.saap_profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index saap_blocks_blocked on public.saap_blocks (blocked);
alter table public.saap_blocks enable row level security;
revoke all on public.saap_blocks from public, anon, authenticated;

-- Blocking also ends the friendship, or a request either way.
create function public.saap_block(friend_handle text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select id from public.saap_profiles where user_id = auth.uid());
  them uuid := (select id from public.saap_profiles where handle = friend_handle);
begin
  if me is null or them is null or me = them then return; end if;
  insert into public.saap_blocks (blocker, blocked) values (me, them) on conflict do nothing;
  delete from public.saap_friends where (asker = me and asked = them) or (asker = them and asked = me);
end $$;

create function public.saap_unblock(friend_handle text) returns void
language sql security definer set search_path = '' as $$
  delete from public.saap_blocks b using public.saap_profiles me, public.saap_profiles p
  where me.user_id = auth.uid() and b.blocker = me.id and p.handle = friend_handle and b.blocked = p.id;
$$;

create function public.saap_blocked() returns table (handle text, name text)
language sql stable security definer set search_path = '' as $$
  select p.handle, p.name from public.saap_profiles me
  join public.saap_blocks b on b.blocker = me.id join public.saap_profiles p on p.id = b.blocked
  where me.user_id = auth.uid() order by b.created_at;
$$;

-- Someone who blocked you looks the same as someone who isn't there.
create function public.saap_refuse_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.saap_blocks where blocker = new.asker and blocked = new.asked) then
    raise exception 'You blocked this player. Unblock them first.';
  end if;
  if exists (select 1 from public.saap_blocks where blocker = new.asked and blocked = new.asker) then
    raise exception 'Nobody has that username.';
  end if;
  return new;
end $$;
create trigger saap_refuse_blocked before insert or update on public.saap_friends
  for each row execute function public.saap_refuse_blocked();

revoke execute on function public.saap_block(text), public.saap_unblock(text), public.saap_blocked(), public.saap_refuse_blocked()
  from public, anon, authenticated;
grant execute on function public.saap_block(text), public.saap_unblock(text), public.saap_blocked() to authenticated;
