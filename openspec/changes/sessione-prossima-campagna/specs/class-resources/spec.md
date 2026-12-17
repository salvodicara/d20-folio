## MODIFIED Requirements

### Requirement: Recupero arcano

Il mago SHALL poter scegliere quali slot recuperare con Recupero arcano, per un totale di livelli pari a metà del livello da mago arrotondata per eccesso, nessuno sopra il 5°. Come ogni privilegio che vale «al termine di un riposo breve», si offre durante il riposo breve; fuori dal riposo la scheda spiega la regola e non recupera nulla, ma il giocatore può sempre correggere slot e usi a mano.

#### Scenario: Mago di 6° livello

- **WHEN** il mago di 6° livello fa un riposo breve e usa Recupero arcano
- **THEN** può recuperare slot per un totale di 3 livelli, per esempio uno di 2° e uno di 1°

#### Scenario: Fuori dal riposo

- **WHEN** il mago è in combattimento e prova a usare Recupero arcano
- **THEN** la scheda spiega «Si usa al termine di un riposo breve» e non recupera nulla

### Requirement: Privilegi da accendere

Usare un privilegio che dura mentre è attivo (come Ira) SHALL accenderlo da solo, spendendo il suo uso; acceso, la scheda aggiunge i suoi effetti (resistenze, CA, vantaggi) e li spiega. Il privilegio si spegne quando finisce la sua durata o a mano. Anche l'incantesimo a concentrazione in corso risulta attivo. Il giocatore può accendere o spegnere a mano qualsiasi privilegio attivo.

#### Scenario: Ira accesa

- **WHEN** il barbaro usa Ira
- **THEN** l'Ira si accende da sola, spende un uso e la scheda gli dà resistenza ai danni contundenti, perforanti e taglienti

#### Scenario: Ira spenta a mano

- **WHEN** il barbaro in Ira spegne l'Ira a mano
- **THEN** le resistenze dell'Ira spariscono e l'uso resta speso
