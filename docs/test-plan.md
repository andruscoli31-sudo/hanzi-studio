<!-- Elenco delle prove manuali da fare sul telefono a ogni rilascio dell'archivio (fase 1). -->

# Piano di prove manuali sul telefono

Da fare su un telefono reale (Android con Chrome e, se possibile, iPhone con Safari), sul sito pubblicato e con l'app installata nella schermata Home. Segna ogni prova come ✅ / ❌ con una nota.

## 1. Installazione e memoria

1. Apri il sito, installa l'app ("Aggiungi a schermata Home") e aprila dall'icona.
2. Impostazioni → Memoria del dispositivo: annota se compare "Memoria persistente attiva" o "Non garantita dal browser" e lo spazio usato.
3. Se non è garantita, premi "Richiedi memoria persistente" e annota l'esito.

## 2. Creazione di lemmi

1. Crea 影响 con pinyin `ying3xiang3` e significato "influenza": la scheda mostra `yǐngxiǎng`.
2. Crea 绿 scrivendo il pinyin `lv4`: deve diventare `lǜ`.
3. Copia dei caratteri da un'altra app (per esempio Pleco o un messaggio) e incollali nel campo caratteri: il salvataggio funziona.
4. Prova a salvare con lettere nel campo caratteri: compare l'errore accanto al campo.
5. Crea di nuovo 影响 con pinyin `yǐngxiǎng`: compare l'avviso di duplicato; "Annulla" non salva, "Salva comunque" salva.
6. Usa la tastiera cinese del telefono (pinyin) per scrivere i caratteri: funziona.

## 3. Ricerca e lista

1. Cerca `yingxiang`, `yǐngxiǎng`, `ying3`, `影`, `influenza`: trovano il lemma.
2. Apri "Filtri e ordinamento", filtra per HSK, categoria, tag, archiviati; cambia l'ordinamento.
3. Con molti lemmi (importa un CSV di prova con almeno 500 righe) scorri la lista: lo scorrimento resta fluido.

## 4. Scheda lemma

1. Premi "Ascolta": si sente la voce cinese, oppure compare il messaggio che la voce manca (annota quale).
2. Carica un audio registrato con il telefono (m4a o mp3, sotto 2 MB): compare nell'elenco e "Ascolta" lo usa; il selettore permette di passare alla sintesi vocale.
3. Prova un file oltre 2 MB: compare l'errore.
4. Aggiungi una frase d'esempio con un altro lemma presente nella frase e collegala anche a quello.
5. Modifica il lemma: la cronologia mostra "Modifica" con i campi cambiati.
6. Archivia e ripristina il lemma.

## 5. Categorie e tag

1. Crea una categoria e una sottocategoria, assegnale a un lemma.
2. Rinomina ed elimina la categoria: il lemma resta, senza categoria.
3. Crea, rinomina ed elimina un tag.

## 6. Export e import

1. Esporta CSV e aprilo con Excel o Fogli Google: caratteri e accenti del pinyin sono corretti.
2. Esporta JSON e controlla che il file si scarichi (app installata compresa).
3. Reimporta il CSV appena esportato: l'anteprima mostra solo righe "Scartato — già presente".
4. Importa un CSV modificato (una riga cambiata, una nuova, una duplicata): controlla anteprima, conferma e report.

## 7. Backup remoto (se configurato)

1. Accedi con il link magico aperto dallo stesso telefono.
2. Modifica un lemma e aspetta 30 secondi: compare un nuovo backup nell'elenco.
3. Attiva la modalità aereo, modifica un lemma, chiudi l'app. Riapri l'app con la rete: il backup in coda viene inviato.
4. Ripristina un backup: viene scaricata la copia di sicurezza e l'archivio torna allo stato del backup.
5. Senza configurazione compare "Backup remoto non attivo" e il resto funziona.

## 8. Visualizzazione e accessibilità

1. Pulsante "Pinyin" in alto: nasconde e mostra il pinyin in lista, scheda e frasi.
2. Impostazioni → Dimensione del testo: piccola, normale, grande; la scelta resta dopo la riapertura.
3. Tema scuro: tutto leggibile.
4. Con il lettore di schermo (TalkBack o VoiceOver) crea un lemma: le etichette dei campi e gli errori vengono letti.

## 9. Offline

1. Con la modalità aereo apri l'app installata: archivio, ricerca, creazione e scheda funzionano.

## 10. Promemoria

1. Dopo 7 giorni senza export compare "Scarica un backup del tuo archivio"; "Chiudi" lo nasconde per altri 7 giorni.
