<!-- Registrazioni delle parole distribuite con l'app: fonti, licenze, regole, controlli e limiti. -->

# Registrazioni delle parole

Su Android 17 la voce del dispositivo può restare muta nel browser (il motore vocale suona da un'app non visibile). Questi file li suona la pagina stessa e non passano da lì. Provati dal titolare su un telefono con Android 17.

- **Autorizzazione**: il titolare ha ammesso questi file nel repository, in deroga alla regola della fase 7b. Restano esclusi gli audio importati dall'utente.
- **File**: `public/voci/<parola>.mp3`; elenco `public/voci/indice.json`, letto da `src/core/recordings.ts`. Il telefono scarica una parola al primo ascolto e poi la tiene (cache `hanzi-voci`). La cache non si rilegge: **un file corretto deve cambiare nome** (con `letture`) o cache.
- **Precedenza**: audio importato, registrazione, voce del dispositivo (`src/app/wordRecordings.ts`). La fonte è sempre scritta: persona, voce sintetica creata al computer, voce del dispositivo.
- **Caratteri con più letture** (`letture`): il file suona solo se il pinyin della scheda è quello; altrimenti si passa alla voce del dispositivo. Mai una pronuncia sbagliata.
- **Ascolto**: nelle carte entrano solo parole con un audio importato o una registrazione (0.18.1): la voce del dispositivo può risultare presente e restare muta. Gli stessi limiti giornalieri. In `audioSource`: `recorded` per la persona, `tts` per la voce generata. Se «Ascolto con la voce sintetica» è spento restano solo le registrazioni di una persona.
- **Telefono muto**: se «Prova la voce» stabilisce che la voce del dispositivo non si sente, l'app non la propone più per l'ascolto (`hanzi-studio.voce-muta`, solo su quel dispositivo), finché una prova riesce.

## Fonti e licenze

| Quante | Voce      | Fonte e licenza                                                                                                                                                                                                                                                                                |
| ------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.961  | persona   | [Audio-CMN](https://github.com/hugolpz/audio-cmn/) (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez. Parole da `64k/hsk`; sillabe da `64k/syllabs` per i caratteri con più letture, scelte con il pinyin del catalogo. File solo rinominati: resta la stessa licenza. |
| 1.386  | sintetica | [Kokoro v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) di hexgrad (Apache 2.0), voce `zm_009`, velocità 0,9. Creata fuori dall'app, con la pronuncia imposta dal pinyin del catalogo.                                                                                             |

## Controllo della voce sintetica

Un riconoscitore vocale (Whisper small) ha trascritto ogni parola generata, confrontando le sillabe senza toni. Ne ha capite 1.019 su 1.371. Per confronto, su 80 parole di due caratteri ha capito 70 registrazioni di una persona e 55 della voce sintetica al primo tentativo. Le 352 non capite restano, perché la pronuncia è imposta e il riconoscitore sbaglia spesso con parole isolate, ma non sono state ascoltate da una persona. I toni non sono stati controllati a orecchio.

## Limiti

- Le frasi e i testi lunghi usano ancora la voce del dispositivo.
- Le parole fuori dal catalogo non hanno una registrazione.
