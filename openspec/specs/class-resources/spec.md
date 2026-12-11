# Risorse di classe

## Purpose

Le risorse con usi limitati (Ira, Seconda ripresa, Imposizione delle mani, punti stregoneria, cariche degli oggetti…) stanno nel pannello delle risorse. Il giocatore le spende con un tocco e la scheda le ricarica con i riposi.

## Requirements

### Requirement: Usi come pallini o contatori

Il pannello SHALL mostrare una risorsa fino a 5 usi come pallini da toccare (pieno = spendi, con «Annulla»; vuoto = ripristina) e una risorsa più grande come «rimasti/totale» con − e +, con il segno di riposo breve o lungo.

#### Scenario: Ira

- **WHEN** il barbaro ha 3 usi di Ira su 3 e tocca un pallino pieno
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

> Nota: si può usare in qualsiasi momento finché l'uso non è speso, mentre la regola dice «alla fine di un riposo breve».

#### Scenario: Mago di 6° livello

- **WHEN** il mago di 6° livello usa Recupero arcano
- **THEN** può recuperare slot per un totale di 3 livelli, per esempio uno di 2° e uno di 1°

### Requirement: Ricarica all'alba

Per gli oggetti che si ricaricano all'alba, il pannello SHALL offrire un pulsante alba/tramonto quando il personaggio ha questi oggetti e l'ora del giorno non è stata impostata.

#### Scenario: Arriva l'alba

- **WHEN** il personaggio ha una bacchetta con cariche all'alba e il giocatore segna l'alba
- **THEN** le cariche della bacchetta si ricaricano
