-- Basecamp friends (web app). A profile is a short public summary; friends add each other with a code.
-- Profiles are read only through friends_view(), which returns a summary for accepted friends only.
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  summary jsonb not null default '{}'::jsonb check (octet_length(summary::text) < 4000),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.profiles to authenticated;
revoke all on public.profiles from anon;

create table if not exists public.friends (
  a uuid not null references auth.users (id) on delete cascade, -- who asked
  b uuid not null references auth.users (id) on delete cascade, -- who was asked
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
alter table public.friends enable row level security;
drop policy if exists "see own links" on public.friends;
drop policy if exists "accept asked" on public.friends;
drop policy if exists "remove own links" on public.friends;
create policy "see own links" on public.friends for select to authenticated using ((select auth.uid()) in (a, b));
create policy "accept asked" on public.friends for update to authenticated
  using (b = (select auth.uid())) with check (b = (select auth.uid()) and status = 'accepted');
create policy "remove own links" on public.friends for delete to authenticated using ((select auth.uid()) in (a, b));
grant select, update, delete on public.friends to authenticated;
revoke all on public.friends from anon;

-- ask someone by their code; asking back someone who already asked you accepts
create or replace function public.add_friend(friend_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); them uuid; nm text;
begin
  if me is null then raise exception 'not signed in'; end if;
  select user_id, name into them, nm from public.profiles where code = upper(trim(friend_code));
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  if exists (select 1 from public.friends where a = them and b = me) then
    update public.friends set status = 'accepted' where a = them and b = me;
    return 'accepted';
  end if;
  insert into public.friends (a, b) values (me, them) on conflict do nothing;
  return 'asked';
end $$;

-- your friends and requests, with a summary for accepted friends only
create or replace function public.friends_view() returns jsonb
language sql security definer stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.user_id, 'name', p.name, 'status', f.status,
    'dir', case when f.a = auth.uid() then 'out' else 'in' end,
    'summary', case when f.status = 'accepted' then p.summary else null end,
    'at', case when f.status = 'accepted' then p.updated_at else null end)), '[]'::jsonb)
  from public.friends f
  join public.profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end
  where auth.uid() in (f.a, f.b)
$$;
revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.friends_view() from public, anon;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.friends_view() to authenticated;
