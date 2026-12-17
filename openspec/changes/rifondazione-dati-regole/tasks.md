# Tasks

Ogni compito nomina il test che lo prova. Ogni gruppo dal 6 in poi si chiude con test verdi, `derived-digest` sulle schede vere senza differenze impreviste e il vecchio codice di quel passo cancellato. Ogni tipo rifatto va in produzione appena verificato (design, punto 12). L'ordine dei gruppi è quello del punto 12: nessun gruppo parte prima che il precedente sia chiuso, salvo dove è scritto.

## 0. Prima di qualsiasi codice

- [ ] 0.1 I controlli di `cancelli-spec` sono attivi in CI e nel controllo dei commit. Test: quelli di `cancelli-spec`.
- [ ] 0.2 Stima di spazio e costo sul piano gratuito dei dati nuovi: eventi del diario tenuti per sempre, tracce degli eventi, attività in attesa, ordine del server, righe barrate e tiri ripetuti in attesa di `sessione-prossima-campagna`, con i numeri di una campagna di 30 sessioni. È l'unica stima: `sessione-prossima-campagna` 0.1 rimanda qui. Approva: il proprietario, prima che il sistema degli eventi si colleghi al database vero o vada in produzione (4.2, 4.4, 4.5, 4.6 nella parte sul database vero). Il lavoro sintetico (fase A, personaggi di prova, test) non la aspetta. Test: la stima è scritta in `design.md` con il sì del proprietario.

## 1. Misurare prima di toccare

- [x] 1.1 Controllo automatico: confronta tutti i numeri SRD (incantesimi, privilegi, talenti, oggetti, mostri) con i riferimenti fissati del design (punto 10: Foundry `75750bf`, 5e-bits `ed73ede`) e produce l'elenco delle differenze. Test: il controllo trova gli errori noti (Guarigione, Rigenerazione, Arma Spirituale).
- [ ] 1.2 Tabella di corrispondenza degli ID, elenco «nessun equivalente» e rapporto di copertura per ciascun riferimento. Test: il rapporto è generato e ogni nostro record SRD compare in una corrispondenza o nell'elenco.
- [ ] 1.3 Rivedere l'elenco contro il testo ufficiale SRD 5.2.1: errori nostri da correggere, differenze di lettura decise sul testo, eccezioni accettate con ragione e revisore. Il controllo copre anche i testi delle regole, non solo i numeri: per esempio il testo inglese di Attacco Furtivo usa ancora la formula 2014 («another enemy of the target») invece di quella 2024 («one of your allies»). Decide il coordinatore; al proprietario solo le scelte di gusto. Test: ogni differenza ha uno stato (corretta, eccezione con ragione); scenari `rules-data` «Differenza non spiegata», «Riferimento in errore».

## 2. Base fissata e harness, sul codice di oggi

- [ ] 2.1 Registrare la base: le uscite dei 304 casi del corpus e il `derived-digest` delle schede sintetiche e delle schede vere (solo conteggi), con hash, in file immutabili. Test: rigenerare la base sul codice di oggi dà lo stesso hash.
- [ ] 2.2 Riscrivere l'harness del corpus perché non dipenda dall'API del motore di oggi, senza toccare il motore. Test: con il nuovo harness, sul codice di oggi, le uscite coincidono con la base di 2.1 (294 verdi e 10 in attesa, come oggi).
- [ ] 2.3 Diagramma `archify` dell'architettura obiettivo (design, punto 6) in `docs/`, linkato dal README. Test: il link al diagramma risponde nel controllo dei link.

## 3. Cancellare il kernel

- [ ] 3.1 Cancellare il kernel `mechanics-*` (~25.700 righe) e i suoi 2 punti d'uso. Test: suite completa verde; corpus e `derived-digest` identici alla base di 2.1.

## 4. Fetta verticale: il primo passo di costruzione

Costruisce solo lo schema, la grammatica e l'esecutore che servono a questa fetta; il resto arriva nel gruppo 5. Prima di collegare gli eventi al database vero o di rilasciarli serve lo 0.2; il lavoro su personaggi di prova non lo aspetta.

