# Catalogo di partenza

<!-- Unico riferimento per chi scrive i contenuti del catalogo: cartelle, nomi, formato di ogni tipo, controlli e pubblicazione. -->

Il catalogo è il materiale pronto dell'app: parole, frasi, schede di grammatica, errori tipici, dialoghi e testi. È fatto di file JSON di sola lettura in `public/catalogo/`. **Aggiungere contenuti significa aggiungere file: il codice non si tocca.**

Il catalogo non fa parte dell'archivio dell'utente: non entra in backup, export, sincronizzazione o log degli eventi. Ci entra solo ciò che l'utente sceglie di aggiungere.

## Come aggiungere contenuti

1. Creare un file nella cartella del tipo, con il nome giusto (sotto), oppure aggiungere voci a un file esistente.
2. Eseguire `npm run catalogo`: controlla tutto e riscrive `public/catalogo/manifest.json`.
3. Correggere gli errori segnalati (ogni messaggio dice file, id e campo) e ripetere il punto 2.
4. Mettere nel commit i file nuovi **e** il manifest.

Se il manifest non è aggiornato o c'è un errore, `npm run build`, i test e la CI falliscono. Il manifest non si scrive mai a mano.

| Comando                       | Che cosa fa                                             |
| ----------------------------- | ------------------------------------------------------- |
| `npm run catalogo`            | controlla e aggiorna il manifest                        |
| `npm run catalogo -- --check` | controlla soltanto; fallisce se il manifest è da rifare |
| `npm run catalogo -- --tutti` | mostra tutti gli avvisi (di norma i primi 20)           |

## Cartelle e nomi

```
public/catalogo/<tipo>/<tipo>-hsk<livello>-<NN>.json      es. lemmi/lemmi-hsk1-01.json
```

- `<tipo>`: `lemmi`, `frasi`, `grammatica`, `errori`, `dialoghi`, `testi`.
- `<livello>`: da `1` a `7`; `7` è la fascia HSK 7–9.
- `<NN>`: numero progressivo di due o tre cifre (`01`, `02`…).
- Al massimo **300 voci** per file. Quando un file è pieno se ne apre un altro.

## Busta

Ogni file ha la stessa busta. `type` e `level` devono coincidere con il nome del file.

```json
{ "schema": "hanzi-studio/catalogo@1", "type": "lemmi", "level": 1, "items": [] }
```

## Regole valide per tutto

- UTF-8 senza BOM, Unicode NFC, caratteri cinesi **semplificati**.
- Ogni cinese ha il pinyin con i segni dei toni (`xǐhuan`, non `xi3huan5`); il tono neutro è senza segno.
- Ogni testo letto dallo studente ha l'italiano; l'inglese (`en`) è facoltativo: se manca, l'app mostra l'italiano.
- Se in una spiegazione in italiano compare del cinese, scrivere subito dopo il pinyin: `跟 gēn`.
- Niente HTML né Markdown, niente spazi invisibili.
- Un campo non previsto è un errore: serve a scoprire i nomi scritti male.

### Campi comuni a ogni voce

| Campo     | Valore                                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `id`      | minuscole ASCII, cifre e trattini, con il prefisso del tipo (sotto). Unico in tutto il catalogo, **mai cambiato né riusato** |
| `source`  | origine della voce (sotto)                                                                                                   |
| `retired` | facoltativo: `true` ritira la voce. Non si cancella mai una voce già pubblicata: si ritira                                   |

Prefissi: `lem-` lemmi, `fra-` frasi, `gram-` grammatica, `err-` errori, `dia-` dialoghi, `txt-` testi. Fanno eccezione le 12 schede di grammatica iniziali, che conservano il loro id (`shi`, `le`, `ba`…): gli stati di ripasso degli utenti sono legati a quell'id.

```json
"source": {
  "kind": "ai",
  "author": "Claude Code",
  "license": "Tutti i diritti riservati",
  "review": "toVerify",
  "reference": null
}
```

