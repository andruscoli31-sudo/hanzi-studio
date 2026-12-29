<!-- Elenco delle prove manuali da fare sul telefono a ogni rilascio (fasi 1–7 e blocchi R1–R2). -->

# Piano di prove manuali sul telefono

Da fare su un telefono reale (Android con Chrome e, se possibile, iPhone con Safari), sul sito pubblicato e con l'app installata nella schermata Home. Segna ogni prova come ✅ / ❌ con una nota.

## 1. Installazione e memoria

1. Apri il sito, installa l'app ("Aggiungi a schermata Home") e aprila dall'icona.
2. Impostazioni → Memoria del dispositivo: annota se compare "Memoria persistente attiva" o "Non garantita dal browser" e lo spazio usato.
3. Se non è garantita, premi "Richiedi memoria persistente" e annota l'esito.

## 2. Creazione di lemmi

1. Crea 影响 con pinyin `ying3xiang3` e significato "influenza": la scheda mostra `yǐngxiǎng`.
2. Crea 绿 scrivendo il pinyin `lv4`: deve diventare `lǜ`.
3. Copia dei caratteri da un'altra app (per esempio Pleco o un messaggio) e incollali nel campo caratteri: il salvataggio funziona.
4. Prova a salvare con lettere nel campo caratteri: compare l'errore accanto al campo.
5. Crea di nuovo 影响 con pinyin `yǐngxiǎng`: compare l'avviso di duplicato; "Annulla" non salva, "Salva comunque" salva.
6. Usa la tastiera cinese del telefono (pinyin) per scrivere i caratteri: funziona.

## 3. Ricerca e lista

1. Cerca `yingxiang`, `yǐngxiǎng`, `ying3`, `影`, `influenza`: trovano il lemma.
2. Apri "Filtri e ordinamento", filtra per HSK, categoria, tag, archiviati; cambia l'ordinamento.
3. Con molti lemmi (importa un CSV di prova con almeno 500 righe) scorri la lista: lo scorrimento resta fluido.

## 4. Scheda lemma

1. Premi "Ascolta": si sente la voce cinese, oppure compare il messaggio che la voce manca (annota quale).
2. Carica un audio registrato con il telefono (m4a o mp3, sotto 2 MB): compare nell'elenco e "Ascolta" lo usa; il selettore permette di passare alla sintesi vocale.
3. Prova un file oltre 2 MB: compare l'errore.
4. Aggiungi una frase d'esempio con un altro lemma presente nella frase e collegala anche a quello.
5. Modifica il lemma: la cronologia mostra "Modifica" con i campi cambiati.
6. Archivia e ripristina il lemma.

## 5. Categorie e tag

1. Crea una categoria e una sottocategoria, assegnale a un lemma.
2. Rinomina ed elimina la categoria: il lemma resta, senza categoria.
3. Crea, rinomina ed elimina un tag.

## 6. Export e import

1. Esporta CSV e aprilo con Excel o Fogli Google: caratteri e accenti del pinyin sono corretti.
2. Esporta JSON e controlla che il file si scarichi (app installata compresa).
3. Reimporta il CSV appena esportato: l'anteprima mostra solo righe "Scartato — già presente".
4. Importa un CSV modificato (una riga cambiata, una nuova, una duplicata): controlla anteprima, conferma e report.

## 7. Backup remoto (se configurato)

1. Accedi con il link magico aperto dallo stesso telefono.
2. Modifica un lemma e aspetta 30 secondi: compare un nuovo backup nell'elenco.
3. Attiva la modalità aereo, modifica un lemma, chiudi l'app. Riapri l'app con la rete: il backup in coda viene inviato.
4. Ripristina un backup: viene salvata (e scaricata) la copia di sicurezza e l'archivio torna allo stato del backup.
5. Senza configurazione compare "Backup remoto non attivo" e il resto funziona.

## 8. Visualizzazione e accessibilità

1. Pulsante "Pinyin" in alto: nasconde e mostra il pinyin in lista, scheda e frasi.
2. Impostazioni → Dimensione del testo: piccola, normale, grande; la scelta resta dopo la riapertura.
3. Tema scuro: tutto leggibile.
4. Con il lettore di schermo (TalkBack o VoiceOver) crea un lemma: le etichette dei campi e gli errori vengono letti.

## 9. Offline

1. Con la modalità aereo apri l'app installata: archivio, ricerca, creazione e scheda funzionano.

## 10. Promemoria

1. Dopo 7 giorni senza export compare "Scarica un backup del tuo archivio"; "Chiudi" lo nasconde per altri 7 giorni.

## 11. Ripasso (fase 2)

Prima: servono almeno 20 lemmi con pinyin e significato e almeno 5 frasi d'esempio che contengano la parola.

