# Tasks

Ogni compito nomina il test che lo prova. Ogni gruppo si chiude con test verdi, `derived-digest` sulle schede vere senza differenze impreviste e il vecchio codice di quel passo cancellato. Ogni tipo rifatto va in produzione appena verificato (design, punto 11).

## 1. Misurare prima di toccare

- [ ] 1.1 Controllo automatico: confronta tutti i numeri SRD (incantesimi, privilegi, talenti, oggetti, mostri) con i dati SRD 5.2 di Foundry e di 5e-bits; produce l'elenco delle differenze. Test: il controllo trova gli errori noti (Guarigione, Rigenerazione, Arma Spirituale).
- [ ] 1.2 Rivedere l'elenco: errori nostri da correggere, differenze di lettura da decidere. Decide il coordinatore; al proprietario solo le scelte di gusto.

## 2. Cancellare il kernel

- [ ] 2.1 Cancellare il kernel `mechanics-*` (~25.700 righe) e i suoi 2 punti d'uso. Test: suite completa verde e `derived-digest` senza differenze.
- [ ] 2.2 Riscrivere l'harness del corpus di 304 casi perché non dipenda dall'API del motore di oggi. Test: 304/304 verdi con il nuovo harness sul motore di oggi.
- [ ] 2.3 Diagramma `archify` dell'architettura obiettivo (design, punto 5) in `docs/`, linkato dal README. Test: il link al diagramma risponde nel controllo dei link.

## 3. Scheletro completo: schema, caricatore, derive

- [ ] 3.1 Schema Zod dei 18 mattoni con `source {book, section, page, rules, license}` e la chiave `ruleText` obbligatori, con il testo presente in `i18n/it` e `i18n/en`, esportato come JSON Schema. Test: un record senza fonte o senza testo è rifiutato con un errore che nomina il record.
- [ ] 3.2 Lista chiusa delle chiavi di `change.key`, ricavata dai dati di oggi e scritta come artefatto controllato. Test: una chiave fuori lista fa fallire la validazione.
- [ ] 3.3 Parser della grammatica delle formule (design, punto 4). Test: ogni formula del corpus si analizza; una formula fuori grammatica è rifiutata.
- [ ] 3.4 Codemod generato da letterali TypeScript a YAML, un file per elemento, nell'albero per tipo del design (punto 1b); build in JSON con hash registrato. Test: il JSON generato è identico ai dati di oggi, campo per campo.
- [ ] 3.5 Caricatore che valida a runtime anche il pacchetto privato (oggi viene solo convertito di tipo). Test: un pacchetto con un record malformato è rifiutato con un errore leggibile.
- [ ] 3.6 Mappa degli ID registrata e guardia: nessun ID esistente cambia; un ID nuovo prende `-legacy` solo in caso di nome uguale. Test: rinominare un ID fa fallire la guardia.
- [ ] 3.7 Regole di calcolo come record con fonte e testo: formula della CA, Difesa senza armatura, competenza, CD degli incantesimi, tiri contro la morte, riposi. Test: ognuna ha fonte e testo in italiano e inglese.
- [ ] 3.8 `derive` puro a fasi e memorizzato; ogni valore derivato ha le sue parti e ogni parte punta a un record con fonte. Test: la CA di un personaggio di prova si spiega come «cotta di maglia 16 + scudo 2», con «Regole base 2024 · Classe Armatura»; una guardia fallisce se un valore derivato non ha fonte.
- [ ] 3.9 Condizioni ed equipaggiamento (armature e armi) migrati sullo scheletro, dalla scheda vera all'interfaccia di oggi. Test: esempi d'oro scritti dal testo SRD per ogni condizione e per la CA con ogni armatura; `derived-digest` senza differenze impreviste.
- [ ] 3.10 Ponte verso i vecchi lettori, con limite di righe. Test: le schede di oggi si aprono identiche leggendo i dati nuovi attraverso il ponte.
- [ ] 3.11 Integrità dei collegamenti: ogni ID citato da un record (classe di una sottoclasse, incantesimo dato da un privilegio, condizione di un mostro, chiave di traduzione) esiste. Test: un collegamento rotto messo apposta fa fallire il test.
- [ ] 3.12 Guardie dei dati: nessun dato delle regole nel codice TypeScript fuori dallo schema; nessun fatto duplicato dove un controllo lo può vedere (stessa tabella in due record, etichette tradotte dentro i dati). Test: ogni guardia fallisce su un esempio violato apposta.

