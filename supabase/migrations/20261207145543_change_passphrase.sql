alter table public.users
  add column session_version integer not null default 0,
  add column passphrase_attempts integer not null default 0,
  add column passphrase_window_started_at timestamptz not null default now();

create function public.consume_passphrase_attempt(p_user_id uuid)
returns boolean
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.users
  set
    passphrase_attempts = case
      when passphrase_window_started_at <= now() - interval '15 minutes'
        then 1
      else least(passphrase_attempts + 1, 11)
    end,
    passphrase_window_started_at = case
      when passphrase_window_started_at <= now() - interval '15 minutes'
        then now()
      else passphrase_window_started_at
    end
  where id = p_user_id
  returning passphrase_attempts <= 10;
$$;

revoke all on function public.consume_passphrase_attempt(uuid)
  from public, anon, authenticated;

grant execute on function public.consume_passphrase_attempt(uuid)
  to service_role;
