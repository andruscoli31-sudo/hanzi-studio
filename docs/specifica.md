# Specifica completa: app per lo studio del cinese

Dec 16, 2026 · @Andrea

L'app deve essere un sistema adattivo che misura la competenza reale per ogni parola e ogni abilità, e non un insieme di flashcard.

## Visione: cosa deve essere l'app

L'app è un sistema adattivo di apprendimento del cinese: ogni attività produce dati che modificano le attività successive. Non è un aggregatore di strumenti.

Principi non negoziabili:

1. Il lemma è l'unità centrale. 影响 (yǐngxiǎng) ha una sola identità e stati separati per ogni competenza.
2. La padronanza si misura per competenza e per trasferimento, mai per numero di ripassi completati.
3. L'app propone un percorso, lo studente decide. Ogni suggerimento è modificabile e spiegato.
4. Ogni dato ha origine tracciabile: nessuno stato viene riscritto senza un evento che lo giustifichi.
5. Nessuna funzione decorativa: ogni schermata serve un'azione di studio.

Target: studenti adulti italofoni, da A1 a C1, mandarino standard (putonghua) con caratteri semplificati. I caratteri tradizionali sono rinviati a una fase successiva.

Cosa non deve diventare: un social, un sistema di punti fine a sé stesso (i punti sono ammessi solo come strumento parallelo: non modificano mai FSRS o la padronanza, non sostituiscono le statistiche e si possono nascondere dalle impostazioni), un dizionario con flashcard attaccate, un generatore di contenuti AI non validati.

## Utenti e percorsi di apprendimento

L'app serve tre profili che hanno esigenze diverse, e l'interfaccia deve adattarsi al profilo dichiarato all'inizio:

1. Principiante assoluto (A1-A2): ha bisogno di pinyin visibile, di pochi lemmi per volta e di un percorso guidato.
2. Studente universitario (A2-B1): studia in parallelo a un corso, con obiettivi legati a esami e a testi di storia o letteratura.
3. Autodidatta avanzato (B1-C1): vuole immersione, lettura estesa e correzione stilistica.

Percorsi di partenza:

- Livello HSK dichiarato, con test di collocazione iniziale di 20 domande.
- Obiettivo libero (esame, viaggio, lavoro, interesse personale), che orienta la selezione dei lemmi.
- Liste di frequenza importabili (HSK, frequenza da corpus), con esclusione dei lemmi già noti.

La persona e il livello non sono campi fissi: il sistema li ricalibra dopo ogni settimana di dati, e lo studente può modificarli in qualsiasi momento senza perdere la storia.

## Scheda lemma: la flashcard come entità ricca

La flashcard non è il dato. È una vista su una scheda lemma, che è unica e condivisa da tutti gli strumenti.

Campi della scheda lemma:

| Blocco | Campi | Note |
| --- | --- | --- |
| Forma | caratteri semplificati, tradizionali (dati, non mostrati), pinyin con toni, variante di pronuncia | pinyin con toni numerici e diacritici, scelta dall'utente |
| Significati | glosse in italiano, sfumature, significato primario | più significati numerati, ciascuno con esempio |
| Classificazione | categoria grammaticale, livello HSK, tag semantici, dominio (storia, economia, vita quotidiana) | tag multipli, filtrabili |
| Caratteri | componenti, radicale, numero di tratti, ordine dei tratti (animazione), frequenza del carattere | collegati alla sezione etimologia |
| Uso | collocazioni, sinonimi, contrari, parole derivate, frasi autentiche con audio | le frasi sono entità proprie, collegate a più lemmi |
| Errori | errori frequenti dell'utente, confusioni note (per esempio con omofoni), note personali | gli errori sono classificati, non solo contati |
| Audio | parola, frase, eventuale registrazione dell'utente | audio sincronizzato con il pinyin |
| Stato | stato SRS per competenza, storia degli eventi, versione dei parametri | mai modificabile a mano senza traccia |

Regole della scheda:

- Un lemma ha un solo identificativo stabile. Le modifiche non creano duplicati.
- Le frasi e i componenti sono relazioni molti-a-molti, non testi incollati nella scheda.
- Ogni campo è opzionale tranne forma e significato: la scheda può nascere povera e arricchirsi nel tempo.