## 4. Classi e avanzamento

- [ ] 4.1 Classi e sottoclassi SRD: tabelle come `ScaleValue`, i 54 privilegi SRD vuoti completati o marcati `narrative`. Test: esempi d'oro dal testo SRD per livello 1, 5, 11 e 20 di ogni classe; il confronto SRD senza differenze non spiegate.
- [ ] 4.2 Cancellare i lettori dedicati delle classi in `smart-tracker` e `grants` e la loro parte di ponte. Test: `derived-digest` senza differenze impreviste.

## 5. Specie, background e talenti

- [ ] 5.1 Specie, background e talenti SRD senza etichette inglesi nei dati. Test: esempi d'oro dal testo SRD; una guardia rifiuta un'etichetta al posto di un ID.

## 6. Incantesimi

- [ ] 6.1 Incantesimi SRD: una sola espressione di scalatura, gittata e area come campi, i ~90 incantesimi solo testo resi meccanici o `narrative`. Test: esempi d'oro dal testo SRD (Guarigione con slot di 7° cura 80); il confronto SRD senza differenze non spiegate.

## 7. Oggetti

- [ ] 7.1 Oggetti e oggetti magici SRD, senza `properties` che ripetono gli effetti. Test: esempi d'oro dal testo SRD; confronto SRD.

## 8. Mostri

- [ ] 8.1 Mostri e bestie SRD in un solo formato. Test: esempi d'oro dal testo SRD su 10 blocchi statistiche scelti per varietà; confronto SRD.

## 9. Pacchetto privato

- [ ] 9.1 Pacchetto privato nello stesso formato, con la sua licenza, il testo delle regole solo dentro il pacchetto. Test: validazione dello schema su tutto il pacchetto; la guardia `srd-boundary` non trova testo privato nel repository.
- [ ] 9.2 Esempi d'oro del pacchetto controllati a mano sui libri del proprietario, insieme a lui. Test: un esempio d'oro per ogni classe e sottoclasse del pacchetto.

## 10. Homebrew salvato

- [ ] 10.1 Lo stesso schema Zod valida l'homebrew a runtime. Test: un homebrew malformato è rifiutato senza perdere il resto del personaggio.
- [ ] 10.2 Migrare `CustomFeature.grants` (e ogni meccanica di oggetti salvata nei personaggi) al nuovo formato con la scala `live-data-migration`: copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica. Test: la prova a secco sulle copie dà schede identiche prima e dopo.

## 11. Motore e guardie permanenti

- [ ] 11.1 I casi con codice in `engine-hooks/`: trasformazione, oggetti creati, reazioni ai tiri altrui, pipeline del danno, scambio d'azione. Test: uno scenario per caso.
- [ ] 11.2 Catalogo e testi caricati a richiesta; bundle di folio-core senza il catalogo inglese, sotto 150 KB gzip. Test: la guardia del budget del bundle.
- [ ] 11.3 Il confronto SRD (1.1) gira in CI a ogni modifica, sul riferimento fissato e mai scaricato. Test: un numero SRD sbagliato fa fallire la CI.
- [ ] 11.4 Guardie della definizione di «fatto» (design, punto 7): nessun mattone fuori dai 18, nessun file del motore sopra 600 righe, motore sotto 10.000 righe, 0 rami per ID di entità, un incantesimo SRD nuovo aggiunto senza codice. Test: ogni guardia fallisce se violata apposta.
- [ ] 11.5 Rapporto: quanti elementi restano `narrative`, per tipo. Test: il rapporto è generato in CI e il numero non sale senza una modifica a questo design.
