# Relazioni salvate (rete, passo 2)

## Decisioni

- **Fonte dei dati:** dataset aperto con attribuzione (scelta del titolare). Licenze accettate: CC0, MIT, CC BY. CC BY-SA solo se indispensabile e annotata qui; CC BY-NC esclusa (pubblicazione su Play Store).
- **Persistenza:** tabella `lemmaRelations` (schema Dexie v11, tabella nuova, nessuna migrazione dei dati). Ogni creazione scrive `relation.create`, ogni archiviazione `relation.archive`, nella stessa transazione. L'archiviazione è logica: la stessa coppia si può legare di nuovo.
- **Backup:** campo facoltativo `lemmaRelations`, incluse le archiviate; un backup senza il campo lascia quelle locali.
- **Mappa:** centro grande; vicini più piccoli disposti in modo deterministico (dipende dall'id, non cambia a ogni visita); toccare un vicino lo ingrandisce e lo collega al centro con una freccia del colore del tipo; «Rendi centro» ricentra la mappa.
- **Limite di vista:** al massimo 16 parole disegnate; categoria e tag per ultimi.

## Stato delle fonti

- **Dataset di sinonimi e contrari cinesi:** non ancora scelto. Verifica fatta: nessun dataset cinese con licenza MIT, CC0 o CC BY trovato con una ricerca. Candidati da valutare: Wiktionary via kaikki.org (CC BY-SA, da verificare la copertura cinese); Chinese Open Wordnet (licenza da verificare nel file LICENSE del repository).
- **Importazione:** non ancora realizzata. Va fatta quando il dataset è scelto e la sua licenza verificata sul file di origine.

## Prossimi passi

1. Scelta e verifica del dataset (licenza sul file, copertura, formato).
2. Importazione con `source` = nome del dataset, attribuzione in `docs/` e nell'app.