- [ ] 4.1 Un attacco con arma e un incantesimo con tiro salvezza, su un personaggio di prova, dall'inizio alla fine: attività → risultato scritto dal giocatore → danno tipizzato → resistenze e immunità → PF temporanei e PF → tiro su concentrazione e tiri contro la morte → diario → annullamento con nuova esecuzione. Test: scenari `hit-points` «Danni assorbiti in parte dai temporanei», `death-saves` «Colpo critico a terra», `overrides-and-undo` «Senza la cura il colpo porta a 0».
- [ ] 4.2 Sicurezza degli eventi (design, punti 4.4 e 4.6). Test: ricaricare durante un'attività in attesa la riprende; un evento consegnato due volte si applica una volta; un ciclo di trigger senza guardia di termine è rifiutato alla validazione con gli ID della catena, una ricorrenza limitata (una volta per turno) è accettata e si ferma; atomicità: un fallimento dopo una pausa salvata aggiunge, in un commit solo, righe d'annullamento solo per i segmenti dell'azione e libera le risorse riservate; con quel commit rifiutato la scheda mostra l'errore, mai «l'azione è stata annullata», e le risorse restano riservate; un danno di un altro dispositivo arrivato in mezzo resta applicato dopo l'annullamento; ricaricare e poi «Riprova» rifà l'azione da capo con una nuova riserva; una risoluzione che supera il budget di eventi si annulla allo stesso modo; due effetti simultanei il cui ordine cambia l'esito chiedono l'ordine a chi ha il turno; Scudo dopo un colpo si risolve prima del danno; rinominare l'ID di un record non cambia nessun esito.
- [ ] 4.3 Identità della cache (design, punto 4.7). Test: correggere un numero del catalogo, senza toccare il personaggio, cambia la scheda.
- [ ] 4.4 Traccia degli eventi e rigioco (design, punto 4.6). Test: scenario `rule-explanations` «Regola corretta dopo l'evento»; annullare un evento rigioca i successivi con i risultati e le revisioni salvati; togliere un dono prima di un uso successivo di quel dono rende provvisorio quell'uso, crea una richiesta di decisione sostitutiva e tiene provvisori gli eventi che ne dipendono, mentre una forzatura registrata resta come eccezione; scenari `overrides-and-undo` «Senza i PF temporanei serve un tiro contro la morte», «Uno slot che ora manca», «Eccezione già registrata», «Il giocatore toglie il lancio»; finestra d'annullamento: il rigioco non parte mai prima del limite della finestra (scenari `overrides-and-undo` «Cura prima di uno scontro poi chiuso», «Sessione finita», «Azione su più personaggi con uno fuori finestra»: rifiuto senza nessun evento scritto) e «Correggi» scrive un evento nuovo senza rigioco (scenario «Correggere dopo uno scontro chiuso»).
- [ ] 4.5 Versione dei dati salvati, ricaricamento forzato e recinto di scrittura (design, punto 13), prima di qualsiasi cambio di forma dei dati salvati. Test: una scheda rimasta aperta con la versione vecchia non sovrascrive la forma nuova; un cambio in coda fuori linea è rifiutato e si riapplica dopo il ricaricamento, senza perdite (scenario `data-safety` «Scheda rimasta aperta»).
- [ ] 4.6 Ordine del server, ordine dello scontro e cambi fuori linea (design, punto 4.6; protocollo in `diario-condiviso`, compiti 1.2 e 2.1–2.5). Prima: la parte di `accounts-and-sync` sull'ordine dei cambi approvata (`capacita-del-prodotto` 1.8; `architettura-dell-app` 1.5). Test: un incantesimo ad area su due bersagli mentre il turno avanza ha un solo ordine nel diario dello scontro, e i diari dei due personaggi ne hanno una riga ciascuno con lo stesso commit; un evento per un bersaglio disconnesso resta in coda e si applica alla sua sincronizzazione; scenari `accounts-and-sync` «Cura e danno al massimo», «PF temporanei sostituiti», «Ultimo uso da due dispositivi», «Partita senza rete», «Un'azione resta intera nell'ordine», «Ordine provvisorio e ordine definitivo».

## 5. Fase A: contratto del vocabolario e prototipo limitato

Autorizzata con questa modifica (design, punto 4). Nessuna conversione del catalogo prima che 5.5 sia chiuso.

