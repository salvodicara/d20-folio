# Tabella di marcia

Dove va Folio, in che ordine, e quando un traguardo è finito. Il _cosa_ sta nelle specifiche
(`specs/`) e nelle modifiche (`changes/`); qui ci sono solo l'ordine e le prove di chiusura. Il
coordinatore la aggiorna a ogni traguardo chiuso.

## Come si lavora (proprietario, 2026-12-18)

Sviluppo guidato dalle specifiche, mai a tentativi: tutto è definito prima di cominciare, così
nessun agente devia o ripete prove sprecando tempo. Il processo segue la pratica corrente dello
sviluppo con agenti IA: il rapporto DORA 2025 sullo sviluppo assistito dall'IA (passi piccoli,
attenzione alle persone che usano il prodotto), lo spec-driven development con OpenSpec e il
flusso di lavoro di Matt Pocock.

1. **Pronta prima del codice.** OpenSpec di serie permette di costruire appena esistono i compiti;
   qui no. Il codice parte solo quando la proposta della modifica ha la sezione «Pronta» con
   tutte le voci vere:
   - artefatti completi e `pnpm spec:validate` verde;
   - nessuna domanda aperta;
   - ogni compito ha un controllo verificabile e ogni scenario il nome del test che lo proverà;
   - revisione GPT indipendente con esito «ready», con il file della revisione;
   - approvazione con data, nome di chi approva, ruolo e commit degli artefatti approvati: del
     proprietario se la modifica cambia ciò che il giocatore vede, i costi, la privacy o qualcosa
     di irreversibile (con immagini prima/dopo per le cose visive); del coordinatore negli altri
     casi.

   In più, ogni compito parte solo quando i suoi prerequisiti (la riga «Prima:» del compito, con
   identificatori `modifica#compito`) sono chiusi: così due modifiche coordinate avanzano compito
   per compito. Ogni cambio della proposta, delle specifiche, del design o del testo dei compiti (le caselle
   escluse) dopo il commit approvato annulla l'approvazione: si torna alla revisione. Se il codice deve differire dalla specifica,
   l'agente si ferma e aggiorna prima la modifica: non si itera nel codice. Il controllo dei
   commit di `cancelli-spec` verifica tutto questo. Il consenso stesso resta un atto umano: solo
   il coordinatore scrive l'approvazione, citando data e parole del sì del proprietario, in una
   pull request che cambia soltanto la sezione «Pronta» e nessun altro file; il codice parte
   da un'approvazione già unita; una pull request che cambia gli
   artefatti e anche l'approvazione è rifiutata.

2. **Fette verticali** (_tracer bullet_): prima un percorso sottile che attraversa tutto (dati →
   motore → diario → schermata), provato; poi lo si allarga.
3. **Passi piccoli**: una pull request piccola per compito, test prima del codice, controlli
   automatici che legano ogni scenario al suo test e ogni commit al suo compito (`cancelli-spec`).
4. **Revisione indipendente**: ogni lavoro finito passa la revisione GPT finché non è pronto.
5. **Persone vere**: il design si prova con 3–5 amici su prototipi cliccabili prima di costruire.
6. **Una dimostrazione per traguardo**: il proprietario vede il risultato funzionante, non i
   documenti.

Strumenti: `wayfinder` solo dove la strada non è chiara; la modifica OpenSpec al posto di
`to-spec`; i compiti della modifica al posto di `to-tickets`; `implement` e `tdd` per costruire.

## Traguardi

**T0 · Fondamenta.** Finito quando:

- i controlli di `cancelli-spec` girano in CI e nel controllo dei commit, compresa la sezione «Pronta»,
  e le dipendenze di ogni modifica attiva sono scritte come righe «Prima:» con `modifica#compito`; `architettura-dell-app` 2.6 è diviso in
  progetto di prova e prova del diario; in `sessione-prossima-campagna` i compiti
  minimi della fetta di T4 sono separati dagli altri, con prerequisiti puntuali di T1 e T2;
- la matrice di copertura (`capacita-del-prodotto` 0.1) assegna ogni frase della visione e ogni
  capacità a un traguardo e a una modifica di costruzione, comprese compagni e forme, primo
  accesso e ricerca unica;
- `ritira-vecchi-documenti` 1.0–1.3 sono fatti: mappa delle decisioni, requisiti trasferiti,
  `PRODUCT.md` riscritto dalla visione (ogni documento si ritira appena trasferito il contenuto);
