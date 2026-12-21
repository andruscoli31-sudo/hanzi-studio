<!-- Protezione dei dati: formato dei backup, controlli, ripristino, copie di sicurezza, preferenze esportate e conservazione remota. -->

# Protezione dei dati

Senza cloud né sincronizzazione: un backup sostituisce l'archivio, non lo unisce a quello presente.

## Formato 2

Codice: `src/core/archiveBackup.ts`. Schema Dexie invariato (v12).

- `formatVersion: 2`, `schemaVersion`, `appVersion`, `exportedAt`.
- `counts`: righe per tabella. `checksum`: SHA-256 di tutto il resto, calcolato sul JSON con le chiavi in ordine (Postgres cambia l'ordine delle chiavi nelle colonne `jsonb`).
- `data`: le 15 tabelle del formato 1 più `aiItems` e `settings` (solo le preferenze, vedi sotto).
- L'intestazione non contiene più `deviceId`. Gli eventi conservano il proprio, perché fa parte della cronologia.
- Il checksum scopre un file danneggiato o modificato per errore. Non è una firma: chi modifica il file apposta può ricalcolarlo.

Il **formato 1** resta leggibile, senza conteggi né checksum: l'anteprima lo dice. Le tabelle che un file non contiene restano come sono sul dispositivo.

## Ripristino

1. Controllo: formato, versioni, tabelle, righe, doppioni, conteggi, checksum. Un errore ferma tutto prima di scrivere.
2. Anteprima per tabella: aggiunti, già presenti, mancanti nel backup (e quanti verranno tolti).
3. Conferma, copia di sicurezza, sostituzione in una sola transazione: o tutto o niente. Il repository ripete il controllo.

Regole:

- **Eventi**: si aggiungono quelli che mancano. Nessuno viene cancellato o riscritto.
- **Audio** senza file nel backup: restano quelli locali. Se non ci sono nemmeno qui, l'anteprima li conta e l'evento `restore` ne conserva i metadati.
- **Righe orfane** (per esempio un ripasso di un lemma che nel file non c'è): segnalate nell'anteprima e nell'evento `restore`, e ripristinate come sono.
- **Lemmi senza `hskState`** (backup vecchi): come prima di questa fase, dopo il ripristino la lista HSK assegna stato e livello, con un evento per lemma.

## Copie di sicurezza

Codice: `src/data/safetyCopies.ts`, database `hanzi-studio-copie`. Una copia completa, audio compresi, prima di ogni ripristino e di ogni import da Hanzi SRS. Se non si riesce a salvarla, l'operazione non parte. Nessuna eliminazione automatica. La copia unica delle versioni precedenti (`settings['backup.safetyCopy']`) compare nello stesso elenco.

## Classificazione delle impostazioni

Codice: `src/core/settingsClassification.ts`. Una chiave sconosciuta non esce mai; un test controlla che ogni chiave usata dal codice sia classificata.

- **Preferenze (nel backup)**: le nove chiavi `srs.*` e le voci `ui.settings.*` del registro, con il profilo.
- **Dispositivo (mai)**: `deviceId`, `firstUseAt`, `export.lastAt`, `backup.*`, `storage.*`, `reminder.dismissedAt`, `hsk.migration`, `hsk.autoAdd.last`, `drafts.sent`.
- **Da decidere (per ora non escono)**: `goals.writingPerDay`, `reader.mode`, `reader.knownThresholdDays`, `audio.rate`, `audio.maxTotalMB`, `hsk.autoAdd`, `hsk.autoAddThreshold`, `drafts.prompt`, `home.greeting`, `import.hanziSrs.settings`, `ui.settings.voice`, `ui.settings.theme`. Anche le preferenze in localStorage (tema, lingua, pinyin visibile, dimensione del testo) restano fuori.

## Conservazione remota

Codice: `src/core/backupRetention.ts`. Per ogni dispositivo restano gli ultimi 30 backup e l'ultimo di ognuno dei 30 giorni più recenti con un backup: al massimo 60 righe circa. Ogni dispositivo pulisce solo le proprie righe; quelle senza dispositivo non si toccano.

Serve la colonna `device_id`: `supabase/migrations/0003_backups_device.sql`, **da eseguire a mano**. Senza, i backup si caricano lo stesso ma nessuno viene tolto, quindi lo spazio cresce.
