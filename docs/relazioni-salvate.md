# Relazioni salvate (rete, passo 2)

## Decisioni

- **Fonte dei dati:** dataset aperto con attribuzione (scelta del titolare). Licenze accettate: CC0, MIT, CC BY. CC BY-SA solo se indispensabile e annotata qui; CC BY-NC esclusa (pubblicazione su Play Store).
- **Persistenza:** tabella `lemmaRelations` (schema Dexie v11, tabella nuova, nessuna migrazione dei dati). Ogni creazione scrive `relation.create`, ogni archiviazione `relation.archive`, nella stessa transazione. L'archiviazione è logica: la stessa coppia si può legare di nuovo.
- **Backup:** campo facoltativo `lemmaRelations`, incluse le archiviate; un backup senza il campo lascia quelle locali.
- **Mappa:** centro grande; vicini più piccoli disposti in modo deterministico (dipende dall'id, non cambia a ogni visita); toccare un vicino lo ingrandisce e lo collega al centro con una freccia del colore del tipo; «Rendi centro» ricentra la mappa.
- **Limite di vista:** al massimo 16 parole disegnate; categoria e tag per ultimi.

## Base di relazioni

- **Origine:** `src/core/relationSeedData.ts`, circa 40 coppie di parole comuni (contrari, sinonimi, derivati, parole confuse). Sono state scritte per il progetto dall'assistente, **non estratte da un dizionario**. Non sono verificate: chi studia le controlla.
- **Licenza:** nessuna fonte esterna è copiata; i contenuti sono scritti per il progetto. Da rivedere se si preferisce una fonte con licenza esplicita.
- **Importazione:** pagina Importa/Esporta, sezione «Relazioni di base». Entrano solo le coppie tra parole già presenti nell'archivio; i doppioni vengono saltati. La fonte salvata è `base-curata-da-verificare`.

## Fonti esterne verificate (esito)

- **Wiktionary via kaikki.org (CC BY-SA):** non raggiungibile da questa sessione. Non scaricato.
- **Chinese Open Wordnet (bond-lab/cow):** repository non accessibile da questa sessione.
- **Pacchetto PyPI `synonyms`:** licenza Chunsong, non un'open license standard. Non usato.
- **Pacchetto npm `synonyms`:** dizionario inglese, non cinese. Non usato.

## Prossimi passi

1. Dataset esterno con licenza verificata (kaikki.org o cow), quando la sessione può raggiungerlo o il file viene fornito.
2. Revisione delle coppie della base da parte di chi studia.
