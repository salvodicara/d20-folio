## ADDED Requirements

### Requirement: Numeri fedeli alle regole ufficiali

Ogni valore delle regole SRD 5.2.1 che l'app usa (danni, cure, gittate, CD, usi, scalature) SHALL coincidere con le regole ufficiali, e un controllo automatico SHALL verificarlo a ogni modifica.

#### Scenario: Guarigione lanciata con uno slot superiore

- **WHEN** un chierico lancia Guarigione con uno slot di 7° livello
- **THEN** il bersaglio recupera 80 PF e smette di essere Accecato, Assordato e Avvelenato

### Requirement: Nessuna regola solo testo

Ogni incantesimo, privilegio, talento e oggetto SRD SHALL avere effetti che l'app applica da sola, oppure SHALL essere marcato come deciso dal DM, così il giocatore sa che lì l'app non calcola.

#### Scenario: Effetto deciso dal DM

- **WHEN** il giocatore lancia un incantesimo il cui effetto dipende dal DM
- **THEN** la scheda spende lo slot e mostra una riga breve «Effetto deciso dal DM», senza inventare numeri

### Requirement: Contenuti Legacy

Il contenuto 2024 SHALL essere quello di base. Un contenuto 2014 SHALL entrare solo se manca la sua versione 2024, SHALL mostrare l'etichetta «Legacy» e SHALL funzionare con le meccaniche 2024.

#### Scenario: Sottoclasse 2014 senza versione 2024

- **WHEN** un giocatore sceglie una sottoclasse esistente solo nelle regole 2014
- **THEN** la scelta è possibile, la sottoclasse mostra «Legacy» e i suoi privilegi usano le regole 2024

#### Scenario: Esiste la versione 2024

- **WHEN** un giocatore sfoglia le classi
- **THEN** vede solo la versione 2024 della classe, non quella 2014

### Requirement: Personaggi salvati identici dopo la rifondazione

Ogni personaggio salvato SHALL aprirsi dopo la rifondazione con gli stessi valori di prima, tranne le correzioni elencate di regole che prima erano sbagliate.

#### Scenario: Personaggio della campagna in corso

- **WHEN** un giocatore apre il suo personaggio dopo l'aggiornamento
- **THEN** livello, scelte, inventario e numeri sono quelli di prima, e ogni numero cambiato corrisponde a una correzione elencata