- `kind`: `human` o `ai`. `review`: `toVerify` (l'app mostra «da verificare») o `verified`.
- `reference`: opera su cui si è verificato, oppure `null`. Per la grammatica è obbligatorio se `review` è `verified`.

## I tipi, con un esempio

Negli esempi `source` è abbreviato con `{ … }`.

### lemmi

```json
{
  "id": "lem-hsk1-0004",
  "source": { … },
  "simplified": "喜欢",
  "pinyin": "xǐhuan",
  "meaningsIt": ["piacere (a qualcuno)", "amare fare qualcosa"],
  "partOfSpeech": "verb"
}
```

- `meaningsIt`: almeno un significato, il più comune per primo. `meaningsEn` è facoltativo.
- `partOfSpeech`: `noun`, `verb`, `adjective`, `adverb`, `pronoun`, `numeral`, `measure`, `preposition`, `conjunction`, `particle`, `interjection`, `phrase`, `other` oppure `null`.
- **Livello**: se la parola è nella lista HSK 3.0, deve stare nei file del suo livello.
- Un lemma è caratteri + pinyin: 得 `dé` e 得 `děi` sono due voci, 朋友 due volte è un errore.
- Se il pinyin è diverso da quello della lista HSK compare un avviso: la griglia HSK non userebbe la voce, perché potrebbe essere un'altra parola.

### frasi

```json
{
  "id": "fra-hsk1-0003",
  "source": { … },
  "zh": "她是我的朋友。",
  "pinyin": "Tā shì wǒ de péngyou.",
  "it": "Lei è una mia amica.",
  "words": ["朋友"],
  "grammarIds": ["shi", "de-attributivo"]
}
```

- `words`: caratteri dei lemmi a cui la frase fa da esempio, almeno uno.
- **Livello**: quello della parola più difficile. Quando si aggiunge una parola, l'app prende le frasi dai file del livello della parola; solo se lì non ce ne sono passa ai livelli più alti.
- `grammarIds`: strutture usate, anche nessuna (`[]`).

### grammatica

```json
{
  "id": "gram-ma-domanda",
  "source": { … },
  "title": { "it": "吗 ma: domanda sì/no" },
  "pattern": "frase + 吗",
  "patternPinyin": "… ma",
  "explanation": { "it": "吗 ma in fondo a una frase la trasforma in domanda." },
  "conditions": [{ "it": "Non si usa con una parola interrogativa." }],
  "register": { "it": "Neutro." },
  "examples": [
    { "zh": "你喝茶吗？", "pinyin": "Nǐ hē chá ma?", "tr": { "it": "Bevi il tè?" } }
  ],
  "contrastive": [
    {
      "wrong": "你吗喝茶？",
      "wrongPinyin": "Nǐ ma hē chá?",
      "right": "你喝茶吗？",
      "rightPinyin": "Nǐ hē chá ma?",
      "note": { "it": "吗 va sempre in fondo." }
    }
  ],
  "interference": { "it": "In italiano per fare una domanda basta l'intonazione." },
  "words": ["吗"],
  "errorCategory": "particle",
  "recognition": {
    "options": [
      { "zh": "你喝茶吗？", "pinyin": "Nǐ hē chá ma?", "correct": true },
      { "zh": "吗你喝茶？", "pinyin": "Ma nǐ hē chá?", "correct": false }
    ]
  },
  "reorder": {
    "segments": ["你", "喝", "茶", "吗"],
    "answers": ["你喝茶吗"],
    "pinyin": "Nǐ hē chá ma?"
  },
  "translation": {
    "source": { "it": "Vai a scuola?" },
    "answers": ["你去学校吗"],
    "pinyin": "Nǐ qù xuéxiào ma?"
  },
  "production": {
    "prompt": { "it": "Fai una domanda con 吗." },
    "required": [["吗"]],
    "checklist": [{ "it": "吗 è in fondo alla frase." }]
  }
}
```

- `title`: «struttura pinyin: traduzione». La parte prima di `: ` è il titolo grande.
- `pattern`: le parole cinesi sono fisse, quelle latine sono parti da riempire, le parentesi indicano ciò che si può omettere. `patternPinyin` ha la stessa forma, con gli stessi segni `+`, `/` e parentesi.
- `errorCategory`: `order`, `particle`, `logic`, `classifier`.
- `recognition`: una sola opzione giusta. `reorder.answers`: deve contenere la frase formata dai segmenti nell'ordine in cui sono scritti (l'app li mescola). Il pinyin di `reorder` e `translation` è quello della prima risposta.
- `production.required`: gruppi di alternative. `[["但是", "可是"]]` = deve comparire almeno una delle due.
- `level`, `status` e `reference` non servono: vengono dalla busta e da `source`. Se ci sono, devono coincidere.

### errori

```json
{
  "id": "err-hsk1-0002",
  "source": { … },
  "wrong": "我去学校今天。",
  "wrongPinyin": "Wǒ qù xuéxiào jīntiān.",
  "right": "我今天去学校。",
  "rightPinyin": "Wǒ jīntiān qù xuéxiào.",
  "why": { "it": "In cinese il tempo sta prima del verbo." },
  "errorCategory": "order",
  "grammarId": null,
  "words": ["今天", "去", "学校"]
}
```

- `errorCategory`: `order`, `particle`, `logic`, `classifier`, `vocabulary`, `other`. `grammarId`: una struttura o `null`.
- La frase sbagliata è sempre mostrata come sbagliata e non diventa mai un esempio di una parola.

### dialoghi