- [ ] 5.1 Gli artefatti versionati del contratto (design, punto 4), come schemi Zod esportati in JSON Schema: il registro degli operandi (ogni chiave e ogni percorso `@…` con tipo, modi, fase e contesti), le firme di ogni operazione (ingressi e uscite), gli schemi dei contesti (personaggio, oggetto, mostro, evocazione, tiro, trigger), le finestre di tempo e le regole di ordine (punto 4.6), le regole di rifiuto, i gruppi di cumulo (`stackingGroup`) con la loro potenza (punto 4.3) e le guardie di termine dei trigger (punto 4.4). Test: per ogni regola di rifiuto un record d'esempio violato apposta è rifiutato con un errore che lo nomina; un effetto senza `stackingGroup` è rifiutato; fixture di cicli: una ricorrenza limitata da una guardia di termine è accettata, un ciclo infinito senza guardia è rifiutato con gli ID della catena.
- [ ] 5.2 Parser e tipi delle formule (design, punto 5): `Numero` e `Dadi`, meno unario, calcoli intermedi esatti con arrotondamento solo in `floor`, `ceil`, `round` e alla fine della derivazione, arità, `step`, dadi validi, percorsi sconosciuti. Test: ogni formula del corpus si analizza; un esempio per ogni errore è rifiutato; `ceil(@classes.wizard.levels / 2)` dà 1, 2, 3 e 10 ai livelli 1, 3, 5 e 19; `@classes.wizard.levels / 2` dà 1 al livello 3; il modificatore di 9 e di 1 dà −1 e −5; `floor(3 / 2) + floor(3 / 2)` dà 2; ogni formula convertita dal codemod dà lo stesso risultato di oggi; `-7 / 2` dà −4 e `ceil(-7 / 2)` dà −3; `round(5 / 2)` dà 3.
- [ ] 5.3 I casi con codice in `engine-hooks/`: trasformazione, oggetti creati, reazioni ai tiri altrui, scambio d'azione (la pipeline del danno è già nella fetta). Test: uno scenario per caso.
- [ ] 5.4 Prototipo limitato: ogni caso di `research/spike-cases/` (e i due del pacchetto, nei test del pacchetto) gira nell'esecutore sul contratto di 5.1, con un esempio d'oro scritto dal testo SRD. Il rapporto di esecuzione pubblica insieme il denominatore (161 tipi), la mappa tipo → caso e l'esito di ogni caso; solo allora la quota del 97% smette di essere una stima. Test: ogni caso passa; il rapporto è generato dal test stesso; un caso che il contratto non esprime fa fallire il compito.
- [ ] 5.6 Esempi d'oro di Desiderio, uno per ramo, prima della revisione 5.5, dal testo SRD 5.2.1 (`research/spike-cases/02-wish.yml`). Test: dopo la duplicazione nessuno stress (un lancio successivo non fa danni necrotici, Forza invariata); dopo ogni altro ramo lo stress: un lancio successivo di 3° livello fa 3d10 necrotici che nessuna resistenza riduce, Forza 3, un debilitamento di 6 giorni con 2 giorni di riposo finisce dopo 2 giorni, un 33 sul d100 disattiva Desiderio; Resistenza resta dopo un riposo lungo; Immunità agli incantesimi dura 8 ore; Apprendimento improvviso non offre un talento prerequisito di un altro né un talento per cui il personaggio non ha i requisiti.
- [ ] 5.5 Revisione del contratto: il coordinatore e una revisione GPT indipendente leggono gli artefatti di 5.1, il rapporto di 5.4 e gli esempi di 5.6; ogni punto è risolto o respinto con la sua ragione. Approva: il coordinatore. Test: le due revisioni e le risposte sono scritte in `research/contract-review.md` e l'approvazione nella proposta.

## Fase B: conversione del catalogo

Parte solo dopo 5.5.

## 6. Scheletro completo

