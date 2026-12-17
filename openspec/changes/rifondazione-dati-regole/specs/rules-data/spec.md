## ADDED Requirements

### Requirement: Numeri fedeli alle regole ufficiali

Ogni valore delle regole SRD 5.2.1 che l'app usa (danni, cure, gittate, CD, usi, scalature) SHALL coincidere con le regole ufficiali.

#### Scenario: Guarigione lanciata con uno slot superiore

- **WHEN** un chierico lancia Guarigione con uno slot di 7° livello
- **THEN** il bersaglio recupera 80 PF e smette di essere Accecato, Assordato e Avvelenato

### Requirement: Base delle regole verificata

Un tipo di dato delle regole SHALL andare in produzione solo quando ogni suo numero SRD coincide con due riferimenti SRD indipendenti, o la differenza è elencata con la sua ragione, e quando ha esempi d'oro scritti dal testo ufficiale. Il contenuto del pacchetto privato SHALL avere esempi d'oro controllati a mano sui libri.

#### Scenario: Differenza non spiegata

- **WHEN** un incantesimo SRD ha un danno diverso da entrambi i riferimenti e nessuna ragione elencata
- **THEN** quel tipo di dato non va in produzione finché la differenza non è corretta o spiegata

### Requirement: Fonte e testo di ogni regola

Ogni elemento delle regole (incantesimo, privilegio, talento, specie, background, oggetto, mostro, condizione) e ogni regola di calcolo (per esempio la formula della CA o il bonus di competenza) SHALL dichiarare libro, sezione o pagina, edizione e licenza, e SHALL avere un testo breve della regola in italiano e in inglese. Per il pacchetto privato il testo resta nel pacchetto; fuori dal pacchetto si cita solo il nome del libro.

#### Scenario: Fonte di un incantesimo SRD

- **WHEN** il giocatore apre la fonte di Guarigione
- **THEN** legge «SRD 5.2.1 · Incantesimi · Guarigione» e il testo breve della regola nella sua lingua

#### Scenario: Fonte di una regola di calcolo

- **WHEN** il giocatore apre la fonte della CA senza armatura
- **THEN** legge «Regole base 2024 · Classe Armatura» e il testo breve: 10 più il modificatore di Destrezza

### Requirement: Elementi collegati, mai copiati

Ogni fatto delle regole SHALL avere una sola fonte: un elemento che dipende da un altro (una sottoclasse dalla sua classe, un privilegio dall'incantesimo che dà, un mostro dalle condizioni che infligge) SHALL collegarlo, e il collegamento SHALL portare sempre a un elemento esistente.

#### Scenario: Privilegio che dà un incantesimo

- **WHEN** il giocatore apre l'incantesimo dato da un privilegio
- **THEN** vede lo stesso incantesimo, con gli stessi numeri e la stessa fonte, che trova nell'elenco degli incantesimi

### Requirement: Nessuna regola solo testo

Ogni incantesimo, privilegio, talento, specie, background, oggetto e mostro, SRD e del pacchetto privato, SHALL avere effetti che l'app applica da sola, oppure SHALL essere marcato come deciso dal DM, così il giocatore sa che lì l'app non calcola.

#### Scenario: Effetto deciso dal DM

- **WHEN** il giocatore lancia un incantesimo il cui effetto dipende dal DM
- **THEN** la scheda spende lo slot e mostra una riga breve «Effetto deciso dal DM», senza inventare numeri

### Requirement: Contenuti Legacy

Il contenuto 2024 SHALL essere quello di base. Un contenuto 2014 SHALL entrare solo se manca la sua versione 2024, SHALL mostrare l'etichetta «Legacy» e SHALL funzionare con le meccaniche 2024. Un personaggio salvato che usa già un contenuto 2014 con una versione 2024 lo SHALL conservare.

#### Scenario: Sottoclasse 2014 senza versione 2024

- **WHEN** un giocatore sceglie una sottoclasse esistente solo nelle regole 2014
- **THEN** la scelta è possibile, la sottoclasse mostra «Legacy» e i suoi privilegi usano le regole 2024

#### Scenario: Esiste la versione 2024

- **WHEN** un giocatore sfoglia le classi
- **THEN** vede solo la versione 2024 della classe, non quella 2014

### Requirement: Personaggi salvati identici dopo la rifondazione

Ogni personaggio salvato SHALL aprirsi dopo ogni passo della rifondazione con gli stessi valori di prima, tranne le correzioni elencate di regole che prima erano sbagliate; anche le regole homebrew salvate nel personaggio SHALL continuare a funzionare.

#### Scenario: Personaggio della campagna in corso

- **WHEN** un giocatore apre il suo personaggio dopo l'aggiornamento
- **THEN** livello, scelte, inventario e numeri sono quelli di prima, e ogni numero cambiato corrisponde a una correzione elencata

#### Scenario: Privilegio homebrew salvato

- **WHEN** un personaggio ha un privilegio homebrew che dà +1 alla CA
- **THEN** dopo l'aggiornamento la CA ha ancora il +1, con il nome del privilegio nella spiegazione
