# Design system neo-tradizionale (editoriale)

Riprogettazione solo estetica, decisa passo per passo con il titolare. Nessuna logica, dato, flusso o impostazione cambia.
Token in `src/styles/tokens.css`, componenti in `src/styles/editoriale.css` (caricato dopo `global.css`).

## Decisioni prese (step 1–3)

- Home: impaginazione «Carta» (grande carattere a pennello, sigillo, numero serif, pulsante vermiglio con ombra piena), numeri a filetti con cerchio ensō, piano con caratteri in riquadro, barra in basso con sigillo sulla voce attiva.
- Saluto con colonna verticale in cinese; grana della carta leggera (solo sullo sfondo della pagina, tema chiaro); spigoli vivi (2–4 px).
- Temi: chiaro carta e scuro inchiostro.
- Titoli e numeri in serif editoriale (Fraunces), testo funzionale in Inter.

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
- Il testo di studio resta in Noto Sans SC, leggibile.

I font sono sottoinsiemi locali generati da `scripts/font-editoriali.py` (licenza SIL OFL 1.1, testi in `public/fonts/LICENSE-*.txt`, elencati in Impostazioni → Licenze). Un carattere nuovo in un sigillo o in un ornamento va aggiunto alla lista dello script.

## Componenti

- **Editoriali** (personalità): `.seal` (sigillo vermiglio con bordo inciso a maschera; `.seal--2x2` per due caratteri impilati; `data-seal` per il testo decorativo), `.kicker` (occhiello rosso maiuscoletto), `.char-box` (carattere in riquadro con angolo vermiglio), filetti neri, ensō.
- **Funzionali** (chiarezza): `.button` vermiglio con ombra piena che si «stampa» alla pressione; `.button--secondary` con filetto; campi con bordo sottile e focus marcato; schede piatte senza ombra.
- **Movimento**: 120 ms al tocco, 220 ms per gli stati; disattivato con `prefers-reduced-motion`.
