-- Basecamp: cheers, wall reactions and public links (December 2026).
-- Paste once in Supabase > SQL Editor > Run. Safe to run again. Needs setup.sql and friends.sql first.
-- The three tables are closed to everyone: the app goes only through the functions below, which check who is asking.

create table if not exists public.cheers (
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  seen boolean not null default false,
  primary key (from_id, to_id) -- one row per pair: the last cheer
);
create table if not exists public.wall_reacts (
  owner uuid not null references auth.users (id) on delete cascade,
  pic text not null check (char_length(pic) <= 200),
  by_id uuid not null references auth.users (id) on delete cascade,
  sticker text not null check (sticker in ('flag', 'fire', 'heart', 'star', 'wow')),
  at timestamptz not null default now(),
  primary key (owner, pic, by_id) -- one sticker per friend and picture
);
create table if not exists public.public_links (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token text not null unique check (token ~ '^[A-Za-z0-9]{22}$'),
  show_name boolean not null default false,
  show_camps boolean not null default false
);
alter table public.cheers enable row level security;
alter table public.wall_reacts enable row level security;
alter table public.public_links enable row level security;
revoke all on public.cheers, public.wall_reacts, public.public_links from anon, authenticated;

-- are these two people friends? (only used inside the functions below)
create or replace function public.bc_friends(x uuid, y uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.friends f where f.status = 'accepted' and ((f.a = x and f.b = y) or (f.a = y and f.b = x)))
$$;
-- does this person share their wall with friends? (Settings, off by default)
create or replace function public.bc_shares_wall(x uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select coalesce((select d.data ->> 'wsh' = 'on' from public.docs d where d.user_id = x and d.name = 'settings'), false)
$$;

-- cheer a friend: at most once every 12 hours for the same friend
create or replace function public.send_cheer(friend uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null or friend is null or not public.bc_friends(me, friend) then return 'no'; end if;
  insert into public.cheers as c (from_id, to_id) values (me, friend)
  on conflict (from_id, to_id) do update set at = now(), seen = false where c.at < now() - interval '12 hours';
  get diagnostics n = row_count;
  return case when n > 0 then 'sent' else 'wait' end;
end $$;
-- the cheers you have not seen yet; each is given once
create or replace function public.take_cheers() returns jsonb
language sql security definer volatile set search_path = '' as $$
  with got as (update public.cheers set seen = true where to_id = auth.uid() and not seen returning from_id, at)
  select coalesce(jsonb_agg(jsonb_build_object('id', g.from_id, 'name', p.name, 'at', g.at) order by g.at), '[]'::jsonb)
  from got g join public.profiles p on p.user_id = g.from_id
  where public.bc_friends(auth.uid(), g.from_id)
$$;

-- a friend's wall, if they share it: their 60 newest pictures with the stickers on them
create or replace function public.friend_wall(friend uuid) returns jsonb
language sql security definer stable set search_path = '' as $$
  select case when auth.uid() is null or not public.bc_friends(auth.uid(), friend) or not public.bc_shares_wall(friend) then null else
    (select coalesce(jsonb_agg(w.o), '[]'::jsonb) from (
      select jsonb_build_object('id', i ->> 'id', 't', left(i ->> 't', 80), 'at', i -> 'at',
        'r', (select coalesce(jsonb_agg(jsonb_build_object('s', r.sticker, 'me', r.by_id = auth.uid())), '[]'::jsonb)
              from public.wall_reacts r where r.owner = friend and r.pic = i ->> 'id')) as o
      from public.docs d, jsonb_array_elements(case when jsonb_typeof(d.data -> 'items') = 'array' then d.data -> 'items' else '[]'::jsonb end) i
      where d.user_id = friend and d.name = 'wall' and i ->> 'id' like friend::text || '/%'
      order by case when jsonb_typeof(i -> 'at') = 'number' then (i ->> 'at')::numeric else 0 end desc limit 60) w) end
$$;
-- put a sticker on a friend's picture, change it, or take it off (null)
create or replace function public.react(friend uuid, picture text, mark text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or friend is null or not public.bc_friends(me, friend) or not public.bc_shares_wall(friend) then return false; end if;
  if mark is null then
    delete from public.wall_reacts where owner = friend and pic = picture and by_id = me;
    return true;
  end if;
  if not exists (select 1 from public.docs d where d.user_id = friend and d.name = 'wall' and d.data -> 'items' @> jsonb_build_array(jsonb_build_object('id', picture))) then return false; end if;
  insert into public.wall_reacts (owner, pic, by_id, sticker) values (friend, picture, me, mark)
  on conflict (owner, pic, by_id) do update set sticker = excluded.sticker, at = now();
  return true;
end $$;
-- the stickers your friends left on your own pictures
create or replace function public.my_reactions() returns jsonb
language sql security definer stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('pic', r.pic, 's', r.sticker, 'name', p.name)), '[]'::jsonb)
  from public.wall_reacts r join public.profiles p on p.user_id = r.by_id
  where r.owner = auth.uid() and public.bc_friends(auth.uid(), r.by_id)
$$;

-- your public link: on (with what it shows), or off, which kills the old link for good
create or replace function public.set_public_link(is_on boolean, with_name boolean, with_camps boolean, fresh text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return null; end if;
  if not is_on then delete from public.public_links where user_id = me; return null; end if;
  insert into public.public_links (user_id, token, show_name, show_camps) values (me, fresh, with_name, with_camps)
  on conflict (user_id) do update set show_name = excluded.show_name, show_camps = excluded.show_camps;
  return public.my_public_link();
end $$;
create or replace function public.my_public_link() returns jsonb
language sql security definer stable set search_path = '' as $$
  select jsonb_build_object('token', l.token, 'name', l.show_name, 'camps', l.show_camps) from public.public_links l where l.user_id = auth.uid()
$$;
-- what anyone with the link sees: heights and skills; the name and the camps only if chosen. Never an id or an email.
create or replace function public.public_climb(link text) returns jsonb
language sql security definer stable set search_path = '' as $$
  select jsonb_build_object('name', case when l.show_name then p.name else '' end,
    'alt', p.summary -> 'alt', 'sum', p.summary -> 'sum',
    'skills', (select coalesce(jsonb_agg(jsonb_build_object('n', k -> 'n', 'c', k -> 'c', 'p', k -> 'p', 'a', k -> 'a', 't', k -> 't')
        || case when l.show_camps and k ? 'cs' then jsonb_build_object('cs', k -> 'cs', 'cd', k -> 'cd', 'cl', k -> 'cl') else '{}'::jsonb end), '[]'::jsonb)
      from jsonb_array_elements(case when jsonb_typeof(p.summary -> 'skills') = 'array' then p.summary -> 'skills' else '[]'::jsonb end) k))
  from public.public_links l join public.profiles p on p.user_id = l.user_id where l.token = link
$$;

-- functions can be called by anyone unless told otherwise: close them all, then open what the app needs
revoke all on function public.bc_friends(uuid, uuid), public.bc_shares_wall(uuid), public.send_cheer(uuid), public.take_cheers(), public.friend_wall(uuid),
  public.react(uuid, text, text), public.my_reactions(), public.set_public_link(boolean, boolean, boolean, text), public.my_public_link(), public.public_climb(text)
  from public, anon, authenticated;
grant execute on function public.send_cheer(uuid), public.take_cheers(), public.friend_wall(uuid), public.react(uuid, text, text), public.my_reactions(),
  public.set_public_link(boolean, boolean, boolean, text), public.my_public_link() to authenticated;
grant execute on function public.public_climb(text) to anon, authenticated;
