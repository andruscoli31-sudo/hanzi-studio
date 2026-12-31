## 0.19.0 — Parole da toccare in tutte le frasi

- Nelle frasi (carte di studio, scheda della parola, approfondimento, grammatica, frasi del catalogo, incontri e materiali) ogni parola si tocca: significato, traduzione della frase, scheda e «Bozze», senza lasciare la pagina.

## 0.18.1 — Ascolto sempre udibile

- Nelle carte di ascolto entrano solo parole con una registrazione dell'app o con un audio importato: la voce del dispositivo, muta su alcuni telefoni (Android 17), non viene più usata qui.

## 0.18.0 — Lo stagno a china

- Nuovo paesaggio in verde giada per le quattro scene e gli arredi: cime nella nebbia, lago, bambù, scogliera con sentiero di pietre.
- Mascotte e accessori nello stesso stile: contorni fini in verde inchiostro, colori più morbidi.
- Nebbia, riflessi sull'acqua e fronde di bambù si muovono piano; restano fermi con le animazioni ridotte.
- Fascia in Home: doppio filo verso la pagina, mascotte intera, più alta e ben inquadrata sugli schermi larghi; nel tema scuro il paesaggio abbaglia meno.
- Sistemati: draghi antenati al largo invece che sugli scogli, avannotto con gli accessori non più tagliato, lanterne leggibili nel negozio.

## Lettura in Immersione (dopo la 0.17.0)

- Nei dialoghi e testi del catalogo si tocca una parola e la si salva lì, senza aprire il lettore.
- Il pulsante pinyin in alto funziona anche in quella schermata.
- Lente con − e + per la dimensione del testo, anche nel lettore.
- Dal lettore si torna alla pagina da cui si è arrivati.

## 0.17.0 — Elimina tutto

- In fondo alle Impostazioni, «Elimina tutto…» porta a una schermata di allarme (`/impostazioni/elimina-tutto`): che cosa si perde con i numeri veri, che cosa succede dopo e ai dati online, copia completa da scaricare.
- Si sblocca solo dopo 30 secondi con la pagina in vista, tre conferme e la parola ELIMINA.
- Cancella archivio, eventi, mascotte, monete e copie di sicurezza di questo dispositivo, dopo l'uscita dall'account: niente viene eliminato online o sugli altri dispositivi. Dettagli in `docs/elimina-tutto.md`.

## 0.16.0 — Mascotte, monete, stagno e obiettivi del giorno

Una parte di intrattenimento, parallela allo studio: non tocca date di ripasso, padronanza, coda o statistiche (lo prova `src/data/pond.test.ts`). Dettagli in `docs/mascotte.md`.

- **小鲤 Xiǎolǐ**, una carpa che cresce con le parole consolidate da quando nasce: avannotto, carpa, carpa dai lunghi baffi, drago e drago d'oro. Non regredisce mai. Da drago può nascere un avannotto con un traguardo più alto.
- **Tre obiettivi del giorno** al posto delle tre righe della Home: ripasso, punto debole, uno vario. Fissi fino a mezzanotte, contano da qualunque strada e da ogni dispositivo.
- **Monete** in un registro a sola aggiunta con id deterministici: due dispositivi non accreditano e non comprano due volte.
- **Lo stagno** (`/stagno`): carpa, negozio con 17 oggetti, borsellino e stirpe. **La leggenda** spiega tutto in quattro schermate, saltabili.
- La mascotte in Home, a inizio e a fine sessione, nelle attese e nelle schermate vuote. Voci «Mascotte e monete» e «Animazioni della mascotte» in Impostazioni.
- Tolta l'impostazione «Scrittura: esercizi al giorno», senza più effetto; resoconto per il tutor alla versione 3.
- Schema dati v14 (`dailyPlans`, `mascots`, `coinMoves`) con migrazione; le tabelle entrano in backup e sincronizzazione.
- Il file iniziale dell'app è più leggero: le librerie per Excel e per il buco nero si caricano solo quando servono.

## 0.15.0 — Aiuto e feedback

- Pagina `/aiuto`, da Impostazioni: controllo rapido, soluzioni, domande frequenti e quattro modi di scrivere (problema, idea, domanda, feedback). L'app apre solo la posta: non invia nulla da sola.
- Segnalazione di un errore dalla scheda della parola.
- Se una pagina va in errore, al posto dello schermo bianco c'è che cosa fare.

## 0.14.0 — Primo avvio, pagine unite, Statistiche

- Primo avvio in due scelte, livello e parole al giorno, poi subito la prima carta.
- Immersione nella barra in basso; le Bozze in Archivio, con un avviso solo se manca qualcosa.
- Una pagina per ogni scopo: la tua AI, le parole da completare, un nuovo testo.
- Statistiche in una schermata: quattro numeri e un grafico, il resto in gruppi chiusi.

## 0.13.0 — Home con un solo numero

- La Home dice un solo numero: le carte che si trovano davvero nella sessione.
- Il limite dei ripassi al giorno funziona; raggiunto il limite si può continuare lo stesso.
- Impostazioni solo con voci che hanno un effetto; grandezza dei caratteri, colori dei toni, animazioni e suoni ora funzionano.
- Ricerca e filtri dell'Archivio di nuovo leggibili.

## 0.12.1 — Limite di parole nuove e impostazioni del ripasso