- esiste e ha il sì del proprietario la modifica `privacy-e-account` (informativa, cancellare
  l'account, scaricare i propri dati);
- il proprietario ha approvato `capacita-del-prodotto` e `scopo-e-esperienza`.

**T1 · Confini e motore provato.** `architettura-dell-app` 1–3; `rifondazione-dati-regole` 0–3,
4.1–4.4 (la fetta del solo motore, su un personaggio di prova, senza schermata) e 5 (fase A).
Finito quando i confini e le intestazioni di sicurezza girano in CI, il progetto di prova Spark
e le anteprime esistono, il confronto SRD è rivisto (1.3), la base è registrata (2), il vecchio kernel è cancellato
con corpus e `derived-digest` identici (3), gli scenari di 4.1–4.4 sono verdi e la revisione del
contratto (5.5) dice «ready».

**T2 · Diario provato.** In parallelo a T1, appena esistono il progetto di prova Spark e le sue anteprime
(`architettura-dell-app` 2.6, prima parte; la prova «una riga del diario numerata nell'anteprima»
chiude invece con T2). `diario-condiviso`
1.2–1.5. Finito quando ogni scoperta della revisione è un test verde del prototipo sull'emulatore,
la latenza al tavolo è misurata sul progetto di prova Spark entro la soglia del compito 1.3, e la
stima di spazio e costo (rifo 0.2) ha il sì del proprietario; nell'anteprima di una PR una riga del diario
si scrive e riceve il suo numero (`architettura-dell-app` 2.6, seconda parte).

**T3 · Design approvato.** Ricerca, criteri e prototipi da buttare possono partire subito, prima
che T0 sia chiuso (proprietario, 2026-12-18): non sono codice del prodotto. L'approvazione del
design e ogni codice dell'interfaccia aspettano T0 chiuso; T3 procede in parallelo a T1 e T2,
perché riguarda le schermate. `scopo-e-esperienza` 1–2, poi una modifica `mappa-e-stile` (mappa delle schermate,
momenti chiave d'uso, stile). Finito quando i prototipi cliccabili superano il protocollo di
`scopo-e-esperienza` 2.1 (20 valori, ciascuno trovato in 10 secondi, con tocco e tastiera) con
3–5 amici, le verifiche WCAG 2.2 AA di 2.3 passano sui prototipi, e il proprietario ha detto sì
con schermate prima/dopo.

**T4 · Prima fetta: un turno vero.** Ha bisogno di T1, T2 e T3. `diario-condiviso` 2 (per 2.10
solo lo script e la prova a secco; l'applicazione ai personaggi vivi va in T8),
`rifondazione-dati-regole` 4.5–4.6, `architettura-dell-app` 4 e i compiti di
`sessione-prossima-campagna` che la fetta usa, con i soli dati della fetta di rifo 4.1 (l'arma e
l'incantesimo del personaggio di prova), senza aspettare la conversione di T5. Finito quando, sul
progetto di prova e nella nuova interfaccia, il personaggio di prova fa un attacco con arma e
lancia un incantesimo con tiro salvezza, il bersaglio subisce danno con resistenze e PF
temporanei, la concentrazione si tira e l'annullamento rigioca il diario, con gli scenari di rifo
4.1 verdi e la spiegazione di ogni valore toccato. Riposi e il resto della sessione vanno in T6.

**T5 · Catalogo convertito.** `rifondazione-dati-regole` 6–14 (fase B). Ogni tipo di dato va in
produzione appena verificato, con i personaggi identici tranne le correzioni elencate. Finito
quando i controlli di 14 girano in CI.

**T6 · L'app completa.** Una modifica di costruzione per ogni capacità, nell'ordine della matrice
di T0, e `architettura-dell-app` 5.1–5.4 (5.5 va in T8, dopo il passaggio). Finito quando ogni scenario delle specifiche approvate ha il suo test verde (controllo di
`cancelli-spec`), in italiano e inglese, e le verifiche di accessibilità di T3 passano sulle
schermate vere. La prova di trovabilità del protocollo di
`scopo-e-esperienza` 2.1 è ripetuta con i due gruppi sull'app costruita, e ogni valore oltre la
soglia è corretto e riprovato.

**T7 · Fuori dall'app.** Modifiche di costruzione da scrivere per email, anteprime dei link,
pagine d'errore, pannello del proprietario e statistiche con consenso, dai criteri di
`scopo-e-esperienza`. Finito quando i loro scenari hanno test verdi e il proprietario ha visto
ciascuna superficie.

**T8 · Il passaggio.** `architettura-dell-app` 5.5 e 6–7 (consegna protetta del pacchetto, con le
concessioni passate dal percorso dei dati vivi, poi osservabilità e documenti) e la migrazione dei
personaggi vivi al diario (`diario-condiviso` 2.10, con il sì del proprietario). La nuova app sostituisce la classica e
`ritira-vecchi-documenti` si chiude. Finito quando `architettura-dell-app` ha tutti i compiti
fatti, il controllo della migrazione non segnala nulla in produzione e i due gruppi giocano una
sessione sulla nuova app.

## Ordine

T0 → (T1 ∥ T2 ∥ T3) → T4 → (T5 ∥ T6 ∥ T7) → T8. Dentro ogni traguardo i compiti seguono l'ordine
delle loro modifiche; in T6 ogni capacità aspetta i tipi di dato di T5 che usa.
