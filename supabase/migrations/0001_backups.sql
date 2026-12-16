-- Tabella dei backup dell'archivio (una riga per backup, JSON completo), visibile solo al proprietario.
-- ATTENZIONE: il prompt della fase 1 rimanda all'SQL della "sezione B2", non presente nel testo ricevuto.
-- Questo file è stato scritto per corrispondere al codice dell'app: confrontarlo con la sezione B2 prima di eseguirlo.

create table if not exists public.backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  app_version text not null,
  schema_version integer not null,
  lemma_count integer not null default 0,
  payload jsonb not null
);

create index if not exists backups_user_created_idx
  on public.backups (user_id, created_at desc);

-- Se la tabella esisteva già (creata con un altro SQL), "create table if not exists" non la modifica:
-- le colonne usate dall'app vengono quindi aggiunte una per una, senza toccare i dati.
alter table public.backups add column if not exists user_id uuid not null default auth.uid() references auth.users (id) on delete cascade;
alter table public.backups add column if not exists created_at timestamptz not null default now();
alter table public.backups add column if not exists app_version text not null default '';
alter table public.backups add column if not exists schema_version integer not null default 1;
alter table public.backups add column if not exists lemma_count integer not null default 0;
alter table public.backups add column if not exists payload jsonb not null default '{}'::jsonb;

alter table public.backups enable row level security;

-- Permessi sulla tabella: senza questi l'app riceve "permission denied for table backups"
-- anche se le policy RLS sono corrette (le policy filtrano le righe, i grant danno l'accesso).
grant select, insert, delete on public.backups to authenticated;

-- Ogni utente vede, crea e cancella solo i propri backup. Nessuna modifica dei backup esistenti.
drop policy if exists "backups_select_own" on public.backups;
create policy "backups_select_own" on public.backups
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "backups_insert_own" on public.backups;
create policy "backups_insert_own" on public.backups
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "backups_delete_own" on public.backups;
create policy "backups_delete_own" on public.backups
  for delete to authenticated using (user_id = auth.uid());

-- Fa rileggere lo schema all'API REST, così le colonne appena aggiunte sono subito visibili.
notify pgrst, 'reload schema';
