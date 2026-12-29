<!-- Punti del giorno: valori, regole, dati salvati e controllo sui tempi. -->

# Punti del giorno

Strumento parallelo: i punti si calcolano dalle risposte già registrate e non scrivono mai su FSRS o sulla padronanza. Valori e regole stanno in `src/core/points.ts`.

## Valori

| Attività                                     | Base                                         |
| -------------------------------------------- | -------------------------------------------- |
| Riconoscimento, pinyin                       | 1                                            |
| Recupero, frase con lacuna, ascolto a scelta | 2                                            |
| Giro di accoppiamento, dettato               | 3                                            |
| Esercizio di grammatica                      | 3                                            |
| Scrittura a mano                             | 1 + 1 per carattere                          |
| Produzione di una frase                      | 5                                            |
| Formula grammaticale completa                | 8; se preparata dall'AI, +3 per ogni domanda |
| Testo o dialogo                              | 10 + 1 ogni 15 caratteri + 5 per domanda     |

Extra: parola nuova +2 (solo con meno di 100 scadute a inizio giornata), 3 o più caratteri +1 (non nella scrittura), parola difficile +1 (almeno 3 errori passati, oppure stabilità sotto 1 giorno dopo almeno 3 risposte).

## Regole

- Il voto non conta: una risposta sbagliata vale quanto una giusta.
- La stessa carta nello stesso giorno vale piena la prima volta, 1 punto la seconda, poi 0.
- Il ripasso infinito dà solo la base.
- Un giro di accoppiamento è una cosa sola: le sue risposte portano lo stesso `roundId`. Quelli di prima si riconoscono da almeno tre risposte di fila con lo stesso tempo.
- Una lettura dà punti una volta, il giorno in cui si completa. Rileggerla o reimportarla non ne aggiunge.
- Annullare una risposta toglie i suoi punti: la risposta non c'è più.

## Dati salvati

Tabella `days`, una riga per giorno: scadute alla prima apertura (`dueAtStart`), obiettivo, punti del giorno quando si chiude, parole consolidate. Le ultime sei settimane si ricalcolano sempre dalle risposte; per i giorni più vecchi, o dopo un azzeramento del ripasso, valgono i punti salvati. Il giorno finisce a mezzanotte del dispositivo (`src/core/day.ts`), come nel resto dell'app.

I giorni di studio precedenti ai punti si ricostruiscono una volta dalle risposte (senza l'extra delle parole nuove) e si salvano con l'obiettivo di allora: la collezione delle dinastie parte dallo storico e non cambia se poi cambia l'obiettivo.

## Controllo sui tempi

Nel repository non ci sono tempi reali dello studente: i dati di prova sono inventati. Il controllo usa quindi tempi tipici stimati.

| Attività                             | Tempo stimato | Punti | Punti al minuto |
| ------------------------------------ | ------------- | ----- | --------------- |
| Riconoscimento                       | 12–18 s       | 1     | 3–5             |
| Recupero                             | 20–30 s       | 2     | 4–6             |
| Scrittura (2 caratteri)              | 35–50 s       | 3     | 4–5             |
| Produzione                           | 70–100 s      | 5     | 3–4             |
| Testo da 350 caratteri con 3 domande | 12–18 min     | 48    | 3–4             |

L'obiettivo predefinito di 100 corrisponde a circa 25–35 minuti. Se i tempi mediani veri, che stanno nel resoconto, dicono altro, si cambia solo `POINTS`.
