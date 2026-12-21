-- Backup per dispositivo: aggiunge a "backups" l'identificativo del dispositivo che ha caricato la riga.
-- NON ESEGUITA dall'app né durante lo sviluppo: la esegue il titolare dall'editor SQL di Supabase.
-- Serve la 0001 già eseguita. Non cancella nulla, non cambia i permessi né le regole di accesso
-- (la 0001 dà select, insert e delete sulla tabella intera, quindi anche sulla colonna nuova). Si può rieseguire.
--
-- Finché non è eseguita, l'app carica i backup senza dispositivo e non ne cancella nessuno.

alter table public.backups add column if not exists device_id text;

-- I backup già presenti (formato 1) hanno il dispositivo dentro il contenuto: si copia nella colonna.
update public.backups
  set device_id = payload->>'deviceId'
  where device_id is null and nullif(payload->>'deviceId', '') is not null;

create index if not exists backups_user_device_created_idx
  on public.backups (user_id, device_id, created_at desc);

-- Fa rileggere lo schema all'API REST, così la colonna è subito visibile.
notify pgrst, 'reload schema';
