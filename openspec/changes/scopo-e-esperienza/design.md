# Design

## Context

Il proprietario ha dato lo scopo del prodotto il 2026-12-17 (`openspec/vision.md`, «Scopo» e «Principi dell'esperienza»). Molte parti sono già nelle specifiche o in altre modifiche attive. Questa modifica aggiunge solo ciò che manca e qui dice dove sta il resto, per non avere due regole sulla stessa cosa.

## Cosa esiste già e dove

- **Perché vale così (spiegazione con la regola ufficiale):** `rule-explanations` in `capacita-del-prodotto` è l'unica regola per le spiegazioni; `character-numbers` in `sessione-prossima-campagna` la applica a ogni numero della scheda. `findable-values` aggiunge solo la riga «quando si usa» dentro la spiegazione, come requisito a parte: quando `rule-explanations` avrà la sua modifica, la riga si sposta lì e qui resta solo il rimando.
- **Modificatori di un attacco:** `actions-and-turn` («Scheda di un'azione») mostra bonus e danni; la loro spiegazione è di `rule-explanations`. `findable-values` fissa solo quanti tocchi servono per arrivarci.
- **Ricerca:** `catalogue-browser` trova incantesimi, oggetti, mostri, condizioni e regole. `findable-values` aggiunge i valori del personaggio alla stessa ricerca, non una seconda ricerca.
- **Slot e incantesimi lanciati:** `spellcasting` in `sessione-prossima-campagna` («Slot spesi e ripristinati a mano») mostra gli slot rimasti e `session-log` («Cosa finisce nel diario») scrive ogni lancio. `findable-values` aggiunge solo dove si vedono: slot e concentrazione senza tocchi, gli incantesimi lanciati dall'ultimo riposo lungo a un tocco.
- **Correzioni del tavolo:** `overrides-and-undo` e `accounts-and-sync` restano come sono; questa modifica non li tocca.
- **Resoconto della sessione:** `session-recap` resta da copiare con «Copia». Mandarlo per email ai giocatori è una domanda aperta.

## Decisions

- **Due tocchi, misurati dalla scheda aperta.** Il conteggio parte dalla scheda del personaggio come si apre, su telefono e su computer. Leggere il valore conta, aprire la spiegazione è un tocco in più. Alternativa scartata: «tutto visibile senza tocchi», che contraddice «poche cose sullo schermo».
- **Trovare senza spiegare l'app.** La visione vieta testi come «tocca qui». La trovabilità si ottiene con la disposizione della scheda e con la ricerca, non con guide o giri introduttivi.
- **Statistiche solo aggregate, senza terzi.** Scelta che rispetta la privacy e non costa nulla: i conteggi si ricavano dai dati che l'app già tiene. Uno strumento di terzi si aggiunge solo con il sì del proprietario (domanda 1).
- **Il pannello di oggi resta per gli account.** Elenco degli utenti, blocco, eliminazione, lettura delle schede e i conteggi per persona sulla riga di ogni utente (personaggi, campagne, DM) appartengono alla gestione degli account e restano come sono; il divieto di «chi ha fatto cosa» vale solo per le statistiche, che sono una parte nuova, solo da leggere.
- **Le email di oggi.** L'app oggi manda solo il riassunto giornaliero al proprietario (account nuovi ed errori). `owner-emails` vale per ogni email che l'app manderà, così una email futura nasce già con le stesse regole.

## Risks / Trade-offs

- La riga «quando si usa» richiede un testo breve in italiano e in inglese per ogni valore della scheda: è lavoro sui dati delle regole (`rifondazione-dati-regole`), non sul codice.
- Il limite di 2 tocchi vincola il ridisegno: il flusso di schermate (compito 3) lo deve mostrare per ognuna delle domande del tavolo.
