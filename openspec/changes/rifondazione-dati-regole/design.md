# Design

## Context

Fonti: `research/audit.md` (stato dei nostri dati), `research/survey.md` (modelli esistenti), `research/spike.md` e i suoi casi in `research/spike-cases/` (11 casi difficili nel modello scelto, mappati a mano). Decisione di modello: `docs/adr/0011-rules-data-on-foundry-dnd5e-shape.md`, che sostituisce la parte «Grant come formato salvato» di ADR-0010. Dove i file di `research/` danno numeri diversi (per esempio 14 voci contro 18 mattoni, 95% contro 97%), vale questo design.

Termine usato qui: **R1** è la decisione del proprietario del 2026-12-17 sui contenuti 2014: un contenuto 2014 entra solo se manca la versione 2024, mostra «Legacy», usa le meccaniche 2024 ed è nascosto quando esiste la versione 2024.

La revisione indipendente del 2026-12-17 ha chiesto un contratto del vocabolario prima della conversione, una fetta verticale eseguibile prima dei tipi di dato e un oracolo fissato. Questo design li contiene (punti 4, 5, 10 e 12).

## Goals / Non-Goals

**Goals:**

- Un solo formato dei dati delle regole, validato, con fonte e testo breve su ogni elemento e su ogni regola di calcolo.
- Una base delle regole perfetta: il testo ufficiale SRD 5.2.1 è l'autorità; esempi d'oro scritti da quel testo; due implementazioni SRD come controllo secondario.
- Un contratto del vocabolario eseguibile, provato sui casi difficili prima di convertire il catalogo.
- Un motore piccolo e generico, con limiti di righe usati come segnali e una definizione di «fatto».
- Personaggi salvati identici, tranne le correzioni elencate.

**Non-Goals:**

- La nuova interfaccia e lo stile; il modo in cui la spiegazione appare al giocatore (`capacita-del-prodotto`).
- Le regole nuove della scheda in sessione (`sessione-prossima-campagna`).
- Un'API pubblica del motore.

## Decisions

### 1. Forma e formato dei dati

Documenti in stile Foundry dnd5e (codice MIT, dati SRD 5.2 CC-BY-4.0): `type`, `source`, `activities`, `advancement`, `effects[].changes {key, type, value, phase}`, `uses`/`consumption`, `duration`. Un file YAML per elemento, come le fonti di Foundry e pf2e. Lo schema si scrive una volta in Zod (sostituisce `grant-schema.ts`, riprende le idee di `exact-schema.ts`), si esporta come JSON Schema per gli editor e valida a runtime il pacchetto privato e l'homebrew. Il YAML si compila in JSON al build, con un hash registrato nel repository. Non importiamo codice Foundry. Il motore resta in TypeScript (`research/survey.md` §6).

### 1b. Disposizione dei dati: i dati sono il centro

I dati delle regole vivono in **file di dati, mai nel codice**: un file YAML per elemento, in un albero di cartelle per tipo, come le fonti di Foundry e pf2e. Il motore e l'app sono lettori sottili di questi dati. Ogni fatto ha **una sola fonte**: gli elementi si **collegano per ID stabili**, non si copiano. Le traduzioni restano cataloghi per lingua con chiave lo stesso ID.

```
rules-data/                     (pubblico, solo SRD 5.2.1)
  rules/        armor-class.yaml, proficiency-bonus.yaml, death-saves.yaml, …   (regole di calcolo)
  conditions/   prone.yaml, unconscious.yaml, …
  classes/      wizard.yaml
  subclasses/   wizard-evoker.yaml
  features/     wizard-arcane-recovery.yaml, …
  species/  backgrounds/  feats/
  spells/       fireball.yaml, …
  items/        weapons/longsword.yaml  armor/  gear/  magic-items/
  monsters/     goblin-warrior.yaml, …
  i18n/         it/<tipo>.yaml, en/<tipo>.yaml   (nomi e testi, chiave = ID)
content-pack/rules-data/        (privato, stesso albero, stesso schema)
```

Un record d'esempio per tipo (ID e campi illustrativi; i nomi esatti li fissano i compiti 5.1 e 6.1). Ogni record ha anche `source` e `ruleText`, mostrati per intero solo nel primo:

```yaml
# rules/armor-class.yaml: regola di calcolo
id: armor-class
type: rule
formula: "10 + @abilities.dex.mod"
source: { kind: official, book: Regole base 2024, section: Classe Armatura, page: null, rules: "2024", license: CC-BY-4.0 (SRD 5.2.1) }
ruleText: armor-class            # chiave nei cataloghi i18n/it e i18n/en

# conditions/prone.yaml
id: prone
type: condition
effects: [{ changes: [{ key: movement.crawl, type: override, value: true }] }]

# classes/wizard.yaml
id: wizard
type: class
hitDie: d6
advancement: [{ type: ItemGrant, level: 1, items: [wizard-arcane-recovery] }]

# subclasses/wizard-evoker.yaml
id: wizard-evoker
type: subclass
class: wizard                    # collegamento, non copia

# features/wizard-arcane-recovery.yaml
id: wizard-arcane-recovery
type: feature
uses: { max: 1, recovery: long-rest }
activities: [{ type: utility, restore: { resource: spell-slots, budget: "ceil(@classes.wizard.levels / 2)", maxLevel: 5 } }]

# species/dwarf.yaml
id: dwarf
type: species
effects: [{ changes: [{ key: traits.dr, type: add, value: poison }] }]

# backgrounds/acolyte.yaml
id: acolyte
type: background
advancement: [{ type: ItemGrant, level: 0, items: [magic-initiate-cleric] }]   # collegamento al talento

# feats/alert.yaml
id: alert
type: feat
effects: [{ changes: [{ key: initiative.bonus, type: add, value: "@prof" }] }]

# spells/fireball.yaml
id: fireball
type: spell
level: 3
activities: [{ type: save, ability: dex, damage: { formula: "8d6", type: fire, scaling: "1d6" }, onSave: half }]

# items/weapons/longsword.yaml
id: longsword
type: weapon
damage: { formula: "1d8", type: slashing, versatile: "1d10" }
mastery: sap                     # collegamento a rules/weapon-mastery-sap.yaml

# items/magic-items/cloak-of-protection.yaml
id: cloak-of-protection
type: magic-item
attunement: true
effects: [{ changes: [{ key: attributes.ac.bonus, type: add, value: 1 }, { key: saves.all.bonus, type: add, value: 1 }] }]

# monsters/goblin-warrior.yaml
id: goblin-warrior
type: monster
activities: [{ type: attack, damage: { formula: "1d6 + 2", type: slashing } }]
statuses: [prone]                # collegamento a conditions/prone.yaml
```

