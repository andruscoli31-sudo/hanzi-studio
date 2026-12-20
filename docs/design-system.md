# Design system «Aurora» (redesign visivo)

Riprogettazione solo estetica: nessuna logica, dato, flusso o impostazione è cambiato. Token in `src/styles/tokens.css`, componenti in `src/styles/redesign.css` (caricato dopo `global.css`).

## Direzione

Notte indaco profonda con luce viola/turchese/magenta; schede tinte per funzione; gradienti solo dove c'è un'azione, un avanzamento o un punto focale. Ogni colore ha una funzione.

## Palette (tema scuro / chiaro)

| Ruolo                    | Scuro                         | Chiaro                        |
| ------------------------ | ----------------------------- | ----------------------------- |
| Sfondo                   | `#0A0E1F`                     | `#F3F1FF`                     |
| Superfici 1·2·3          | `#131938` `#1A2147` `#252D5C` | `#FFFFFF` `#ECE8FF` `#DFD9FA` |
| Testo / secondario       | `#F3F5FF` / `#A9B0D6`         | `#15133A` / `#55527F`         |
| Bordo                    | `#2A3368`                     | `#D8D3F3`                     |
| Primario (azione, focus) | `#A08CFF`                     | `#5A3CE0`                     |
| Distruttivo              | `#FF8A80`                     | `#C62839`                     |
| Successo                 | `#4ADE9A`                     | `#0B7A4B`                     |

Colori di funzione (`--hue-*`): viola `#6A44F5`, blu `#2F6BEA`, turchese `#0FB5A0`, lime `#8BD10F`, corallo `#FF5C5C`, arancio `#FF8A3D`, ambra `#FFB020`, magenta `#E8409F` (varianti più chiare nel tema scuro).

- **Sezioni**: Allenamento viola, Home turchese, Bozze ambra, Archivio blu, Statistiche magenta (barra in basso); impostazioni indaco.
- **Competenze**: riconoscimento blu, recupero lilla, ascolto ciano, pinyin arancio, frase con lacuna lime, scrittura menta, produzione magenta, grammatica ambra.
- **Voti**: Ancora corallo, Difficile ambra, Buono turchese, Facile blu.
- **Progresso**: gradiente turchese → lime (`--grad-progress`). **Serie**: arancio → rosa (`--grad-streak`). **Azione primaria**: `--grad-primary`; **hero**: `--grad-hero`.

Il contrasto testo/sfondo (≥ 4,5:1) è verificato da `contrasto.test.ts` in entrambi i temi.

## Tipografia

Inter (locale) e Noto Sans SC. Titoli 800 con tracking −0.025em; numeri grandi 800 con cifre tabulari; secondari 600 a 12–14 px in tinta attenuata.

## Spaziature, raggi, ombre

Scala 4·8·12·16·24·32·48 px. Raggi: 10 / 16 / 24 / 32 px e pillola. Ombre colorate (`--shadow-card`, `--shadow-pop`, `--shadow-cta`); nel tema scuro il bordo luminoso sostituisce l'ombra leggera.

## Componenti

- **Navigazione**: isola fluttuante traslucida; voce attiva = icona in pillola con gradiente del colore di sezione, leggermente sollevata, etichetta in grassetto.
- **Pulsanti**: primario a gradiente con ombra e riflesso, pressione 1 px; secondario tinta neutra; pericolo corallo-rosso.
- **Icone**: Lucide a tratto 2 px (2,4 se attive), sempre dentro un contenitore colorato con gradiente quando indicano una funzione.
- **Schede**: sfumatura d'angolo, bordo interno chiaro; schede di dato tinte col colore del dato (`color-mix`).
- **Interruttori / caselle / cursori**: interruttore 3,1 rem con gradiente teal, caselle a gradiente con spunta, cursore con riempimento teal → viola e pallino bianco, scelte multiple come pillole selezionabili.
- **Home**: scheda ripasso a gradiente con orbite luminose e pulsante bianco, tre tessere (serie, anello %, nuovi lemmi), piano con righe tinte e barre di avanzamento.
- **Movimento**: 140 ms (tocco) e 240 ms (stato) con curve `--ease-out` / `--ease-spring`; fiamma della serie animata; tutto disattivato da `prefers-reduced-motion`.
