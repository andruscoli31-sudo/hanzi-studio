<!-- Fase 7c: schede di grammatica, esercizi in sequenza, stato SRS per struttura; decisioni, limiti e casi noti. -->

# Fase 7c — Grammatica

Riferimento: specifica, sezione «Grammatica». Versione 0.7.3.

## Cosa c'è

- **12 schede** (A1–B2 indicativo), in `public/catalogo/grammatica/` (dalla versione 0.10.0 fanno parte del catalogo, con lo stesso id; formato in `docs/catalogo.md`):
  - 是 shì;
  - 的 de attributivo;
  - classificatori 个/本/只;
  - 了 le;
  - 过 guo;
  - 在 zài progressivo;
  - 把 bǎ;
  - 被 bèi;
  - 比 bǐ;
  - 因为…所以…;
  - 虽然…但是…;
  - 既然…就….
- **Contenuto di ogni scheda**, in italiano e inglese:
  - spiegazione;
  - condizioni d'uso;
  - registro;
  - esempi positivi;
  - esempi contrastivi (sbagliato → giusto, con nota);
  - interferenza tipica per chi parla italiano;
  - lemmi collegati;
  - cronologia delle risposte.
    Il cinese è sempre accompagnato dal pinyin.
- **Fonte**: ogni scheda è «da verificare». Il contenuto è scritto da Claude Code, senza testo copiato, e cita come riferimento per la verifica Li & Thompson (1981), _Mandarin Chinese: A Functional Reference Grammar_. Quando una scheda viene verificata, `status: 'verified'` richiede un riferimento.
- **Dove**:
  - Archivio → Grammatica (`/archivio/grammatica`, elenco e scheda);
  - Allenamento → Grammatica (`/allenamento/grammatica`), con le strutture da ripassare: prima le scadute, poi le mai studiate, dal livello più basso.
- **Esercizi in sequenza**, per una struttura alla volta:
  1. **riconoscimento**: quale frase usa la struttura in modo corretto (una giusta e due sbagliate, prese dagli errori tipici);
  2. **riordino** dei segmenti;
  3. **traduzione dall'italiano**, confrontata in automatico con le risposte accettate, normalizzate come nella fase 6;
  4. **produzione libera**: controllo degli elementi obbligatori (per esempio 既然 e 就) e autovalutazione con una lista di controllo.
- **Valutazione**: un errore in un esercizio vale Again (1) per tutta la sequenza. Senza errori lo studente sceglie il voto.
- **Categorie d'errore** registrate nella cronologia (`outcome.errors`) e nell'evento `grammar.answered`:
  - ordine sintattico;
  - particelle;
  - relazione logica;
  - classificatori.

## Decisioni

- **Competenza `grammar`** con uno stato per struttura nella tabella `grammarStates` e la cronologia in `grammarReviews`. Schema Dexie v8 (`SCHEMA_V8`, `upgradeV7toV8`), con un test di migrazione.
- La grammatica **non è nell'elenco `COMPETENCIES` dei lemmi**: quell'elenco riguarda le coppie lemma-competenza della coda della fase 2, che resta invariata. Lo stato di una struttura usa lo stesso calcolo (`scheduleReview`, ts-fsrs senza casualità, `SRS_PARAMS_VERSION`).
- **Una risposta** scrive stato, riga di cronologia (con `previousState`) ed evento nella stessa transazione. Non c'è l'annullamento.
- **Come si assegna la categoria**:
  - riconoscimento sbagliato → categoria tipica della scheda;
  - riordino sbagliato → ordine sintattico;
  - traduzione senza le parole della struttura → categoria della scheda;
  - traduzione con gli stessi caratteri in altro ordine → ordine sintattico;
  - traduzione diversa in altro modo → «da verificare»: lo studente sceglie «È giusta» oppure la categoria;
  - produzione senza gli elementi richiesti, o con una voce dell'autovalutazione non spuntata → categoria della scheda.
- **Livelli HSK** delle schede: indicativi, da verificare come il resto.
- **Pinyin**:
  - nelle schede è sempre visibile (requisito del contenuto);
  - negli esercizi compare dopo la risposta e rispetta il pulsante globale, come nella fase 2.
- **Backup ed export JSON** includono `grammarStates` e `grammarReviews`. Un backup precedente non li contiene e lascia quelli locali.

## Limiti e casi noti

- Il contenuto non è verificato da un esperto: tutte le schede restano «da verificare».
- **Traduzioni**: le risposte accettate sono poche. Una traduzione giusta ma diversa finisce in «da verificare», e decide lo studente.
- **Produzione libera**: la verifica automatica controlla solo la presenza delle parole richieste, non la grammaticalità. Il resto è autovalutazione: una frase può superare il controllo ed essere sbagliata.
- **Elementi richiesti cercati come testo**: 就 o 在 possono comparire anche in altre parole, e il controllo li conta.
- **Lemmi collegati**: si cercano nell'archivio per caratteri; se mancano, la scheda lo dice.
- **Statistiche**: le risposte di grammatica non sono ancora contate in Statistiche.
- **Nessuna AI**: le schede sono file statici del catalogo e non si modificano dall'interfaccia.