- **Il limite di parole nuove vale davvero ovunque**: i giri di accoppiamento pescavano parole mai viste senza guardarlo, anche con il limite a 0. Ora usano solo quelle che la sessione introduce già.
- Cambiare filtro nella sessione non fa ripartire il conto delle parole nuove del giorno.
- «Aggiungi parole HSK in automatico» si può spegnere: lo spegnimento si salvava ma veniva ignorato. Con 0 parole nuove al giorno l'aggiunta resta ferma.
- **Impostazioni → Ripasso** più compatta: tre gruppi, una riga per voce, spiegazioni con «?». Le voci della vecchia app che non hanno ancora effetto stanno in un gruppo chiuso; le copie di sicurezza passano in Dati e backup.
- Le caselle dei numeri del ripasso si possono svuotare mentre si scrive.

## 0.12.0 — Registrazioni delle parole

- **Audio per tutte le parole HSK del catalogo**, senza passare dalla voce del telefono: 4.961 file con la voce di una persona (Audio-CMN, CC BY-SA 4.0) e 1.386 con una voce sintetica (Kokoro, Apache 2.0). Si scaricano al primo ascolto e poi funzionano senza rete. La fonte è sempre scritta.
- I caratteri con più letture (觉, 得, 长) suonano solo con quella della scheda.
- Le registrazioni valgono per 🔊, riproduzione automatica, esercizi di ascolto e parole dei testi. Il resoconto conta a parte la voce di una persona (`recorded`).
- Se «Prova la voce» scopre che la voce del telefono è muta, l'app non la propone più per l'ascolto. Dettagli in `docs/registrazioni.md`.

## 0.11.3 — Prova delle registrazioni vere

- 20 parole hanno una registrazione vera (Audio-CMN, CC BY-SA 4.0), usata dal pulsante 🔊 e dalla riproduzione automatica al posto della voce del dispositivo. In Impostazioni → Audio si provano una per una. Dettagli in `docs/registrazioni.md`.

## 0.11.2 — Causa della voce muta

- **Voce muta riconosciuta**: Chrome su Android elenca le lingue che il motore dichiara anche se i dati non sono scaricati, e dice «partita» e «finita» pur senza suono. Una frase finita troppo presto per essere stata letta ora conta come non riuscita: l'app prova altri modi (Taiwan prima di Singapore) e avvisa.
- **Prova la voce** fa due confronti, tre note e la voce italiana, e da lì indica la causa (volume, motore vocale, voce cinese) con i passi giusti, compreso il riavvio di Chrome dopo aver scaricato una voce.

## 0.11.1 — Voce del telefono

- **Riproduzione automatica**: l'impostazione si salvava ma nessuna schermata la leggeva. Ora vale in tutte le modalità di ripasso, con audio importati e voce del dispositivo; dove il fronte svelerebbe la risposta la parola si sente sul retro.
- **La voce non partiva**: l'app non ferma più la voce a vuoto tra una carta e l'altra (su alcuni Android faceva perdere la frase seguente); se entro 3 secondi non parte prova la sola lingua, poi le altre voci, e ricorda il modo che funziona.
- **Prova la voce** in Impostazioni → Audio e in Allenamento → Ascolto: chiede se si è sentita, passa a un altro modo e, se niente funziona, dice che cosa controllare e dà i dettagli da copiare. Serve anche ai telefoni che hanno la voce ma non la elencano.
- La prima carta di ascolto suona da sola se la sessione si apre con un tocco; i pulsanti 🔊 seguono la velocità scelta e avvisano se la voce non parte; i testi lunghi si leggono frase per frase.

## 0.11.0 — Tutor, ascolto, punti e dinastie

Aggiornamento in sette parti. Le date di ripasso e i dati già salvati non cambiano.

### Rifinitura

- Nella lettura una riga non comincia più con una virgola.
- La scheda degli Shang dice che basta il primo punto; descrizione dell'ascolto aggiornata in Allenamento; titolo lungo nell'intestazione accorciato con i puntini.

### Dinastie, sfide e traguardi

- Pagina `/dinastie`: ogni giorno si parte dagli Shang e si sale con i punti fino ai Tang (obiettivo) e oltre. Dieci dinastie con colori, motivo e sagoma originali e una scheda storica con fonti e datazioni discusse (`docs/dinastie.md`).
- Collezione permanente, giorno migliore e dinastia appena raggiunta a fine sessione. I giorni di studio di prima contano.
- Tre sfide a settimana calibrate sulle ultime quattro; traguardi sulle parole consolidate, che restano anche se il numero scende.

### Resoconto per il tutor, versione 2

- Parole sbagliate, coppie confuse, risposte ai contenuti dell'AI, punti del giorno e una nota libera (`schemaVersion: 2`).
- Prima di copiare, un riepilogo dice che cosa esce; risposte e nota si possono togliere una per una.
- La sera la Home propone di preparare il testo di domani: nota, copia, incolla, pronto.

### Punti del giorno

- Punti calcolati dalle risposte già registrate, che ripartono da zero ogni giorno: totale in Home, pagina `/punti` con la provenienza, obiettivo modificabile, grafico in Statistiche, riga a fine sessione (`docs/punti.md`).
- Una risposta sbagliata vale quanto una giusta. I punti non toccano mai date e padronanza e si possono nascondere dalle impostazioni.
- Un solo confine di giorno in tutta l'app, resoconto compreso: la mezzanotte del dispositivo.

### Contenuti preparati dalla tua AI

