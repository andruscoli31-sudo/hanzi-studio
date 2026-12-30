# Elimina tutto

Richiesta del titolare: un comando che cancella tutto, con un'attesa che obbliga a leggere e una schermata allarmante e chiara. È l'unico punto dell'app in cui sparisce anche il registro degli eventi.

## Che cosa cancella

`eraseEverything` (`src/data/eraseAll.ts`), in quest'ordine:

1. esce dall'account. Se non riesce si ferma, senza aver toccato nulla: con l'account collegato i dati tornerebbero da soli;
2. ferma backup, ponte e sincronizzazione, aspetta il giro in corso e dimentica le impronte;
3. elimina l'archivio (`hanzi-studio`), le copie di sicurezza (`-copie`) e quelle fatte prima degli aggiornamenti (`hanzi-studio-backup`);
4. toglie dal ponte la fotografia dei lemmi e le giornate di Studio, e da localStorage gli appunti di Studio;
5. ricarica l'app, che riparte dal primo avvio.

## Che cosa non cancella

- **Dati online**: backup e copia sincronizzata. Il server non permette al client di cancellare la copia sincronizzata (`supabase/hanzi-comune.sql`). Rientrando con lo stesso account i dati sincronizzati tornano: la schermata lo dice.
- **Altri dispositivi**: le impronte si dimenticano prima di svuotare, così la cancellazione non diventa mai un'eliminazione da propagare (lo prova `src/data/eraseAll.test.ts`).
- **Interactive Hanzi**: arrivi, preferenze comuni e identificativo del dispositivo. L'accesso però è comune, quindi si esce anche lì.
- Tema, lingua, aspetto e file già scaricati.

## La schermata

30 secondi (`READ_SECONDS`), contati solo con la pagina in vista; ogni visita ricomincia. Poi tre conferme e la parola ELIMINA. «No, torna indietro» resta sempre visibile.
