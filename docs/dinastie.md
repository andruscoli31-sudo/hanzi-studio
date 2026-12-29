<!-- Dinastie, sfide settimanali e traguardi: regole, fatti verificati e fonti. -->

# Dinastie e traguardi

Pagina `/dinastie` (`src/features/points/DynastiesPage.tsx`). Tutto si calcola dalle risposte e dalla tabella `days` (`docs/punti.md`); niente tocca FSRS.

## Salita del giorno

Le soglie sono una quota dell'obiettivo (`src/core/dynasties.ts`): Shang 0, Zhou 12%, Qin 28%, Han 48%, Sui 74%, **Tang 100%**, Song 130%, Yuan 165%, Ming 205%, Qing 250%. Con l'obiettivo di 100 i Qing chiedono 250 punti.

Un giorno conta per tutte le dinastie attraversate. La collezione usa punti e obiettivo di quel giorno, quindi non diminuisce. La scheda storica si apre dopo aver raggiunto la dinastia almeno una volta.

## Sfide della settimana

`src/core/challenges.ts`. Tre sfide dal lunedì alla domenica, scelte a rotazione: non cambiano durante la settimana e di norma non si ripetono in quella dopo. L'obiettivo è la media delle ultime quattro settimane in cui si è studiato, più il 15%, dentro un minimo e un massimo. Una settimana saltata non pesa sulla media.

Nessuna sfida chiede parole nuove, con qualsiasi numero di scadute. Le modalità spente non diventano sfide.

## Traguardi

Sulle **parole consolidate**: stabilità media di almeno 7 giorni, la stessa misura di «nota» nelle statistiche. Il numero può scendere; i traguardi si basano sul valore più alto salvato e restano.

## Fatti storici

Testi in `src/features/points/dynastyCards.ts`, con le fonti di ogni scheda. Fonti consultate: voci di Wikipedia in inglese, saggi e cronologie del Metropolitan Museum, National Geographic. Le voci di Wikipedia sono fonti secondarie: dove è stato possibile le date sono state confrontate con le altre.

| Dinastia | Date usate           | Datazioni discusse, segnalate nella scheda                                                                                     |
| -------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Shang    | circa 1600–1046 a.C. | inizio stimato; la fine nel 1046 è la proposta del Progetto cronologico Xia-Shang-Zhou, altri indicano per esempio 1045 o 1044 |
| Zhou     | 1046–256 a.C.        | anno della battaglia di Muye; gli Stati Combattenti finiscono nel 221                                                          |
| Qin      | 221–206 a.C.         | fine nel 207 o nel 206                                                                                                         |
| Han      | 202 a.C.–220 d.C.    | inizio nel 206 (come fa il Met) o nel 202; interregno Xin; carta più antica di Cài Lún                                         |
| Sui      | 581–618              | inizio degli esami, 605 o 607                                                                                                  |
| Tang     | 618–907              | interregno di Wǔ Zétiān, 690–705                                                                                               |
| Song     | 960–1279             | nessuna                                                                                                                        |
| Yuan     | 1271–1368            | inizio nel 1260, 1271 o 1279                                                                                                   |
| Ming     | 1368–1644            | nessuna                                                                                                                        |
| Qing     | 1644–1912            | nome proclamato nel 1636                                                                                                       |

I disegni sono originali: motivi e sagome si ispirano a oggetti e luoghi indicati in ogni scheda.