- Testi, dialoghi, formule grammaticali e lavoro sui punti deboli preparati da una qualsiasi AI: si copiano le istruzioni, si incolla la risposta e il testo entra nella sessione di oggi (`docs/contenuti-ai.md`).
- Lettura guidata con pinyin, traduzione e voce a richiesta, significato toccando la parola, «+ Bozze», domande con spiegazione.
- «Più tardi oggi», ripresa dal punto esatto e archivio dei contenuti in `/contenuti`.
- Errori della risposta spiegati in parole semplici, con un messaggio pronto da rimandare all'AI. La versione 1 del formato resta valida.
- Brain distingue le risposte ricordate da quelle buone, come il resto dell'app.

### Parole simili e parole confuse

- Le parole con un carattere in comune, lo stesso significato o una relazione salvata restano nella stessa sessione, ma lontane: almeno 5 carte in mezzo, o il massimo possibile. Cambia solo l'ordine. Vale anche per il ripasso infinito e i giri di accoppiamento.
- Scrivere un'altra parola dell'archivio al posto di quella giusta si ricorda come confusione; dopo «Di nuovo» si può indicare la parola confusa con un tocco. Il voto non cambia.
- Coppie confuse in Statistiche e nella scheda della parola (`docs/parole-simili.md`).

### Ascolto con la voce del dispositivo

- **Ascolto senza audio importato**: legge la voce cinese del dispositivo, sempre dichiarata come sintetica. Gli audio importati hanno la precedenza e la fonte resta in ogni risposta.
- Se la voce cinese manca, l'app lo dice e spiega come installarla; l'ascolto non si propone.
- Le parole già studiate cominciano l'ascolto poche al giorno e mai al posto delle scadute.
- Pulsante «Più lento»; nel dettato di una parola vale anche una parola che suona uguale.
- Corretti: pinyin colorato con il segno del tono fuori posto, testata della sessione che usciva dallo schermo del telefono.

### Resoconto per il tutor

- **Resoconto per il tutor** in Archivio → Importa / esporta: un file Markdown per il giorno scelto, con un blocco JSON finale (`schemaVersion: 1`), da scaricare o copiare negli appunti. Contiene solo conteggi, impostazioni di studio e parole di studio con i loro esiti (`docs/resoconto-tutor.md`).
- Statistiche e Approfondimento usano due misure con nome e definizione unici: **retention** (voto da «Difficile» in su) e **quality** (voto da «Bene» in su). Il grafico «Ritenzione per competenza» mostrava in realtà la seconda: ora mostra la prima, quindi i valori salgono.
- Le risposte di ascolto salvano la fonte dell'audio; quelle di prima risultano «sconosciute». Nessuna migrazione dei dati.
- Corretto il tempo di risposta quando si vota con lo swipe senza girare la carta: restava quello della carta precedente.

### Divisione del pinyin in sillabe

- Il pinyin scritto unito si divide come vuole l'ortografia: kěnéng è kě + néng (prima kěn + éng), bàngōngshì è bàn + gōng + shì. Così la griglia HSK riconosce anche parole come 可能.

## 0.10.1 — Letture della lista HSK

- Corrette le letture sbagliate della lista HSK 3.0: 181 parole avevano un'altra pronuncia (还 «Huán» → hái, 便宜 «biàn yí» → pián yi) e 239 la maiuscola del cognome.
- Significato inglese comune al posto di «surname…» e «variant of…»; corretti anche 155 significati di parole con la lettura già giusta.
- Le parole già in archivio non cambiano.
- Info → licenze: citate le fonti della lista HSK.

## 0.10.0 — Catalogo di partenza

- **Catalogo** in Archivio → Catalogo: parole, frasi, grammatica, errori tipici, dialoghi e testi per livello HSK, con ricerca, segno «in archivio», etichetta «da verificare» e aggiunta multipla.
- **Home**: con l'archivio vuoto invita a iniziare dal catalogo.
- «Aggiungi tutto il livello», con conferma e numero di parole. Il limite di parole nuove al giorno non cambia.
- Dialoghi a turni e testi con pinyin e traduzione a richiesta, domande di comprensione e «Apri nel lettore».
- Le parole aggiunte dalla griglia HSK o in automatico prendono dal catalogo significato italiano e frasi, se ci sono: non passano più dalle Bozze.
- Bozze: «Completa dal catalogo», con anteprima; riempie solo i campi vuoti.
- Grammatica: «Aggiungi allo studio» e «Togli dallo studio» per le schede mai studiate.
- Formato `hanzi-studio/catalogo@1` con validazione e manifest (`npm run catalogo`), guida in `docs/catalogo.md`: aggiungere contenuti non richiede modifiche al codice.
- Lettura dei file quando servono e scaricamento in background: il catalogo funziona offline già dalla prima visita.
- Le 12 schede di grammatica sono ora file del catalogo, con lo stesso id: stati e cronologia restano.

### Protezione dei dati (fase 1)

- Ripristino da un file JSON con controlli e anteprima; un file danneggiato o più recente si rifiuta senza toccare l'archivio.
- Formato di backup 2: materiali dell'IA, preferenze, conteggi e codice di controllo SHA-256. Il formato 1 resta leggibile.
- Copie di sicurezza ripristinabili ed eliminabili da Archivio → Importa / esporta.
- Export JSON con gli audio, a richiesta e con la dimensione scritta prima.
- Backup remoto: conservazione per dispositivo e per giorno (richiede `supabase/migrations/0003_backups_device.sql`).
- Lettura dei file .xlsx con la versione 0.20.3 di SheetJS (pacchetto `@e965/xlsx`), che corregge due vulnerabilità della 0.18.5.

