<!-- Fase 7a: lettore di testi (Immersione), con decisioni, limiti e casi noti. -->

# Fase 7a — Lettore di testi (Immersione)

Riferimento: specifica, sezione «Lettura e immersione». Versione 0.7.1.

## Cosa c'è

- **Testi dell'utente**: scritti nell'app o importati da file `.txt` o `.md` (letto come testo semplice). Ogni testo ha titolo, testo e **fonte obbligatoria** (per esempio «scritto da me», oppure l'opera e la licenza). Nessun testo copiato da fonti protette nel repository o nell'app.
- **Tocco su una parola**: scheda nella finestra laterale (caratteri, pinyin se attivo, significato, livello di conoscenza, HSK, link alla scheda completa), senza lasciare il testo.
- **Pressione prolungata** (550 ms): aggiunge la parola all'archivio come lemma **non ancora studiato** (senza stati di ripasso). Pinyin e significato sono facoltativi; se mancano, il lemma riceve il tag `da-completare`. Per chi non può tenere premuto c'è anche il pulsante «Aggiungi all'archivio» nella scheda.
- **Evidenziazione per conoscenza**, a 4 livelli: non in archivio, non ancora studiata, in apprendimento, nota. Ogni livello ha uno sfondo e una sottolineatura diversi, così il colore non è l'unico segnale. Una parola è **nota** se la stabilità media dei suoi stati è almeno pari alla soglia: 7 giorni di default, regolabile da 1 a 60 (`reader.knownThresholdDays` in `settings`).
- **Due modalità** (`reader.mode`):
  - **intensiva**: scheda completa, unione e divisione delle parole;
  - **estensiva**: scheda breve, si evidenziano solo le parole fuori archivio.
- **Pinyin per frase**: un pulsante per frase. Parte dalla preferenza globale e si attiva o disattiva frase per frase. Le parole fuori archivio mostrano «?».
- **Metadati**: livello stimato, lunghezza (caratteri cinesi), parole nuove (diverse, fuori archivio o non studiate), percentuale di parole note (sulle occorrenze).
- **Dopo il ripasso**: il riepilogo della sessione propone il testo breve che riusa più lemmi appena ripassati. Se non c'è, propone le frasi d'esempio di quei lemmi, riunite in un testo da leggere.

## Decisioni

- **Divisione in parole**: corrispondenza più lunga (fino a 8 caratteri) sui lemmi non archiviati. A parità di caratteri vale il lemma creato per primo. I caratteri senza corrispondenza restano singoli. Le frasi finiscono su `。！？!?；;` e sull'a capo.
- **Correzione a mano** (solo in modalità intensiva): «Unisci» aggiunge la parola a `customWords` del testo, «Dividi» la aggiunge a `splitWords`; ogni modifica scrive un evento `update`.
- **Nessun dizionario esterno**: CC-CEDICT ha licenza CC BY-SA, non ammessa.
- **Il lettore non tocca il ripasso**: tocco e pressione prolungata non sono risposte osservate. La pressione prolungata crea solo il lemma, con l'evento `create`.
- **Livello stimato**: il livello HSK 3.0 sotto cui cade il 90% delle parole diverse dell'archivio presenti nel testo. Se meno della metà di quelle parole ha un livello, il testo è «senza stima».
- **Testo proposto**: si considerano solo testi di al massimo 400 caratteri, con al massimo il 20% di occorrenze fuori archivio. Vince quello che usa più lemmi ripassati; a parità, quello con meno parole sconosciute.
- **Dati**: tabella `texts`, schema Dexie **v6** con migrazione esplicita `upgradeV5toV6` (tabella nuova, vuota), testata. Creazione, modifica ed eliminazione logica (`archived`) scrivono eventi (`entityType: 'text'`). I testi entrano nel backup JSON; un backup delle versioni precedenti, che non ha testi, lascia quelli locali.

## Limiti e casi noti

- La divisione dipende dall'archivio. Una parola che contiene un lemma più corto (per esempio 喜欢, xǐhuan, quando c'è solo 喜, xǐ) viene divisa finché non si aggiunge il lemma o si unisce a mano.
- Più lemmi con gli stessi caratteri (omografi): la scheda mostra il primo creato.
- Le strutture grammaticali presenti e la velocità di lettura, previste dalla specifica tra i metadati, non sono calcolate in questa fase. Le strutture arrivano con la grammatica (7c).
- I **13 testi lunghi** della vecchia app restano esclusi dall'import automatico (decisione dell'utente). Si possono incollare a mano come testi nuovi.
- La pressione prolungata su una parola già in archivio non crea duplicati: lo dice e basta.
