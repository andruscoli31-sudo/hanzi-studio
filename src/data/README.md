<!-- Spiegazione della cartella data: livello di accesso ai dati locali e al backup remoto. -->

# Accesso ai dati

- `repository.ts` — interfaccia unica `ArchiveRepository`. I componenti React usano solo questa.
- `dexieRepository.ts` — implementazione su IndexedDB con Dexie (copia locale, fonte usata dall'interfaccia).
- `db.ts` — tabelle e indici, schema versione 3 (1 = fase 1, 2 = vuota, 3 = ripasso SRS: `srsStates`, `reviews`, `sessions`). `migrations.ts` — dove aggiungere le versioni future (contiene una migrazione d'esempio verso la 4, testata, non applicata).
- `backup/` — backup remoto unidirezionale su Supabase (`supabaseRemote.ts`) e pianificazione con coda offline (`scheduler.ts`).
- `safetyCopies.ts` — copie di sicurezza ripristinabili, in un database IndexedDB separato (`hanzi-studio-copie`). `preMigrationBackup.ts` — copia automatica prima di una migrazione dello schema.
- `storage.ts` — memoria persistente del browser. `diagnostica.ts` — test di scrittura in IndexedDB.

Per cambiare motore locale (per esempio SQLite nativo su Android) basta una nuova implementazione di `ArchiveRepository`.
