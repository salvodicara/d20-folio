## ADDED Requirements

### Requirement: L'equipaggiamento cambia la scheda

Indossare, impugnare o togliere un oggetto SHALL aggiornare da solo i valori che dipendono da esso (CA, attacchi, danni), e ogni valore spiega quale oggetto lo cambia.

#### Scenario: Togliere lo scudo

- **WHEN** il personaggio con CA 18 toglie lo scudo
- **THEN** la CA scende a 16 e la sua spiegazione non cita più lo scudo