Un test di integrità controlla ogni collegamento (`class`, `items`, `mastery`, `statuses`, le chiavi `ruleText`): nessun ID può puntare al vuoto, e ogni collegamento ha il tipo giusto (punto 4.8).

### 2. Fonte e testo della regola: tre tipi di fonte

Ogni elemento e **ogni regola di calcolo del motore** (formula della CA, Difesa senza armatura, bonus di competenza, CD degli incantesimi, tiri contro la morte, riposi, condizioni) porta una fonte. Le regole di calcolo sono record di dati (tipo `rule`), non costanti nel codice, così ogni parte di un valore derivato punta a un record con fonte. La fonte è un'unione con tre forme (`source.kind`):

- `official`: `book`, `section`, `page`, `rules: "2014"|"2024"`, `license` e `ruleText`, la chiave del testo breve nei cataloghi `i18n/it` e `i18n/en`. Il testo del pacchetto privato resta nel pacchetto; i dati pubblici citano un libro privato solo per nome.
- `homebrew`: autore, revisione e testo salvato con l'homebrew nella lingua in cui l'autore l'ha scritto. I moduli semplici dell'homebrew producono record dello stesso schema con questa fonte.
- `override`: una correzione a mano o una regola della casa, con chi e quando.

### 3. I 18 mattoni (lista canonica)

1. `activity`, di dieci tipi: attack, save, check, damage, heal (con PF temporanei), utility, cast, summon, transform, enchant.
2. `change {key, type, value, phase}`: tipi add, override, upgrade, downgrade, multiply e regole di tiro; chiavi da una lista chiusa e tipizzata (punto 4, compito 5.1).
3. `conditions`: il filtro `{k, v, o}` di dnd5e, più `roll.advantage`, `target.*` e interruttori del giocatore.
4. `advancement`: HitPoints, ItemGrant, ItemChoice, ScaleValue, Trait, ASI, Subclass.
5. `uses` e `consumption`, con periodi di ricarica: turno, round, riposo breve, riposo lungo, alba, salita di livello.
6. `duration`: fissa, in round, fino a un evento o da formula; `renewOn`, `endsOn`, massimo e concentrazione.
7. `trigger`: `on` da una lista chiusa di finestre di tempo (punto 4.6), con l'ordine degli effetti simultanei dello stesso punto.
8. `statuses`: applica o toglie condizioni.
9. `choice`: N scelte da un insieme filtrato, all'avanzamento o all'uso, con periodo per cambiare scelta.
10. `restore`: ricarica una risorsa entro un budget, con scelta.
11. `formula`: la grammatica chiusa del punto 5.
12. `snapshot`: valore fissato al momento dell'applicazione (`replacement: origin` di dnd5e).
13. operazione `effect`;
14. operazione `roll`;
15. operazione `reroll`;
16. operazione `disable`;
17. operazione `swap`;
18. `narrative`, con una ragione rivista (punto 14).

La spike contava le cinque operazioni come una voce sola (14 voci); qui ciascuna è un mattone. Ogni mattone nuovo richiede una modifica a questo design; la guardia del compito 14.3 lo impone.

**Quota «solo dati»: 157 dei 161 tipi di regola di oggi (97%) è una stima di classificazione non ancora validata**, contata a mano per tipo (`research/spike.md`). Diventa un numero valido solo con il rapporto di esecuzione della fase A (compito 5.4), che pubblica insieme il denominatore (i 161 tipi), la mappa tipo → caso (`research/spike-cases/kinds-map.yml`) e l'esito di ogni caso eseguito. Si riconta per elemento dopo il primo tipo migrato.

### 4. Contratto del vocabolario

I 18 mattoni sono un contratto solo quando ogni campo ha un tipo, ogni operazione ha ingressi e uscite e ogni regola di rifiuto è scritta. Il contratto si scrive come schemi Zod versionati e discriminati (`schemaVersion` su ogni record), esportati come JSON Schema, prima di convertire il catalogo.

L'autorizzazione è divisa in due fasi dentro questa modifica:

- **Fase A (autorizzata)**: si scrivono gli artefatti versionati del contratto (registro degli operandi, firme delle operazioni, schemi dei contesti, finestre di tempo del punto 4.6) e si eseguono sui casi della spike in un prototipo limitato: solo quei casi, nessuna conversione del catalogo (compiti 5.1–5.4).
- **Revisione**: il coordinatore e una revisione GPT indipendente leggono il contratto e il rapporto di esecuzione (compito 5.5).
- **Fase B (dopo la revisione)**: la conversione del catalogo, dal gruppo 6 in poi.