- [ ] 6.1 Schema Zod completo dei 18 mattoni con le tre forme di fonte (design, punto 2), esportato come JSON Schema. Test: un record ufficiale senza fonte o senza testo è rifiutato con un errore che nomina il record; un record homebrew senza autore o revisione è rifiutato.
- [ ] 6.2 Codemod generato da letterali TypeScript a YAML, un file per elemento, nell'albero per tipo del design (punto 1b); build in JSON con hash registrato. Test: il JSON generato è identico ai dati di oggi, campo per campo.
- [ ] 6.3 Caricatore che valida a runtime anche il pacchetto privato (oggi viene solo convertito di tipo). Test: un pacchetto con un record malformato è rifiutato con un errore leggibile.
- [ ] 6.4 Mappa degli ID registrata e guardia: nessun ID esistente cambia; un ID nuovo prende `-legacy` solo in caso di nome uguale. Test: rinominare un ID fa fallire la guardia.
- [ ] 6.5 Regole di calcolo come record con fonte e testo: formula della CA, Difesa senza armatura, competenza, CD degli incantesimi, tiri contro la morte, riposi. Test: ognuna ha fonte e testo in italiano e inglese; scenario `rules-data` «Fonte di una regola di calcolo».
- [ ] 6.6 `derive` puro a fasi e memorizzato; ogni valore derivato ha le sue parti e ogni parte punta a un record con fonte. Test: la CA di un personaggio di prova si spiega come «cotta di maglia 16 + scudo 2», con «Regole base 2024 · Classe Armatura»; un ciclo di dipendenze messo apposta è rifiutato; una guardia fallisce se un valore derivato non ha fonte.
- [ ] 6.7 Condizioni ed equipaggiamento (armature e armi) migrati sullo scheletro, dalla scheda vera all'interfaccia di oggi. Test: esempi d'oro scritti dal testo SRD per ogni condizione e per la CA con ogni armatura; `derived-digest` senza differenze impreviste.
- [ ] 6.8 Ponte verso i vecchi lettori, con limite di righe. Test: le schede di oggi si aprono identiche leggendo i dati nuovi attraverso il ponte; scenario `rules-data` «Personaggio della campagna in corso».
- [ ] 6.9 Integrità dei collegamenti tipizzati (design, punto 4.8). Test, uno per caso: un ID che non esiste; un ID del tipo sbagliato; un ciclo; un record pubblico che punta a un record privato; un collegamento a contenuto non disponibile mostrato come tale; scenario `rules-data` «Privilegio che dà un incantesimo».
- [ ] 6.10 Guardie dei dati: nessun dato delle regole nel codice TypeScript fuori dallo schema; nessun fatto duplicato dove un controllo lo può vedere (stessa tabella in due record, etichette tradotte dentro i dati, numeri ripetuti nel testo di una regola). Test: ogni guardia fallisce su un esempio violato apposta.
- [ ] 6.11 Modifiche con ambito (design, punto 4.9). Test: scenario `rules-data` «Incantesimo dato in due modi».
- [ ] 6.12 Cumulo per gruppo (design, punto 4.3). Test: due Benedizioni sullo stesso bersaglio danno un solo d4; lo stesso effetto da due record diversi (un dono con ambito e il record canonico) non si somma; due effetti indipendenti dalla stessa fonte valgono entrambi; di due istanze dello stesso gruppo vale la più potente per intero, mai le parti migliori di entrambe; a potenza uguale vale la più recente; effetti composti con forze opposte creano una richiesta di decisione per chi ha il turno con una scelta raccomandata, e scegliere contro la scelta ufficiale scrive una forzatura nel diario; l'istanza sospesa torna attiva quando l'altra finisce, se non è scaduta.

## 7. Classi e avanzamento

- [ ] 7.1 Classi e sottoclassi SRD: tabelle come `ScaleValue`, i 54 privilegi SRD vuoti completati o marcati `narrative` con una ragione rivista. Test: esempi d'oro dal testo SRD per livello 1, 5, 11 e 20 di ogni classe; il confronto SRD senza differenze non spiegate; nessun `unsupported` nell'SRD.
- [ ] 7.2 Cancellare i lettori dedicati delle classi in `smart-tracker` e `grants` e la loro parte di ponte. Test: `derived-digest` senza differenze impreviste.
- [ ] 7.3 Adattamento dei contenuti Legacy (design, punto 9). Test: scenari `rules-data` «Sottoclasse 2014 senza versione 2024», «Esiste la versione 2024», «Scelta Legacy già salvata».

## 8. Specie, background e talenti

- [ ] 8.1 Specie, background e talenti SRD senza etichette inglesi nei dati. Test: esempi d'oro dal testo SRD; una guardia rifiuta un'etichetta al posto di un ID.

## 9. Incantesimi

- [ ] 9.1 Incantesimi SRD: una sola espressione di scalatura, gittata e area come campi, i ~90 incantesimi solo testo resi meccanici, con le parti miste automatizzate e il resto `narrative` con ragione. Test: esempi d'oro dal testo SRD; scenari `rules-data` «Guarigione lanciata con uno slot superiore», «Fonte di un incantesimo SRD», «Effetto deciso dal DM», «Effetto in parte deciso dal DM»; il confronto SRD senza differenze non spiegate.

