# Tasks

Ogni compito è test-first: il test porta l'identificatore qualificato dello scenario che prova (`capacità/scenario`, come in `cancelli-spec`). Ogni gruppo dice cosa deve esistere prima (il passo di `rifondazione-dati-regole`, indicato come «rifo N», o un'altra modifica) e chi approva.

## 0. Prima di costruire

- [ ] 0.1 La stima di spazio e costo è quella di `rifondazione-dati-regole` 0.2 (un solo cancello): copre il diario per eventi tenuto per sempre, le righe barrate e i tiri ripetuti in attesa, con una campagna di 30 sessioni sul piano gratuito. Approva: il proprietario, una volta sola, prima di qualsiasi compito che cambia i dati salvati (gruppi 4–8). Test: rifo 0.2 è chiuso con il sì del proprietario.
- [ ] 0.2 I controlli di `cancelli-spec` sono attivi. Approva: il coordinatore. Test: quelli di `cancelli-spec`.

## 1. Dadi al tavolo (`dice-entry`)

Prima: rifo 4 (fetta verticale). Approva: il coordinatore.

- [ ] 1.1 La scheda dice cosa tirare e chiede il d20 solo quando serve; campo vuoto e limitato a 1–20 (difetti: il campo partiva da 10; l'iniziativa accettava 25 o 99). Test: `dice-entry` «Nascondersi», «Prova senza d20», «Numero fuori dal d20», «Tiro di iniziativa», «Iniziativa fuori dal d20».
- [ ] 1.2 Esito dal d20, con 1 e 20 naturali solo per gli attacchi, e vantaggio. Test: `dice-entry` «Attacco contro una CA nota», «Uno naturale contro una CA bassa», «Venti naturale contro una CA alta», «Prova con venti naturale», «Tiro salvezza con vantaggio», «Attacco con vantaggio», «Vantaggio e svantaggio insieme».
- [ ] 1.3 Nascondersi con le condizioni della regola e la sua fine. Test: `dice-entry` «Nascosto dietro copertura», «Senza copertura», «Attacco da nascosto».

## 2. Numeri e spiegazioni (`character-numbers`)

Prima: rifo 6 (regole di calcolo come record, `derive` con le parti) e la modifica di `rule-explanations`. Approva: il coordinatore.

- [ ] 2.1 CA con un solo calcolo base e spiegazione sempre. Test: `character-numbers` «Armatura di cuoio e scudo», «Senza armatura», «Due modi di calcolare la CA».
- [ ] 2.2 Copertura contro un attacco, senza scadenza a turno. Test: `character-numbers` «Riparo dietro un muretto», «Copertura totale».
- [ ] 2.3 Tiri salvezza, abilità e spiegazioni (difetti: le abilità non avevano dettaglio; parole inglesi nel dettaglio in italiano). Test: `character-numbers` «Tiro salvezza con competenza», «Maestria in un'abilità», «Velocità ridotta», «Percezione passiva», «Spiegazione in italiano».
- [ ] 2.4 Valori scritti a mano segnati ovunque, Indebolimento coerente, competenza di classe tolta con conferma (difetto: nessun segno, Indebolimento incoerente). Test: `character-numbers` «CA scritta a mano», «Competenza data dalla classe», «Valore a mano con Indebolimento».

## 3. Turno, attacchi e critici (`actions-and-turn`)

Prima: rifo 4. Approva: il coordinatore.

- [ ] 3.1 Gruppi, ricerca e preferite (difetto: le reazioni non si potevano fissare). Test: `actions-and-turn` «Filtro per tipo», «Ricerca in inglese», «Reazione preferita».
- [ ] 3.2 Inizio, fine del turno e round (difetto: la Reazione tornava a fine turno). Test: `actions-and-turn` «Reazione usata nel turno dei nemici», «Reazione usata nel proprio turno», «Fine del turno», «Durata che scade a fine turno», «Round in solitario», «Azione ridata a mano».
- [ ] 3.3 Azioni e reazioni vietate con «Usa comunque» (difetto: quelle da incantesimo restavano attive). Test: `actions-and-turn` «Spada lunga», «Azione vietata da una condizione», «Reazione già spesa», «Reazione forzata».
- [ ] 3.4 Attacco senza bersagli annullabile e con d20 facoltativo (difetto: non si poteva annullare). Test: `actions-and-turn` «Colpo a segno», «Senza scrivere il d20».
- [ ] 3.5 Critico automatico, anche contro un bersaglio inerme vicino. Test: `actions-and-turn` «Venti naturale con la spada lunga», «Intervallo di critico allargato», «Bersaglio Paralizzato vicino», «Correzione del DM».

## 4. PF, reazioni e morte (`hit-points`, `death-saves`)

Prima: rifo 4 (fetta verticale e recinto delle versioni, 4.5), la modifica di `overrides-and-undo` e lo 0.1. Approva: il coordinatore; i dati salvati passano da `live-data-migration` con il sì del proprietario.

- [ ] 4.1 Cambio di PF con Invio e PF sempre visibili (difetto: Invio non faceva nulla). Test: `hit-points` «Invio applica il danno», «Personaggio ferito», «Danni assorbiti in parte dai temporanei».
- [ ] 4.2 PF temporanei a scelta. Test: `hit-points` «Nuovi PF temporanei più bassi», «Sostituire con un valore più basso».
- [ ] 4.3 Reazioni solo se usabili, Scudo prima del danno e mai contro un 20 naturale (difetto: proposte a ogni danno). Test: `hit-points` «Scudo prima del danno», «Scudo contro un 20 naturale», «Schivata prodigiosa», «Danno da tiro salvezza», «Reazione già spesa», «Reazione tornata nello stesso round».
- [ ] 4.4 Riduzione del massimo con le eccezioni dell'effetto. Test: `hit-points` «Massimo ridotto», «Riduzione che resta dopo il riposo».
- [ ] 4.5 Annullare un cambio di PF come se non fosse avvenuto. Test: `hit-points` «Annullare un colpo che manda a 0», «Annullare dopo aver ricaricato», «Annullare una cura fermata dal massimo».
- [ ] 4.6 Caduta a 0 PF e danni a 0 PF: i successi restano, danno enorme, critico entro 1,5 m (difetto: il danno azzerava i successi). Test: `death-saves` «Colpo che manda a 0», «Colpo critico a terra», «I successi restano», «Danno enorme a 0 PF», «Colpo da stabile».
- [ ] 4.7 Tiro contro la morte con i bonus dei tiri salvezza e una soglia unica (difetti: dado che partiva da 10; conteggio fisso a 3 con altre regole di campagna). Test: `death-saves` «Venti naturale», «Uno naturale», «Tiro con Benedizione», «Uno naturale con bonus», «Campo vuoto», «Soglia della casa».
- [ ] 4.8 «Stabilizzato», risveglio dopo 1d4 ore e ritorno dalla morte solo con «Riporta in vita» (difetto: un morto tornava in vita con un tocco). Test: `death-saves` «Un alleato stabilizza il personaggio», «Risveglio dopo qualche ora», «Il DM anticipa il risveglio», «Azzerare i tiri da morto», «Riportato in vita».
- [ ] 4.9 Cura e risveglio: solo un vero recupero sopra 0 PF toglie il Privo di Sensi dei 0 PF; un Privo di Sensi da un altro effetto resta. Test: `hit-points` «Cura oltre il massimo», «Cura che non fa recuperare PF», «Privo di Sensi da un altro effetto».

## 5. Condizioni (`conditions-and-concentration`)

Prima: rifo 6 (condizioni migrate). Approva: il coordinatore.

- [ ] 5.1 Condizioni derivate e aggiunta annullabile (difetto: aggiungere non si poteva annullare). Test: `conditions-and-concentration` «Privo di Sensi», «Risveglio», «Condizione aggiunta», «Immunità rispettata», «Eccezione del tavolo sull'immunità».
- [ ] 5.2 Effetti spiegati, «Fai comunque», Indebolimento su ogni d20. Test: `conditions-and-concentration` «Avvelenato», «Indebolimento 2».
- [ ] 5.3 Tiri ripetuti e durate secondo l'effetto, salvati (difetto: si perdevano ricaricando). Test: `conditions-and-concentration` «Spaventato con tiro ripetuto», «Tiro ripetuto quando prende danni», «Tiro a inizio turno», «Pagina ricaricata», «Durata nel turno di chi l'ha creata».

## 6. Riposi e risorse (`rests`, `class-resources`)

Prima: rifo 7 (classi e risorse). Approva: il coordinatore.

- [ ] 6.1 Riposo breve un dado alla volta. Test: `rests` «Due Dadi Vita», «Minimo di 1 PF per dado», «Dadi Vita di taglie diverse».
- [ ] 6.2 Riposo lungo e ricarica secondo la descrizione (difetto: il riposo lungo contava sempre come alba). Test: `rests` «Dopo una giornata dura», «Condizione senza fine nota», «Sonno insufficiente», «Attività leggera troppo lunga», «Riposo lungo in trance», «Concentrazione e sonno», «Riposo in trance», «Recupero arcano nel riposo», «Ira nel riposo breve»; `class-resources` «Arriva l'alba», «Alba sconosciuta».
- [ ] 6.3 Inizio, interruzione, tempo condiviso e annullamento del riposo. Test: `rests` «Riposo da stabile», «Riposo lungo troppo presto», «Riposo breve interrotto», «Riposo lungo interrotto dopo tre ore», «Riposo lungo ripreso», «Riposo di un giocatore in campagna», «Riposi di durata diversa», «Riposo da solo», «Riposo annullato».
- [ ] 6.4 Usi, riserve e Ispirazione nel diario. Test: `class-resources` «Risorsa con 3 usi», «Imposizione delle mani», «Punti stregoneria in slot», «Spendere l'ispirazione».
- [ ] 6.5 Recupero arcano nel riposo breve (difetto: si usava in qualsiasi momento). Test: `class-resources` «Mago di 6° livello», «Fuori dal riposo».
- [ ] 6.6 Ira e simili si accendono quando si usano. Test: `class-resources` «Ira accesa», «Ira spenta a mano».

## 7. Incantesimi (`spellcasting`)

Prima: rifo 9 (incantesimi). Approva: il coordinatore.

- [ ] 7.1 Livello dello slot, slot più alto detto e annullabile, senza slot «Lancia comunque» (difetto: spesa silenziosa). Test: `spellcasting` «Due livelli disponibili», «Resta solo uno slot più alto», «Senza slot».
- [ ] 7.2 Incantesimi non preparati e rituali. Test: `spellcasting` «Incantesimo non preparato», «Rituale senza slot», «Rituale dal libro del mago».
- [ ] 7.3 Slot a mano annullabili (difetto: ripristino senza annullamento). Test: `spellcasting` «Slot speso a mano», «Slot ripristinato a mano».
- [ ] 7.4 Ogni incantesimo spende l'elemento del turno; secondo slot con avviso (difetto: lanciare non spendeva Azione o Azione bonus). Test: `spellcasting` «Secondo incantesimo nel turno», «Lancio forzato», «Incantesimo da azione bonus».

## 8. Diario e annullamento (`session-log`)

Prima: rifo 4 (con il recinto delle versioni, 4.5), la modifica di `overrides-and-undo` e lo 0.1. Approva: il proprietario per la migrazione dei dati salvati (`live-data-migration`).

- [ ] 8.1 Diario per sessione, mai cancellato, con le eccezioni alla regola (difetti: «cancella tutto» senza conferma; cronologia persa ricaricando). Test: `session-log` «Uno slot speso», «Niente cancellazione», «Sessione della settimana scorsa».
- [ ] 8.2 Annullare e ripristinare righe. Test: `session-log` «Lancio annullato», «Cura registrata per errore», «Riga ripristinata».
- [ ] 8.3 Diario condiviso: chi può annullare cosa. Test: `session-log` «Colpo barrato», «Riga di un altro giocatore».

## 9. Chiusura

- [ ] 9.1 All'archiviazione, nelle dieci specifiche: togliere le righe «Stato: app classica» e riscrivere i paragrafi «Purpose» che descrivono l'interfaccia classica, seguendo la tabella di `design.md` (punto 5). Test: `pnpm spec:validate` passa e nessuna specifica contiene «Nota», «Stato: app classica» o nomi di pulsanti dell'app classica.
