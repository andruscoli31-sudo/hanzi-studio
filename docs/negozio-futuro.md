# Negozio con soldi veri: che cosa serve prima

Oggi le monete si guadagnano soltanto studiando e niente si compra con soldi veri. Nel codice c'è solo
la predisposizione, senza nulla di visibile:

- ogni movimento del registro ha un'origine, `earned` (guadagnata) o `purchased` (acquistata);
- il catalogo ammette un prezzo `money` con il codice del prodotto (nessun oggetto lo usa, e un test lo controlla);
- `PaymentProvider` (`src/core/pond/payments.ts`) è un'interfaccia senza implementazioni.

Non è ancora deciso che cosa vendere. Prima di incassare un euro serve tutto ciò che segue.

## 1. Verifica sul server

Il registro vive sul dispositivo: chi sa usare gli strumenti del browser può scriversi le monete che vuole.
Finché le monete sono un gioco non è un problema; con i soldi veri sì.

- Gli acquisti a pagamento si registrano **solo sul server**, dopo aver verificato la ricevuta con lo store.
- Il saldo acquistato e gli oggetti a pagamento si leggono dal server; il dispositivo ne tiene una copia.
- Le monete guadagnate e quelle acquistate restano due conti separati: si spendono prima le guadagnate.
- Il server ha bisogno di tabelle proprie, con regole di accesso che vietano la scrittura dal client. Lo
  schema condiviso con Interactive Hanzi (`supabase/hanzi-comune.sql`) non basta e non va adattato.

## 2. Pagamenti

- App Android sul Play Store: per i contenuti digitali vale il sistema di pagamento dello store, con le sue
  regole e la sua commissione. Lo stesso per un'eventuale app iOS.
- Versione web: un fornitore di pagamenti a parte, con un'implementazione diversa di `PaymentProvider`.
- Serve un account obbligatorio per comprare: oggi l'app funziona anche senza.

## 3. Rimborsi e recupero

- Un rimborso dello store deve togliere le monete o l'oggetto: il server riceve la notifica e scrive un
  movimento contrario. Il registro resta a sola aggiunta.
- «Ripristina acquisti» per chi cambia telefono.
- Un indirizzo per i problemi di pagamento, con tempi di risposta dichiarati.

## 4. Tutela dei minori e di chi spende

- Niente premi casuali a pagamento, niente offerte a tempo, niente conto alla rovescia.
- Prezzi in valuta, non soltanto in monete.
- Nessun vantaggio nello studio: solo aspetto. Il principio della mascotte vale anche qui.
- Controllo dell'età e regole degli store per le app usate da minori.

## 5. Informativa e obblighi

- Informativa sulla privacy aggiornata (dati di pagamento, chi li tratta, per quanto tempo).
- Condizioni di vendita, diritto di recesso per i contenuti digitali, dati del venditore, IVA.
- Verifica con un professionista: questo elenco è tecnico, non è un parere legale o fiscale.
