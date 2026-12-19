-- Eventi di sincronizzazione (dispositivo primario, sola aggiunta): un evento per riga, mai modificato né cancellato dal client.
-- Il numero `seq` dà l'ordine; `event_id` è unico per utente, così il reinvio non crea duplicati.

create table if not exists public.sync_events (
  seq bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id text not null,
  device_id text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  constraint sync_events_user_event_unique unique (user_id, event_id)
);

create index if not exists sync_events_user_seq_idx on public.sync_events (user_id, seq);

alter table public.sync_events enable row level security;

-- Solo lettura e inserimento: nessun update, nessun delete dal client.
grant select, insert on public.sync_events to authenticated;

drop policy if exists "sync_events_select_own" on public.sync_events;
create policy "sync_events_select_own" on public.sync_events
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "sync_events_insert_own" on public.sync_events;
create policy "sync_events_insert_own" on public.sync_events
  for insert to authenticated with check (user_id = auth.uid());

notify pgrst, 'reload schema';