### PR L3: filtri a chip nella sessione

- Chip di livello HSK (1–6, 7–9) e di stato (nuove, in apprendimento, consolidate); la sessione si ricostruisce con il filtro.

### PR L2: carta della sessione

- X quadrata in alto, avanzamento «N/M»; azioni sotto la carta (Gira, Salta, Scheda, Nota, Preferita, Approfondisci, Annulla).
- La carta segue il dito durante il trascinamento e ruota un poco; esce nella direzione del voto.

### PR O2: livelli HSK come pulsanti

- Griglia HSK: livelli 1–6 e fascia 7–9 scelti con pulsanti, al posto delle sezioni a fisarmonica.

### PR N2: ripasso per versione e note nel foglio

- Nel foglio della parola: stato di ripasso per competenza e note del lemma.

### PR P3: riquadri cliccabili e periodo

- I riquadri con parole aprono l'elenco; il menu «Periodo» (7, 14, 30 giorni) regola il grafico dei ripassi per giorno.
- Correzione: «da recuperare» conta tutti i lemmi con un «Di nuovo» negli ultimi 30 giorni, senza il tetto dell'elenco.

### PR P2: grafici di Statistiche

- Ripassi per giorno (verde/rosso), ritenzione per competenza, ripasso infinito, avanzamento HSK, parole per stato e consolidate nel tempo.

### PR P1: statistiche, schede e riquadri

- Statistiche con due schede (Andamento, Parole HSK) e 13 riquadri nell'ordine della vecchia app, con riga di riepilogo.

### PR Q: scrittura in stile vecchia app

- Intestazione «Scrittura dei caratteri» con barra nel colore dell'area e pulsante indietro quadrato; pulsanti nel colore della sezione. Nessun cambio di funzione.

### PR N: foglio della parola

- Pressione prolungata sulla carta in sessione: foglio con carattere, pinyin, significato, Modifica, Approfondisci, Preferita e Archivia.

### PR O: griglia HSK in stile vecchia app

- Piccoli / Medi / Grandi per le caselle; caselle iniziate verdi con il segno di spunta.
- Foglio del tocco: fonte del significato e livello HSK 3.0.

### PR M: fronte e retro, pinyin per tono

- Pinyin con le sillabe colorate per tono, come nella vecchia app (1 rosso, 2 arancio, 3 verde, 4 blu).
- Sul fronte di riconoscimento e pinyin, audio della parola o avviso «Questo lemma non ha audio.» con la voce del dispositivo.

### PR L: flashcard con colore per modo

- Pillola del modo con il nome della competenza e la riga «· HSK n»; il bordo della carta prende il colore del modo.
- Contatore «N/M»; pulsanti di voto con sottotitolo e colore (di nuovo, la so poco, abbastanza, subito).

### PR K: stile della vecchia app

- Palette, colori di sezione e di competenza presi dalla vecchia app (chiaro e scuro); il contrasto resta verificato.
- Titoli di pagina con barra colorata e pulsante indietro quadrato; tab a pillola; tendine a tutta larghezza.

<!-- Registro delle modifiche del progetto, una voce per versione. -->

# Changelog

### PR H: numerazione delle frasi

- Le risposte a sezioni numerate (TESTO/PINYIN/TRADUZIONE con «1.», «2.») si accoppiano per numero, mai per posizione: un numero mancante blocca la risposta e lo segnala.

### PR G: scrittura dei caratteri in Allenamento

- Allenamento → Scrittura dei caratteri: prompt per l'AI, risposta letta per ID (niente applicato se c'è un errore), salvataggio come testo o esercizio con pannello di scrittura e confronto finale. Non cambia i ripassi.
- Immersione: esporta e importa i testi in CSV.
- Altri esercizi indicati come «in arrivo».

### PR F: Statistiche con riquadri e schede HSK cliccabili

- Riquadri: parole da iniziare, in apprendimento, consolidate (con elenco) e più difficili; colonne per settimana di primo incontro.
- Per livello HSK: ogni scheda apre l'elenco delle parole con lo stato, filtrabile per testo.

### PR E2: dizionario personale

- Archivio: stella dei preferiti (campo `favorite`, registrato nel log), filtro «Solo preferiti», icona audio, conteggio delle parole con livello HSK e collegamento ai progressi HSK.

### PR E: Archivio, Aggiungi e Leggi un testo

- Archivio → «Aggiungi»: testo incollato o allegato (.txt, .md, .csv, .xlsx) e prompt di impaginazione copiabile; salvataggio come testo.
- Archivio → «Leggi un testo»: parole non in archivio evidenziate, con conteggio e collegamento a Bozze.
- Nuova dipendenza: `xlsx` 0.18.5 (licenza Apache-2.0, già usata dalla vecchia app).

### PR D: Bozze

