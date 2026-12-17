## In breve (per il proprietario)

Le vecchie decisioni stanno in tanti documenti e note degli agenti, che ora si contraddicono.
Questa modifica dice quale documento si ritira, quale si accorcia e dove vive ogni fatto che resta.
Per te non cambia niente nell'app: è solo ordine nel repository.

**Stato: approvata dal coordinatore** (non cambia ciò che il giocatore vede, i costi o la privacy).

## Why

`openspec/specs/` è l'unica fonte di verità su cosa fa l'app (proprietario, 2026-12-11). I documenti e le note scritti prima a volte la contraddicono: un agente può seguire una regola superata.

## What Changes

Documenti del repository:

- **Si ritirano** (già coperti o superati): `docs/strategy/2026-10-16-refoundation-plan.md`, `docs/strategy/2026-12-attack-plan.md`.
- **Si accorciano, poi si ritirano**: `docs/strategy/2026-10-16-product-brief.md`, `2026-10-23-direction.md`, `2026-12-10-reset-plan.md`, `2026-12-product-goal.md`, `2026-12-requirements.md`, `docs/VISION.md`. Ogni decisione ancora valida diventa un requisito della sua area, con una modifica OpenSpec.
- `docs/GOLDEN_RULES.md`: le regole di gusto sono già in `openspec/vision.md`; le regole sui selettori, la modifica sul posto e i testi mai troncati vanno in `DESIGN.md`; il modo di lavorare e i minimi di qualità (accessibilità AA, uso offline, piano gratuito, test delle regole del database) in `CLAUDE.md`. Poi si ritira.
- **Si riscrivono dalla specifica**: `PRODUCT.md` (resta come brief di `impeccable`, senza la personalità ispirata a BG3; tiene la regola «l'app non tira mai i dadi» (proprietario, 2026-12-17)) e il paragrafo «Purpose» di `README.md`.
- **Restano**: `DESIGN.md` (l'identità visiva si riscrive nella fase stile), `GLOSSARY.md`, `openspec/config.yaml`.

Note di memoria degli agenti (nella cartella di memoria del progetto, fuori dal repository):

- **Si ritirano**: le note su principi di design, regole complete, obiettivo personale, UI pari alla logica, soglia di rilascio, nuova UI prima di tutto, corsie di lavoro.
- **Si accorciano**: copiare prodotti reali (resta solo «partire da schermate vere»), stile rifiutato (resta la regola di comunicazione), piano di reset (resta la soglia di qualità del codice finché non è in `CLAUDE.md`), fonte unica OpenSpec (resta la parte di processo), ambizione API (resta la nota tecnica sulla provenienza dei dadi).
- **Si uniscono in una sola nota**: le cinque note su chi decide cosa.
- **Restano**: processo, strumenti e trappole dell'ambiente.

Esempio: chi cerca i riposi trova solo `specs/rests`.

Fuori ambito: nuove regole di gioco; i documenti tecnici del codice (`docs/ARCHITECTURE.md`, `docs/MECHANICS.md`).

## Capabilities

### New Capabilities

Nessuna.

### Modified Capabilities

Nessuna: la modifica sposta documenti, non comportamenti (`skip_specs`).

## Impact

I vecchi documenti si cancellano solo applicando la modifica.
