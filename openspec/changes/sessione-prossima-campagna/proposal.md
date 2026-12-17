## In breve (per il proprietario)

Le regole nuove della scheda in sessione per la prossima campagna, dalle tue risposte dell'11 e del 17 dicembre.
I dadi si tirano al tavolo: l'app dice cosa tirare, chiede il risultato solo quando serve e spiega ogni valore con la sua regola.
Regole controllate sul testo ufficiale; ogni limite di gioco diventa un avviso con «… comunque», e annullare dà la scheda come se l'azione non fosse mai successa.

**Stato:** D1–D9 sono risposte del proprietario (2026-12-11, D1 e D7 corrette il 2026-12-17). Correzioni di regole e avvisi: coordinatore, dalla revisione del 2026-12-17.

## Why

Le specifiche di oggi descrivono l'app classica, con i suoi difetti.

## What Changes

- **D1 Dadi al tavolo**: l'app non tira; dice cosa tirare («1d20+5») e chiede il risultato solo quando le serve.
- **Turno**: Azione, Azione bonus e Reazione tornano all'inizio del proprio turno; il round avanza quando tutti hanno giocato.
- **D2 Incantesimi**: ogni lancio spende l'elemento del turno; un secondo slot nello stesso turno dà un avviso e «Lancia comunque».
- **Flessibilità**: ogni limite di gioco è un avviso con «… comunque», scritto nel diario.
- **D3 Riposi**: Dadi Vita uno alla volta; interruzioni e 16 ore tra riposi lunghi; ogni risorsa si ricarica come dice la sua descrizione.
- **D4–D5 Critici e reazioni**: critici da soli; Scudo prima del danno, mai contro un 20 naturale.
- **PF temporanei**: scegli se tenere i vecchi o prendere i nuovi.
- **D7 «Stabilizzato»** e ritorno dalla morte solo con «Riporta in vita».
- **Copertura e Nascondersi** con le condizioni della regola.
- **D8–D9**: Recupero arcano nel riposo breve; diario per sessione, annullare barra la riga.

Esempio: il mago segna un colpo con totale 16 e usa Scudo: la CA passa da 13 a 18 e il colpo manca.

Fuori ambito: aspetto grafico, creazione, scontro condiviso, strumenti del DM e mappa (`capacita-del-prodotto`). Si costruisce sui dati e sul motore di `rifondazione-dati-regole`.

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

- `hit-points`, `death-saves`, `dice-entry`, `character-numbers`, `actions-and-turn`, `spellcasting`, `class-resources`, `conditions-and-concentration`, `rests`, `session-log`

## Impact

**Dati salvati e costi**: il diario per eventi, tenuto per sempre, cambia la forma dei dati salvati e li fa crescere. Prima la stima di costo sul piano gratuito e il tuo sì, poi la migrazione con `live-data-migration`.
