## ADDED Requirements

### Requirement: Scontro condiviso che non blocca nessuno

Lo scontro condiviso SHALL tenere l'ordine di iniziativa e i turni del tavolo; chi non usa l'app o non tira l'iniziativa MUST NOT bloccare gli altri.

#### Scenario: Compagno con la scheda di carta

- **WHEN** al tavolo c'è un giocatore senza app
- **THEN** chiunque lo aggiunge allo scontro con nome, iniziativa e PF indicativi, e compare nei turni e nel diario

### Requirement: Chi fa avanzare turni e round

Il DM, o chi guida lo scontro condiviso, SHALL far avanzare turni e round; il round avanza quando ogni partecipante ha avuto il suo turno.

#### Scenario: Fine del round

- **WHEN** chi guida lo scontro passa il turno dall'ultimo partecipante dell'ordine di iniziativa
- **THEN** inizia il round successivo e il primo dell'ordine ha di nuovo Azione, Azione bonus, Reazione e movimento
