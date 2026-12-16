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

alter table public.backups enable row level security;

-- Ogni utente vede, crea e cancella solo i propri backup. Nessuna modifica dei backup esistenti.
create policy "backups_select_own" on public.backups
  for select to authenticated using (user_id = auth.uid());

create policy "backups_insert_own" on public.backups
  for insert to authenticated with check (user_id = auth.uid());

create policy "backups_delete_own" on public.backups
  for delete to authenticated using (user_id = auth.uid());