## 10. Oggetti

- [ ] 10.1 Oggetti e oggetti magici SRD, senza `properties` che ripetono gli effetti. Test: esempi d'oro dal testo SRD; confronto SRD.

## 11. Mostri

- [ ] 11.1 Mostri e bestie SRD in un solo formato. Test: esempi d'oro dal testo SRD su 10 blocchi statistiche scelti per varietà; confronto SRD.

## 12. Pacchetto privato

- [ ] 12.1 Pacchetto privato nello stesso formato, con la sua licenza, il testo delle regole solo dentro il pacchetto. Test: validazione dello schema su tutto il pacchetto; la guardia `srd-boundary` non trova testo privato nel repository.
- [ ] 12.2 Esempi d'oro del pacchetto controllati a mano sui libri del proprietario, insieme a lui. Test: un esempio d'oro per ogni classe e sottoclasse del pacchetto.

- [ ] 12.3 Manifesto di copertura privato del pacchetto (design, punto 14), tenuto nel pacchetto privato: per ogni record (incantesimi, privilegi, talenti, oggetti, mostri) ogni effetto meccanico è legato a un test di comportamento oppure segnato `dm-adjudication` con una ragione rivista; `unsupported` è 0 prima che un tipo del pacchetto vada in produzione. Test, nei test del pacchetto: un record con un effetto meccanico senza test né ragione fa fallire il controllo; un record con `unsupported` blocca il rilascio del suo tipo; la guardia `srd-boundary` non trova nel repository pubblico né il manifesto né le sue prove.

## 13. Homebrew salvato

- [ ] 13.1 Lo stesso schema Zod valida l'homebrew a runtime. Test: scenari `rules-data` «Homebrew nuovo non valido», «Record salvato già corrotto», «Homebrew che non si converte ancora».
- [ ] 13.2 Migrare `CustomFeature.grants` (e ogni meccanica di oggetti salvata nei personaggi) con la scala `live-data-migration`: copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica. Un personaggio si migra solo con digest di migrazione identico e fixture di comportamento uguali (design, punto 13); quello che non si converte resta intero nella forma di oggi, segnato, con il valutatore vecchio. Test: una fixture di comportamento per ogni tipo di meccanica salvata dà gli stessi esiti prima e dopo; un personaggio che conserva il bonus mostrato ma perde l'attività usabile non si migra; la prova a secco sulle copie dà digest di migrazione identici prima e dopo ed elenca i personaggi non convertibili; una migrazione interrotta a metà si completa rilanciandola; un personaggio con un record non esprimibile non si migra, i suoi valori restano identici e le sue scritture nella forma vecchia sono accettate (scenari `rules-data` «Privilegio homebrew salvato», «Homebrew che non si converte ancora»).

## 14. Motore e guardie permanenti

- [ ] 14.1 Catalogo e testi caricati a richiesta; bundle di folio-core senza il catalogo inglese, sotto 150 KB gzip. Test: la guardia del budget del bundle.
- [ ] 14.2 Il confronto SRD (1.1) gira in CI a ogni modifica, sui riferimenti fissati e mai scaricati. Test: un numero SRD sbagliato fa fallire la CI.
- [ ] 14.3 Test di estensione e guardie della definizione di «fatto» (design, punto 8): un incantesimo SRD nuovo, un talento con un trigger e un oggetto homebrew si aggiungono senza codice; nessun mattone fuori dai 18; 0 rami per ID di entità; tracciabilità di ogni valore derivato; segnali di righe. Test: ogni test di estensione passa; ogni guardia fallisce se violata apposta.
- [ ] 14.4 Prestazioni misurate in Chrome con la CPU rallentata di 4 volte (design, punto 8). Test: `derive` di un personaggio di 20° livello sotto 16 ms a cache calda e sotto 100 ms a freddo; l'elenco delle azioni sotto 50 ms; il rigioco di diari di 200 e di 2.000 eventi, il secondo sotto 500 ms.
- [ ] 14.5 Rapporto delle parti `narrative`, per ragione e per tipo. Test: il rapporto è generato in CI; il numero non sale senza una modifica a questo design e `unsupported` resta 0 nell'SRD; il controllo del manifesto privato (12.3) gira nei test del pacchetto e alla CI pubblica arriva solo il suo esito.
