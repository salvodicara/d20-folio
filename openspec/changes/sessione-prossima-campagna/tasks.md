# Tasks

Si parte dopo lo scheletro di `rifondazione-dati-regole` (compiti 3.x). Ogni compito è test-first: il test porta il nome dello scenario che prova.

## 0. Prima di costruire

- [ ] 0.1 Stima di dimensione e costo del diario per sessione tenuto per sempre e dei tiri ripetuti in attesa, sul piano gratuito; il proprietario dice sì prima di 5.1. Test: la stima è scritta nel `design.md` di questa modifica, con i numeri di una campagna di 30 sessioni.

## 1. Dadi al tavolo e spiegazioni

- [ ] 1.1 La scheda dice cosa tirare e chiede il d20 solo quando serve; campo vuoto e limitato a 1–20 (difetti: il campo partiva da 10; l'iniziativa accettava 25 o 99). Test: scenari «Nascondersi», «Prova senza d20», «Attacco contro una CA nota», «Numero fuori dal d20», «Iniziativa fuori dal d20», «Campo vuoto».
- [ ] 1.2 Toccare un numero o il suo nome apre la spiegazione con la regola citata (difetti: le abilità non avevano dettaglio; parole inglesi nel dettaglio in italiano). Test: scenari «Velocità ridotta», «Percezione passiva», «Spiegazione in italiano».
- [ ] 1.3 Valori scritti a mano segnati ovunque, con l'Indebolimento coerente (difetto: nessun segno, Indebolimento incoerente). Test: scenario «Valore a mano con Indebolimento».

## 2. Turno, attacchi e critici

- [ ] 2.1 Ogni incantesimo spende l'elemento del turno; secondo incantesimo con avviso e «Lancia comunque» (difetto: lanciare non spendeva Azione o Azione bonus). Test: scenari «Secondo incantesimo nel turno», «Lancio forzato», «Incantesimo da azione bonus».
- [ ] 2.2 Attacco senza bersagli annullabile e con d20 facoltativo (difetto: non si poteva annullare). Test: scenari «Colpo a segno», «Senza scrivere il d20».
- [ ] 2.3 Critico automatico con intervallo allargato e contro Privo di Sensi entro 1,5 m. Test: scenari «Venti naturale con la spada lunga», «Intervallo di critico allargato», «Colpo critico a terra».
- [ ] 2.4 Reazioni preferite e tutte segnate «Usata» quando la Reazione è spesa (difetti: le reazioni non si potevano fissare; quelle da incantesimo restavano attive). Test: scenari «Reazione preferita», «Reazione già spesa».

## 3. PF, reazioni e morte

- [ ] 3.1 Danno predefinito con Invio (difetto: Invio non faceva nulla). Test: scenario «Invio applica il danno».
- [ ] 3.2 Reazioni solo se usabili, Scudo prima del danno (difetto: proposte a ogni danno). Test: scenari «Scudo prima del danno», «Danno da tiro salvezza».
- [ ] 3.3 Danni a 0 PF: i successi restano, danno enorme, critico entro 1,5 m (difetto: il danno azzerava i successi). Test: scenari «I successi restano», «Danno enorme a 0 PF», «Colpo da stabile».
- [ ] 3.4 «Stabilizzato», 1 PF dopo 1d4 ore, ritorno dalla morte con conferma (difetti: conteggio fisso a 3 con altre regole di campagna; un morto tornava in vita con un tocco). Test: scenari «Un alleato stabilizza il personaggio», «Risveglio dopo qualche ora», «Azzerare i tiri da morto».

## 4. Riposi, risorse e condizioni

- [ ] 4.1 Nessun riposo a 0 PF; riposi annullabili; alba chiesta se l'ora non è impostata (difetto: il riposo lungo contava sempre come alba). Test: scenari «Riposo da stabile», «Riposo annullato», «Alba sconosciuta».
- [ ] 4.2 Condizioni con fine nota che scadono nel riposo lungo. Test: scenari «Dopo una giornata dura», «Condizione senza fine nota».
- [ ] 4.3 Recupero arcano nel riposo breve (difetto: si usava in qualsiasi momento). Test: scenari «Recupero arcano nel riposo», «Fuori dal riposo».
- [ ] 4.4 Ira e simili si accendono quando si usano. Test: scenari «Ira accesa», «Ira spenta a mano».
- [ ] 4.5 Condizioni derivate e aggiunta annullabile (difetto: aggiungere non si poteva annullare). Test: scenari «Risveglio», «Condizione aggiunta».
- [ ] 4.6 Copertura totale e rituali dal libro del mago. Test: scenari «Copertura totale», «Rituale dal libro del mago».

## 5. Diario e annullamento

- [ ] 5.1 Diario per sessione, mai cancellato; annullare barra la riga, anche dopo aver ricaricato (difetti: «cancella tutto» senza conferma; cronologia persa ricaricando). Test: scenari «Sessione della settimana scorsa», «Niente cancellazione», «Lancio annullato», «Annullare dopo aver ricaricato», «Cura registrata per errore».
- [ ] 5.2 Tiri salvezza ripetuti in attesa salvati (difetto: si perdevano ricaricando). Test: scenario «Pagina ricaricata».
- [ ] 5.3 Slot ripristinato a mano annullabile; un solo slot più alto speso con avviso (difetti: ripristino senza annullamento; spesa silenziosa). Test: scenari «Slot ripristinato a mano», «Resta solo uno slot più alto».

## 6. Chiusura

- [ ] 6.1 All'archiviazione, togliere le righe «Stato: app classica» e «Nota» corrette dalle specifiche toccate. Test: `pnpm spec:validate` passa e nessuna specifica toccata contiene ancora «Nota».