1. **Oggi**: compare il saluto, il piano (ripassi in scadenza per modalità, nuovi lemmi, minuti stimati), il motivo in una riga e **Inizia ripasso**. Con l'archivio vuoto c'è l'invito a inserire il primo lemma.
2. **Sessione intera**: premi **Inizia ripasso** e arriva in fondo (o fino a **Termina**). La barra di navigazione in basso scompare durante gli esercizi. Alla fine vedi solo carte viste, risposte corrette e tempo (nessun punteggio). Torna a **Oggi**: le carte viste e le sessioni completate sono aumentate.
3. **Modalità**: nella sessione compaiono modalità diverse e mai lo stesso lemma due volte di seguito. Ascolto: si sente la voce (se manca una voce cinese compare l'avviso e «Mostra la risposta» resta usabile). Frase con lacuna: la parola non compare finché non rispondi.
4. **Opzioni**: quelle sbagliate sono parole dell'archivio plausibili (stesso livello o categoria). Dopo una scelta sbagliata vedi che cosa hai scelto e la risposta giusta, e puoi andare avanti con **Avanti**.
5. **Pinyin**: nascosto nella domanda di riconoscimento, recupero, ascolto e frase; compare dopo la risposta. Con il pulsante **Pinyin** spento non compare mai (tranne nelle opzioni della modalità Pinyin, che sono la risposta).
6. **Annullamento**: dai una risposta, premi **Annulla ultima risposta**: la stessa carta torna e il contatore scende. Prova anche subito dopo l'ultima carta della sessione.
7. **Swipe**: in Impostazioni → Ripasso attiva lo swipe; nella sessione scorri a destra (Bene), a sinistra (Di nuovo) e tocca la carta (mostra la risposta). Con lo swipe spento i gesti non fanno nulla.
8. **Fine sessione**: la schermata «Sessione terminata» viene annunciata dal lettore di schermo (TalkBack o VoiceOver) e mostra i conteggi.
9. **Nuovi lemmi**: in Impostazioni cambia «Nuovi lemmi al giorno» a 3: Oggi mostra «3 da introdurre» e, dopo averli fatti, «0 da introdurre».
10. **Allenamento**: scegli una sola modalità e avvia: compaiono solo esercizi di quella modalità.
11. **Reimposta**: Impostazioni → Reimposta il ripasso chiede due conferme; dopo, Oggi non ha più scadenze e l'archivio è intatto.
12. **Backup**: dopo una sessione, in Impostazioni → Backup compare un nuovo backup entro un minuto; ripristinarlo su un altro dispositivo riporta anche il ripasso.
13. **Offline**: con la modalità aereo la sessione funziona e le risposte restano salvate.

## 12. Statistiche (fase 3)

Prima: servono almeno 5 lemmi con livelli HSK diversi (di cui uno senza livello) e almeno due giorni di ripasso (anche con l'orologio del telefono sul fuso giusto). Le date si contano nel fuso orario del telefono.

1. **Apertura**: dalla barra in basso tocca **Statistiche**: compare la pagina a schede, in una sola colonna, senza scorrimento orizzontale e senza grafici (solo numeri, barre e una griglia di quadrati).
2. **Riepilogo**: lemmi totali = attivi + archiviati. Archivia un lemma: attivi −1, archiviati +1, totali invariati.
3. **Per livello HSK**: ogni livello da 1 a 6 mostra «N appresi su M» con una barra. Dopo la prima risposta a un lemma nuovo il livello sale di uno; un lemma archiviato non è contato; «Senza livello» compare solo se esiste un lemma senza livello.
4. **Ripasso**: «Risposte di oggi» sale di uno a ogni risposta data in una sessione; «Ultimi 7 giorni» e «Ultimi 30 giorni» non sono mai minori di oggi. Sotto 20 risposte in 30 giorni la percentuale dice «dati insufficienti»; da 20 in poi compare la percentuale con il numero di risposte.
5. **Carte in scadenza**: dopo una risposta «Facile» a una carta, «Carte in scadenza nei prossimi 7 giorni» o «Carte già scadute» cambia di conseguenza; la somma delle due non scende se non archivi lemmi.
6. **Costanza**: dopo una sessione oggi la serie è almeno «1 giorno» e l'ultimo quadrato della griglia (con il bordo) è colorato. Se ieri non hai studiato, la serie riparte da 1; se hai studiato ieri ma non ancora oggi, la serie di ieri è ancora visibile. Un quadrato più scuro corrisponde a più risposte (il testo del quadrato dice giorno e numero di risposte al lettore di schermo).
7. **Mezzanotte**: studia alle 23:50 e di nuovo dopo le 00:00 (ora del telefono): le risposte vanno in due giorni diversi, «Risposte di oggi» riparte da quelle dopo mezzanotte e la serie sale di uno.
8. **Tempo**: avvia una sessione, aspetta circa due minuti e tocca **Termina**: «Studio negli ultimi 7 giorni» aumenta di circa 2 minuti. Chiudi l'app a metà di una sessione senza terminarla: quel tempo non viene contato.
9. **Errori ricorrenti**: sbaglia più volte la stessa carta (scelta sbagliata o «Di nuovo»): il lemma compare in lista con il carattere cinese **e il pinyin** e «Di nuovo: N volte»; la lista è in ordine decrescente e al massimo di 10 lemmi. Toccando un lemma si apre la sua scheda. Senza errori compare «Nessun errore negli ultimi 30 giorni».
10. **Lingua e tema**: passa a English in Impostazioni: tutti i testi della pagina cambiano; con il tema scuro i quadrati della griglia restano distinguibili e il testo leggibile.
11. **Rapidità e offline**: con almeno qualche migliaio di risposte (o dopo mesi di uso) la pagina si apre senza attese percepibili; in modalità aereo funziona uguale.
12. **Tono**: nessuna schermata usa colori di allarme, punteggi o confronti: i numeri sono neutri.

## 13. Import da Hanzi SRS (fase 4)

**Da fare sul telefono con il tuo backup personale di Hanzi SRS. Il file resta sul telefono: non va mai caricato nel repository, allegato a una issue o inviato a qualcuno.** L'import avviene tutto nel browser.

Prima:

- esporta il backup dalla vecchia app e tienilo nella memoria del telefono;
- in Hanzi Studio fai Importa ed esporta → **Esporta JSON** (con gli audio, se ne hai), per avere una copia tua oltre a quella automatica;
- se puoi, prova prima su un'installazione con l'archivio vuoto (per esempio un altro browser) e poi su quella di tutti i giorni.

1. **Ingresso**: Archivio → Importa ed esporta → **Importa da Hanzi SRS** apre la pagina in tre passi. Scegliendo un file che non è il backup (per esempio un CSV o l'export JSON di Hanzi Studio) compare un messaggio chiaro e nessuna anteprima.
2. **Anteprima**: con il backup reale compaiono i conteggi: lemmi nuovi, frasi, stati di ripasso, risposte, testi lunghi. Annota questi valori:
   - i **tipi di risposta (k)**, con il numero di casi per tipo;
   - i **voti convertiti** (0 → 1 e 5 → 4) e i voti vuoti esclusi;
   - i numeri dei **problemi**.

   Le competenze sono fisse: tutti gli stati e i ripassi vanno a **riconoscimento**. Non c'è nessuna scelta da fare.

   Controlla che le risposte importate più quelle segnalate (schede di frasi, voti non validi, schede inesistenti) siano circa 4.300 e che gli stati più i problemi sugli stati siano circa 1.629.

3. **Casi da controllare nell'anteprima**:
   - se il riepilogo mostra voti convertiti (0 → 1 o 5 → 4) in numero che non ti aspetti, **non confermare** e segnalalo: la scala del tuo backup potrebbe essere diversa;
   - se tra i tipi k compaiono valori diversi da `s`, annotali;
   - le chiavi `d_` sono nell'elenco dei problemi;
   - in ogni esempio di problema i caratteri cinesi sono accompagnati dal pinyin, o da «(senza pinyin)».
4. **Nessuna scrittura prima della conferma**: torna all'Archivio senza confermare; il numero di lemmi è quello di prima.
5. **Conferma**: premi **Conferma l'import**.
   - Parte il download della copia di sicurezza `hanzi-studio_copia-sicurezza_….json`.
   - Compare «Import da Hanzi SRS completato» con gli stessi numeri dell'anteprima.
   - L'operazione dura al massimo qualche secondo e l'app non si blocca.
6. **Archivio**: il numero di lemmi è cresciuto dei «lemmi nuovi».
   - Apri tre lemmi che conosci: caratteri, pinyin, significato, categoria, tag e frase d'esempio corrispondono alla vecchia app.
   - Filtra per tag `da-completare`: compaiono i lemmi senza pinyin o traduzione.
7. **Ripasso e Statistiche**:
   - Oggi mostra ripassi in scadenza nella competenza riconoscimento, senza consumare il limite dei nuovi lemmi.
   - Statistiche: «appresi» per livello (senza livello) è circa il numero di stati importati, e lo storico recente compare nella griglia di costanza.
   - Fai un ripasso di un lemma importato: l'intervallo proposto è coerente con quello della vecchia app, non riparte da zero.
8. **Seconda importazione**: importa di nuovo lo stesso file. L'anteprima mostra 0 lemmi nuovi e tutto «già presente»; dopo la conferma i conteggi dell'Archivio non cambiano.
9. **Offline**: con la modalità aereo l'intero import funziona uguale.

## 14. Modello HSK 3.0 e scrittura a mano (fase 5)

Da fare sul telefono, con l'app installata (PWA) e l'archivio reale.

1. **Migrazione HSK**: dopo l'aggiornamento, in Archivio nessun lemma ha più un livello HSK 1–6 di prima. Filtra per tag `hsk2.0-1`: compaiono i lemmi che prima erano HSK 1. In Statistiche, le righe vanno da HSK 1 a HSK 9.
2. **Livello manuale**: modifica un lemma e imposta il livello 7. Il modulo offre i livelli da 1 a 9; il lemma mostra «HSK 7».
3. **Area di scrittura**: in Allenamento scegli solo «Scrittura». Scrivi un carattere che conosci (per esempio 十) con il dito, nell'ordine giusto. I tratti sono fluidi, ogni tratto accettato resta disegnato, e alla fine compare «Corretto» con il carattere e il pinyin nel riquadro di riferimento. Scegli «Bene».
4. **Errore di ordine**: con un carattere a due o più tratti, disegna per primo un tratto che viene dopo. Compare «errore di ordine»; premi «Non lo so». Compaiono «Sbagliato · errore grafico», il carattere corretto con il pinyin e «Avanti». La risposta conta come «Di nuovo».
5. **Cancellazioni**: disegna due tratti giusti, premi «Cancella ultimo tratto» (il conteggio scende di uno), poi «Cancella tutto» (torna a 0). Mentre disegni, la pagina non scorre e lo swipe del ripasso non scatta.
6. **Schermo intero**: «Schermo intero» ingrandisce l'area; «Metà schermo» la riporta com'era. Il disegno funziona in entrambi i casi e in verticale e orizzontale.
7. **Candidati e tempo**: alla fine compaiono 3 candidati con il pinyin. Toccandone uno, l'app dice se è il carattere atteso. Il tempo di riconoscimento mostrato è sotto 1 secondo (atteso: pochi millisecondi). Annota il valore e il modello del telefono.
8. **Ordine dei tratti**: «Mostra l'ordine dei tratti» anima il carattere. Con «riduci movimento» attivo nel telefono, il carattere compare senza animazione.
9. **Offline**: con la modalità aereo, i caratteri già scritti una volta funzionano. Un carattere mai usato mostra «Dati dei tratti non disponibili» e si può rispondere «Non lo so».
10. **Stato di ripasso**: in Oggi compare «Scrittura» tra le competenze in scadenza il giorno dopo per i lemmi scritti; il riconoscimento degli stessi lemmi non cambia.

## 15. Ripasso infinito e scrittura (fase 6)

Da fare sul telefono, con l'app installata (PWA) e l'archivio reale.

1. **Ripassa ancora**: dopo aver finito il ripasso di Oggi, in Allenamento premi «Ripassa ancora». Compaiono carte già studiate e non scadute; rispondi a 5 carte e premi «Termina». Il riepilogo mostra «Revisioni regolari: 0» e «Revisioni extra: 5».
2. **Scadenze invariate**: torna a Oggi. Il numero di ripassi in scadenza è lo stesso di prima della sessione extra.
3. **Statistiche**: il riquadro «Revisioni extra» mostra 5 oggi; le statistiche di ripasso regolare non cambiano.
4. **Limite giornaliero**: in Impostazioni metti «Revisioni extra al giorno» a 5 e riapri «Ripassa ancora»: compare il messaggio del limite raggiunto.
5. **Scrittura, risposta giusta**: in Allenamento premi «Inizia la scrittura». Con la tastiera cinese scrivi la parola richiesta e premi «Verifica»: compare «Giusto!» con la parola e il pinyin (se attivo); scegli «Bene».
6. **Scrittura, errore**: scrivi il pinyin invece dei caratteri, o un'altra parola dell'archivio. Compare «Sbagliato» con il tipo di errore (pinyin o significato) e «Avanti»; la risposta vale «Di nuovo».
7. **Da verificare e contestazione**: in una traduzione scrivi una frase corretta ma diversa dall'esempio. Compare «Da verificare»; premi «Contesto: è giusta» e scegli il voto. Ripeti più avanti la stessa frase: ora è «Giusto!». In Statistiche «Contestazioni» vale 1.
8. **Tastiera e swipe**: mentre scrivi nella casella, lo spazio e i numeri non attivano le scorciatoie e lo swipe non scatta. Con la modalità aereo tutto funziona uguale.

## 16. Lettore di testi (fase 7a)

Da fare sul telefono, con l'app installata (PWA) e l'archivio reale.

1. **Nuovo testo**: in Immersione premi «Nuovo testo», incolla un breve testo cinese, scrivi titolo e fonte («scritto da me») e salva. Si apre il lettore; senza fonte compare un errore e non si salva.
2. **Import da file**: scegli un file `.txt` dal telefono. Titolo e testo si riempiono; un file di altro tipo dà un messaggio chiaro.
3. **Metadati**: in alto compaiono livello stimato (o «senza stima»), lunghezza, parole nuove e percentuale di parole note, coerenti con il testo.
4. **Colori e soglia**: le parole fuori archivio hanno sfondo rosso e sottolineatura punteggiata; quelle note nessuno sfondo. Spostando la soglia verso 1 giorno, la percentuale di parole note sale.
5. **Tocco**: tocca una parola nota. Compare la scheda laterale con pinyin e significato, e il testo resta visibile e nella stessa posizione.
6. **Pressione prolungata**: tieni premuta una parola rossa per circa mezzo secondo. Si apre «Aggiungi»; inserisci il significato e conferma. La parola diventa «non ancora studiata» e in Archivio compare il lemma, con il tag `da-completare` se manca il pinyin. Il menu del browser non si apre e il testo non viene selezionato.
7. **Pinyin per frase**: il pulsante 拼 accanto a una frase mostra o nasconde il pinyin solo di quella frase.
8. **Estensiva**: in modalità estensiva restano evidenziate solo le parole fuori archivio, e la scheda è breve.
9. **Dopo il ripasso**: finisci una sessione in Oggi. Nel riepilogo compare «Leggi ora» con un testo breve che contiene i lemmi ripassati (oppure le loro frasi d'esempio).
10. **Offline**: con la modalità aereo il lettore e l'aggiunta di parole funzionano uguale.

## 17. Ascolto (fase 7b)

Da fare sul telefono, con l'app installata (PWA). Usa solo file audio tuoi o di un dataset con licenza esplicita.

1. **Import con metadati**: in Allenamento apri «Ascolto» e scegli due file audio. Senza fonte e licenza, «Importa» mostra un errore e non importa nulla. Con fonte e licenza i file compaiono nell'elenco con «Fonte · licenza».
2. **Attribuzione**: scegli la licenza CC BY: il campo diventa «Parlante o autore (richiesto dalla licenza)» e senza nome l'import si rifiuta.
3. **Abbinamento**: un file chiamato con i caratteri di un lemma (per esempio `你好.mp3`) viene proposto da solo; un nome qualsiasi dice «Nessuna corrispondenza» finché non scrivi i caratteri del lemma.
4. **Lettore**: «Ascolta» riproduce il file. Con la velocità a 0,7 si sente più lento, a 1,2 più veloce. «Pausa» ferma, «Da capo» riparte dall'inizio, «Ripeti di continuo» lo ripete.
5. **Esercizio**: «Inizia l'ascolto» propone i lemmi con audio. Al primo ascolto è a scelta; dal ripasso successivo compare il dettato. Scrivi il pinyin con il tono sbagliato: compare «Confusione tonale» e la risposta vale «Di nuovo».
6. **Lemma senza audio**: apri in Archivio un lemma senza audio: c'è scritto «Questo lemma non ha audio» con il link per importarlo. Nell'area Ascolto, «Lemmi senza audio» lo elenca.
7. **Spazio**: metti il limite a 10 MB e prova a importare file che lo superano: compare «Spazio per gli audio esaurito».
8. **Offline**: con la modalità aereo, gli audio importati si ascoltano e gli esercizi funzionano.
9. **Backup**: «Esporta JSON» da Archivio → Importa ed esporta. Il file è piccolo (niente audio; per averli c'è «Esporta JSON con gli audio»), e dopo un ripristino gli audio locali restano.
10. **Audio di prima**: se avevi audio personali caricati prima dell'aggiornamento, compaiono con «Fonte e licenza mancanti». Dopo averle completate entrano negli esercizi.

## 18. Grammatica (fase 7c)

1. **Schede**: Archivio → «Grammatica» mostra 12 strutture con livello e «Da verificare». Una scheda ha spiegazione, condizioni, registro, esempi con pinyin, esempi contrastivi, interferenza, lemmi collegati e cronologia; cambiando lingua in inglese, il testo delle schede è in inglese.
2. **Lemma collegato**: se nell'archivio c'è 把, la scheda di 把 lo collega con un link; se manca, dice «non è nell'archivio».
3. **Sequenza**: «Esercitati» propone i quattro esercizi in ordine; i passi fatti si attenuano. Il riordino si fa toccando i segmenti, toccando di nuovo un segmento lo si toglie.
4. **Errore**: una scelta sbagliata nel riconoscimento mostra la categoria; alla fine il voto è solo «Di nuovo».
5. **Traduzione da verificare**: una traduzione corretta ma diversa mostra la risposta attesa e i pulsanti «È giusta» e le categorie d'errore.
6. **Produzione**: senza 就 nella frase di 既然…就… compare «Manca: 就».
7. **Cronologia**: dopo aver registrato, la scheda mostra data, voto e categorie d'errore; Allenamento → Grammatica non propone più la struttura fino alla scadenza.
8. **Backup**: dopo un export e un ripristino, stati e cronologia della grammatica ci sono ancora.
9. **Tastiera cinese**: la traduzione e la produzione funzionano con l'input pinyin del telefono.

## 19. Ripasso veloce (R1)

Da fare sul telefono, con l'app installata. Servono almeno 10 parole già studiate che scadono oggi (o usa «Allenamento» con «Riconoscimento»).

1. **Un tocco gira la carta**: apri un ripasso. Non c'è nessun pulsante «Mostra la risposta»: sotto la carta c'è solo la scritta «Tocca la carta per girarla». Tocca la carta: si gira e compaiono i quattro voti.
2. **Swipe in diagonale** (carta girata): trascina il dito in diagonale, senza alzarlo fino alla fine.
   - in basso a sinistra = **Di nuovo** (voto 1, «Non la so»);
   - in alto a sinistra = **Difficile** (2);
   - in basso a destra = **Bene** (3);
   - in alto a destra = **Facile** (4).
     Controlla che la carta successiva compaia subito e che il contatore in alto salga di uno.
3. **Swipe sbagliato**: trascina in orizzontale o in verticale senza diagonale, o troppo poco: non succede niente. Con la carta ancora da girare, uno swipe non vota.
4. **Nessuna attesa**: dopo il voto la carta nuova compare subito (nessuna pausa, nessun «Caricamento»). Dai 5 voti di fila più in fretta che puoi: nessuno viene perso (il contatore sale ogni volta).
5. **Annulla**: premi «Annulla ultima risposta». Torna la stessa carta e il contatore scende. Prova anche a premere Annulla subito dopo un voto veloce.
6. **Tastiera** (con una tastiera Bluetooth o sul computer): Spazio o Invio girano la carta; 1, 2, 3, 4 votano come lo swipe; Backspace o Z annullano l'ultimo voto.
7. **Impostazioni → Ripasso**: lo swipe è acceso. Sposta la «Sensibilità dello swipe»: con un valore alto serve trascinare di più. Cambia una direzione (per esempio «Destra-alto» = Difficile), torna al ripasso e controlla che la diagonale dia il nuovo voto. «Ripristina le direzioni predefinite» rimette le quattro di sopra. Spegnendo lo swipe, restano il tocco per girare e i pulsanti.
8. **Ripasso infinito**: ripeti i punti 1–5 in Allenamento → «Ripassa ancora». Vale lo stesso.
9. **Esercizi scritti**: in Impostazioni → Ripasso → Modalità attive togli «Scrittura —» (a mano) e «Scrittura (produzione)»: nel ripasso di Oggi non compaiono più né la scrittura a mano né la scrittura con la tastiera. Toglila anche dall'Ascolto per non avere il dettato. Rimettili e tornano.
10. **Salvataggio**: metti il telefono in modalità aereo e vota 3 carte: tutto funziona (l'archivio è sul telefono). Chiudi la sessione con «Termina», apri Oggi: le carte viste sono 3.
11. **Se qualcosa non si salva** (raro): sotto la carta compare un avviso rosso. L'app riprova da sola; se non ci riesce c'è il pulsante «Riprova a salvare». Annota il testo dell'avviso.

## 20. Livello HSK su ogni parola, griglia, Bozze (R2)

Da fare sul telefono, con l'app installata (PWA). Il primo avvio dopo l'aggiornamento fa una **copia di sicurezza automatica** e poi assegna il livello a tutte le parole: aspetta qualche secondo, poi controlla.

1. **Primo avvio**: apri l'app. Non compare nessun errore. In Impostazioni → «Copie di sicurezza prima degli aggiornamenti» c'è una riga con la data di oggi e «dalla versione 8 alla 9». Con «Scarica» salvi la copia come file (tienila).
2. **Livelli assegnati**: in Archivio apri una parola comune (per esempio 朋友): ha «HSK 1» senza che tu l'abbia scritto. Una parola che avevi già con un livello tuo lo conserva.
3. **Fuori lista**: apri Archivio → Filtri → «Lista HSK 3.0» → «fuori lista»: vedi le parole che non sono nella lista ufficiale, con il segno «fuori lista». Sono anche in Bozze.
4. **Griglia**: Archivio → «Griglia HSK». Tocca «HSK 1» per aprirlo. Caselle piene = parole iniziate (almeno un ripasso); con puntino = aggiunte ma mai studiate; grigie = non ci sono. «HSK 7–9» è un gruppo solo: la lista non distingue 7, 8 e 9.
5. **Studia**: tocca una casella grigia, poi «Studia». Compare «Aggiunta. La trovi nelle Bozze» e la casella ora ha il puntino.
6. **Bozze**: Archivio → «Bozze». La parola appena aggiunta è lì con «manca il significato».
7. **Copia per l'AI**: in Bozze premi «Copia tutto per l'AI», apri un'AI e incolla. Il prompt si può cambiare in «Testo del prompt» (si salva da solo; «Ripristina» torna al testo predefinito). Dalla sezione 24 il formato è quello con i punti e virgola, non più il JSON.
8. **Risposta dell'AI**: incolla la risposta in «Incolla la risposta dell'AI» e premi «Leggi la risposta, per aggiungere quei contenuti». Se una riga è sbagliata vedi «Riga N» e non cambia niente. Se è giusta vedi l'anteprima. Solo con «Conferma e aggiungi» le modifiche vengono scritte.
9. **Aggiunta automatica**: se le parole nuove (senza ripassi) sono meno di 10, aprendo «Oggi» ne compaiono altre 10 e la Home dice «Ho aggiunto 10 parole HSK (livello 1) il …». Se ne hai già 10 o più non aggiunge niente. In Impostazioni → «Parole HSK aggiunte da sole» puoi spegnerla o cambiare la soglia.
10. **Copia dall'Archivio**: in Archivio premi «Seleziona», tocca alcune parole, poi «Copia selezionate» (una parola per riga) oppure «Copia prompt impaginazione». Incolla in un'app di note per controllare.
11. **Offline**: con la modalità aereo la griglia, «Studia» e le Bozze funzionano uguale (la lista è nell'app).

## 23. Home: anello, obiettivi, serie e progressi (PR C)

Da fare sul telefono.

1. **Anello**: in alto in Home c'è il cerchio con la percentuale di oggi e «X di Y». Ogni ripasso fatto lo fa salire.
2. **Serie**: accanto al cerchio c'è il numero di giorni di fila con almeno un ripasso. Se oggi non hai ancora ripassato, la serie non si rompe.
3. **Pulsanti**: «Inizia ripasso» (se c'è qualcosa in scadenza), «Ripasso infinito», «Scrittura».
4. **Filtro**: in «Su cosa lavorare» scegli una categoria, poi tocca «Inizia ripasso»: le parole nuove di quella categoria vengono prima.
5. **Obiettivi**: nuove parole, ripassi e scrittura, con «X / Y» e quanto manca.
6. **Impostazioni → Obiettivi del giorno**: il target di scrittura è 10 di default. Cambialo (per esempio in 25) e torna in Home: il totale dell'anello cambia.
7. **Progressi**: «Oggi hai imparato N parole» e «Oggi hai consolidato N parole», che si aggiornano dopo un ripasso.

## 22. Barra in basso con cinque sezioni (PR B)

Da fare sul telefono.

1. **Cinque voci**: in basso leggi, in ordine, Allenamento, Home, Bozze, Archivio, Statistiche. Non c'è più «Immersione» né «Oggi».
2. **Allenamento**: tocca Allenamento. In fondo alla pagina c'è la card «Immersione»: tocca «Apri l'immersione» e leggi il lettore di testi.
3. **Bozze**: tocca Bozze. Si apre la pagina delle parole da completare.
4. **Home**: tocca Home. È la schermata del giorno di prima.
5. **Percorsi vecchi**: se avevi un segnalibro su un indirizzo come `/archivio/bozze`, si apre ancora.

## 24. Bozze: «+», formato con punto e virgola, copia e cancellazione (PR D)

Dipende da PR B (la pagina Bozze è in barra in basso). Da fare sul telefono.

1. **«+»**: in Bozze tocca il segno più in alto. Compare il menu con Parola, Frase e Testo. Parola apre il modulo per una parola nuova, Frase e Testo aprono la pagina dei testi.
2. **Copia**: tocca «Copia tutto per l'AI». Compare «Copiato». Incolla in una nota: deve iniziare con «Sei un assistente per un'app di studio del cinese».
3. **Testo del prompt**: apri «Testo del prompt», cambia una parola, torna in Bozze e riapri: la modifica è rimasta. «Ripristina il testo predefinito» la toglie.
4. **Riga sbagliata**: incolla `学生;xuésheng;HSK1` (tre campi, manca la traduzione) e tocca «Leggi la risposta…». Compare «Riga 1: servono 4 campi…». Nessuna parola viene aggiunta.
5. **Riga giusta**: incolla `学生;xuésheng;HSK1;studente (人). 我是学生。` e tocca «Leggi la risposta…». Compare l'anteprima con «nuova» o «esistente» per ogni campo.
6. **Conferma**: tocca «Conferma e aggiungi 1 voce». Compare «Fatto»; la parola è in archivio con la frase d'esempio.
7. **Lista**: ogni voce mostra parola, pinyin, data di aggiunta, la matita (modifica) e il cestino. Il cestino chiede conferma e toglie la parola dalle Bozze (resta nel registro).

## 25. Archivio: Aggiungi, Leggi un testo (PR E)

Dipende da PR B (barra in basso) e PR D (Bozze, a cui rimandano le parole nuove). Da fare sul telefono.

1. **Aggiungi**: in Archivio tocca «Aggiungi». Incolla un testo cinese, scrivi la fonte, tocca «Salva come testo»: si apre il testo nel lettore.
2. **File .txt**: tocca «Allega un file» e scegli un .txt. Il testo compare nella casella e il titolo prende il nome del file.
3. **File .xlsx**: allega un foglio di calcolo. Ogni riga di ogni foglio diventa una riga di testo, con le celle separate da tab.
4. **Formato sbagliato**: allega un .pdf. Compare «Formato non supportato» e nulla cambia.
5. **Prompt**: tocca «Copia prompt di impaginazione». Compare «Copiato».
6. **Leggi un testo**: in Archivio tocca «Leggi un testo». Incolla una frase, tocca «Controlla il testo».
7. **Parole nuove**: le parole che non sono in archivio sono sottolineate. Il conteggio «Parole nuove» è sotto il testo. Tocca una parola sottolineata: si apre Bozze.
8. **Salva testo**: scrivi la fonte e tocca «Salva testo». Il testo è in Immersione, con il titolo scelto.
9. **Ricerca e selezione** (già presenti): in Archivio cerca una parola, poi «Seleziona», «Seleziona tutte», «Copia selezionate».

Limiti dichiarati: le parole sconosciute di più caratteri compaiono come singoli caratteri (la divisione usa solo l'archivio). Non ci sono ancora stella dei preferiti, icona audio nella lista, filtro dedicato e collegamento «Vedi progressi» dal dizionario: sono nella lista di PR E da completare.

## 21. Colori per sezione e per competenza (PR A)

Da fare sul telefono, con l'app aperta.

1. **Barra in basso**: ogni voce ha il suo colore quando è attiva. Allenamento è rosso, Oggi è verde-acqua, Immersione e Archivio sono blu, Statistiche è verde.
2. **Tema scuro**: in Impostazioni → Tema scegli «Scuro». I colori restano leggibili e le voci attive si distinguono dalle altre.
3. **Contrasto**: le scritte grigie della barra si leggono anche con il sole. Se una scritta non si legge, scrivilo nella PR.
4. **Competenze**: la scelta dei colori per competenza è pronta nel codice, ma non ancora visibile nelle schermate: la userà la PR Home.

## 26. Dizionario personale: preferiti, audio, conteggio HSK (PR E2)

Da fare sul telefono.

1. In Archivio ogni parola ha una stella a destra. Toccala: diventa piena. Toccala ancora: si svuota.
2. Il preferito resta anche se modifichi la parola (scheda → modifica → salva).
3. Tocca **Solo preferiti** in alto: la lista mostra solo le stelle piene. Tocca di nuovo per tornare a tutte.
4. Le parole con un audio importato hanno l'icona dell'altoparlante nella riga.
5. Sotto il conteggio c'è «con livello HSK»: quante parole della lista hanno un livello.
6. **Vedi progressi HSK** apre la griglia HSK.
7. Con **Seleziona** attivo la stella scompare: lì un tocco seleziona la parola.

## 27. Statistiche: riquadri, schede HSK cliccabili (PR F)

Da fare sul telefono.

1. Apri **Statistiche**. Il riquadro «Riquadri» mostra quattro numeri: da iniziare, in apprendimento, consolidate, più difficili.
2. Tocca «Consolidate»: sotto compare l'elenco delle parole consolidate. Tocca di nuovo per chiudere.
3. Tocca «Più difficili»: compare l'elenco delle parole con errori recenti.
4. Sotto c'è una colonna per settimana: quante parole consolidate hai incontrato per la prima volta in ogni settimana. L'ultima colonna è questa settimana.
5. Nel riquadro «Per livello HSK» tocca una scheda (per esempio HSK 1): si apre l'elenco delle sue parole con lo stato.
6. Scrivi nel campo «Filtra» un pezzo di parola, di pinyin o di significato: l'elenco si restringe. Senza corrispondenze compare «Nessuna parola corrisponde».

## 28. Allenamento: scrittura dei caratteri, altri esercizi in arrivo, CSV dei testi (PR G)

Da fare sul telefono.

1. Apri **Allenamento**. Trovi la card «Scrittura dei caratteri». Tocca «Apri la scrittura».
2. Scegli quante parole (5, 10, 15), il livello HSK e, se vuoi, la categoria. Tocca «Crea l'esercizio».
3. Tocca «Copia il prompt per l'AI» e incollalo nell'app dell'AI. Incolla la sua risposta nella casella e tocca «Controlla la risposta».
4. Se la risposta manca di un blocco o di un ID, compare l'elenco degli errori e non si salva nulla. Tocca «Torna a incollare la risposta» e correggi.
5. Con una risposta giusta compaiono le frasi. Tocca «Salva in archivio» (il testo va in Immersione, con la fonte «Generato con AI: da verificare») oppure «Inizia esercizio», oppure «Non salvare».
6. Nell'esercizio la parola è sostituita da ＿＿. Scrivi la parola nel riquadro. Dopo la scrittura compare il pinyin della frase.
7. Alla fine c'è il confronto: quante corrette, quali sbagliate. Questo esercizio non cambia i ripassi.
8. In fondo ad Allenamento: «Altri esercizi» (accoppia veloce, quiz con scelta del pinyin, traduzione, frasi) sono «in arrivo».
9. In Immersione → **Esporta CSV** scarica i testi; **Importa CSV** li riporta. Le righe senza titolo, fonte o testo vengono saltate e numerate.

## 29. Risposte a sezioni numerate: accoppiamento per numero (PR H)

Da fare sul telefono.

1. In Allenamento → **Scrittura dei caratteri**, crea l'esercizio e incolla una risposta con le sezioni numerate: `TESTO:` poi `1. …`, `2. …`; `PINYIN:` con gli stessi numeri; `TRADUZIONE:` con gli stessi numeri.
2. Se il pinyin ha numeri diversi dal testo (per esempio manca il 2), compare «frase 2: manca il pinyin 2 in PINYIN». Non si applica nulla e nessuna frase viene accoppiata in ordine.
3. Se una riga non ha il numero, compare «la riga … non ha il numero».
4. Con i numeri giusti l'esercizio parte e ogni pinyin è quello della sua frase, anche se nella risposta arriva in un altro ordine.

## 30. Impostazioni: gruppi apribili e profili di studio (PR I)

Da fare sul telefono.

1. Apri **Impostazioni**. Le sezioni sono gruppi che si aprono e chiudono: «Aspetto e visualizzazione», «Ripasso e obiettivi», «Dati e backup».
2. In «Ripasso e obiettivi» ci sono i **Profili di studio**: Consigliato, Intensivo, Rilassato, Solo ripasso. Tocca un profilo: diventa quello attivo e cambiano i nuovi lemmi al giorno e i ripassi extra.
3. Rilassato imposta anche la pausa ogni 20 minuti.
4. Cambia a mano un numero (per esempio i nuovi lemmi al giorno): il profilo diventa «Personalizzato».
5. La ritenzione obiettivo (90, 92, 85%) è indicata ma non ancora applicata.

## 31. Approfondimento, griglia di costanza, voce sintetica (PR J)

Da fare sul telefono.

1. Apri **Statistiche** e tocca «Approfondimento». Il primo grafico mostra una barra per giorno negli ultimi 30 giorni; la barra più a destra è oggi. Tocca una barra per la data e il numero.
2. «Qualità per competenza» mostra una barra per ogni competenza: la percentuale di risposte Bene o Facile.
3. «Perché la griglia può sembrare vuota» spiega la griglia di costanza.
4. Un giorno in cui hai fatto solo ripasso infinito ora compare nella griglia e non interrompe la serie. Prima non compariva.
5. Apri una parola senza audio importato: sotto c'è «Ascolta (voce sintetica)». La scritta accanto dice che è la voce del dispositivo, non una registrazione. Se il telefono non ha la voce, il pulsante non c'è.

## 32. Stile della vecchia app: colori, titoli, tendine (PR K)

Da fare sul telefono.

1. Apri **Statistiche**: il titolo è grande, con una barra verde a sinistra.
2. Apri **Archivio** → **Griglia HSK**: il titolo ha una barra blu e a sinistra c'è un pulsante quadrato con la freccia indietro.
3. Cambia il tema (Impostazioni → Aspetto): chiaro e scuro devono restare leggibili, con lo sfondo caldo come nella vecchia app.
4. Le tendine (per esempio il periodo in Statistiche) occupano tutta la larghezza e hanno la freccia.

## 33. Flashcard: modo con colore, sottotitoli di voto (PR L)

Automatici: `RatingBar.test.tsx` (quattro voti con sottotitolo, voto al clic, pulsanti disabilitati); `StudyRunner.test.tsx` (avanzamento «1/4», modo e livello HSK nella sessione; swipe e tastiera invariati).

Da provare dal telefono:

1. Apri Allenamento e avvia una sessione: in alto c'è la pillola con il nome del modo e, sotto, «… · HSK n» (o «senza livello»).
2. Il bordo superiore della carta e la pillola prendono il colore del modo (riconoscimento blu, produzione viola, pinyin arancio, ascolto verde-acqua).
3. Il contatore è «N/M», non «N di M».
4. I quattro pulsanti di voto mostrano sotto il nome: di nuovo, la so poco, abbastanza, subito.
5. Con la carta girata, uno swipe nelle quattro diagonali vota come prima.

Fuori da questa PR: Gira / Salta per ora / Scheda in fondo alla carta, la X quadrata in alto a sinistra e i filtri a chip restano per una PR successiva (vedi nota nella descrizione).

## 34. Fronte e retro: pinyin per tono, audio sul fronte (PR M)

Automatici: `Pinyin.test.tsx` (sillabe colorate per tono, con segni, con cifre e con ü, testo senza toni neutro); `ExerciseCard.test.tsx` (riconoscimento: sul fronte solo il carattere, sul retro pinyin e significato; senza audio il fronte lo dice); `contrasto.test.ts` (colori dei toni su superficie).

Da provare dal telefono:

1. Nel ripasso riconoscimento e pinyin, sul fronte sotto il carattere c'è «Questo lemma non ha audio.» se la parola non ha un audio importato, con il pulsante «Ascolta» della voce del dispositivo.
2. Girando la carta, il pinyin compare con le sillabe colorate: 1 rosso, 2 arancio, 3 verde, 4 blu, neutro grigio.
3. Il fronte non mostra mai significato né pinyin prima di girare.

Fuori da questa PR: fronte e retro specifici di produzione, pinyin e ascolto, e il pulsante «Cerca immagine» (vedi descrizione).

## 35. Griglia HSK: dimensione delle caselle, stati, foglio del tocco (PR O)

Automatici: `e2e/hsk-stile.spec.ts` (Piccoli / Medi / Grandi cambiano la griglia e il pulsante attivo; il tocco su una casella grigia mostra la fonte «CC-CEDICT · HSK 3.0 livello N» e «Non ancora tra le tue parole.»); `e2e/hsk.spec.ts` (Studia e Bozze invariati).

Da provare dal telefono:

1. Apri Archivio → Griglia HSK e apri un livello.
2. Sopra la griglia ci sono Piccoli / Medi / Grandi: la casella cambia dimensione e il pulsante attivo ha il bordo verde.
3. Le caselle iniziate sono verdi con il segno di spunta; quelle in lista ma non studiate hanno il punto; le non aggiunte sono tratteggiate.
4. Tocca una casella tratteggiata: il foglio mostra il carattere, il pinyin, il significato e «Studia».

Fuori da questa PR: la scelta dei livelli come pulsanti 1–6 e 7–9 a tutta larghezza, e i tocchi su caselle già in lista che aprono la scheda della parola (come prima).

## 36. Foglio della parola: pressione prolungata in sessione (PR N)

Automatici: `e2e/foglio-parola.spec.ts` (tocco breve gira la carta; pressione ferma apre il foglio con Modifica e Approfondisci; Preferita si segna; Archivia chiude il foglio e la sessione prosegue).

Da provare dal telefono:

1. Durante una sessione, tieni premuto il dito sulla carta per mezzo secondo: si apre il foglio dal basso.
2. Il foglio mostra il carattere grande, il pinyin con i toni colorati, il significato e il pulsante X.
3. «Modifica» apre il modulo del lemma; «Approfondisci» apre la scheda; «Preferita» segna la stella.
4. «Archivia» toglie la parola dalla sessione e passa alla carta successiva.

Fuori da questa PR: le schede «Ripasso per versione» e «Note» nel foglio, e il «Cerca immagine» (vedi descrizione).

## 37. Scrittura in stile vecchia app (PR Q)

Automatici: `e2e/scrittura-stile.spec.ts` (intestazione «Scrittura dei caratteri» con barra nel colore dell'area, pulsante indietro quadrato che torna in Allenamento); `e2e/scrittura.spec.ts` invariato (funzione e numerazione).

Da provare dal telefono:

1. Allenamento → Scrittura: il titolo ha la barra verde-acqua a sinistra e, in alto, il pulsante indietro quadrato.
2. I pulsanti principali sono nel colore dell'area Scrittura; quelli secondari hanno il bordo nello stesso colore.
3. Il comportamento è identico a prima: stessi passaggi, stessa numerazione delle frasi.

## 38. Statistiche: schede e riquadri del riepilogo (PR P1)

Automatici: `src/core/statsTiles.test.ts` (13 riquadri nell'ordine, percentuali, «–» senza dati); `src/core/statsBoxes.test.ts` (apprese in 7 e 30 giorni); `e2e/statistiche-andamento.spec.ts` (due schede, 13 riquadri, riga di riepilogo, passaggio a Parole HSK); `e2e/statistiche.spec.ts` e `statistiche-riquadri.spec.ts` aggiornati alla scheda.

Da provare dal telefono:

1. Apri Statistiche: in alto ci sono due schede, Andamento (attiva) e Parole HSK.
2. In Andamento: 13 riquadri in tre colonne, nell'ordine totali, nuove, in apprendimento, consolidate, da ripassare, da recuperare, qualità SRS, corrette esercizi, dimenticate, apprese 7 giorni, apprese 30 giorni, giorni di serie, saltate per ora.
3. Sotto i riquadri: «Tempo di studio (ultimi 7 giorni): N min · risposte negli ultimi 30 giorni: N».
4. In Parole HSK: livelli HSK e parole per stato.

Fuori da questa PR: il menu «Mese», i grafici SVG (PR P2), i riquadri cliccabili con l'elenco filtrato (PR P3), «saltate per ora» (il dato non è registrato).

## 39. Statistiche: grafici (PR P2)

Automatici: `src/core/statsCharts.test.ts` (ripassi per giorno, giorno locale, esiti, finestra di 14 giorni); `e2e/statistiche-andamento.spec.ts` (sei grafici con titolo, grafico SVG con testo alternativo, ritenzione per competenza come lista).

Da provare dal telefono:

1. Statistiche → Andamento: sotto i riquadri ci sono i grafici in quest'ordine: ripassi per giorno, ritenzione per competenza, ripasso infinito, avanzamento HSK, parole per stato, parole consolidate nel tempo.
2. Ripassi per giorno: barre verdi (ricordate) e rosse (non ricordate) per gli ultimi 14 giorni, con le date sotto.
3. Ritenzione: una barra per competenza con la percentuale; «–» dove non ci sono risposte.
4. Avanzamento HSK: barre verdi per i livelli 1–6 e la fascia 7–9, con «iniziate/totale».

Fuori da questa PR: il menu «Mese» (periodo), le giuste % e le parole del ripasso infinito (non ancora calcolate), i riquadri cliccabili con l'elenco filtrato (P3).

## 40. Statistiche: riquadri cliccabili e periodo (PR P3)

Automatici: `src/core/statsTiles.test.ts` (ogni elenco ha lo stesso numero del riquadro; le archiviate restano fuori; «da recuperare» conta tutti i lemmi, senza tetto); `e2e/statistiche-filtro.spec.ts` (riquadro che apre l'elenco, chiusura, periodo di 7 giorni nel grafico).

Da provare dal telefono:

1. In Andamento tocca un riquadro numerico (totali, nuove, in apprendimento, consolidate, da ripassare, da recuperare, dimenticate, apprese 7 o 30 giorni): sotto compare l'elenco delle parole, con lo stesso numero del riquadro.
2. Tocca di nuovo il riquadro per chiudere l'elenco.
3. Sopra il grafico «Ripassi per giorno» c'è il menu «Periodo»: Mese (predefinito), ultimi 14 o 7 giorni.

Fuori da questa PR: riquadri «qualità SRS %», «corrette esercizi %», «giorni di serie» e «saltate per ora» (non hanno un elenco di parole); il periodo non cambia i riquadri del riepilogo, solo il grafico dei ripassi per giorno.

## 41. Foglio della parola: ripasso per versione e note (PR N2)

Automatici: `e2e/foglio-parola.spec.ts` esteso (scheda «Ripasso per versione» con «non ancora studiata»; «Nessuna nota.»).

Da provare dal telefono:

1. Pressione prolungata sulla carta: nel foglio c'è «Ripasso per versione» con una riga per competenza.
2. Una competenza non ancora studiata dice «non ancora studiata»; una studiata mostra fase, prossimo ripasso, ripassi ed errori.
3. «Note» mostra il testo della nota del lemma, o «Nessuna nota.».

## 42. Griglia HSK: livelli come pulsanti (PR O2)

Automatici: `e2e/hsk.spec.ts`, `hsk-stile.spec.ts`, `bozze.spec.ts` aggiornati: si sceglie il livello con il pulsante, non con la sezione a fisarmonica.

Da provare dal telefono:

1. Archivio → Griglia HSK: sotto «HSK 3.0» ci sono i pulsanti 1–6 su una riga e «HSK 7–9» a tutta larghezza.
2. Tocca un livello: sotto compare la sua griglia, con il titolo e «iniziate · aggiunte · totale».
3. Tocca di nuovo lo stesso pulsante per chiudere la griglia.

## 43. Carta della sessione: barra, azioni, trascinamento (PR L2)

Automatici: `e2e/sessione-carta.spec.ts` (X quadrata in alto a sinistra con «Chiudi la sessione», avanzamento «N/M» a destra; azioni sotto la carta: Gira, Salta, Scheda, Nota, Preferita, Approfondisci, Annulla; Preferita si segna; la X torna ad Allenamento); `e2e/ripasso.spec.ts` (swipe e tastiera invariati).

Da provare dal telefono:

1. In alto: X quadrata a sinistra (torna ad Allenamento), «N/M» a destra.
2. Trascina la carta girata: segue il dito, ruota un po', e torna al centro se il gesto è corto; con un gesto lungo esce nella direzione del voto.
3. Sotto la carta: Gira, Salta per ora, Scheda; poi Nota, Preferita, Approfondisci; poi Annulla.

Fuori da questa PR: i filtri a chip (HSK, Stato, Contenuto, Apprendimento) e il checkbox «Disegna i toni», che richiedono una decisione di prodotto e un cambio di costruzione della coda (vedi descrizione).

## 44. Carta della sessione: filtri a chip (PR L3)

Automatici: `src/core/studyScope.test.ts` (filtro per livello, fascia 7–9 e stato; gli stati restano solo per le parole rimaste); `e2e/sessione-chip.spec.ts` (chip HSK e stato nell'URL, stato attivo, ritorno a «Tutti»).

Da provare dal telefono:

1. Sotto la barra in alto ci sono due righe di chip che scorrono in orizzontale: «Tutti», «HSK 1»…«HSK 6», «HSK 7–9»; poi «Tutti», «Nuove», «In apprendimento», «Consolidate».
2. Toccando un chip la sessione si ricostruisce con le sole parole che passano il filtro; il chip attivo ha il bordo rosso.
3. «Tutti» riporta alla sessione completa.

Fuori da questa PR: il chip «Contenuto» (categoria) e «Apprendimento» (modalità), e la checkbox «Disegna i toni» (vedi descrizione).

## 45. Protezione dei dati (ripristino e copie di sicurezza)

1. **Export**: in Archivio → Importa / esporta, sotto i pulsanti c'è scritto di quanto cresce il file con gli audio. Scarica sia «Esporta JSON» sia «Esporta JSON con gli audio».
2. **Anteprima**: aggiungi una parola, poi scegli il file in «Ripristina da un file JSON». L'anteprima dice «1 (tolti: 1)» nella riga Lemmi. Premi «Annulla»: non è cambiato nulla.
3. **Ripristino**: scegli di nuovo il file e conferma. La parola aggiunta sparisce, ripassi e testi sono quelli del file, gli audio si ascoltano ancora.
4. **Copia di sicurezza**: nell'elenco sotto c'è la copia appena fatta, con data, lemmi e dimensione. «Ripristina» riporta la parola aggiunta. «Elimina» chiede conferma.
5. **File rovinato**: apri il file con un editor di testo, cambia una lettera e salvalo. L'app lo rifiuta («Il codice di controllo non corrisponde») e l'archivio resta com'era.
6. **Due dispositivi** (dopo aver eseguito `0003_backups_device.sql`): in Impostazioni → Backup ogni riga dice «questo dispositivo» o «un altro dispositivo».

## 46. Catalogo di partenza (0.10.0)

Automatici: `e2e/catalogo.spec.ts`, `src/core/catalogo.test.ts`, `src/data/catalogo.test.ts`, `src/data/catalogoArchivio.test.ts`.

Da provare dal telefono:

1. **Archivio vuoto** (profilo nuovo): la Home propone «Inizia dal catalogo»; tocca un livello colorato.
2. **Parole**: scegline due, premi «Aggiungi» nella barra nera; ora hanno il segno «in archivio».
3. **Tutto il livello**: la conferma dice quante parole entrano; in Home le parole nuove di oggi restano nel limite.
4. **Dialogo**: accendi e spegni pinyin e traduzione, rispondi alla domanda, poi «Apri nel lettore». Rifallo: in Immersione il testo è uno solo.
5. **Errori tipici**: la frase sbagliata è in rosso con scritto «Frase sbagliata».
6. **Offline**: chiudi l'app dopo circa un minuto dal primo avvio, attiva la modalità aereo e riapri: il catalogo si legge.

## 47. Resoconto per il tutor

Automatici: `src/core/dailyReport.test.ts`, `src/data/dailyReport.test.ts`, `e2e/resoconto.spec.ts`.

Da provare dal telefono:

1. **Archivio → Importa / esporta → Resoconto per il tutor**: premi «Scarica il resoconto»; il file si chiama `hanzi-studio-report-` più la data di oggi.
2. **Copia**: premi «Copia resoconto» e incolla in un'altra app: il testo è completo, fino al blocco JSON.
3. **Giorno passato**: scegli ieri; tra le avvertenze c'è scritto che scadenze e istantanea sono quelle di adesso.
4. **Nota e risposte**: scrivi la nota, togli la spunta a «Le mie risposte ai contenuti» e copia: nel testo c'è solo la nota.

## 48. Contenuti dall'AI, ascolto, punti e dinastie (0.11.0)

Automatici: `e2e/tutor.spec.ts`, `e2e/punti.spec.ts`, `src/core/{activityImport,points,challenges,dynasties,similarity}.test.ts`.

Da provare dal telefono:

1. **Giro della sera**: Home → «Prepara il testo di domani» → scrivi la nota → «Copia le istruzioni» → incolla nella tua AI → copia la risposta → «Incolla» → «Aggiungi subito».
2. **Il giorno dopo**: la Home mostra il testo; «Comincia», tocca una parola, rispondi alle domande. Prova anche «Più tardi oggi».
3. **Ascolto**: Allenamento → solo «Ascolto»: una parola senza audio importato si sente con la voce del telefono, dichiarata come sintetica.
4. **Copia e incolla** su iPhone: alla prima lettura degli appunti il telefono chiede il permesso.
5. **Dinastie**: tocca la fascia in Home, apri una scheda, chiudila con il tasto indietro.
6. **Nascondere**: Impostazioni → «Mostra punti e dinastie» spento: spariscono da Home, fine sessione e Statistiche.