- Bozze: «+» per aggiungere parola, frase o testo; «Copia tutto per l'AI» copia il prompt modificabile; lista con data, matita e cestino.
- Risposta dell'AI solo nel formato `caratteri;pinyin;tag;traduzione. frase d'esempio`: righe sbagliate indicate con il numero, nessuna modifica finché non è tutto a posto; anteprima e conferma.
- Il JSON di R2 è tolto.

### PR C: Home

- Anello dell'avanzamento di oggi, serie di giorni con almeno un ripasso.
- Pulsanti «Inizia ripasso», «Ripasso infinito», «Scrittura»; filtro per categoria che dà precedenza alle parole nuove.
- Obiettivi del giorno (nuove parole, ripassi, scrittura) con target modificabile in Impostazioni (scrittura, predefinito 10).
- Progressi di oggi: parole imparate e consolidate.

### PR B: barra in basso con cinque sezioni

- Barra: Allenamento, Home, Bozze, Archivio, Statistiche (in quest'ordine). «Oggi» diventa «Home».
- L'immersione si apre da Allenamento; i percorsi vecchi restano attivi.
- Test E2E della navigazione tra le cinque sezioni.

### PR A: colori per sezione e competenza

- Colori per le cinque sezioni (rosso Allenamento, blu Immersione e Archivio, verde Statistiche, verde-acqua Oggi) e per le otto competenze, presi dalla palette della vecchia app, con varianti scure per il testo dove serve.
- Barra in basso: la voce attiva prende il colore della sua sezione.
- Test di contrasto WCAG AA per i nuovi colori in tema chiaro e scuro.

### R2: livello HSK su ogni parola e Bozze

- Lista ufficiale HSK 3.0 (10.969 voci, `src/data/hsk30/`, licenza accanto ai dati) caricata solo quando serve; ogni parola riceve `hskState` («in lista» / «fuori lista») e, se manca, il livello 1–9 (fonte `list`). I livelli già presenti non si toccano.
- Schema Dexie v9 con migrazione `upgradeV8toV9`, preceduta da una copia di sicurezza automatica in IndexedDB (`hanzi-studio-backup`, ultime 3, scaricabile da Impostazioni); se la copia fallisce la migrazione non parte.
- Griglia HSK 3.0 (Archivio → Griglia HSK) con parole iniziate, aggiunte e mancanti; «Studia» aggiunge la parola e la manda alle Bozze.
- Aggiunta automatica: sotto la soglia di parole nuove (10 di base) si aggiunge la decina successiva; riepilogo in Oggi; spegnibile in Impostazioni.
- Bozze: parole incomplete, «Copia per l'AI» con prompt modificabile, lettura della risposta con la riga degli errori, anteprima e conferma (formato con punto e virgola, da PR D).
- Archivio: «Seleziona», «Copia selezionate», «Copia prompt impaginazione», filtro e segno «fuori lista».

### R1: ripasso veloce

- Un tocco sulla carta la gira: tolto il pulsante «Mostra» (resta un pulsante solo per i lettori di schermo).
- Swipe acceso di default, in diagonale a quattro direzioni (una per voto); direzioni e sensibilità (soglia in pixel, come nella vecchia app) modificabili in Impostazioni → Ripasso (`srs.swipeThreshold`, `srs.swipeGestures`).
- Tastiera: 1–4 votano, Spazio o Invio girano, Backspace o Z annullano (Ctrl/Cmd+Z come prima).
- Tolto il blocco di 300 ms dopo il voto: resta solo un blocco anti doppio tocco di 80 ms.
- La carta successiva compare appena il voto è in memoria (e viene preparata prima del voto); il salvataggio su IndexedDB avviene in sottofondo, in coda, con nuovi tentativi, un avviso e il pulsante «Riprova a salvare». L'annullamento aspetta la scrittura in corso.
- Vale per il ripasso normale e per il ripasso infinito. Nessuna modifica allo schema Dexie.

## 0.7.3 — Fase 7c: grammatica

- 12 schede di grammatica (A1–B2) in italiano e inglese, con pinyin, esempi contrastivi, interferenze per chi parla italiano e lemmi collegati; tutte «da verificare», con un riferimento bibliografico per la verifica (`docs/fase-7c-grammatica.md`).
- Archivio → Grammatica e Allenamento → Grammatica.
- Esercizi in sequenza: riconoscimento, riordino, traduzione dall'italiano, produzione libera con controllo degli elementi richiesti e autovalutazione.
- Categorie d'errore (ordine sintattico, particelle, relazione logica, classificatori) nella cronologia.
- Competenza `grammar` con stato SRS per struttura; schema Dexie v8 (`grammarStates`, `grammarReviews`) con migrazione testata; inclusa nei backup.

## 0.7.2 — Fase 7b: ascolto

- Area **Ascolto** in Allenamento: import a blocchi di file audio dell'utente, abbinati a lemmi o frasi (proposta dal nome del file), con fonte e licenza obbligatorie e parlante per le licenze con attribuzione (`docs/fase-7b-ascolto.md`).
- Lettore con pausa, «da capo», ripetizione continua e velocità da 0,7 a 1,2.
- Competenza ascolto solo con audio importati: esercizi a scelta e dettato (pinyin o caratteri), con tipologia degli errori (confusione tonale, sillaba, recupero lessicale) in `review.listening`.
- Tolta la sintesi vocale del dispositivo: si ascoltano solo i file importati. I lemmi senza audio lo dicono chiaramente.
- Limite di spazio configurabile (200 MB di default); file fino a 5 MB, anche wav.
- Nessun file audio nei backup e nell'export JSON, solo i metadati.
- Schema Dexie v7 (`exampleId` sugli audio); gli audio di prima ricevono `needsMetadata` e restano fuori dagli esercizi finché non si completano fonte e licenza.

## 0.7.1 — Fase 7a: lettore di testi

- Area **Immersione** con i testi dell'utente: scritti nell'app o importati da `.txt` o `.md`, con fonte obbligatoria (`docs/fase-7a-lettore.md`).
- Divisione in parole sull'archivio (corrispondenza più lunga), con unione e divisione a mano per testo.
- Tocco su una parola: scheda laterale senza uscire dal testo. Pressione prolungata: aggiunta all'archivio come lemma non ancora studiato.
- Parole colorate in 4 livelli di conoscenza, con soglia regolabile; modalità intensiva ed estensiva; pinyin attivabile per frase.
- Metadati del testo: livello HSK stimato, lunghezza, parole nuove, percentuale di parole note.
- Dopo il ripasso, proposta di un testo breve che riusa i lemmi appena ripassati (o delle loro frasi d'esempio).
- Schema Dexie v6 con la tabella `texts` (migrazione testata); i testi entrano nel backup JSON.

## 0.7.0 — Fase 6: ripasso infinito e scrittura (produzione)

- **Ripasso infinito** (`docs/ripasso-infinito-e-scrittura.md`, decisione A):
  - pulsante «Ripassa ancora» in Allenamento, con carte già studiate e non scadute (errori recenti, poi fragili, poi le più vicine alla scadenza);
  - ogni risposta scrive l'evento `review.extra` (lemma, competenza, voto, tempo, data) senza cambiare stato né scadenza; l'impostazione «Le revisioni extra aggiornano lo stato» (spenta) le fa passare dal ripasso regolare;
  - limite giornaliero configurabile (50 di default); annullamento con `review.extra.undone`;
  - revisioni extra contate a parte nel riepilogo della sessione e in Statistiche.
- **Scrittura (produzione)** (decisione B):
  - nuova competenza con il proprio stato: traduzione italiano → cinese, frase da completare senza opzioni, parola dal significato;
  - valutazione sul dispositivo con le risposte accettate (lemma, frasi, alternative), normalizzazione di spazi, punteggiatura, larghezza e toni;
  - errore spiegato (significato, carattere, pinyin) solo quando è certo, altrimenti «da verificare» con «Contesto: è giusta» (evento `production.contest`, risposta aggiunta alle alternative) o «Era sbagliata»;
  - sezione «Scrittura» in Allenamento e conteggi in Statistiche.
- Nessuna nuova versione Dexie: campi facoltativi `acceptedAnswers` (lemma e frase) e `production` (risposta), non indicizzati.

## 0.6.0 — Fase 5: modello HSK 3.0 e scrittura a mano

- **Modello HSK 3.0** (`docs/modello-hsk.md`):
  - il livello va da 1 a 9 (HSK 3.0) oppure è vuoto, con la provenienza `hskLevelSource` (`backup`, `manual`, `ai`);
  - i livelli HSK 2.0 non sono più livelli: diventano il tag `hsk2.0-n`;
  - schema Dexie versione 5: i livelli salvati finora (HSK 2.0) diventano vuoti con il tag `hsk2.0-n`, con un evento per ogni lemma; il ripristino di un backup precedente fa la stessa conversione;
  - Statistiche con le righe HSK 1–9.
- **Import da Hanzi SRS**: «HSK 3.0/n» diventa il livello (fonte `backup`), «HSK1»…«HSK6» il tag `hsk2.0-n`; valori fuori scala e conflitti segnalati; l'anteprima conta livello 3.0, solo tag 2.0 e lemmi senza livello.
- **Scrittura a mano** (`docs/scrittura-a-mano.md`):
  - nuova competenza **Scrittura**, con il proprio stato di ripasso per lemma;
  - area di scrittura a metà o a schermo intero, con dito o mouse, «Cancella ultimo tratto», «Cancella tutto», «Non lo so»;
  - verifica tratto per tratto con hanzi-writer (MIT): ordine e direzione sbagliati sono errori grafici;
  - feedback con il carattere corretto e il pinyin nel riquadro di riferimento, animazione dell'ordine dei tratti (disattivata con «riduci movimento»);
  - 3 candidati dal riconoscimento sul dispositivo, da confrontare con il carattere atteso; tempo di riconoscimento mostrato (pochi millisecondi);
  - nessun tratto salvato: solo l'esito nella risposta, senza nuova versione Dexie.
- **Dati dei tratti**: hanzi-writer-data (Arphic Public License, accettata e aggiunta alle licenze ammesse), copiati in `public/strokes/` da `npm run strokes`, serviti dallo stesso sito e tenuti offline dal service worker dopo il primo uso.

## 0.5.0 — Fase 4: import da Hanzi SRS

- Nuova pagina **Importa da Hanzi SRS** (Archivio → Importa ed esporta), in tre passi:
  1. **File**: verifica del file, con messaggi chiari se non è un backup valido.
  2. **Anteprima**, senza scritture: lemmi nuovi e già presenti, frasi, stati di ripasso, risposte, testi lunghi, elementi non migrati, valori di `k` e `g`, problemi con esempi in cinese e pinyin, riepilogo scaricabile.
  3. **Conferma**: copia di sicurezza locale, poi un'unica transazione Dexie.
- **Mappatura** (documentata in `docs/migrazione-hanzi-srs.md`):
  - i Vocaboli diventano lemmi, arricchiti dalla loro scheda;
  - le Frasi e gli esempi delle schede diventano frasi d'esempio;
  - `cats` e `tags` diventano categoria e tag;
  - lo stato SRS diventa uno stato ts-fsrs nella competenza riconoscimento (regola fissa, non dedotta né scelta);
  - il `log` diventa lo storico delle risposte, con `k`, `g`, `ok` e `n` originali salvati come sono;
  - voti fissi: 0 → 1 (Ancora), 1–4 invariati, 5 → 4 (Facile); il voto vuoto viene escluso e segnalato;
  - tipi di ripasso sconosciuti (per esempio e, i, t, c): importati senza interpretazione, con il numero di casi nel riepilogo.

  Nessun valore inventato: i campi non interpretabili lasciano la competenza nuova e vengono segnalati.

- **Non migrati**:
  - note, testi scritti, prompt, frasi della vecchia app ed elementi cancellati;
  - testi lunghi, contati e non importati;
  - `ret` e `rate`, registrati ma non applicati: la logica del ripasso della fase 2 non cambia.
- **Idempotenza**: ogni elemento importato conserva l'id originale in `legacyId`, che resta anche dopo modifiche e ripassi. La seconda importazione non duplica nulla.
- **Dati**: schema Dexie versione 4 con indice `legacyId` su lemmi, frasi, stati e risposte; migrazione v3→v4 esplicita e testata.
  - Ogni import scrive un evento per lemma, frase e stato (con i valori originali), più un riepilogo.
  - La copia di sicurezza prima del ripristino e dell'import è ora condivisa (`src/app/safetyCopy.ts`).
- **Sicurezza dei dati**: il file non lascia il dispositivo. Nel repository c'è solo una fixture sintetica e anonima. Il `.gitignore` esclude `*backup*.json` e `*hanzisrs*.json`, senza distinguere maiuscole e minuscole.
- **Test**:
  - unitari per parser, conversione di ogni campo FSRS, competenza, mappatura, chiavi `d_`, `k` sconosciuti e idempotenza;
  - sul repository: transazione unica e annullamento completo in caso di errore;
  - migrazione v3→v4;
  - E2E con anteprima, conferma, Archivio, Statistiche e secondo import.

## 0.4.0 — Fase 3: pagina Statistiche

- Nuova pagina **Statistiche**, calcolata in locale da IndexedDB (nessuna dipendenza nuova, nessuna modifica allo schema Dexie: restano la versione 3 e i suoi indici `answeredAt`, `startedAt`, `due`).
- Indicatori: riepilogo dei lemmi (totali, attivi, archiviati); lemmi per livello HSK 1–6 con quanti sono «appresi» (almeno una modalità con stato diverso da nuovo); ripasso (risposte di oggi, 7 e 30 giorni, percentuale di risposte Bene o Facile, carte scadute e in scadenza nei prossimi 7 giorni); costanza (giorni consecutivi e griglia degli ultimi 30 giorni); minuti di studio degli ultimi 7 giorni dalle sessioni concluse; i 10 lemmi con più «Di nuovo» negli ultimi 30 giorni, con carattere e pinyin.
- La percentuale di risposte corrette si mostra solo da 20 risposte in su; sotto compare «dati insufficienti» (soglia di affidabilità della specifica).
- Calcolo in funzioni pure in `src/core/stats.ts` (orologio passato come parametro, giorni nel fuso orario locale del dispositivo, ora legale compresa). Lettura con `loadStatsData`: usa gli indici per leggere solo le risposte degli ultimi 30 giorni e le sessioni degli ultimi 7, più le sole chiavi dell'indice per la serie di giorni. Misurato: calcolo su 20.000 risposte e 5.000 lemmi sotto i 500 ms (test automatico).
- Interfaccia: schede semplici su una colonna sotto i 600 px (due colonne oltre), barre in CSS, testi in italiano e inglese. Nessun grafico, nessun export, nessuna sincronizzazione; la logica del ripasso della fase 2 non è toccata.
- Test: unitari per ogni funzione di `stats.ts` (buco nella serie, confine di mezzanotte, ora legale, lista errori vuota), sul repository, ed E2E (3 lemmi importati, 2 ripassi, conteggi coerenti).

## 0.3.0 — Fase 2: ripasso SRS multimodale e Oggi

- Cinque modalità di ripasso con stato di memoria separato per lemma e modalità: riconoscimento, recupero, ascolto, pinyin, frase con lacuna. Programmazione FSRS con `ts-fsrs` (licenza MIT), parametri di default, versione dei parametri salvata in ogni stato.
- Valutazione con Di nuovo, Difficile, Bene, Facile; una scelta sbagliata vale Di nuovo. Annullamento dell'ultima risposta (pulsante e Ctrl/Cmd+Z), scorciatoie da tastiera, swipe facoltativo sul telefono.
- Coda con ordine lessicografico (scaduti, errori recenti, debolezze, nuovi), limite di nuovi lemmi al giorno, durata massima, varietà (mai lo stesso lemma di seguito, modalità alternate, al massimo il 40% per modalità). Costruzione misurata: circa 30 ms su 5.000 lemmi e 15.000 stati.
- Opzioni sbagliate scelte tra lemmi reali dello stesso livello HSK o categoria.
- Oggi: piano del giorno, motivo della selezione, conteggi di oggi. Allenamento: scelta delle modalità. Sessione a schermo intero (navigazione nascosta).
- Impostazioni → Ripasso: nuovi lemmi al giorno, durata, modalità attive, swipe, reset dello stato di ripasso con doppia conferma.
- Dati: schema Dexie versione 3 (nuove tabelle `srsStates`, `reviews`, `sessions`) con migrazione testata da v1 e v2; ogni risposta scrive stato, storico ed evento `review.answered` nella stessa transazione. Le nuove tabelle sono nel backup remoto e nell'export JSON; i backup vecchi si ripristinano senza toccare il ripasso locale.
- Correzione: il rilevamento «offline» del backup non considera più offline gli ambienti senza `navigator.onLine`.

## 0.2.3 — Errori di backup leggibili e controllo della sessione

- Gli errori di Supabase non compaiono più come "[object Object]": Impostazioni mostra il messaggio reale (testo, codice, dettagli), anche per "Backup ora" e per l'accesso con link magico.
- Prima di ogni operazione sul database si controlla che la sessione di accesso esista: se manca o è scaduta, l'errore lo dice chiaramente invece di inviare una richiesta senza utente.
- Test: errori del database, server non raggiungibile e sessione assente.

## 0.2.2 — Migrazione del backup eseguibile su una tabella esistente

- `0001_backups.sql` ora aggiunge le colonne mancanti (`add column if not exists`), assegna `select, insert, delete` al ruolo `authenticated` e si può rieseguire senza errori. Prima, su una tabella già esistente, mancavano `lemma_count` e i permessi ("permission denied for table backups").
- Impostazioni mostra il messaggio dell'ultimo errore di backup.
- Test: la migrazione contiene tutte le colonne usate dal codice, i permessi e policy rieseguibili.

## 0.2.1 — Correzioni del backup remoto

- Le modifiche fatte mentre un backup è in invio restano in coda e partono subito dopo (prima venivano perse fino alla modifica successiva).
- Dopo un errore di invio il backup riprova da solo (dopo 1 minuto, poi con attesa crescente fino a 15 minuti), come indicato nell'interfaccia.
- Un errore nella cancellazione dei backup più vecchi non fa più ripetere l'invio.
- Al primo accesso il backup salva subito l'archivio già esistente, senza aspettare una modifica.
- "Esegui backup ora" senza rete spiega che il backup è in coda.
- Test: client Supabase reale contro un server finto che controlla token e colonne della migrazione SQL.

## 0.2.0 — Fase 1: scheda lemma e archivio

- Archivio locale su IndexedDB con Dexie (schema versione 1, migrazione d'esempio testata) dietro un'interfaccia unica `ArchiveRepository`.
- Lemma con identificativo stabile (UUID), cancellazione logica (archiviazione) ed eliminazione definitiva solo da Impostazioni con doppia conferma.
- Log immutabile degli eventi per ogni creazione, modifica, archiviazione, import, export e ripristino; cronologia visibile nella scheda.
- Pinyin con diacritici o numeri (ü come v o u:, tono neutro, erhua), salvato in forma normalizzata, numerica e senza toni.
- Form di creazione e modifica con validazione accanto ai campi, controllo dei caratteri CJK, avviso di duplicato.
- Ricerca unica (caratteri, pinyin con o senza toni, significati, note), filtri (categoria, tag, HSK, archiviati), ordinamenti, lista virtualizzata oltre 200 voci; meno di 2 ms per ricerca su 5.000 lemmi.
- Scheda lemma con frasi d'esempio (collegabili a più lemmi), audio personale (mp3, m4a, ogg, max 2 MB), sintesi vocale zh-CN con messaggio se manca la voce.
- Gestione di categorie (un livello padre-figlio) e tag.
- Export CSV (UTF-8 con BOM, per Excel) e JSON completo; import CSV con anteprima, deduplica e report scaricabile.
- Backup remoto facoltativo su Supabase: link magico, backup manuale e automatico (30 s), coda offline persistente, ultimi 30 backup, ripristino con copia di sicurezza; "Backup remoto non attivo" se non configurato. SQL in `supabase/migrations/0001_backups.sql`.
- Memoria persistente richiesta al primo avvio, con stato e spazio usato in Impostazioni.
- Promemoria di export ogni 7 giorni.
- Pinyin nascondibile in tutta l'app, dimensione del testo regolabile.
- Test: unitari (pinyin, CSV, ricerca, import, repository, migrazioni, backup, prestazioni) ed end-to-end con Playwright; job end-to-end in CI.
- Documentazione: README, CLAUDE.md, `docs/test-plan.md`.

## 0.1.0 — Fase 0: fondamenta

- Progetto Vite + React + TypeScript con React Router, react-i18next (italiano e inglese), lucide-react.
- Shell di navigazione con le cinque aree (Oggi, Allenamento, Immersione, Archivio, Statistiche): barra in basso su telefono, barra laterale su schermo largo; profilo e impostazioni nell'intestazione; prop `immersive` predisposta sul layout.
- Ogni area è raggiungibile da URL diretto (con `404.html` per GitHub Pages) e mostra un segnaposto tradotto.
- Design token in CSS (colori, spaziature, raggi, tipografia), tema chiaro/scuro con scelta manuale salvata, contrasto WCAG AA verificato da un test, focus visibile, rispetto di `prefers-reduced-motion`.
- Font Inter e Noto Sans SC (OFL) in locale, a sottoinsiemi, senza Google Fonts.
- Impostazioni funzionanti: lingua, tema, informazioni (versione, data di build, commit, connessione) e diagnostica di archiviazione su IndexedDB.
- PWA: manifest, icone (192, 512, maskable), service worker con precache di app shell e font, avviso discreto di nuova versione (nessun aggiornamento forzato).
- Qualità: ESLint, Prettier, typecheck, test Vitest (versione, lingua, tema, contrasto, diagnostica storage).
- CI (lint, formato, typecheck, test, build) e deploy su GitHub Pages dal solo ramo `main`.
- Documentazione: README, CLAUDE.md.
