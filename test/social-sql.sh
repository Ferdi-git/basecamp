#!/usr/bin/env bash
# Runs setup, friends, security and social.sql on a throwaway local Postgres and checks who can do what. Needs Postgres installed.
set -euo pipefail
cd "$(dirname "$0")/../src/web"
BIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
D=$(mktemp -d /tmp/bc-pg-XXXXXX); chmod 777 "$D"
as() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$1"; else bash -c "$1"; fi; }
as "$BIN/initdb -D $D/db -A trust -U postgres >/dev/null && $BIN/pg_ctl -D $D/db -o '-k $D -c listen_addresses=' -l $D/log -w start >/dev/null"
trap 'as "$BIN/pg_ctl -D $D/db -m immediate stop >/dev/null"' EXIT
q() { psql -h "$D" -U postgres -v ON_ERROR_STOP=1 -v VERBOSITY=terse -qAt "$@"; }
q <<'S'
create role anon; create role authenticated; create schema auth; create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
S
for f in setup friends security social social; do q -f $f.sql 2>/dev/null; done
A=00000000-0000-0000-0000-00000000000a B=00000000-0000-0000-0000-00000000000b C=00000000-0000-0000-0000-00000000000c T=AAAAAAAAAAAAAAAAAAAAAA
q <<S
insert into auth.users values ('$A'), ('$B'), ('$C');
insert into profiles (user_id, name, code, summary) values ('$A', 'Ana', 'AAAAAA', '{"alt":5,"sum":10,"last":123,"skills":[{"n":"42","p":50,"cs":[["Secret camp",1]]}]}'), ('$B', 'Ben', 'BBBBBB', '{}'), ('$C', 'Cid', 'CCCCCC', '{}');
insert into friends values ('$A', '$B', 'accepted'), ('$C', '$A', 'pending');
insert into docs (user_id, name, data) values ('$A', 'wall', '{"items":[{"id":"$A/x.webp","t":"Hi","at":1},{"id":"$B/other.webp","at":2}]}'), ('$A', 'settings', '{}');
S
bad=0
t() { local got; got=$(q -c "set role $1; set t.uid='$2'; $3" 2>&1 | tail -1) || true; if [[ "$got" == $4 ]]; then echo "ok   $5"; else echo "FAIL $5: $got"; bad=1; fi; }
t authenticated $B "select send_cheer('$A')" sent "a friend can cheer"
t authenticated $B "select send_cheer('$A')" wait "but not twice in a row"
t authenticated $C "select send_cheer('$A')" no "a pending request cannot"
t authenticated $A "select take_cheers()" '*"Ben"*' "the cheer arrives with the name"
t authenticated $A "select take_cheers()" '\[\]' "and only once"
t authenticated $B "select friend_wall('$A') is null" t "the wall is private by default"
t authenticated $B "select react('$A', '$A/x.webp', 'fire')" f "no sticker on a private wall"
q -c "update docs set data='{\"wsh\":\"on\"}' where user_id='$A' and name='settings'"
t authenticated $B "select friend_wall('$A')->0->>'t' || jsonb_array_length(friend_wall('$A'))" Hi1 "shared: friends see its own pictures only"
t authenticated $C "select friend_wall('$A') is null" t "a non-friend still sees nothing"
t authenticated $C "select react('$A', '$A/x.webp', 'fire')" f "and cannot react"
t authenticated $B "select react('$A', '$A/x.webp', 'fire')" t "a friend can react"
t authenticated $B "select react('$A', 'nothing', 'fire')" f "only on a picture that exists"
t authenticated $B "select react('$A', '$A/x.webp', 'rude words')" '*wall_reacts_sticker_check*' "only the five stickers"
t authenticated $A "select my_reactions()" '*"fire"*' "the owner sees it"
t anon '' "select public_climb('$T') is null" t "no public link by default"
t authenticated $A "select set_public_link(true, false, false, '$T')->>'token'" $T "turning it on"
t anon '' "select public_climb('$T')->>'alt'" 5 "anyone with the link sees the height"
t anon '' "select public_climb('$T')::text !~ 'Ana|Secret|$A|123'" t "not the name, camps, id or last climb"
t authenticated $A "select set_public_link(true, true, true, 'BBBBBBBBBBBBBBBBBBBBBB')->>'token'" $T "changing what it shows keeps the link"
t anon '' "select public_climb('$T')::text ~ 'Ana.*Secret|Secret.*Ana'" t "now with the name and camps"
t authenticated $A "select set_public_link(false, false, false, '$T') is null" t "turning it off"
t anon '' "select public_climb('$T') is null" t "kills the link"
for x in cheers wall_reacts public_links; do t authenticated $B "select count(*) from $x" '*permission denied*' "table $x is closed"; done
t anon '' "select friend_wall('$A')" '*permission denied*' "signed out: no walls"
t authenticated $B "select bc_friends('$A', '$C')" '*permission denied*' "nobody can ask who is friends with whom"
exit $bad
