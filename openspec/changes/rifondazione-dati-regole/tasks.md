# Compiti

Ogni compito si chiude con test verdi, `derived-digest` sulle schede vere senza differenze impreviste e il vecchio codice del tipo cancellato.

## 1. Misurare prima di toccare

- [ ] 1.1 Controllo automatico: confronta tutti i numeri SRD (incantesimi, privilegi, talenti, oggetti, mostri) con i dati SRD 5.2 di Foundry e di 5e-bits; produce l'elenco delle differenze. Test: il controllo trova gli errori noti (Guarigione, Rigenerazione, Arma Spirituale).
- [ ] 1.2 Rivedere l'elenco: errori nostri da correggere, differenze di lettura da decidere. Decide il coordinatore; al proprietario solo le scelte di gusto.

## 2. Schema e vocabolario

- [ ] 2.1 ADR-0011 accettato; dati in file YAML per elemento, schema Zod esportato come JSON Schema; schema TypeScript dei 18 mattoni con validazione a runtime su tutto il corpus (SRD + pacchetto).
- [ ] 2.2 Campi `source` (libro, pagina, edizione, licenza) e `reprintedAs` su ogni elemento; etichetta «Legacy» nell'interfaccia attuale.

## 3. Migrazione per tipi

- [ ] 3.1 Incantesimi (una sola espressione di scalatura; gittata e area come campi; i ~90 incantesimi solo-testo diventano meccanici o `narrative`).
- [ ] 3.2 Privilegi di classe e sottoclasse (tabelle come `ScaleValue`; i 54 privilegi SRD vuoti completati).
- [ ] 3.3 Talenti, specie, background (etichette inglesi tolte dai dati).
- [ ] 3.4 Oggetti e oggetti magici (niente `properties` che ripetono gli effetti).
- [ ] 3.5 Mostri e bestie in un solo formato.
- [ ] 3.6 Condizioni come dati.
- [ ] 3.7 Pacchetto privato, stesso percorso, con la sua licenza.

## 4. Motore

- [ ] 4.1 `derive` puro a fasi e memorizzato; i lettori dedicati di `smart-tracker`, `grants` e del kernel `mechanics-*` si cancellano man mano.
- [ ] 4.2 I casi motivati con codice: `transform`, `create-item`, aggancio ai tiri altrui, pipeline del danno, scambio d'azione.
- [ ] 4.3 Catalogo e testi caricati a richiesta; bundle del motore senza il catalogo inglese.

## 5. Guardie permanenti

- [ ] 5.1 Il controllo dei numeri SRD (1.1) gira in CI.
- [ ] 5.2 Una guardia vieta nuovi tipi di regola fuori dai 18 mattoni senza una modifica al design.
