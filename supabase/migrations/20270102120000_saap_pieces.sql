-- Six more colors, and the piece a player picked: one of the figures in src/game/pieces.ts, or that figure with a
-- metal rim, such as "camel.gold". A rim can only be saved with the wins it takes.
alter table public.saap_profiles drop constraint saap_profiles_seat_check;
alter table public.saap_profiles add constraint saap_profiles_seat_check check (seat in (
  'gold', 'jade', 'coral', 'ivory', 'violet', 'amber', 'pink', 'teal', 'brown', 'sky', 'lime', 'grey'));

alter table public.saap_profiles
  add column piece text not null default 'letter'
    constraint saap_profiles_piece_check check (piece ~ '^[a-z]{2,12}(\.(silver|gold|diamond))?$'),
  add constraint saap_profiles_rim_check check (
    case split_part(piece, '.', 2) when 'silver' then wins >= 5 when 'gold' then wins >= 15 when 'diamond' then wins >= 30 else true end);

grant insert (piece), update (piece) on public.saap_profiles to authenticated;

-- Friends see each other's piece.
drop function public.saap_friend_list();
create function public.saap_friend_list()
returns table (handle text, name text, seat text, piece text, games integer, wins integer, state text,
  together integer, my_wins integer, their_wins integer)
language sql stable security definer set search_path = '' as $$
  select p.handle, p.name, p.seat, case when f.accepted then p.piece else split_part(p.piece, '.', 1) end,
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
revoke execute on function public.saap_friend_list() from public, anon;
grant execute on function public.saap_friend_list() to authenticated;
