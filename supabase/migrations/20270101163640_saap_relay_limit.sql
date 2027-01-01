-- Counts the call relay passes handed out today, so nobody can run up the relay bill.
-- "caller" is a scrambled address that changes daily, or '*' for everyone together. Older days are deleted.
create table public.saap_relay_use (
  day date not null default current_date,
  caller text not null,
  asks integer not null default 1,
  primary key (day, caller)
);
alter table public.saap_relay_use enable row level security;
revoke all on public.saap_relay_use from anon, authenticated;

create function public.saap_relay_allow(who text) returns boolean
language plpgsql set search_path = '' as $$
declare
  mine integer;
  everyone integer;
begin
  delete from public.saap_relay_use u where u.day < current_date;
  insert into public.saap_relay_use as u (caller) values (who)
    on conflict on constraint saap_relay_use_pkey do update set asks = u.asks + 1 returning u.asks into mine;
  if mine > 100 then return false; end if;
  insert into public.saap_relay_use as u (caller) values ('*')
    on conflict on constraint saap_relay_use_pkey do update set asks = u.asks + 1 returning u.asks into everyone;
  return everyone <= 1000;
end $$;
revoke execute on function public.saap_relay_allow(text) from public, anon, authenticated;
grant execute on function public.saap_relay_allow(text) to service_role;
