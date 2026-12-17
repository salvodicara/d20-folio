## MODIFIED Requirements

### Requirement: Recupero arcano

Il mago SHALL poter scegliere quali slot recuperare con Recupero arcano, per un totale di livelli pari a metà del livello da mago arrotondata per eccesso, nessuno sopra il 5°. Come ogni privilegio che vale «al termine di un riposo breve», si usa dentro la finestra del riposo breve e non dalla scheda in un momento qualsiasi.

#### Scenario: Mago di 6° livello

- **WHEN** il mago di 6° livello fa un riposo breve e usa Recupero arcano
- **THEN** può recuperare slot per un totale di 3 livelli, per esempio uno di 2° e uno di 1°

#### Scenario: Fuori dal riposo

- **WHEN** il mago è in combattimento e apre Recupero arcano dal pannello
- **THEN** la scheda spiega «Si usa al termine di un riposo breve» e non recupera nulla
