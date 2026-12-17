# Tasks

Questa modifica contiene solo specifiche e visione. Nessun codice parte prima che il flusso di schermate (gruppo 3) sia approvato dal proprietario. Ogni compito dice il controllo che lo prova.

## 1. Ricerca

- [ ] 1.1 Ricerca su come D&D Beyond, le app ufficiali D&D e i client di gioco più apprezzati (MTG Arena, League of Legends, giochi con suggerimenti sui valori) rendono un valore trovabile e spiegato: dove sta, quanti tocchi servono, come mostrano il calcolo e la regola, come dicono quando si usa. Con schermate reali catturate, non a memoria. Scritta in `openspec/changes/scopo-e-esperienza/research/findability.md`. Controllo: per ogni prodotto il documento riporta almeno una schermata e il numero di tocchi per «Percezione», «tiro salvezza» e «bonus per colpire», e chiude con gli schemi scelti per Folio.

## 2. Criteri per chi gioca la prima volta

- [ ] 2.1 Scrivere in `openspec/changes/scopo-e-esperienza/research/newcomer-criteria.md` le 5 domande tipiche del DM e del giocatore (per esempio «Che Percezione hai?», «Fai un tiro salvezza su Costituzione», «Quanti slot ti restano?», «Da dove viene il +5 della spada?», «Cosa fa Prono?») e la soglia proposta: un giocatore alla prima campagna risponde da solo a ognuna entro 10 secondi dalla scheda aperta, senza chiedere aiuto. La soglia è da confermare con il proprietario. Controllo: ogni domanda punta allo scenario di `findable-values` che la copre.
- [ ] 2.2 Prova con i gruppi, dopo la costruzione: almeno due giocatori nuovi per gruppo rispondono alle 5 domande; si annotano tempi e domande fatte ad altri. Controllo: risultati scritti nello stesso file; ogni domanda sopra soglia apre una modifica di correzione.

## 3. Flusso di schermate da approvare

- [ ] 3.1 Ridisegno in stile Figma di ogni schermata della scheda e di ogni passaggio tra schermate, su telefono e su computer, con immagini chiarissime e la «Pattern source» di ogni schermata, dopo la fase stile. Il flusso mostra il percorso di ognuna delle 5 domande del compito 2.1 con il numero di tocchi. Controllo: il proprietario approva il flusso per iscritto nella proposta della modifica che costruisce le schermate; nessuna modifica di interfaccia parte prima.

## 4. Modifiche successive

- [ ] 4.1 Aprire la modifica che costruisce il pannello del proprietario secondo `owner-dashboard`, dopo la risposta alla domanda 1 e con il suo flusso di schermate approvato. Controllo: `openspec validate --strict` passa sulla modifica nuova e l'approvazione è scritta nella sua proposta.
- [ ] 4.2 Aprire la modifica che rifà le email secondo `owner-emails`, dopo la risposta alla domanda 2, con prima/dopo in immagini. Controllo: come 4.1.
- [ ] 4.3 Allineare `PRODUCT.md` alla nuova visione (scopo, stile da rifare) nella modifica `ritira-vecchi-documenti` o in una piccola modifica di sola documentazione. Controllo: `PRODUCT.md` non descrive più lo stile respinto come direzione attuale.
- [ ] 4.4 Quando `rule-explanations` avrà la sua modifica, spostarci il requisito «Ogni valore dice quando si usa» e lasciare in `findable-values` solo il rimando. Controllo: la regola esiste in un solo posto dopo l'archiviazione.
- [ ] 4.5 Aprire la modifica che porta lo stile dell'app in tutti i punti di contatto secondo `brand-touchpoints` (anteprime dei link, pagine di errore, icone, accesso, modello unico delle email insieme a 4.2), dopo l'approvazione dello stile, con prima/dopo in immagini. Controllo: un test controlla i meta tag dell'anteprima di ogni pagina pubblica e l'assenza di dati privati; le anteprime reali su WhatsApp e Discord sono catturate e mostrate al proprietario.
