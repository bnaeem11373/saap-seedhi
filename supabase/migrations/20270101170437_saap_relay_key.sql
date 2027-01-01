-- Lets only the call-relay function read the Cloudflare key, which is kept encrypted in the vault
-- under the name saap_relay_key as {"id": "...", "token": "..."}.
create function public.saap_relay_key() returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret::jsonb from vault.decrypted_secrets s where s.name = 'saap_relay_key'
$$;
revoke execute on function public.saap_relay_key() from public, anon, authenticated;
grant execute on function public.saap_relay_key() to service_role;
