## ADDED Requirements

### Requirement: Numeri fedeli alle regole ufficiali

Ogni valore delle regole SRD 5.2.1 che l'app usa (danni, cure, gittate, CD, usi, scalature) SHALL coincidere con le regole ufficiali.

#### Scenario: Guarigione lanciata con uno slot superiore

- **WHEN** un chierico lancia Guarigione con uno slot di 7° livello
- **THEN** il bersaglio recupera 80 PF e smette di essere Accecato, Assordato e Avvelenato

### Requirement: Base delle regole verificata

Un tipo di dato delle regole SHALL andare in produzione solo quando ha esempi d'oro scritti dal testo ufficiale SRD 5.2.1, che è l'autorità, e quando ogni suo numero SRD coincide con i due riferimenti fissati o la differenza è elencata con la sua ragione. Quando un riferimento contraddice il testo ufficiale, vale il testo. Il contenuto del pacchetto privato SHALL avere esempi d'oro controllati a mano sui libri.

#### Scenario: Differenza non spiegata

- **WHEN** un incantesimo SRD ha un danno diverso da entrambi i riferimenti e nessuna ragione elencata
- **THEN** quel tipo di dato non va in produzione finché la differenza non è corretta o spiegata

#### Scenario: Riferimento in errore

- **WHEN** i due riferimenti danno lo stesso numero ma il testo ufficiale SRD 5.2.1 ne dà un altro
- **THEN** l'app usa il numero del testo ufficiale e la differenza è elencata con la sua ragione

### Requirement: Fonte e testo di ogni regola

Ogni elemento ufficiale delle regole (incantesimo, privilegio, talento, specie, background, oggetto, mostro, condizione) e ogni regola di calcolo (per esempio la formula della CA o il bonus di competenza) SHALL dichiarare libro, sezione o pagina, edizione e licenza, e SHALL avere un testo breve della regola in italiano e in inglese. L'homebrew porta invece autore e revisione (`homebrew`). Per il pacchetto privato il testo resta nel pacchetto; fuori dal pacchetto si cita solo il nome del libro.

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

### Requirement: Incantesimo dato con regole proprie

Quando un privilegio o un talento dà un incantesimo con regole proprie (un'altra caratteristica, usi senza slot), l'incantesimo SHALL restare quello dell'elenco, e solo le regole del dono SHALL valere quando si lancia da quel dono.

#### Scenario: Incantesimo dato in due modi

- **WHEN** un chierico ha un incantesimo di 1° livello dalla sua classe e lo stesso incantesimo da Iniziato alla magia, con Intelligenza e un lancio senza slot per riposo lungo
- **THEN** lanciato dalla classe usa Saggezza e uno slot; lanciato dal talento usa Intelligenza e il suo uso gratuito; danni e testo sono gli stessi in entrambi i casi

### Requirement: Nessuna regola solo testo

Ogni incantesimo, privilegio, talento, specie, background, oggetto e mostro, SRD e del pacchetto privato, SHALL avere effetti che l'app applica da sola. Solo la parte che decide davvero il DM SHALL essere marcata come decisa dal DM, con una ragione rivista; in un effetto misto l'app applica la parte calcolabile e segna solo il resto.

#### Scenario: Effetto deciso dal DM

- **WHEN** il giocatore lancia un incantesimo il cui effetto dipende dal DM
- **THEN** la scheda spende lo slot e mostra una riga breve «Effetto deciso dal DM», senza inventare numeri

#### Scenario: Effetto in parte deciso dal DM

- **WHEN** il mago lancia Onda tonante, che fa danni con un tiro salvezza e spinge le creature che falliscono
- **THEN** la scheda dice cosa tirare per i danni e la CD del tiro salvezza, e segna solo la spinta come decisa al tavolo

### Requirement: Contenuti Legacy

Il contenuto 2024 SHALL essere quello di base. Un contenuto 2014 SHALL entrare solo se manca la sua versione 2024, SHALL mostrare l'etichetta «Legacy» e SHALL funzionare con le meccaniche 2024: una sottoclasse 2014 si sceglie al livello di sottoclasse della classe 2024 e i suoi privilegi di livello più basso arrivano a quel livello.

#### Scenario: Sottoclasse 2014 senza versione 2024

- **WHEN** un giocatore sceglie una sottoclasse esistente solo nelle regole 2014
- **THEN** la scelta è possibile, la sottoclasse mostra «Legacy» e i suoi privilegi usano le regole 2024

#### Scenario: Esiste la versione 2024

- **WHEN** un giocatore sfoglia le classi
- **THEN** vede solo la versione 2024 della classe, non quella 2014

### Requirement: Scelte Legacy già salvate

Un personaggio salvato che usa già un contenuto 2014 di cui ora esiste la versione 2024 SHALL conservarlo e continuare a funzionare, anche se il contenuto non si può più scegliere per una scelta nuova.

#### Scenario: Scelta Legacy già salvata

- **WHEN** un personaggio salvato usa un incantesimo 2014 che ora ha una versione 2024
- **THEN** il personaggio lo tiene con l'etichetta «Legacy» e i suoi numeri di prima, mentre un personaggio nuovo vede solo la versione 2024

### Requirement: Personaggi salvati identici dopo la rifondazione

Ogni personaggio salvato SHALL aprirsi dopo ogni passo della rifondazione con gli stessi valori di prima, tranne le correzioni elencate di regole che prima erano sbagliate; anche le regole homebrew salvate nel personaggio SHALL continuare a funzionare.

#### Scenario: Personaggio della campagna in corso

- **WHEN** un giocatore apre il suo personaggio dopo l'aggiornamento
- **THEN** livello, scelte, inventario e numeri sono quelli di prima, e ogni numero cambiato corrisponde a una correzione elencata

#### Scenario: Privilegio homebrew salvato

- **WHEN** un personaggio ha un privilegio homebrew che dà +1 alla CA
- **THEN** dopo l'aggiornamento la CA ha ancora il +1, con il nome del privilegio nella spiegazione

#### Scenario: Homebrew che non si converte ancora

- **WHEN** un personaggio ha un privilegio homebrew che il formato nuovo non sa ancora esprimere
- **THEN** il personaggio non viene convertito: si apre e si gioca con gli stessi valori di prima, e resta nell'elenco da rivedere finché la conversione non è possibile

#### Scenario: Homebrew nuovo non valido

- **WHEN** un autore salva un contenuto homebrew nuovo che non rispetta lo schema
- **THEN** il salvataggio è rifiutato con la spiegazione del campo sbagliato, e nulla di non valido entra nei dati

#### Scenario: Record salvato già corrotto

- **WHEN** un personaggio contiene un record homebrew salvato in passato che nemmeno il valutatore vecchio sa leggere
- **THEN** il personaggio si apre con tutto il resto, il record resta salvato intatto e segnato «da rivedere», e la scheda dice che quel record oggi non ha effetto, come prima della rifondazione
