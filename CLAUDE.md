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

**Non cambiarlo senza chiedere conferma.** Motivo: lo stack è stato scelto per restare leggero, offline-first, senza server e compatibile con Capacitor (app mobile in una fase successiva). Un cambio di libreria può rompere queste garanzie.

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

Prima di una consegna eseguire anche `npm run build` e `npm run format:check`.