**4.1 Operandi tipizzati.** Ogni chiave di `change.key` sta in una lista chiusa, registrata come artefatto, che per ogni chiave dice: il tipo del valore (numero, formula `Numero`, booleano, ID di un tipo dato, tipo di danno), i modi permessi (add, override, upgrade, downgrade, multiply), la fase e i contesti in cui vale (personaggio, oggetto, mostro, evocazione, tiro). Ogni percorso `@…` delle formule ha la stessa lista: ciò che oggi è `FIELD` diventa un elenco chiuso per percorso. Una chiave, un modo o un contesto fuori lista rifiuta il record con un errore che lo nomina.

**4.2 Fasi e precedenza.** `derive` applica i cambi per fase: base → caratteristiche → valori derivati (competenza, tiri salvezza, abilità, CA, iniziativa, velocità) → finale. Dentro una fase l'ordine è: multiply, add, downgrade, upgrade, override; poi la `priority` dichiarata. A parità, l'ID del record ordina solo cambi il cui ordine non cambia l'esito; due `override` della stessa chiave con la stessa priorità si risolvono come il punto 4.3: vale il più recente; scegliere l'altro è una forzatura registrata nel diario. L'ID non decide mai il gioco. Gli arrotondamenti seguono il punto 5: i calcoli intermedi sono esatti e si arrotonda solo dove la regola lo dice.

**4.3 Identità di cumulo.** Ogni effetto ha nei dati un `stackingGroup` esplicito: un ID canonico del gruppo di cumulo, che non dipende dalla provenienza, dal record di origine né dal nome tradotto. Di base è l'ID del record canonico dell'effetto. Un dono con ambito (punto 4.9), un record Legacy (punto 9) e un homebrew che rappresentano lo stesso effetto rimandano allo stesso gruppo. Una fonte può emettere più gruppi: ogni effetto indipendente ha il suo. Le istanze dello stesso gruppo non si sommano. Vale per intero l'istanza più potente, mai la parte migliore di ciascuna (non il danno di una con la durata dell'altra). La regola è l'SRD 5.2.1, «Combining Spell Effects»: «the most potent effect—such as the highest bonus—from those castings applies». La potenza si definisce nei dati, per gruppo (`stacking.potency`: il campo o la formula da confrontare, per esempio il bonus, il livello dello slot o la CD). Tre casi:

- **Potenza diversa**: vale la più potente.
- **Potenza uguale**: vale la più recente, come dice la stessa regola.
- **Istanze non confrontabili** (per esempio un effetto composto più forte in un numero e più debole in un altro): l'app non sceglie da sola. Crea una richiesta di decisione per chi ha il turno, o per il DM fuori dal combattimento, con una scelta raccomandata.

La scelta ufficiale è quella che dà la regola (la più potente, la più recente a parità) o quella decisa nella richiesta. Scegliere contro la scelta ufficiale è una forzatura registrata nel diario (`overrides-and-undo`). Le istanze sospese restano, con la loro durata che continua a scorrere, e tornano attive quando quella attiva finisce, se non sono scadute nel frattempo. Esempio: due chierici lanciano Benedizione sullo stesso bersaglio; il bersaglio aggiunge un solo d4.

Restano regole fisse: un solo calcolo della CA base (il più alto, il giocatore può sceglierne un altro); la competenza si aggiunge una sola volta a un tiro; Maestria raddoppia la competenza solo se un altro privilegio non la raddoppia già; la resistenza vale una volta per danno; la copertura più protettiva vale da sola; vantaggio e svantaggio contano una volta.

**4.4 Cicli.** I valori derivati formano un grafo di dipendenze. Un ciclo (per esempio un bonus alla CA che dipende dalla CA) rifiuta i record coinvolti alla validazione, con i loro ID; `derive` non itera mai. Per i trigger la validazione statica rifiuta solo i cicli incondizionati: una catena in cui un trigger fa scattare di nuovo sé stesso, direttamente o in catena, senza nessuna guardia di termine. Il rifiuto nomina gli ID della catena. Una ricorrenza è accettata quando una guardia di termine dichiarata la limita: usi limitati, una volta per turno o per round, oppure un predicato che la catena stessa rende falso (per esempio «finché il bersaglio ha PF», quando la catena toglie PF). Quando la validazione non sa provare il termine, restano come rete di sicurezza il budget di eventi e l'annullamento con eventi compensativi del punto 4.6.

**4.5 Formule: calcoli e richieste di dadi.** Una formula ha uno di due tipi. `Numero`: interi, percorsi, aritmetica e funzioni; il motore la calcola. `Dadi`: termini di dadi più una parte `Numero`; il motore non la tira mai, semplifica la parte fissa e mostra cosa tirare («2d6+3»); il risultato arriva da fuori, scritto dal giocatore. Ogni campo dichiara quale tipo accetta; dadi in un campo `Numero` sono rifiutati (grammatica al punto 5).

**4.6 Eventi: ordine, causa e limiti.**

