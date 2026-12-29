<!-- Registrazioni vere delle parole: fonte, licenza, funzionamento e limiti. -->

# Registrazioni delle parole

Su Android 17 la voce del dispositivo può restare muta nel browser (il motore vocale suona da un'app non visibile). Le registrazioni le suona la pagina stessa e non passano da lì.

- **Autorizzazione**: il titolare ha ammesso i file audio di questa raccolta nel repository, in deroga alla regola della fase 7b. Restano esclusi gli audio importati dall'utente.
- **Stato**: prova con 20 parole. Le altre entrano solo se sul telefono si sentono.
- **File**: `public/voci/<parola>.mp3`, elenco in `public/voci/indice.json`. Il telefono scarica una parola al primo ascolto e poi la tiene (cache `hanzi-voci`).
- **Precedenza**: audio importato, registrazione, voce del dispositivo (`src/app/wordRecordings.ts`). Nella prova gli esercizi di ascolto non usano ancora le registrazioni.

## Fonte e licenza

[Audio-CMN](https://github.com/hugolpz/audio-cmn/) (CC BY-SA 4.0, 2015), Yue Tan, Nicolas Vion, Hugo Pierre Lopez. File della cartella `64k/hsk`, solo rinominati. La licenza vale anche per le copie in `public/voci/`.
