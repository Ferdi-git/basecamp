-- Basecamp: which 42 account belongs to whom. Closed to the app: only the "intra" edge function reads it. Safe to run again.
create table if not exists public.ft_logins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ft_id bigint not null,
  login text not null default ''
);
alter table public.ft_logins enable row level security;
revoke all on public.ft_logins from anon, authenticated;
grant select, insert, update, delete on public.ft_logins to service_role;