Formato di import e export: CSV e JSON con identificativi stabili, così che un lemma importato non venga duplicato.

Decisione chiave: una parola sta nell'archivio e nel ripasso come lemma, e le flashcard sono solo viste generate dalle schede.

## Ripasso multimodale: lo stesso lemma in più modalità

Ogni lemma genera esercizi diversi a seconda della competenza da allenare. Il sistema sceglie la variante in base alle difficoltà osservate.

Modalità di esercizio sul lemma:

1. Carattere → significato (riconoscimento grafico).
2. Significato → carattere (recupero grafico, con tratti).
3. Audio → parola (riconoscimento fonetico).
4. Parola → pinyin con toni (produzione fonologica).
5. Frase con lacuna (uso in contesto).
6. Scrittura da memoria con tratti (produzione grafica).
7. Scelta del contesto appropriato tra più frasi (uso pragmatico).
8. Traduzione dall'italiano in una frase che usa il lemma.
9. Trasformazione sintattica (per esempio con 既然…就…).
10. Produzione libera in una breve frase, con correzione.

Regole del ripasso:

- Pinyin nascosto durante il riconoscimento e la produzione, visibile nella consultazione e nell'ascolto.
- Valutazione dopo ogni risposta con quattro livelli: Again, Hard, Good, Easy.
- Il ritmo non è fisso: il sistema può proporre una variante più difficile solo dopo esiti stabili.
- Modalità immersiva durante l'esercizio: nascosta la barra di navigazione per ridurre il carico estraneo.
- Tempi di risposta registrati, ma non mostrati come punteggio.

Criterio di passaggio: un lemma passa da una competenza a quella successiva solo con esiti corretti su più contesti diversi, non con una sola risposta corretta.

## Motore SRS e pianificazione adattiva

Lo stato di memoria è separato per ogni combinazione di utente, lemma e competenza. Una parola può essere consolidata nel riconoscimento grafico e fragile nell'ascolto.

Competenze tracciate separatamente: riconoscimento grafico, recupero del significato, uso in frase, comprensione orale, produzione scritta, produzione orale (fase successiva).

Parametri per ogni stato SRS:

- data dell'ultima esposizione e del prossimo ripasso
- stabilità stimata della memoria e difficoltà del lemma
- conteggio degli esiti (Again, Hard, Good, Easy)
- versione dei parametri dell'algoritmo, per poter ricalcolare la storia

Algoritmo: una variante di FSRS con parametri di partenza uguali per tutte le competenze. La differenziazione per competenza arriva solo quando ci sono dati sufficienti per stimarla, altrimenti i parametri restano generici.

Priorità delle attività nella sessione del giorno, con un punteggio semplice e spiegato:

1. Scadenza SRS superata (il ripasso è urgente).
2. Errori recenti non ancora corretti.
3. Competenze deboli o poco esercitate.
4. Obiettivi attivi (per esempio il lessico di un esame).
5. Nuovi lemmi, in quantità limitata e con vincolo di varietà.

La formula con pesi fissi della versione precedente è sostituita da questo ordine lessicografico, più trasparente e verificabile. I pesi possono tornare quando esistono dati per calibrarli.

Regole della sessione: massimo 30 minuti di default, alternanza tra materiale noto e nuovo, possibilità di scartare una proposta senza penalità.

## Etimologia, caratteri e componenti

La sezione rende visibile la struttura interna dei caratteri, che è il principale aiuto alla memoria grafica per uno studente italofono.

Contenuti per ogni carattere:

- radicale e componenti, con il significato di ciascuno
- tipo di composizione (fonetica, semantica, mista)
- ordine dei tratti con animazione e direzione
- evoluzione storica: forma antica (oracolare, sigillo) e forma attuale, quando la fonte è affidabile
- caratteri che condividono lo stesso componente, in una mappa navigabile

Regole di qualità:

1. L'etimologia è mostrata solo se proviene da fonti verificabili (dizionari etimologici riconosciuti). Dove la fonte manca, il campo resta vuoto.
2. Ogni affermazione etimologica riporta la fonte.
3. Le ipotesi popolari ("il carattere significa X perché...") sono segnalate come mnemonica, non come etimologia.

Funzione didattica: i componenti diventano collegamenti tra lemmi. Chi impara 水 riconosce subito la famiglia di 河, 海, 洗 e può ripassarli insieme.

