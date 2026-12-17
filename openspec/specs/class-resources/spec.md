# Risorse di classe

## Purpose

**Stato:** app classica com'è in produzione oggi, difetti compresi; la sostituisce la modifica `sessione-prossima-campagna`. Non costruire su questa versione.

Le risorse con usi limitati (usi dei privilegi di classe, Imposizione delle mani, punti stregoneria, cariche degli oggetti…) stanno nel pannello delle risorse, insieme ai privilegi che si accendono e spengono e all'Ispirazione Eroica. Il giocatore le spende con un tocco e la scheda le ricarica con i riposi.

## Requirements

### Requirement: Usi come pallini o contatori

Il pannello SHALL mostrare una risorsa fino a 5 usi come pallini da toccare (pieno = spendi, con «Annulla»; vuoto = ripristina) e una risorsa più grande come «rimasti/totale» con − e +, con il segno di riposo breve o lungo.

#### Scenario: Risorsa con 3 usi

- **WHEN** una risorsa ha 3 usi su 3 e il giocatore tocca un pallino pieno
- **THEN** restano 2 usi su 3, con un avviso «Annulla»

### Requirement: Riserve spese a quantità e conversioni

Per una riserva spesa a quantità la scheda SHALL chiedere quanto spendere (1 di base). Sotto una riserva convertibile un pulsante SHALL elencare solo le conversioni possibili in quel momento, che si applicano subito e si possono annullare.

#### Scenario: Imposizione delle mani

- **WHEN** il paladino ha 25 punti di Imposizione delle mani e ne spende 7
- **THEN** restano 18 punti

#### Scenario: Punti stregoneria in slot

- **WHEN** lo stregone ha 4 punti stregoneria e li converte in uno slot di 2° livello (costo 3)
- **THEN** resta 1 punto e c'è uno slot di 2° livello in più

### Requirement: Recupero arcano

Il mago SHALL poter scegliere quali slot recuperare con Recupero arcano, per un totale di livelli pari a metà del livello da mago arrotondata per eccesso, nessuno sopra il 5°.

> Nota: si usa dalla scheda finché l'uso non è speso, non dalla finestra del riposo breve come vorrebbe la regola.

#### Scenario: Mago di 6° livello

- **WHEN** il mago di 6° livello usa Recupero arcano
- **THEN** può recuperare slot per un totale di 3 livelli, per esempio uno di 2° e uno di 1°

### Requirement: Privilegi da accendere

Nella sezione «Attive» il pannello SHALL mostrare un interruttore per ogni privilegio che dura mentre è attivo (come Ira) e per l'incantesimo a concentrazione in corso; acceso, la scheda aggiunge i suoi effetti (resistenze, CA, vantaggi). Niente si accende da solo.

#### Scenario: Ira accesa

- **WHEN** il barbaro accende Ira
- **THEN** la scheda gli dà resistenza ai danni contundenti, perforanti e taglienti finché la spegne

### Requirement: Ispirazione Eroica

Il pannello SHALL avere un gettone di Ispirazione Eroica: un tocco la riceve, un secondo tocco la spende con un avviso «Annulla».

#### Scenario: Spendere l'ispirazione

- **WHEN** il personaggio ha l'Ispirazione Eroica e il giocatore tocca il gettone
- **THEN** l'ispirazione è spesa e compare l'avviso per annullare

### Requirement: Ricarica all'alba

Per gli oggetti che si ricaricano all'alba, il pannello SHALL offrire un pulsante alba/tramonto quando il personaggio ha questi oggetti e l'ora del giorno non è stata impostata.

#### Scenario: Arriva l'alba

- **WHEN** il personaggio ha una bacchetta con cariche all'alba e il giocatore segna l'alba
- **THEN** le cariche della bacchetta si ricaricano