- **Ordine del server.** Ogni evento ha un ID, la sua causa (l'azione del giocatore o l'evento che l'ha prodotto) e un numero d'ordine per ogni soggetto che cambia (un personaggio o uno scontro, ciascuno con un solo diario), assegnato dal server quando accetta la scrittura, con una transazione Firestore che incrementa il contatore del soggetto e scrive l'evento con il numero successivo; le regole di sicurezza controllano che il numero sia proprio il successivo. Due dispositivi che scrivono nello stesso momento ricevono numeri diversi, nell'ordine di accettazione. Un evento consegnato due volte si applica una volta sola (stesso ID). Protocollo: `diario-condiviso`.
- **Ordine dello scontro.** Mentre uno scontro è aperto, ogni evento che tocca i suoi partecipanti (danni, reazioni, effetti, avanzamento del turno) è messo in sequenza anche nel diario dello scontro, con il contatore dello scontro, nella stessa transazione che lo scrive nel diario di ogni personaggio toccato. La riga dello scontro porta gli ingressi risolti di ogni partecipante toccato (ciò che gli è successo, con dadi e riduzioni del bersaglio già applicati, prima dei limiti) e un riduttore puro dello scontro la rigioca, così il rigioco dello scontro non legge mai i diari dei personaggi; lo stato di un personaggio si calcola solo dal suo diario, dove una reazione e il danno che interrompe, o un effetto e la fine del turno del bersaglio, hanno un solo ordine per tutti. Un evento per un bersaglio disconnesso entra subito nel diario del bersaglio e in quello dello scontro, e si applica alla sua scheda quando il bersaglio si sincronizza, nella sua posizione di sequenza. Ogni personaggio ha un contatore; gli eventi che il giocatore fa fuori linea sul proprio personaggio, anche durante uno scontro, restano in coda sul dispositivo e alla sincronizzazione ricevono il numero con la stessa transazione, nel loro ordine locale registrato, dopo gli eventi che il server ha già. Le azioni che toccano altri chiedono la rete (`accounts-and-sync`, «Azioni condivise senza rete»).
- **Esiti con un limite.** I PF massimi, i PF temporanei che si sostituiscono e l'ultimo uso di una risorsa dipendono dall'ordine. Si ricalcolano rigiocando nell'ordine del server; quando un evento arrivato dopo cambia un esito già mostrato, tutti i dispositivi che vedono il personaggio mostrano cosa è cambiato (`overrides-and-undo`). Un uso speso quando non c'era più resta nel diario come eccezione alla regola.
- **Finestre di tempo.** Un trigger scatta in una finestra da una lista chiusa: prima di un tiro di d20; dopo il tiro e prima dell'esito; a segno o critico; prima di applicare un danno; dopo un danno preso o inflitto; PF a zero; inizio turno; fine turno; effetto applicato; effetto terminato; incantesimo lanciato; iniziativa tirata; riposo finito. Una reazione che interrompe (per esempio Scudo dopo un colpo, prima del danno) apre la sua finestra e si risolve prima che l'evento interrotto continui.
- **Effetti simultanei.** Quando più effetti scattano nella stessa finestra e l'ordine può cambiare l'esito, decide chi ha il turno, come dice l'SRD 5.2.1 («Simultaneous Effects»: decide «whose turn it is»): il giocatore nel turno del suo personaggio, il DM nel turno di un mostro, chi guida lo scontro quando non c'è DM; fuori dal combattimento, chi controlla la creatura coinvolta. La scheda chiede l'ordine e lo salva nella traccia. L'ID del record ordina solo gli effetti il cui ordine non cambia l'esito (per esempio somme su valori indipendenti): rinominare un ID non cambia mai il gioco, e una guardia lo prova invertendo l'ordine.
- **Atomicità.** Un'azione del giocatore è una catena di passi. Ogni pausa per un risultato esterno (un d20, un danno) è un confine di commit: ogni segmento tra due pause è una sola transazione, con l'ID dell'azione, la causa, le riserve e la richiesta in attesa, che scrive tutto o niente. I passi prima della pausa sono salvati, con la richiesta in attesa, e l'azione riprende dopo un ricaricamento. All'inizio l'azione riserva le risorse che spenderà (slot, usi, munizioni); la riserva diventa spesa quando l'azione finisce e torna libera se l'azione si annulla. Quando un'azione si annulla o fallisce (supera il budget di eventi, valore iniziale 256, confermato dalla fase A sulle catene più lunghe dei casi della spike, o un errore a metà), l'app compensa con una riga d'annullamento («riga N annullata») per ogni segmento già scritto di quell'azione, e il rigioco dentro la finestra d'annullamento fa il resto. Gli eventi arrivati nel frattempo da altri utenti o dispositivi restano e si rigiocano sopra. Lo stato di partenza non si ripristina mai come copia. La compensazione è un commit solo, con le righe d'annullamento di tutti i segmenti, tutto o niente. L'errore va nel diario degli errori e la scheda mostra «Regola non completata: l'azione è stata annullata» con «Riprova» solo quando quel commit è accettato; se è rifiutato, mostra l'errore, mai «annullata», e l'azione resta incompleta con le sue riserve. **Ai confini della finestra** d'annullamento (sotto) un'azione incompleta non passa: lo scontro non si chiude e la finestra non cambia finché ogni azione iniziata lì non è completata o annullata; se l'autore è tolto dalla campagna, il dispositivo del DM la annulla come compensazione autorizzata, senza ridare accesso al giocatore tolto (`diario-condiviso`, «Azioni incomplete ai confini della finestra»).
- **Traccia.** Ogni evento salva la revisione della regola applicata, i dati di partenza, i risultati scritti dal giocatore, le alternative e l'ordine scelti e il risultato; la spiegazione di un evento passato legge questa traccia, non il catalogo di oggi.
- **Annullare e rigiocare.** Annullare segue `overrides-and-undo`: l'evento esce dal calcolo e i successivi si rigiocano riusando i risultati, le scelte e le revisioni salvati nelle loro tracce. **La finestra del rigioco è limitata** (proprietario, 2026-12-17, «Fino a fine scontro»): per ogni personaggio toccato, l'evento annullato o ripristinato non è mai prima del suo limite, cioè l'ingresso nello scontro aperto, oppure, fuori dagli scontri, il più recente tra l'inizio della sessione e l'ultima uscita o chiusura di uno scontro. Così il rigioco copre al più lo scontro aperto o la parte della sessione dopo l'ultimo scontro, e non cambia mai uno scontro chiuso né una sessione passata. Fuori finestra l'annullamento è rifiutato per intero e il giocatore usa «Correggi», un evento nuovo che cambia il valore senza rigiocare nulla. Il limite è un numero nella testa del diario, controllato dalle regole (`diario-condiviso`, «Finestra d'annullamento»). Quando il rigioco crea un obbligo che prima non c'era (un tiro su concentrazione, un tiro contro la morte, un danno da tirare), si ferma in quel punto e crea una richiesta in attesa nella sua posizione nel tempo. Gli eventi dopo contano come provvisori, segnati, e si ricalcolano quando la richiesta ha il suo risultato. Annullare scrive una **riga d'annullamento** immutabile in ogni diario che l'evento tocca, scontro compreso, e ogni dispositivo rigioca senza quell'evento: la compensazione è la riga d'annullamento più il rigioco dentro la finestra. Nello scontro il rigioco usa il riduttore dello scontro sugli ingressi risolti, quindi non legge mai i diari dei personaggi né il pacchetto privato. Una riduzione o un tiro già registrati in un evento dopo non si ricalcolano. In modo conservativo, quando l'annullamento o il ripristino cambia lo stato di una creatura oltre ai PF e ai PF temporanei (un effetto, una condizione, un modificatore, una resistenza, la concentrazione), ogni evento dopo che tocca quella creatura resta come registrato, segnato «da rivedere» con la spiegazione, e si sistema con «Correggi», legato alla versione dello stato di quella creatura (`diario-condiviso`, «Annullare: la riga d'annullamento»). I soli calcoli di PF e PF temporanei si rigiocano esatti e non segnano nulla.
- **Decisioni superate.** Il rigioco valida ogni decisione salvata (un modo di lancio, un bersaglio, una reazione, una spesa). Una decisione non più valida che era una forzatura esplicita registrata nel diario resta come eccezione registrata. Ogni altra decisione non più valida rende provvisorio il suo evento e crea una richiesta di decisione sostitutiva; gli eventi che dipendono da lui restano provvisori finché la richiesta non è risolta. Esempio: tolto il dono che dava un incantesimo, un lancio successivo con quel dono chiede come pagarlo.

**4.7 Identità della cache.** `derive` è memorizzato per: revisione del personaggio, hash del catalogo pubblico, revisione del pacchetto privato caricato, revisioni dell'homebrew usato e contesto della campagna (regole della casa, ora del giorno, fatti dello scontro). Cambiare uno di questi ricalcola la scheda, anche senza modifiche al personaggio.

**4.8 Collegamenti tipizzati.** Ogni campo che collega un altro record dichiara il tipo atteso (`subclass.class` → classe, un incantesimo dato → incantesimo, `statuses` → condizione, `ruleText` → chiave dei cataloghi). Il controllo di integrità verifica, uno per uno: il record esiste; ha il tipo atteso; nessun ciclo, salvo quelli elencati nello schema (oggi nessuno); un record pubblico non punta mai a un record privato (il privato può puntare al pubblico); un collegamento a un contenuto non disponibile (pacchetto non caricato, homebrew non condiviso) si mostra come «contenuto non disponibile» con il solo nome del libro.

**4.9 Modifiche con ambito.** Un privilegio che dà un incantesimo collega l'incantesimo canonico e aggiunge un blocco `modify` valido solo per quel dono: caratteristica da usare, usi e ricarica, lancio senza slot, livello fisso. L'incantesimo non si copia mai, e i suoi effetti mantengono il loro `stackingGroup` (punto 4.3). Esempio SRD: Iniziato alla magia dà un incantesimo di 1° livello da lanciare una volta per riposo lungo senza slot, con la caratteristica scelta; lo stesso incantesimo resta nell'elenco della classe con i suoi numeri.

**4.10 Testo con parametri.** Il testo breve di una regola nei cataloghi usa segnaposto legati ai campi del record (`{damage}`, `{range}`, `{dc}`): i numeri si mostrano dai dati e non si ripetono nel testo. Una guardia segnala un numero scritto nel testo che ripete un campo del record.

**4.11 Prova prima della conversione.** Il contratto è accettato solo quando esegue i casi della spike (`research/spike-cases/`, i casi del pacchetto nei test del pacchetto), i loro esempi d'oro, scritti dal testo SRD, passano (compito 5.4) e le due revisioni lo approvano (compito 5.5). I casi che hanno bisogno di codice (trasformazione, oggetti creati, reazioni ai tiri altrui) girano sui loro `engine-hooks/`, costruiti nello stesso gruppo. Un caso che il contratto non esprime ferma la conversione finché il design non cambia.

### 5. Grammatica e tipi delle formule

```
formula := term (("+" | "-") term)*
term    := unary (("*" | "/") unary)*
unary   := "-" unary | factor
factor  := int | dice | path | call | "(" formula ")"
dice    := [count] "d" faces          (count: int o "(" formula ")"; faces: 4, 6, 8, 10, 12, 20, 100)
call    := ("floor" | "ceil" | "round") "(" formula ")"
         | ("min" | "max") "(" formula ("," formula)+ ")"
         | "step" "(" formula ";" int ":" formula (";" int ":" formula)* ")"
path    := "@prof" | "@mod" | "@abilities." ABILITY ".mod" | "@classes." ID ".levels"
         | "@scale." ID "." ID | "@scaling" | "@cast.level" | "@item." FIELD
         | "@target." FIELD | "@summon." FIELD | "@choice." ID | "@trigger." FIELD
         | "@consumed." FIELD | "@slot." FIELD
```

Regole: i calcoli intermedi sono razionali esatti: `/` e `*` non arrotondano mai a metà. Si arrotonda solo in due punti. Primo, dove la regola lo dice, con `floor` (per difetto), `ceil` (per eccesso) o `round` (all'intero più vicino, la metà per eccesso). Secondo, alla fine di una derivazione, cioè quando la formula dà il valore di un campo: lì vale per difetto, come dice l'SRD 5.2.1 («Round Down»: «round down if you end up with a fraction»). «Per difetto» va sempre verso il basso, anche sotto zero: (9 − 10) / 2 = −0,5 dà −1, come la tabella dei modificatori (8–9 → −1). Esempi: `ceil(@classes.wizard.levels / 2)` dà 2 per un mago di 3° livello e 3 per uno di 5°; `@classes.wizard.levels / 2` senza funzione dà 1 per il 3° livello. Quando una regola divide un valore e poi lo somma ad altro, la divisione si scrive con il suo arrotondamento esplicito (`floor(@a / 2) + floor(@b / 2)`), perché `@a / 2 + @b / 2` con a = b = 3 darebbe 3 e non 2. Il codemod del compito 6.2 avvolge ogni `/` dei dati di oggi in `floor(...)`, così le formule convertite danno gli stessi risultati di oggi. `floor`, `ceil` e `round` hanno un argomento, `min` e `max` almeno due. `step(x; s1:v1; s2:v2…)` dà il valore della soglia più alta non superiore a `x`; le soglie crescono e la prima deve coprire il valore minimo di `x`, altrimenti il record è rifiutato. Il numero di dadi vale 0 o più (0 dadi = nessun dado). Ogni `FIELD` viene dalla lista chiusa del punto 4.1; un percorso sconosciuto è un errore di validazione che nomina il record. A runtime, un percorso senza valore nel contesto (per esempio `@target` senza bersaglio) o una divisione per zero non inventano un numero: il valore risulta «non calcolabile», l'errore va nel diario degli errori e il giocatore può scriverlo a mano. Una formula con dadi è di tipo `Dadi` (punto 4.5). Un solo linguaggio sostituisce `tracker-formula`, `scalar` e `integer-expression`.

### 6. Architettura del motore (obiettivo)

Sette moduli con un compito ciascuno e un limite di righe (codice, test esclusi). I limiti sono segnali da guardare, non la prova della semplicità: la prova sono i test di estensione e di tracciabilità del punto 8.

| Modulo            | Compito                                                                                                                 | Limite |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- | ------ |
| `schema`          | lo schema Zod dei 18 mattoni e del contratto, l'export JSON Schema                                                      | 2.000  |
| `catalogue`       | indice per ID, pacchetto privato caricato a richiesta, validazione, integrità dei collegamenti                          | 800    |
| `formula`         | la grammatica e i tipi del punto 5                                                                                      | 600    |
| `derive`          | `derive(personaggio, catalogo, contesto) → scheda` a fasi, ogni valore con le sue parti e la fonte di ognuna            | 2.500  |
| `activity-runner` | esegue un'attività, spende risorse, scrive eventi nel diario                                                            | 1.500  |
| `triggers`        | eventi, durate e scadenze sopra il diario delle azioni, con l'ordine del punto 4.6                                      | 1.000  |
| `engine-hooks/`   | solo i 5 casi con codice: trasformazione, oggetti creati, reazioni ai tiri altrui, pipeline del danno, scambio d'azione | 1.200  |

Fasi e cache di `derive`: punti 4.2 e 4.7. Nessun file del motore supera 600 righe. Il diagramma `archify` si aggiunge in `docs/` con il compito 2.3.

### 7. Codice da cancellare

| Codice                                    | Righe       |
| ----------------------------------------- | ----------- |
| kernel `mechanics-*`                      | ~25.700     |
| `smart-tracker.ts`                        | 10.595      |
| `grants.ts`                               | 4.002       |
| `grant-schema.ts` (diventa lo schema Zod) | 3.098       |
| `compute.ts` (riscritto in `derive`)      | 3.319       |
| moduli per singolo privilegio             | ~1.700      |
| `condition-effects.ts`                    | 452         |
| `activities/from-*`, `catalogue-effects`  | da contare  |
| **Totale**                                | **~50.000** |

«~» = stima dai totali dell'audit.

### 8. Definizione di «motore semplificato»

Il motore è semplificato quando: 0 dati delle regole nel codice TypeScript (guardia); 0 fatti duplicati (guardia dove si può); 0 collegamenti rotti o del tipo sbagliato (test di integrità); tutto il codice della tabella 7 è cancellato e restano 0 tipi Grant, tranne il valutatore vecchio del punto 13 finché esiste un personaggio non convertibile (contato nel rapporto in CI); 0 rami per ID di entità in `src/lib` (guardia); il corpus di 304 casi è verde; `derived-digest` mostra solo le differenze elencate; ogni valore derivato ha una fonte (guardia di tracciabilità). **Test di estensione**: un incantesimo SRD nuovo, un talento con un trigger e un oggetto homebrew dai moduli semplici si aggiungono senza codice, ciascuno provato da un test. **Prestazioni**, con limiti fissati ora e non alla prima misura: `derive` di un personaggio di 20° livello sotto 16 ms a cache calda e sotto 100 ms a freddo; l'elenco delle azioni sotto 50 ms; il rigioco di un diario di 2.000 eventi sotto 500 ms. Si misura in Chrome con la CPU rallentata di 4 volte, che imita un telefono di fascia media della classe Moto G Power, su diari di 200 e di 2.000 eventi. **Segnali**: nessun file del motore sopra 600 righe, motore sotto 10.000 righe (schema e dati esclusi), bundle di folio-core senza il catalogo inglese sotto 150 KB gzip.

### 9. Edizione, ID e Legacy

Gli ID attuali non cambiano mai (i personaggi salvati li usano); una guardia confronta gli ID con la mappa registrata. Un ID nuovo prende il suffisso `-legacy` solo quando un nome 2014 e uno 2024 coincidono. Secondo R1 il 2014 usa le meccaniche 2024, quindi il motore non ramifica per edizione. Regole di adattamento (coordinatore, da R1):

- una sottoclasse 2014 si sceglie al livello di sottoclasse della classe 2024; i suoi privilegi elencati a livelli più bassi arrivano a quel livello;
- un riferimento di un record 2014 a una regola o condizione 2014 si risolve sulla regola 2024 con lo stesso ID;
- un record 2014 con una versione 2024 ha `reprintedAs`, che punta alla versione 2024: resta nascosto nella consultazione e nelle scelte nuove, ma un personaggio salvato che lo usa lo tiene e funziona;
- un record 2014 che rappresenta lo stesso effetto di un record 2024 rimanda allo stesso `stackingGroup` (punto 4.3).

### 10. Autorità e oracolo

L'autorità è il testo ufficiale **SRD 5.2.1** (Wizards of the Coast, CC-BY-4.0). Gli esempi d'oro si scrivono da quel testo. Due implementazioni SRD sono un controllo secondario, mai la prova: quando contraddicono il testo ufficiale, vince il testo. Riferimenti fissati, con attribuzione, estratti senza prosa in `scripts/srd-crosscheck/references/` (PR #1706), mai scaricati in CI:

| Riferimento                            | Revisione fissata                                                  | Licenze                              |
| -------------------------------------- | ------------------------------------------------------------------ | ------------------------------------ |
| Foundry VTT dnd5e, `packs/_source/*24` | `release-6.1.2`, commit `75750bf1b8bd79f8448af40495c8bb5c99f49551` | codice MIT, dati SRD 5.2.1 CC-BY-4.0 |
| 5e-bits 5e-srd-api, `src/2024/en`      | commit `ed73ede71b4466780fc608ef93e1a610b66ec811`                  | codice MIT, dati SRD 5.2.1 CC-BY-4.0 |

Con i riferimenti si tengono: una tabella di corrispondenza degli ID; l'elenco esplicito di «nessun equivalente»; un rapporto di copertura (quanti nostri record SRD hanno un corrispondente in ciascun riferimento); l'elenco delle eccezioni accettate, ognuna con la sua ragione e chi l'ha rivista. Nessun dato da 5etools. I nostri dati restano la base (italiano, pacchetto privato, ID).

### 11. Esempi d'oro senza circolarità

Un esempio d'oro copiato dall'oracolo non prova nulla. Per l'SRD gli esempi d'oro si scrivono dal testo SRD 5.2.1, e il confronto con i riferimenti è un secondo controllo indipendente. Per il pacchetto privato non c'è oracolo: esempi d'oro mirati, controllati a mano sui libri del proprietario, in un compito fatto con lui.

### 12. Ordine e rilascio

L'ordine segue le dipendenze:

1. i controlli di `cancelli-spec` attivi, prima di qualsiasi codice;
2. il confronto con l'oracolo;
3. la base fissata: le uscite del corpus e di `derived-digest` registrate e immutabili, e l'harness riscritto provato sul codice di oggi, senza toccare il motore;
4. solo dopo, la cancellazione del kernel `mechanics-*`, confrontata con quella base;
5. il primo passo di costruzione: una **fetta verticale** eseguibile (attività → risultato esterno → danno tipizzato → resistenze e immunità → PF → concentrazione e morte → diario → annullamento), con il recinto delle versioni dei dati salvati;
6. la fase A: il contratto del vocabolario completo, eseguito su tutti i casi della spike in un prototipo limitato, e la sua revisione; solo dopo, la fase B;
7. il resto dello scheletro (schema completo, caricatore, `derive`, condizioni ed equipaggiamento), poi classi, specie, background e talenti, incantesimi, oggetti, mostri, pacchetto privato, homebrew salvato.

Ogni tipo va in produzione appena verificato (proprietario, 2026-12-17), come correzione: personaggi identici tranne le correzioni elencate.

**Ponte verso il vecchio codice.** Finché un vecchio lettore esiste, legge i dati nuovi attraverso un ponte che produce le forme vecchie; ogni passo cancella i lettori che non servono più e la parte di ponte corrispondente. Il ponte ha un limite di righe e sparisce con l'ultimo tipo. Non esiste mai un secondo motore completo: l'unica eccezione è il valutatore vecchio delle regole homebrew salvate, limitato ai personaggi non convertibili (punto 13).

### 13. Homebrew salvato e recinto delle versioni

Oggi un privilegio homebrew salva le sue regole come `Grant[]` dentro il personaggio (`CustomFeature.grants`). Questi dati cambiano forma con la disciplina di ADR-0010, che ADR-0011 conserva. Versione dei dati, ricaricamento forzato e recinto si costruiscono con la fetta verticale (compito 4.5), prima di qualsiasi cambio di forma dei dati salvati, anche quelli di `sessione-prossima-campagna`:

- **Versione dei dati**: ogni documento salvato porta la versione del suo schema.
- **Un rilascio, ricaricamento forzato**: il cambio di forma esce in un solo rilascio che obbliga ogni scheda aperta a ricaricarsi.
- **Recinto di scrittura**: una scrittura nella forma vecchia (una scheda rimasta aperta, una coda fuori linea) è rifiutata e l'app chiede di ricaricare; dopo il ricaricamento il cambio del giocatore si riapplica sulla forma nuova, e nessun cambio va perso.
- **Scala `live-data-migration`**: copia, prova a secco, sì del proprietario, applicazione ripetibile, verifica.
- **Recupero**: la migrazione è idempotente per personaggio, quindi una migrazione interrotta si riprende rilanciandola.
- **Digest di migrazione**: più largo del `derived-digest` usato nei gruppi di lavoro. Copre i valori derivati e anche: l'elenco delle attività, i loro usi e la ricarica, i trigger, gli effetti attivi con le loro durate, le richieste in attesa e i doni di incantesimi con ambito (punto 4.9).
- **Fixture di comportamento**: per ogni tipo di meccanica salvata (privilegio homebrew con `Grant[]`, meccanica di un oggetto, effetto attivo, attività in attesa, recupero di una risorsa, dono di incantesimo con ambito) una fixture esegue la stessa sequenza di azioni prima e dopo la conversione e confronta gli esiti.
- **Equivalenza meccanica**: un personaggio si migra solo se il suo digest di migrazione dopo la conversione è identico a quello di prima, tranne le correzioni elencate, e le fixture di comportamento dei suoi tipi di meccanica danno gli stessi esiti. Servono tutte e due le prove. Aprirsi senza errori non basta.
- **Personaggio non convertibile**: se anche un solo record del personaggio non si converte (lo schema nuovo non lo esprime, il digest di migrazione cambia o una fixture di comportamento dà un esito diverso), il personaggio intero **non si migra**. Resta nella sua forma di oggi, segnato «da rivedere», e continua a funzionare identico con il valutatore vecchio di quella forma. Il recinto di scrittura vale per versione del documento: un documento rimasto nella forma vecchia accetta scritture nella forma vecchia. Il valutatore vecchio resta, con un limite di righe, finché l'ultimo personaggio di quella forma non si converte; poi si cancella. La prova a secco elenca questi personaggi prima del sì del proprietario. Tre casi distinti: (a) meccanica salvata valida ma non ancora esprimibile → il personaggio non si migra e conserva ogni bonus e attività col valutatore vecchio (test: la conversione non supportata non toglie mai un bonus o un'attività esistente); (b) homebrew nuovo non valido → rifiutato al salvataggio dallo schema; (c) record salvato già corrotto, illeggibile anche dal valutatore vecchio → conservato intatto, segnato «da rivedere», senza effetti come già oggi.

### 14. `narrative` con una ragione rivista

`narrative` non è un modo per rinviare l'automazione. Ogni parte `narrative` porta una ragione da una lista chiusa e chi l'ha rivista: `dm-adjudication` (l'esito lo decide davvero il DM: forma, posizione, scelte di racconto) o `unsupported` (una meccanica che il motore non sa ancora fare). Un effetto misto automatizza la parte deterministica (danni, tiri salvezza, condizioni) e lascia `narrative` solo il resto. Per l'SRD e per il pacchetto privato, `unsupported` deve arrivare a 0 prima che il tipo vada in produzione. Il rapporto pubblico in CI conta le parti SRD per ragione e per tipo. Il pacchetto ha un manifesto di copertura privato: per ogni record, ogni effetto meccanico con il test di comportamento che lo prova, o con la ragione `dm-adjudication` rivista. Il manifesto, i test e le prove restano nel pacchetto privato; il repository pubblico vede solo l'esito del controllo, senza nomi né testo.

## Risks / Trade-offs

- La quota del 97% è una stima per tipo, contata a mano e non validata → la fase A la prova sui casi della spike e ne pubblica denominatore, mappa ed esiti; la quota si riconta per elemento dopo il primo tipo.
- Le formule Foundry usano percorsi `@...` → si mappano sulla grammatica chiusa del punto 5.
- Il corpus di 304 casi chiama l'API del motore di oggi → si riscrive il suo harness e lo si prova sul codice di oggi, prima di cancellare il kernel.
- Ogni tipo rilasciato cambia numeri visibili prima della nuova interfaccia → solo correzioni elencate, ognuna con la sua regola citata.
- Il codemod da TypeScript a YAML (circa 78.000 righe, 48.000 pubbliche e 30.000 del pacchetto) è generato, mai scritto a mano, e verificato dal `derived-digest`.
- Rigiocare gli eventi dopo un annullamento costa calcolo → limite di 500 ms per 2.000 eventi nel test di prestazioni del punto 8.