Scrittura: esercizio a tratti con verifica dell'ordine, non solo del risultato finale. Gli errori di ordine sono classificati come errori grafici.

## Ascolto e fonologia

Il modulo fonologico lavora su tre livelli: riconoscimento fonemico, discriminazione tonale e comprensione lessicale in contesto.

Esercizi:

- Coppie minime da distinguere (per esempio mā / má / mǎ / mà)
- Identificazione del tono di una sillaba isolata, poi in parola, poi in frase
- Dettato breve di sillabe, parole e frasi
- Comprensione di frasi con lessico noto, a velocità normale e rallentata

Registrazione degli errori con tipologia precisa: confusione tonale, sillaba non riconosciuta, segmentazione errata, mancato recupero lessicale. La tipologia finisce nelle statistiche.

Confronto della pronuncia: l'utente registra una parola e vede la curva tonale affiancata a quella di riferimento. Il feedback è orientativo: indica scostamenti, non sostituisce la valutazione di un insegnante.

Fonti audio: registrazioni di parlanti madrelingua con licenza esplicita, con velocità regolabile. Nessun audio generato da sintesi venduta come registrazione reale.

Rischio: il confronto tonale con la voce dell'utente è sensibile a rumore e microfono. Va previsto un controllo della qualità della registrazione prima del confronto.

## Lettura e immersione

Il lettore integra testi importati o selezionati dalla libreria, con difficoltà controllata.

Funzioni del lettore:

1. Tocco su una parola: scheda lemma in una finestra laterale, senza uscire dal testo.
2. Pressione prolungata: aggiunta del lemma all'archivio, con stato iniziale "non ancora studiato".
3. Evidenziazione delle parole già note, in scala di colore con soglia regolabile.
4. Doppia modalità: lettura intensiva (analisi di lessico e sintassi) e lettura estensiva (comprensione globale, con meno interruzioni).
5. Pinyin disattivabile e attivabile per frase, non solo per parola.

Metadati di ogni testo: livello stimato, lunghezza, numero di lemmi nuovi, strutture grammaticali presenti, percentuale di parole note, velocità di lettura dell'utente.

Fonti dei testi: testi con licenza esplicita, testi scritti dall'utente, testi generati con controllo di lessico e grammatica (vedi produzione). Nessun testo copiato da fonti protette.

Uso didattico: dopo il ripasso, il sistema propone un testo breve che riutilizza i lemmi appena ripassati, così che la lettura consolidi il ripasso invece di introdurre parole nuove in massa.

## Produzione, correzione e conversazione assistita

La produzione è la competenza più difficile e quella che i sistemi di flashcard trascurano di più.

Tipi di esercizio:

- Traduzione bidirezionale, con frase di riferimento e alternative accettate
- Completamento di frasi con scelta multipla e poi senza opzioni
- Trasformazioni sintattiche (affermativa, negativa, interrogativa, con connettivi)
- Descrizione di immagini con lessico vincolato
- Brevi testi con lessico obbligatorio e scrittura libera

Correzione stratificata, in quest'ordine:

1. Errori che compromettono il significato.
2. Errori sintattici (ordine dei segmenti).
3. Errori lessicali e di particelle.
4. Preferenze stilistiche, sempre marcate come tali.

Ogni correzione spiega il motivo. Lo studente può contestare una correzione, e la contestazione è registrata.

Conversazione assistita: scenari concreti (università, acquisti, viaggio, relazioni quotidiane, discussione tematica) con lessico calibrato sui lemmi già introdotti. Al termine, il sistema estrae parole cercate senza successo, strutture evitate, errori ricorrenti e formulazioni poco idiomatiche. Questi elementi diventano materiale di esercizio solo dopo approvazione dello studente.

Regola AI: il contenuto generato non modifica mai lo stato SRS. Lo stato cambia solo quando lo studente produce una prestazione osservabile su quel contenuto.

## Grammatica

Ogni struttura grammaticale ha una scheda collegata al lessico.

Contenuto della scheda:

