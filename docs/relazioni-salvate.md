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

## Dati da Wiktionary (cinese), importati

- **Fonte:** edizione cinese di Wiktionary, estrazione `zh-extract` pubblicata da kaikki.org (data 2026-10-01), scaricata il 21/12/2026 dalla pagina «Raw downloads for other Wiktionary editions».
- **Licenza:** CC BY-SA 4.0. Il materiale derivato (le coppie in `src/data/relazioni-wiktionary-zh.json`) resta sotto la stessa licenza. La licenza è dichiarata nel file e nella sezione Licenze dell'app; la pagina di kaikki.org non l'ha mostrata nel testo che ho letto, quindi resta da controllare sulla pagina stessa.
- **Filtro:** solo coppie tra parole del vocabolario HSK 3.0 (10 969 parole, da `src/data/hsk30/hsk30.js`); 5 833 coppie, di cui 24 366 sinonimi e 348 contrari prima di rimuovere i doppioni.
- **Limiti:** le liste di sinonimi di Wiktionary non distinguono sempre il significato; alcuni collegamenti sono approssimativi (per esempio 一下子 con 暂). Per questo sono importati a mano e segnati con la loro fonte.
- **Importazione:** pagina Importa/Esporta, pulsante «Importa da Wiktionary cinese (CC BY-SA)». Stessa regola della base di esempio: solo parole già presenti nell'archivio, senza doppioni.

## Fonti esterne verificate (esito)

- **Wiktionary via kaikki.org (CC BY-SA):** scaricato dopo l'approvazione dell'accesso al sito (vedi sopra).
- **Chinese Open Wordnet (bond-lab/cow):** repository non accessibile da questa sessione.
- **Pacchetto PyPI `synonyms`:** licenza Chunsong, non un'open license standard. Non usato.
- **Pacchetto npm `synonyms`:** dizionario inglese, non cinese. Non usato.

## Prossimi passi

1. Dataset esterno con licenza verificata (kaikki.org o cow), quando la sessione può raggiungerlo o il file viene fornito.
2. Revisione delle coppie della base da parte di chi studia.
