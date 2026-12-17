# Design

## Context

Il proprietario ha dato lo scopo del prodotto il 2026-12-17 (`openspec/vision.md`, «Scopo» e «Principi dell'esperienza») e ha risposto alle tre domande lo stesso giorno (`research/owner-questions.md`): Google Analytics 4 sì, con consenso; email solo al proprietario, per ora; statistiche per il DM non ancora. Molte parti sono già nelle specifiche o in altre modifiche attive. Questa modifica aggiunge solo ciò che manca e qui dice dove sta il resto, per avere una sola regola per ogni comportamento.

## Cosa esiste già e dove

- **Perché vale così (spiegazione con la regola ufficiale):** `rule-explanations` in `capacita-del-prodotto` è l'unica regola per le spiegazioni, e ora contiene anche «Ogni valore dice quando si usa» (aggiunto lì in questo stesso ramo); `character-numbers` in `sessione-prossima-campagna` la applica a ogni numero della scheda. `findable-values` lo richiama soltanto.
- **Modificatori di un attacco:** `actions-and-turn` («Scheda di un'azione») mostra bonus e danni; la loro spiegazione è di `rule-explanations`. `findable-values` fissa solo quante azioni servono per arrivarci.
- **Ricerca:** `catalogue-browser` ha la ricerca unica che trova incantesimi, oggetti, mostri, condizioni e regole. `findable-values` aggiunge i valori del personaggio alla stessa ricerca, non una seconda ricerca.
- **Slot e incantesimi lanciati:** `spellcasting` in `sessione-prossima-campagna` («Slot spesi e ripristinati a mano») mostra gli slot rimasti e `session-log` («Cosa finisce nel diario», «Diario per sessione») scrive ogni lancio e divide il diario per sessione. `findable-values` aggiunge solo dove si vedono: slot e concentrazione senza azioni, gli incantesimi lanciati dall'ultimo riposo lungo con un'azione. `owner-dashboard` conta le sessioni giocate con la stessa divisione per sessione, senza una seconda definizione.
- **Creazione e inviti:** `character-creation` e `campaign-and-table` restano le regole; `first-steps` fissa solo il percorso che le collega al primo accesso.
- **Email:** l'aspetto delle email è solo in `brand-touchpoints`; il contenuto in `owner-emails`.
- **Correzioni del tavolo:** `overrides-and-undo` e `accounts-and-sync` restano come sono; questa modifica non li tocca.
- **Resoconto della sessione:** `session-recap` resta da copiare con «Copia». Nessuna email ai giocatori per ora (risposta 2).

## Decisions

- **Due azioni, misurate dalla prima schermata della scheda.** Un'azione è un tocco, un clic o un tasto che attiva; scorrere e spostare il focus non contano; aprire la ricerca e scrivere contano insieme come una. Così lo stesso limite vale per tocco, mouse e tastiera e si può provare. Alternativa scartata: «tutto visibile senza tocchi», che contraddice «poche cose sullo schermo».
- **Niente «tocca qui», ma un primo accesso guidato.** La visione vieta di spiegare i meccanismi dell'app accanto ai valori. Non vieta un percorso per chi arriva la prima volta: primo accesso, personaggio, prima azione, con un aiuto facoltativo che si salta (`first-steps`).
- **Accessibilità: una sola regola.** Nessuna capacità ne aveva una. `accessibility` fissa WCAG 2.2 AA per tutta l'app, il pannello, l'avviso sulle statistiche e le email; le altre capacità aggiungono scenari.
- **Statistiche: conteggi dell'app più Google Analytics 4 facoltativo.** Le cifre del pannello vengono dai dati che l'app già tiene, con definizioni precise (`owner-dashboard`). GA4 (gratuito, tramite Firebase) dà grafici in più solo a chi accetta. Configurazione, da costruire nella modifica che lo accende: Consent Mode con tutti i consensi negati finché non c'è una scelta valida; riduzione dell'IP e nessun identificativo oltre a quello di GA4; funzioni pubblicitarie e Google Signals spenti; conservazione dei dati al minimo che GA4 permette (da verificare nella sua console al momento della costruzione). Il trasferimento dei dati negli Stati Uniti si basa sull'EU-US Data Privacy Framework, scritto nella pagina sulla privacy.
- **Aggregato non vuol dire anonimo.** Con due gruppi piccoli una cifra può indicare una persona: il pannello è solo del proprietario e nessuna cifra sotto 3 persone si divide ancora.
- **Il pannello di oggi resta per gli account.** Elenco degli utenti, blocco, eliminazione, lettura delle schede e i conteggi per persona sulla riga di ogni utente (personaggi, campagne, DM) appartengono alla gestione degli account e restano come sono; il divieto di «chi ha fatto cosa» vale solo per le statistiche, che sono una parte nuova, solo da leggere.
- **Le email di oggi.** L'app oggi manda solo il riassunto giornaliero al proprietario (account nuovi ed errori). `owner-emails` vale per ogni email che l'app manderà. La disiscrizione vale per i riassunti facoltativi; i messaggi di sicurezza e di recupero dell'accesso arrivano sempre.
- **Crescita.** «Nessuna riscrittura fino a 20 gruppi» è il carico che il modello dei costi di `architettura-dell-app` ha verificato (dieci volte il carico di oggi, sotto 1 USD al mese); un carico più alto chiede una misura nuova.

## Risks / Trade-offs

- La riga «quando si usa» richiede un testo breve in italiano e in inglese per ogni valore della scheda: è lavoro sui dati delle regole (`rifondazione-dati-regole`), non sul codice.
- Il limite di 2 azioni vincola il ridisegno: il flusso di schermate lo deve mostrare per ognuna delle domande del tavolo, anche con la sola tastiera.
- L'avviso sulle statistiche aggiunge un elemento al primo accesso: deve restare discreto e non coprire la scheda.
