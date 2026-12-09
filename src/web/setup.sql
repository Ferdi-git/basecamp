-- Basecamp web app: run once in Supabase (SQL Editor > New query > paste > Run).
-- 1. Documents: one row per document (progress, settings, roadmap, steps, showcase), private to each person.
create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, name)
);
alter table public.docs enable row level security;
drop policy if exists "own docs" on public.docs;
create policy "own docs" on public.docs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.docs to authenticated;
revoke all on public.docs from anon;

-- 2. Showcase uploads: public bucket (pictures are shown by their random link), each person writes in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('showcase', 'showcase', true, 33554432,
        array['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "showcase read own" on storage.objects;
drop policy if exists "showcase add own" on storage.objects;
drop policy if exists "showcase delete own" on storage.objects;
create policy "showcase read own" on storage.objects for select to authenticated
  using (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "showcase add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "showcase delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text);
