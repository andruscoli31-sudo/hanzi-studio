# Sincronizzazione tra dispositivi: dispositivo primario, sola aggiunta

Stato: bozza da approvare. Strategia scelta dal titolare il 19/12/2026 (strategia 1 della specifica, fase 1 della sincronizzazione).

## Principio

Un solo dispositivo è **primario**: è l'unico che scrive l'archivio e gli stati di ripasso. Gli altri dispositivi ricevono una copia e non scrivono mai nell'archivio condiviso. La sincronizzazione è **solo in aggiunta**: nessun evento viene modificato o cancellato sul server, quindi non nascono conflitti.

L'app resta offline-first: lo studio funziona senza rete in ogni dispositivo. La sincronizzazione è un'operazione di fondo.

## Cosa viene sincronizzato

- Ogni evento dell'archivio (`events`, già immutabile e con id stabile) viene inviato al server una sola volta, con il suo `id`. Il server rifiuta un id già presente, quindi il reinvio non crea duplicati.
- Il server assegna a ogni evento un numero progressivo (`seq`). Ogni dispositivo ricorda l'ultimo `seq` ricevuto e chiede solo gli eventi successivi.
- Gli eventi di ripasso (`review.answered`, `review.undone`, `review.extra`) fanno parte del log come gli altri: il dispositivo secondario li ricostruisce applicandoli in ordine.

## Ruoli

- **Primario**: scrive localmente come oggi, e accoda ogni evento in una coda persistente (`syncOutbox`, nuova tabella Dexie). Quando c'è rete, invia la coda al server, in ordine; ogni evento confermato esce dalla coda.
- **Secondario**: scarica gli eventi nuovi e li applica in ordine al proprio archivio locale. Le schermate di studio sono disabilitate in scrittura: si vede lo stato, non si risponde. Il secondario può diventare primario solo con un'azione esplicita in Impostazioni, che sostituisce l'archivio locale con quello del server dopo una copia di sicurezza.

## Server (Supabase)

- Tabella `sync_events`: `seq` (identità generata), `user_id`, `event_id` (unico per utente), `device_id`, `payload` (JSON dell'evento), `created_at`. Nessun aggiornamento, nessuna cancellazione dal client.
- Politiche RLS: ogni utente vede e scrive solo le proprie righe. Solo la chiave `anon` dal client, mai `service_role`.
- Login con Supabase Auth. Senza login l'app funziona come oggi, senza sincronizzare.

## Non incluso in questa fase

- Risoluzione dei conflitti tra due primari: non esiste per costruzione, perché un solo primario scrive.
- Sincronizzazione dei file audio: restano sul dispositivo, come da specifica.
- Cancellazione propagata: resta per una fase successiva. Il primario archivia (come oggi), non cancella fisicamente.

## Rischi e test

- Perdita di eventi se la coda non è persistente: la coda sta in IndexedDB, nella stessa transazione dell'evento.
- Doppio invio: prevenuto da `event_id` unico.
- Cambio di primario: richiede copia di sicurezza prima; test di ripristino.
- Test: unità sulla coda e sull'applicazione ordinata degli eventi; end-to-end con due profili (primario e secondario).

## Da decidere (bloccanti)

1. Metodo di login: email con link magico, o Google? Le decisioni del porting dicevano «niente login email»: va aggiornata la decisione, se si sceglie l'email.
2. Quale dispositivo è primario alla prima attivazione: quello in cui c'è l'archivio attuale.