- spiegazione in italiano, con costruzione sintattica
- condizioni d'uso e registro
- esempi positivi e contrastivi
- interferenze tipiche per un italofono (per esempio l'uso dei classificatori, l'assenza di flessione verbale, l'ordine dei modificatori)
- collegamento ai lemmi che la usano

Esercizi sulla struttura, in sequenza:

1. Riconoscimento in frase autentica.
2. Riordino di segmenti.
3. Traduzione dall'italiano.
4. Produzione libera.

Categorie di errore grammaticale: ordine sintattico, scelta delle particelle, relazione logica (per esempio il rapporto tra causa e conseguenza), classificatori.

Esempio: per 既然…就… (jì rán… jiù…) il sistema verifica prima la comprensione, poi l'ordine dei segmenti, poi la produzione. Un errore di relazione logica non viene contato come errore di particella.

## Statistiche, diagnostica e trasferimento

Le statistiche misurano l'apprendimento, non l'attività. Tempo di studio e carte completate restano visibili ma non sono l'indicatore di progresso.

Quattro livelli di analisi:

1. Quadro generale su 30 giorni: lemmi consolidati, accuratezza sulle prove di recupero, tempo di studio, produzioni completate, livello per competenza.
2. Evoluzione nel tempo: andamento per giorno, settimana, mese, accuratezza per competenza, ritenzione dopo intervalli lunghi, lessico attivo e passivo.
3. Diagnostica degli errori: categorie fonologiche, ortografiche, lessicali, morfosintattiche, semantiche, pragmatiche e di comprensione. Si distingue l'errore occasionale da quello sistematico.
4. Trasferimento: capacità di usare un lemma in contesti nuovi, con modalità diverse da quella di apprendimento.

Ogni statistica riporta il suo contesto: numero di prove, tipo di esercizio, livello, intervallo dall'ultimo ripasso.

Prove di controllo periodiche su materiale mai esercitato, per misurare la competenza reale senza il vantaggio del ripasso.

Soglia di affidabilità: nessuna percentuale viene mostrata con meno di un numero minimo di prove. Sotto quella soglia compare "dati insufficienti".

Rischio: le statistiche possono diventare una nuova fonte di ansia o di gioco per i punteggi. Vanno mostrate con tono neutro e con possibilità di nasconderle.

## Interfaccia, navigazione e design

La navigazione ha cinque aree stabili, più profilo e impostazioni nell'intestazione:

| Area | Funzione | Contenuto principale |
| --- | --- | --- |
| Oggi | regia dello studio | piano del giorno, ripassi in scadenza, attività consigliate |
| Allenamento | esercizio delle competenze | flashcard, ascolto, caratteri, grammatica, scrittura |
| Immersione | esposizione alla lingua | testi, dialoghi, audio, letture |
| Archivio | gestione del patrimonio | lemmi, frasi, grammatica, raccolte, errori |
| Statistiche | comprensione dei progressi | competenze, ritenzione, diagnostica, trasferimento |

La home "Oggi" mostra per ogni attività il motivo della selezione (per esempio: "include lemmi che hai confuso negli ultimi esercizi"), e un comando per iniziare subito.

Principi di design:

- Gerarchia tipografica: Inter per l'interfaccia e l'italiano, Noto Sans SC per i caratteri cinesi, monospazio per i dati tecnici e le trascrizioni fonetiche.
- Modalità chiara per lo studio diurno, scura per le sessioni serali, con contrasto verificato per i caratteri piccoli.
- Componenti: schede arrotondate, barre di avanzamento, tag HSK, audio integrato, feedback contestuale.
- Caratteri scalabili fino a dimensioni grandi, senza rompere il layout.
- Scorciatoie da tastiera per tutte le valutazioni e per l'ascolto.

Accessibilità obbligatoria: lettore di schermo sulle schede, testo alternativo per ogni immagine dei tratti, nessuna informazione veicolata solo dal colore, animazioni disattivabili.

## Dati: archiviazione, import, export, backup

I dati dello studente sono il bene più importante dell'app. Devono essere leggibili anche se l'app smette di funzionare.

Archiviazione:

- Dati locali su dispositivo con database embedded (per esempio SQLite).
- Schema versionato, con migrazioni testate e reversibili.
- Eventi immutabili con identificativo univoco e timestamp per ogni modifica di stato.
- Lo stato SRS non viene mai cancellato: viene congelato e reso inattivo, così la storia resta.

Import:

- CSV e JSON con mappatura dei campi e anteprima prima della conferma.
- Deduplica per identificativo stabile e, in mancanza, per forma e pinyin.
- Report finale con lemmi creati, aggiornati e scartati, con motivo.

Export:

- CSV e JSON completi, con tutti i campi, lo stato SRS e la storia degli eventi.
- Formato aperto e documentato, leggibile senza l'app.

Backup:

- Backup automatico periodico, cifrato, con data e versione dello schema.
- Ripristino testato, non solo creato.
- Regola 3-2-1 per chi usa il servizio cloud: tre copie, due supporti, una fuori sede.

Cancellazione: l'utente può eliminare i propri dati, con conferma a due passaggi e possibilità di esportare prima. La cancellazione è propagata a tutti i dispositivi sincronizzati.

## Sincronizzazione e offline-first

L'app funziona senza connessione in ogni sua parte di studio. La sincronizzazione è un'operazione di fondo, non una condizione per studiare.

Livelli dell'architettura:

1. Applicazione (mobile o PWA): interfaccia, esercizi, audio in cache, statistiche locali.
2. Database locale: contenuti, stati SRS, tentativi, sessioni.
3. Servizio di sincronizzazione: coda di eventi, versioni, risoluzione dei conflitti, backup.
4. Server centrale: persistenza, sincronizzazione multi-dispositivo, servizi AI.

Modello di sincronizzazione:

- Ogni modifica è un evento immutabile con identificativo univoco, dispositivo di origine e timestamp.
- Gli eventi sono applicati in ordine causale. Gli stati sono derivati dagli eventi, non sovrascritti.
- Conflitti tipici: lo stesso lemma ripassato su due dispositivi. Regola: gli esiti di ripasso si sommano; le modifiche ai campi di contenuto vincono l'ultima scritta, con cronologia consultabile.

Regole pratiche:

- Sincronizzazione automatica quando la rete è disponibile e il dispositivo è in carica, con opzione manuale.
- Dimensione della coda limitata e indicatore visibile delle modifiche non ancora inviate.
- Audio scaricabile per pacchetti (per esempio tutto il lessico di un livello HSK).

Rischio principale: la complessità dei conflitti sui dati SRS. Per la prima versione conviene un modello a singolo dispositivo primario con sincronizzazione in sola aggiunta, e la risoluzione completa dei conflitti in una fase successiva.

## Prestazioni e ottimizzazione

Obiettivi misurabili:

- Avvio a freddo sotto 2 secondi su dispositivo di fascia media di tre anni fa.
- Passaggio tra due carte in meno di 100 millisecondi.
- Interrogazione dell'archivio con 50.000 lemmi e 500.000 eventi sotto 200 millisecondi.
- Consumo della batteria contenuto durante una sessione di 30 minuti.

Tecniche:

1. Indici sul database per lemma, competenza e data di scadenza SRS.
2. Calcolo SRS incrementale: si ricalcola solo lo stato dei lemmi toccati, non l'intero archivio.
3. Caricamento pigro della storia degli eventi, che serve solo nelle statistiche.
4. Audio precaricato solo per la sessione successiva, con cache limitata.
5. Font dei caratteri cinesi caricati per sottoinsiemi, non in blocco: un file completo di Noto Sans SC è molto pesante.
6. Immagini dei tratti in formato vettoriale o generate localmente.
7. Statistiche precalcolate di notte o in background, con indicatore di aggiornamento.

Misurazione: tempi reali su dispositivi reali, non solo sul simulatore. Ogni release confronta questi numeri con quella precedente, e una regressione sopra soglia blocca la pubblicazione.

## Piattaforma di supporto e onboarding

L'app deve spiegare se stessa senza un manuale. Il supporto è parte del prodotto.

Onboarding:

1. Dichiarazione del profilo e dell'obiettivo in meno di tre minuti.
2. Test di collocazione di 20 domande, con possibilità di saltarlo.
3. Prima sessione guidata di 10 minuti, con spiegazione di ogni schermata al primo uso.
4. Spiegazione del sistema SRS in una frase, con link a una guida completa.

Supporto in app:

- Guida contestuale: ogni schermata ha una spiegazione breve di cosa fa e perché.
- Spiegazione dei suggerimenti: "perché questa attività?" risponde con i dati reali.
- Ricerca nella guida e nelle FAQ.
- Segnalazione di errori nei contenuti (lemma, traduzione, audio), con stato della segnalazione.

Assistenza:

- Canale di contatto con tempo di risposta dichiarato.
- Log diagnostici inviabili dall'utente, senza dati personali e con consenso esplicito.
- Stato del servizio visibile (sincronizzazione, AI, audio).

Comunità e contenuti: uno spazio per segnalare errori nei lemmi e proporre frasi, con moderazione. Nessun contenuto della comunità entra nell'archivio senza revisione.

Tutorial e apprendimento: una modalità di prova con dati fittizi, per imparare a usare l'app senza sporcare il proprio archivio.

## Criticità del progetto e soluzioni

| Criticità | Rischio | Soluzione |
| --- | --- | --- |
| Ambito troppo vasto | un progetto solo non chiude mai la prima versione | confine netto di versione 1: lessico, scheda, SRS, ripasso, statistiche di base; tutto il resto in fasi successive |
| Formula di priorità non calibrata | attività scelte in modo arbitrario | ordine lessicografico trasparente, pesi solo dopo dati reali |
| SRS per competenza con pochi dati | parametri instabili nei primi mesi | parametri generici per tutte le competenze, differenziazione solo con dati sufficienti |
| Trasferimento difficile da misurare | statistiche che sovrastimano la padronanza | prove di controllo su materiale mai esercitato, definizione operativa scritta prima del codice |
| Valutazione della pronuncia | feedback fuorviante | feedback orientativo, dichiarato come tale, con controllo della qualità audio |
| Correttezza etimologica | informazioni false o popolari presentate come certe | solo fonti verificabili, ipotesi popolari segnalate come mnemoniche |
| Contenuti generati dall'AI | errori linguistici e dati sporchi | validazione linguistica, nessun aggiornamento SRS senza prestazione dello studente |
| Sincronizzazione dei conflitti | perdita di dati | modello a dispositivo primario in fase 1, eventi immutabili, backup testato |
| Sovraccarico cognitivo | interfaccia piena di funzioni | navigazione a cinque aree, modalità immersiva, funzioni avanzate nascoste ma raggiungibili |
| Statistiche ansiogene | gioco sui punteggi invece dell'apprendimento | tono neutro, soglie di affidabilità, possibilità di nasconderle |
| Diritti sui contenuti | uso di materiale protetto | fonti con licenza esplicita, testi dell'utente, generazione controllata |

Criticità strutturale da non sottovalutare: il database è pensato per un sistema grande, ma la prima versione può usare un database locale semplice, a condizione che lo schema permetta la migrazione successiva senza riscrivere i dati.

## Roadmap, processo di sviluppo e sostenibilità

Fasi di rilascio:

1. Fase 1, fondamenta: scheda lemma, archivio, SRS per competenza, ripasso base, home "Oggi", statistiche essenziali, import ed export, backup. Una versione usabile ogni giorno.
2. Fase 2, apprendimento attivo: ascolto, scrittura, traduzione, grammatica, lettura con lettore, gestione degli errori, sessioni adattive.
3. Fase 3, intelligenza e analisi: generazione di testi, correzione AI, conversazione assistita, diagnostica delle lacune, misura del trasferimento.
4. Fase 4, ecosistema: sincronizzazione multi-dispositivo, riconoscimento vocale, libreria, report, esportazione avanzata.

Criteri di passaggio tra fasi: ogni fase precedente deve essere usata quotidianamente dall'autore per almeno tre mesi senza bloccanti.

Processo di sviluppo:

- Test unitari sul motore SRS, con scenari fissati e risultati attesi.
- Test di migrazione dello schema a ogni modifica del database.
- Test di backup e ripristino a ogni release.
- Misurazione delle prestazioni su dispositivi reali, con soglie bloccanti.
- Utenti pilota prima di ogni fase, con sondaggio strutturato sui risultati, non solo sulla soddisfazione.

Sostenibilità economica: modello freemium con contenuti di base gratuiti, abbonamento per AI e sincronizzazione, nessuna pubblicità nelle sessioni di studio. Costi AI e audio vanno stimati per utente prima del lancio.

Decisione finale: il progetto va avanti per fasi, con confini espliciti e una definizione di successo misurabile per ciascuna. Un'app che non viene usata ogni giorno dal suo autore non ha ancora un prodotto.
