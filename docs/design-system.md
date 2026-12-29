# Design system neo-tradizionale (editoriale)

Riprogettazione solo estetica, decisa passo per passo con il titolare. Nessuna logica, dato, flusso o impostazione cambia.
Token in `src/styles/tokens.css`, componenti in `src/styles/editoriale.css` (caricato dopo `global.css`).

## Decisioni prese (step 1–14)

- Home: impaginazione «Carta» (grande carattere a pennello, sigillo, numero serif, pulsante vermiglio con ombra piena), numeri a filetti con cerchio ensō, piano con caratteri in riquadro, barra in basso con sigillo sulla voce attiva.
- Saluto con colonna verticale in cinese; grana della carta leggera (solo sullo sfondo della pagina, tema chiaro); spigoli vivi (2–4 px).
- Temi: chiaro carta e scuro inchiostro.
- Titoli e numeri in serif editoriale (Fraunces), testo funzionale in Inter.
- Ripasso: carta «Dizionario» (voce tra filetti, livello HSK a lato), opzioni 2×2 numerate 一二三四, voti in quattro colori di terra, pinyin con i colori dei toni, azioni tonde colorate.
- Statistiche: «Registro» (totale in grande, barra composta nuove / in apprendimento / consolidate, voci a filetti, sezioni tra filetti). Grafico per giorno con barre d'inchiostro, oggi vermiglio, non ricordate in ocra. Accanto a ogni voce e a ogni titolo una parola cinese in corsivo da pennello (Zhi Mang Xing), decorativa e nascosta agli screen reader (`src/features/stats/statsZh.ts`).
- Archivio: strumenti in elenco a due colonne (icona vermiglia e freccia), ricerca in una barra d'inchiostro, schede «Schedario» (filetto nero in alto, carattere nel 米字格, linguetta HSK verticale rossa), filtri come etichette squadrate.
- Bozze: «Taccuino» (numero grande con sigillo 稿, aggiunta su un campo sottolineato, elenco a filetti, campi mancanti tratteggiati in rosso).
- Impostazioni: «Barra nera» (sezioni a filetti con titolo, breve descrizione e carattere; la sezione aperta diventa una barra d'inchiostro a tutta larghezza, con una nota verticale in cinese a sinistra del pannello; profili in un controllo a quattro segmenti; eliminazione definitiva tra filetti in terracotta).
- Allenamento: modalità in tessere 2×2 con carattere (nere con angolo vermiglio quando attive; la casella resta vera e raggiungibile da tastiera), altre attività come sommario numerato 01–07 con il carattere a destra.
- Scheda del lemma: «Poster» (intestazione d'inchiostro a tutta larghezza con il carattere grande, ombra del carattere, sigillo HSK, pinyin serif e significato in corsivo; sezioni tra filetti con una parola cinese accanto al titolo, `ZhNote`; nelle frasi d'esempio la parola è evidenziata in vermiglio).
- Fine sessione: «Sigillo» (timbro 完 inclinato accanto al titolo, data e durata; i quattro conteggi in una griglia 2×2 con numeri serif e parola cinese; tempo su una riga; azioni impilate a tutta larghezza, «Torna a Oggi» vermiglio). Solo conteggi, nessun giudizio; i punti guadagnati nella sessione si mostrano in una riga a parte, se non sono nascosti dalle impostazioni.
- Griglia HSK: «Quaderno» (livelli in una fila di sette celle con numero cinese 一…六 · 七–九, scelta in vermiglio; dimensione e righe come controlli a segmenti; titolo del livello con 一级…, barra d'avanzamento iniziate/aggiunte; caselle a 田字格: iniziate in inchiostro pieno, aggiunte con bordo e angolo vermiglio, mancanti tenui; la parola toccata ha un contorno vermiglio e la sua scheda sta sotto la griglia, con il carattere nel 米字格).
- Grammatica: scheda «Trattato» (formula a blocchi generata dal campo `pattern`, sezioni 一…八, parole della struttura in vermiglio, coppie sbagliato/giusto con le sole differenze sottolineate, bollo ocra 待核 «da verificare», lemmi come tessere, cronologia con voti e categorie d'errore colorate con sigla cinese); elenco «Indice» per livello; coda con numero grande; esercizi con sequenza a quattro tacche 一…四. Varianti scartate in `docs/design-opzioni.md`.
- Catalogo: «Scaffale» (i livelli sono dorsi di libro, ognuno con un colore di terra delle competenze; quello aperto è più alto e ha un filetto vermiglio, quelli vuoti sono di carta; il colore del livello segna conteggi, tipi e dialoghi; errori con riga terracotta «Frase sbagliata» e riga verde «Frase corretta»; dialoghi a turni con il sigillo di chi parla; barra d'inchiostro in basso per le voci scelte).
- Moduli e pagine di servizio: stile comune «Modulo» (carte piatte tra filetti, etichette in maiuscoletto, campi squadrati, link di ritorno `.back-link`).
- Caratteri decorativi: sempre elementi reali con `aria-hidden="true"` e `lang="zh-CN"` (o `data-seal` per i sigilli), mai nel nome accessibile; frecce decorative con testo alternativo vuoto (`content: ' →' / ''`).

## Palette

| Ruolo                                      | Chiaro                        | Scuro                         |
| ------------------------------------------ | ----------------------------- | ----------------------------- |
| Sfondo (carta / inchiostro)                | `#F1E9D8`                     | `#171512`                     |
| Superfici                                  | `#F8F2E5` `#E8DCC4` `#DCCDB0` | `#211E19` `#1B1915` `#2A2620` |
| Testo / secondario                         | `#171512` / `#5E594F`         | `#F1E9D8` / `#A39C8E`         |
| Filetto forte / leggero                    | `#171512` / `#D3C4A6`         | `#F1E9D8` / `#3A352D`         |
| Vermiglio (riempimenti: sigilli, pulsante) | `#D52B25`                     | `#D52B25`                     |
| Vermiglio da testo (accento)               | `#B8221D`                     | `#EE5A4F`                     |
| Distruttivo (terracotta scura)             | `#8F2A10`                     | `#F08C6E`                     |
| Esito positivo (pino)                      | `#3F6B3A`                     | `#8DBF7E`                     |

Sezioni e competenze usano terre e inchiostri (indaco `#2F4F6B`, ocra `#A8721A`, pino `#3F6B3A`, prugna, terracotta, muschio): mai neon, viola o lime.
Il contrasto del testo (≥ 4,5:1) è verificato da `contrasto.test.ts` in entrambi i temi.

## Tipografia

- **Fraunces** (serif editoriale): titoli, numeri grandi, note in corsivo.
- **Inter**: tutto il testo funzionale (etichette, pulsanti, descrizioni).
- **Noto Serif SC** (宋体 inciso): sigilli, caratteri in riquadro, annotazioni verticali.
- **Liu Jian Mao Cao** (草书): solo ornamento, e solo per caratteri il cui glifo resta semplificato (学 字 文 书 永 心 记). Mai per parole da studiare.
- **Zhi Mang Xing** (corsivo da pennello, sempre semplificato): parole decorative delle Statistiche. Scelto al posto di Liu Jian Mao Cao perché quest'ultimo disegna molti caratteri in forma tradizionale (习→習, 补→補, 练→練, 对→對). I caratteri del sottoinsieme sono letti da `statsZh.ts`.
- Il testo di studio resta in Noto Sans SC, leggibile.

I font sono sottoinsiemi locali generati da `scripts/font-editoriali.py` (licenza SIL OFL 1.1, testi in `public/fonts/LICENSE-*.txt`, elencati in Impostazioni → Licenze). Un carattere nuovo in un sigillo o in un ornamento va aggiunto alla lista dello script.

## Componenti

- **Editoriali** (personalità): `.seal` (sigillo vermiglio con bordo inciso a maschera; `.seal--2x2` per due caratteri impilati; `data-seal` per il testo decorativo), `.kicker` (occhiello rosso maiuscoletto), `.char-box` (carattere in riquadro con angolo vermiglio), filetti neri, ensō.
- **Funzionali** (chiarezza): `.button` vermiglio con ombra piena che si «stampa» alla pressione; `.button--secondary` con filetto; campi con bordo sottile e focus marcato; schede piatte senza ombra.
- **Movimento**: 120 ms al tocco, 220 ms per gli stati; disattivato con `prefers-reduced-motion`.

## Dinastie, punti e attività guidate

- **Dinastie**: è la pagina più colorata dell'app. Ogni dinastia ha tre colori fissi (`--dy-bg`, `--dy-ink`, `--dy-accent`, uguali nei due temi), un motivo a tessere e una sagoma, disegnati per l'app. Testo sempre in `--dy-ink` su `--dy-bg` (almeno 4,5:1, verificato da `dinastie.test.ts`). Dieci fasce, dalla più recente in alto agli Shang in basso: quelle non ancora raggiunte oggi hanno la stessa stoffa, scolorita sulla carta.
- **Home**: una fascia con la dinastia di adesso e, se c'è, un solo riquadro per il contenuto del giorno.
- **Attività guidate** (`attivita.css`): un passo per schermata, aiuti (pinyin, traduzione, voce) in basso a portata di pollice. La riga sotto una parola dice a che punto è: puntinata = non in archivio, tratteggiata = da cominciare, continua = in studio, niente = consolidata.
- **Pinyin** sempre con il font dell'interfaccia (`:lang(zh-Latn)`): con quello dei caratteri il segno del primo tono cade fuori posto.