```json
{
  "id": "dia-hsk1-0001",
  "source": { … },
  "title": { "zh": "去喝茶", "pinyin": "Qù hē chá", "it": "Andiamo a bere un tè" },
  "scenario": { "it": "Due amici si incontrano dopo le lezioni." },
  "turns": [
    { "speaker": "A", "zh": "你喜欢喝茶吗？", "pinyin": "Nǐ xǐhuan hē chá ma?", "it": "Ti piace il tè?" },
    { "speaker": "B", "zh": "喜欢！", "pinyin": "Xǐhuan!", "it": "Sì!" }
  ],
  "words": ["喜欢", "喝", "茶"],
  "grammarIds": [],
  "questions": [
    {
      "q": "Che cosa piace a B?",
      "options": ["Il tè", "L'acqua"],
      "answer": "Il tè",
      "why": "B risponde 喜欢 (xǐhuan), «mi piace»."
    }
  ]
}
```

- `turns`: almeno due. `speaker`: `A`, `B` oppure un nome in pinyin (`Lǐ Míng`).
- `questions` è facoltativo; i suoi testi sono in italiano. `answer` è scritto esattamente come una delle `options` (almeno due, tutte diverse).

### testi

```json
{
  "id": "txt-hsk1-0001",
  "source": { … },
  "title": { "zh": "我的朋友", "pinyin": "Wǒ de péngyou", "it": "La mia amica" },
  "paragraphs": [
    {
      "zh": "今天她去学校。",
      "pinyin": "Jīntiān tā qù xuéxiào.",
      "it": "Oggi lei va a scuola."
    }
  ],
  "words": ["今天", "去", "学校"],
  "grammarIds": []
}
```

`questions` come nei dialoghi, facoltativo.

## Controlli

**Errori** (bloccano): nome del file o busta non validi; campo obbligatorio mancante, vuoto o sconosciuto; id malformato o doppio; pinyin assente, non valido, con i numeri o senza toni; `grammarIds` o `grammarId` inesistente; `answer` fuori dalle opzioni; lemma doppio; livello di un lemma diverso dalla lista HSK 3.0; HTML, Markdown, testo non NFC o BOM.

**Avvisi** (non bloccano): parola di `words` senza lemma nel catalogo o assente dalla frase; numero di sillabe diverso da quello dei caratteri (di solito un pinyin sbagliato); pinyin diverso da quello della lista HSK.

Non sono controllati in automatico, e vanno riletti: caratteri tradizionali, correttezza di pinyin e traduzioni, id cambiati o riusati rispetto a una versione già pubblicata.

## Come lo legge l'app

- `src/core/catalogo.ts`: tipi, validazione e manifest (funzioni pure, le stesse usate dallo script). `src/data/catalogo.ts`: lettura (`CatalogSource`).
- I file si caricano per tipo e livello, solo quando servono. Non sono nella precache dell'app.
- L'indirizzo di ogni file contiene la sua impronta: un file cambiato è un indirizzo nuovo, quindi gli aggiornamenti arrivano sempre.
- Pochi secondi dopo l'avvio, con la rete, l'app scarica in background tutto il catalogo e lo tiene nella cache del browser (`hanzi-catalogo`): da quel momento funziona offline. Il manifest nuovo sostituisce il vecchio solo a scaricamento completo.
- I test usano un catalogo sintetico (`src/test/fixtures/catalogo`, manifest con `npm run catalogo -- --dir src/test/fixtures/catalogo`): i contenuti veri possono crescere senza toccare i test.

## Cosa entra nell'archivio

Solo ciò che l'utente sceglie, sempre con gli eventi normali e senza stati di ripasso.

- **Parole**: dalla griglia HSK, dall'aggiunta automatica o dal catalogo. Il riconoscimento è per caratteri e pinyin numerico; una parola già in archivio, anche archiviata, non si ripete e non cambia.
- **Frasi di una parola**: al massimo 3, dal livello della parola; se non ce ne sono, dal primo livello successivo che ne ha. La parola deve essere in `words` e il pinyin della frase deve contenere la sua lettura (senza guardare i toni). Una frase già in archivio si collega e non si ripete.
- **Completa dal catalogo** (Bozze): riempie significato, pinyin, classe della parola e frasi, solo dove sono vuoti, dopo un'anteprima. Senza pinyin la parola si completa solo se il catalogo ha una sola lettura di quei caratteri.
- **Grammatica**: una scheda nuova entra in coda solo con «Aggiungi allo studio» (impostazione `srs.grammarActive`); le 12 iniziali e quelle con uno stato ci sono già.
- **Dialoghi e testi**: «Apri nel lettore» crea un testo con id `catalogo-<id della voce>` e fonte «Catalogo Hanzi Studio»; la seconda volta apre lo stesso.
- **Errori**: la frase sbagliata non entra mai in archivio.

## Licenza e origine

I contenuti di `public/catalogo/` sono originali, scritti per Hanzi Studio: **tutti i diritti riservati al titolare del progetto**. L'origine di ogni voce (persona o AI, autore, verifica) è nel suo campo `source`. Non copiare frasi o testi da libri di corso, dizionari o siti.
