-- Basecamp: security fixes (December 2026). Paste once in Supabase > SQL Editor > Run. Safe to run again.

-- 1. A friend request can only be accepted, never redirected: before this, the person asked could also change
--    who the request came from (column "a") and so become friends with anyone whose id they knew.
revoke update on public.friends from authenticated;
grant update (status) on public.friends to authenticated;

-- 2. TRUNCATE (empty a whole table) skips the row rules; the app never needs it.
revoke truncate on public.docs, public.friends, public.profiles from authenticated, anon;

-- 3. One saved document stays under 1 MB (today the biggest is about 18 KB), so no one can fill the free database.
alter table public.docs drop constraint if exists docs_data_size;
alter table public.docs add constraint docs_data_size check (octet_length(data::text) < 1000000) not valid;
