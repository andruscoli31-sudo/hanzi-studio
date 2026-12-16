<!-- Guida all'uso del progetto, scritta per chi non è uno sviluppatore esperto. -->

# Hanzi Studio

App per studiare il cinese mandarino. Funziona nel browser, si può installare come una vera app (PWA) e, dopo la prima apertura, funziona anche senza internet.

La specifica completa del progetto è in [docs/specifica.md](docs/specifica.md).

## Cosa fa l'app in questa fase (fase 0)

Per ora l'app è **vuota ma completa nella struttura**: non ci sono ancora funzioni di studio. C'è:

- la navigazione con le cinque aree (Oggi, Allenamento, Immersione, Archivio, Statistiche), ognuna con un testo "In arrivo nella fase X";
- le **Impostazioni** (icona a ingranaggio in alto a destra), dove si cambiano la lingua (italiano/inglese) e il tema (sistema/chiaro/scuro), si vedono versione, data di build, commit e stato della connessione, e si può lanciare un test dell'archiviazione dati del browser;
- l'installazione come app e il funzionamento offline.

## Cosa serve prima di iniziare

Serve **Node.js** (versione 20 o più recente, consigliata la 22). Si scarica da <https://nodejs.org> (versione "LTS"). Per controllare che sia installato, apri un terminale e scrivi `node -v`: deve comparire un numero di versione.

## Come installare

Nel terminale, entra nella cartella del progetto e scrivi:

```bash
npm install
```

Scarica le librerie necessarie. Serve farlo una volta sola (e di nuovo se cambiano le dipendenze).

## Come avviare in locale

```bash
npm run dev
```

Poi apri nel browser l'indirizzo che compare nel terminale, di solito **http://localhost:5173/**. Per fermare l'app premi `Ctrl + C` nel terminale.

## Come generare la build

```bash
npm run build
```

Crea la cartella `dist` con l'app pronta per la pubblicazione. Per provarla in locale come se fosse online, usa `npm run preview` e apri l'indirizzo mostrato.

Altri comandi utili: `npm run lint` (controllo del codice), `npm run typecheck` (controllo dei tipi), `npm run test` (test automatici), `npm run format` (formattazione).

## Come verificare il deploy

Il sito si pubblica da solo su **GitHub Pages** ogni volta che il codice arriva sul ramo `main`.

**Una sola volta**, su GitHub: apri il repository → _Settings_ → _Pages_ → in _Build and deployment_ scegli come _Source_ **GitHub Actions**.

Poi:

1. Apri la scheda _Actions_ del repository e controlla che il flusso "Deploy" sia verde.
2. Apri il sito, all'indirizzo `https://TUO-UTENTE.github.io/hanzi-studio/` (sostituisci `TUO-UTENTE` con il nome utente GitHub). **Questo indirizzo è da verificare dopo il primo deploy**: l'indirizzo definitivo compare nel flusso "Deploy" e in _Settings → Pages_.
3. Controlla che le cinque aree si aprano e che in Impostazioni compaiano versione e commit.

## Provare l'app offline

1. Apri l'app e lasciala caricare.
2. Nel browser (Chrome: _F12_ → scheda _Network_ → "Offline") disattiva la rete.
3. Ricarica la pagina: l'app deve aprirsi e le cinque aree devono restare navigabili.

## Come funziona l'aggiornamento

Quando esce una nuova versione compare un avviso "Nuova versione disponibile, ricarica". L'app non si aggiorna mai da sola mentre la usi.

## Struttura delle cartelle

- `docs/` — la specifica del progetto
- `src/app/` — shell, router, tema, lingua
- `src/features/` — le schermate (una cartella per area)
- `src/core/` — logica di dominio (vuota per ora)
- `src/data/` — accesso ai dati (IndexedDB, dalla fase 1)
- `src/i18n/` — traduzioni italiano e inglese
- `src/styles/` — colori, spaziature, font
- `public/` — icone e font, copiati così come sono nell'app
