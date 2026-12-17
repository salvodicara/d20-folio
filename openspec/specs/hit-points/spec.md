# Punti ferita

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

Durante la sessione il giocatore tiene aggiornati i punti ferita (PF) del personaggio: danni, cure, PF temporanei e riduzioni del massimo. La scheda fa i conti al posto suo e permette di annullare ogni passo.

## Requirements

### Requirement: PF sempre visibili

La scheda SHALL mostrare in testata i PF come «attuali/massimi», con una barra colorata (sano sopra il 60%, ferito sopra il 25%, critico sotto) e il segno «Sanguinante» quando i PF sono a metà del massimo o meno.

#### Scenario: Personaggio ferito

- **WHEN** il personaggio ha 10 PF su 24
- **THEN** la testata mostra «10/24», la barra è nel colore intermedio (ferito) e compare «Sanguinante»

### Requirement: Danni e PF temporanei

Toccando i PF il giocatore SHALL poter scrivere un numero e premere «Danno», «Cura» o «Temp». I PF temporanei assorbono i danni per primi, i PF non scendono mai sotto 0 e i PF temporanei non si sommano: vale il valore più alto.

> Nota: il tasto Invio da solo non applica nulla; serve sempre toccare un pulsante.

#### Scenario: Danni assorbiti in parte dai temporanei

- **WHEN** il personaggio ha 20 PF e 10 PF temporanei e prende 12 danni
- **THEN** restano 18 PF e 0 PF temporanei

#### Scenario: Nuovi PF temporanei più bassi

- **WHEN** il personaggio ha 8 PF temporanei e ne riceve 5
- **THEN** restano 8 PF temporanei

### Requirement: Resistenze, immunità e vulnerabilità

Se il personaggio ha difese contro un tipo di danno, la scheda SHALL proporre il tipo del colpo e mostrare il calcolo prima di applicarlo (per esempio 12 → 6): prima le riduzioni fisse, poi la metà (arrotondata per difetto), poi il doppio; l'immunità porta a 0. Un danno senza tipo ignora le difese.

#### Scenario: Colpo tagliente in Ira

- **WHEN** il personaggio con resistenza ai danni taglienti prende 12 danni taglienti
- **THEN** la scheda mostra il calcolo 12 → 6 e toglie 6 PF

### Requirement: Cure

La cura SHALL fermarsi al massimo dei PF. Curare un personaggio a 0 PF lo risveglia: toglie Privo di Sensi e azzera i tiri contro la morte.

#### Scenario: Cura oltre il massimo

- **WHEN** il personaggio ha 18 PF su 20 e riceve 10 di cura
- **THEN** arriva a 20/20

### Requirement: Riduzione del massimo dei PF

Il giocatore SHALL poter ridurre il massimo dei PF («PF max −»); i PF attuali scendono per starci dentro. Un pulsante riporta il massimo ma non cura. Il riposo lungo toglie la riduzione, il riposo breve no.

#### Scenario: Massimo ridotto

- **WHEN** il personaggio ha 120 PF su 120 e il massimo viene ridotto di 20
- **THEN** la scheda mostra 100/100

### Requirement: Annullare un cambio di PF

Ogni danno, cura o cambio di PF temporanei o del massimo SHALL mostrare un avviso con «Annulla»; si può annullare anche con ⌘Z, fino a 50 passi. La cronologia si perde ricaricando la pagina.

#### Scenario: Annullare un colpo che manda a 0

- **WHEN** il personaggio ha 5 PF, 4 temporanei e 1 successo / 2 fallimenti, prende un colpo che lo porta a 0 e il giocatore annulla
- **THEN** tornano 5 PF, 4 temporanei e 1 successo / 2 fallimenti

### Requirement: Reazione dopo un colpo

Dopo un danno inserito a mano, la scheda SHALL proporre le reazioni che il personaggio può usare contro quel colpo, come Schivata prodigiosa (dimezza) o Scudo, se ha ancora la reazione e le risorse.

> Nota: la proposta arriva per ogni danno a mano tranne la caduta, anche se il danno veniva da un incantesimo o da un tiro salvezza.

#### Scenario: Schivata prodigiosa

- **WHEN** un ladro prende 13 danni e accetta Schivata prodigiosa
- **THEN** il danno diventa 6 e la reazione risulta usata
