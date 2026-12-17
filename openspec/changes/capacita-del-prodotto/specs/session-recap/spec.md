## ADDED Requirements

### Requirement: Resoconto della sessione da copiare

Dal diario l'app SHALL costruire un resoconto deterministico della sessione, soprattutto degli scontri, che si copia con un solo «Copia»; l'app MUST NOT chiamare servizi di intelligenza artificiale.

#### Scenario: Fine sessione

- **WHEN** la sessione finisce dopo due scontri e un riposo breve
- **THEN** il resoconto elenca in ordine colpi, cure, incantesimi e riposi di chi usa l'app, pronto da copiare
