-- Head to head between friends. Every signed-in phone in an online game reports itself: once when the game
-- starts, so someone who leaves early still counts, and once with its own result. Two people met when both
-- have a row for the same game. The game's number is made up by the host and only the players get it.
create table public.saap_plays (
  game uuid not null,
  player uuid not null references public.saap_profiles (id) on delete cascade,
  won boolean,
  created_at timestamptz not null default now(),
  primary key (game, player)
);
create index saap_plays_player on public.saap_plays (player);
create unique index saap_plays_one_winner on public.saap_plays (game) where won;
-- Reachable only through the functions below.
alter table public.saap_plays enable row level security;
revoke all on public.saap_plays from anon, authenticated;

create function public.saap_play(game_id uuid, did_win boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid;
begin
  select id into me from public.saap_profiles where user_id = (select auth.uid());
  if me is null or game_id is null then return; end if;
  if did_win is null then
    -- Games nobody finished say nothing about anyone.
    delete from public.saap_plays p
    where p.player = me and p.won is null and p.created_at < now() - interval '2 days'
      and not exists (select 1 from public.saap_plays o where o.game = p.game and o.won is not null);
  end if;
  if (select count(*) from public.saap_plays where game = game_id and player <> me) >= 6 then return; end if;
  insert into public.saap_plays as p (game, player, won) values (game_id, me, did_win)
  on conflict (game, player) do update set won = excluded.won where p.won is null and excluded.won is not null;
exception when unique_violation then
  -- Someone already won this game.
  return;
end $$;

drop function public.saap_friend_list();
create function public.saap_friend_list()
returns table (handle text, name text, seat text, games integer, wins integer, state text,
  together integer, my_wins integer, their_wins integer)
language sql stable security definer set search_path = '' as $$
  select p.handle, p.name, p.seat,
    case when f.accepted then p.games end, case when f.accepted then p.wins end,
    case when f.accepted then 'friend' when f.asked = me.id then 'asked_me' else 'waiting' end,
    h.together, h.my_wins, h.their_wins
  from public.saap_profiles me
  join public.saap_friends f on me.id in (f.asker, f.asked)
  join public.saap_profiles p on p.id = case when f.asker = me.id then f.asked else f.asker end
  left join lateral (
    select count(*)::integer as together,
      (count(*) filter (where mine.won))::integer as my_wins,
      (count(*) filter (where theirs.won))::integer as their_wins
    from public.saap_plays mine
    join public.saap_plays theirs on theirs.game = mine.game and theirs.player = p.id
    where mine.player = me.id and (mine.won is not null or theirs.won is not null)
  ) h on f.accepted
  where me.user_id = (select auth.uid())
  order by f.created_at;
$$;

revoke execute on function public.saap_play(uuid, boolean), public.saap_friend_list() from public, anon;
grant execute on function public.saap_play(uuid, boolean), public.saap_friend_list() to authenticated;
