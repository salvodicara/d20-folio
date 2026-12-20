## In breve (per il proprietario)

La descrizione del privilegio «Incantesimi» di alcune classi spiega ancora la regola del 2014. Per esempio il Mago dice: «ne prepari un numero pari al modificatore di Intelligenza + il tuo livello da mago». Nelle regole 2024 il numero è invece fisso e si legge nella colonna «Incantesimi Preparati» della tabella della classe: un Mago di 10° livello ne prepara 15, qualunque sia la sua Intelligenza. L'app conta già gli incantesimi nel modo giusto. È sbagliato solo il testo che il giocatore legge.

Questa modifica corregge il testo, in italiano e in inglese, per le otto classi che lanciano incantesimi.

- **Prima (Mago):** «Prepari incantesimi dal tuo libro ogni giorno, scegliendone un numero pari al tuo modificatore di Intelligenza + il tuo livello da mago».
- **Dopo (Mago):** «Il numero di incantesimi che prepari è indicato nella colonna Incantesimi Preparati della tabella del Mago. Ogni volta che termini un Riposo Lungo, puoi cambiare la tua lista di incantesimi preparati…»

**Stato:** approvata dal coordinatore. È una correzione di testo che riporta l'app alle regole 2024 e non cambia schermate, calcoli, costi o privacy.

## Why

La visione chiede che l'app segua le regole D&D 2024 (SRD 5.2.1) e spieghi ogni valore con la regola ufficiale. Oggi, invece:

- **Bardo e Mago** citano la formula 2014 «modificatore + livello».
- **Stregone** dice «conosci un numero limitato di incantesimi», ma nel 2024 lo Stregone li prepara.
- **Paladino e Ranger** fanno pensare che si possano cambiare tutti gli incantesimi a ogni Riposo Lungo. La regola 2024 permette di sostituirne solo uno.
- **Chierico, Druido e Warlock** non dicono da dove viene il numero né quando si possono cambiare gli incantesimi.

I numeri delle tabelle in `src/data/classes/*.ts` sono già quelli 2024. Lo confermano la colonna `prepared_spells` di 5e-bits (dati 2024) e la trascrizione SRD 5.2 di 5e24srd.com: Mago 4 al 1° livello e 15 al 10°.

## What Changes

- Il testo («description») e la riga «In breve» («gist») di `bard-spellcasting`, `cleric-spellcasting`, `druid-spellcasting`, `paladin-spellcasting`, `ranger-spellcasting`, `sorcerer-spellcasting`, `warlock-pact-magic` e `wizard-spellcasting` dicono tre cose:
  - il numero di incantesimi preparati viene dalla colonna «Incantesimi Preparati»;
  - Chierico, Druido e Mago cambiano la lista a ogni Riposo Lungo;
  - Paladino e Ranger sostituiscono un incantesimo a ogni Riposo Lungo, mentre Bardo, Stregone e Warlock ne sostituiscono uno quando salgono di livello.
- Un test controlla queste frasi nelle due lingue e rifiuta le formule 2014.

Fuori ambito: altri privilegi con testo 2014 (per esempio «Maestria negli Incantesimi» del Mago) e le etichette dell'interfaccia. La pull request li elenca.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna: è una correzione che riporta il testo alle regole 2024 già previste (`skip_specs`).

## Impact

`src/i18n/it/srd/class-features.json`, `src/i18n/en/srd/class-features.json`, `src/i18n/en/srd-prose/class-features.json` e il nuovo test `tests/unit/spellcasting-feature-text.test.ts`.
