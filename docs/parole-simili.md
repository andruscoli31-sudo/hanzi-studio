<!-- Parole simili nella sessione e parole confuse: regole, dati salvati e limiti. -->

# Parole simili e parole confuse

## Quando due parole sono simili (`src/core/similarity.ts`)

- Hanno **un carattere in comune**. Non contano i suffissi e le particelle (`COMMON_CHARS`: 的, 了, 子, 儿, 头, 们…) né un carattere presente in più del 4% delle parole dell'archivio (almeno 30).
- Hanno **un significato uguale**: i significati italiani si dividono in sensi, senza articoli, accenti e parentesi (inglesi se mancano gli italiani).
- Sono legate da una **relazione salvata** (sinonimo, facile da confondere) o si sono **già confuse** di recente.

## Che cosa cambia nella sessione (`src/core/spacing.ts`)

Solo l'ordine: quali carte entrano e le date del ripasso restano uguali. Tra due parole simili ci sono almeno 5 carte (`SIMILAR_GAP`); se il gruppo è troppo grande si usa la distanza massima possibile. Vale per il ripasso normale, per quello infinito e per i giri di accoppiamento, dove due parole simili non stanno nello stesso giro.

## Parole confuse (`src/core/confusions.ts`)

- `review.confusedWith` è l'id della parola scritta al posto di quella giusta (produzione e dettato di una parola). Il voto resta un errore normale.
- Dopo «Di nuovo» dato da sé compare sotto la carta seguente una domanda facoltativa. La scelta aggiorna la risposta (`setConfusion`) e scrive l'evento `review.confused`.
- Per le risposte scritte prima di questa versione la confusione si ricava dal testo salvato.
- Nel ripasso infinito che non aggiorna gli stati la domanda non compare; la parola scritta resta nell'evento.
- Scegliere l'opzione sbagliata in una scelta multipla non conta: le opzioni sono sorteggiate dall'app.
