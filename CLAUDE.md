<!-- Istruzioni per tutte le future sessioni di Claude Code su questo progetto. -->

# CLAUDE.md — istruzioni per Claude Code

## Il progetto in tre righe

Hanzi Studio è un'app (PWA, offline-first) per lo studio del cinese mandarino, rivolta a studenti adulti italofoni da A1 a C1, con caratteri semplificati.
È un sistema adattivo che misura la competenza reale per ogni lemma e abilità, non un insieme di flashcard.
Il riferimento del progetto è `docs/specifica.md`: non va reinterpretato né modificato; se una scelta lo contraddice, fermarsi e chiedere conferma.

## Principi non negoziabili (dalla specifica)

1. **Il lemma è l'unità centrale.** Un lemma ha una sola identità e stati separati per ogni competenza; le flashcard sono solo viste generate dalle schede.
2. **La padronanza si misura per competenza e per trasferimento**, mai per numero di ripassi completati.
3. **Nessuno stato SRS viene modificato da contenuti generati dall'AI** senza una prestazione osservabile dello studente.
4. **Ogni dato ha origine tracciabile:** nessuno stato è riscritto senza un evento immutabile che lo giustifichi.

## Stack scelto in fase 0

Vite + React + TypeScript, React Router, react-i18next (it predefinito, en), vite-plugin-pwa, lucide-react, Vitest, ESLint + Prettier, CSS semplice con variabili (niente Tailwind né librerie di componenti), font locali in `public/fonts`.

Aggiunte in fase 1: Dexie (IndexedDB), @supabase/supabase-js (backup e login), Playwright (test end-to-end).

**Non cambiarlo senza chiedere conferma.** Motivo: lo stack è stato scelto per restare leggero, offline-first, senza server e compatibile con Capacitor (app mobile in una fase successiva). Un cambio di libreria può rompere queste garanzie.

## Decisioni della fase 1 (da rispettare)

- **Storage locale**: IndexedDB con Dexie è la copia usata dall'interfaccia. Schema in `src/data/db.ts` (versione 1); ogni modifica allo schema è una nuova versione Dexie con migrazione testata (`src/data/migrations.ts`).
- **Repository unico**: tutto l'accesso ai dati passa da `ArchiveRepository` (`src/data/repository.ts`). Nessun componente React usa Dexie o Supabase direttamente (si usano `useData()` e `useRepoQuery()`). Un altro motore (per esempio SQLite nativo) sarà un'altra implementazione della stessa interfaccia.
- **Backup remoto**: Supabase, unidirezionale (dispositivo → server), una riga per backup nella tabella `backups` con il JSON completo; ritardo di 30 s, coda persistente offline, ultimi 30 backup. Nessuna sincronizzazione né risoluzione dei conflitti in questa fase. Chiavi solo da `import.meta.env.VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`; mai la chiave `service_role`. Senza variabili l'app funziona e mostra "Backup remoto non attivo".
- **Lemma con id stabile**: UUID generato alla creazione, mai cambiato; la parola cinese non è mai una chiave. Deduplica dell'import: per id, poi per caratteri + pinyin numerico.
- **Cancellazioni logiche**: un lemma eliminato è `archived: true` e resta nel log. L'eliminazione definitiva esiste solo in Impostazioni, con doppia conferma, e lascia comunque gli eventi.
- **Eventi immutabili**: ogni modifica dell'archivio scrive un evento in `events` (tipo, entità, payload, data, dispositivo), nella stessa transazione. Il ripristino aggiunge eventi, non ne cancella.
- **Categoria**: un solo campo `categoryId` sul lemma (niente tabella di collegamento); categorie con un solo livello padre-figlio.
- **Pinyin**: si salva in tre forme (diacritici, numerica con `v` per ü e `5` per il neutro, senza toni per la ricerca) con le funzioni pure di `src/core/pinyin.ts`.
- **Preferenze di visualizzazione** (tema, lingua, pinyin visibile, dimensione del testo) in localStorage per applicarle prima del disegno; le impostazioni dell'archivio (dispositivo, backup, promemoria) nella tabella `settings`.
- Non importare dati dal vecchio progetto Hanzi: la migrazione è pianificata per una fase successiva.

## Regole di lavoro

1. Leggere `docs/specifica.md` prima di lavorare. Se una scelta la contraddice, fermarsi e chiedere conferma.
2. Non lavorare direttamente su `main`: usare un ramo di lavoro. Il merge su `main` lo decide l'utente.
3. Commit piccoli e frequenti, messaggi in italiano nel formato `tipo: descrizione` (es. `feat: aggiunge shell di navigazione`, `chore: configura eslint`).
4. Nessuna dipendenza a pagamento né servizio esterno. Solo librerie open source con licenza permissiva (MIT, Apache 2.0, ISC, BSD) o OFL per i font.
5. Nessuna chiave API, nessun Supabase, nessuna chiamata a modelli di intelligenza artificiale finché la specifica non lo prevede (backend e AI non esistono in fase 0).
6. Ogni file nuovo inizia con un commento di una riga che dice a cosa serve (per i file JSON, che non ammettono commenti, vale una chiave `_commento` dove è possibile).
7. Le route devono funzionare anche da file statici; i font non si caricano da servizi esterni.
8. Testi dell'interfaccia sempre tradotti (`src/i18n/it.json` e `en.json` con le stesse chiavi).

## Comando da eseguire prima di ogni commit

```bash
npm run lint && npm run typecheck && npm run test
```

Prima di una consegna eseguire anche `npm run build`, `npm run format:check` e `npm run test:e2e`.
Nota: Vite 8 non avvia due server di sviluppo per lo stesso progetto; chiudere `npm run dev` prima di `npm run test:e2e`.
