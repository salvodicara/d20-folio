## ADDED Requirements

### Requirement: Ogni valore si corregge a mano

Ogni valore calcolato SHALL potersi correggere a mano; la correzione resta finché il giocatore non la toglie ed è segnata come tale ovunque compaia.

#### Scenario: Regola della casa sulla CA

- **WHEN** il DM concede +1 alla CA e il giocatore la corregge
- **THEN** la CA resta corretta, segnata come scritta a mano, finché lui non la toglie

### Requirement: Annullare come se non fosse mai successo

Annullare un'azione registrata, subito o più tardi, anche dopo aver ricaricato, SHALL toglierla dal calcolo e rigiocare in ordine le azioni registrate dopo: la scheda diventa quella che sarebbe stata senza quell'azione. La riga resta nel diario, barrata, e si può ripristinare, rigiocando di nuovo le azioni dopo. Valgono i limiti dei requisiti sotto: la finestra d'annullamento e le riduzioni già registrate. Questa è l'unica regola per annullare; le altre capacità aggiungono solo i loro scenari.

#### Scenario: Annullare più tardi nella stessa sessione

- **WHEN** fuori dagli scontri il giocatore annulla una cura registrata un'ora prima, nella stessa sessione
- **THEN** i PF tornano come se la cura non fosse avvenuta e la riga resta barrata

#### Scenario: Cura fermata dal massimo

- **WHEN** il personaggio con 18 PF su 20 riceve 10 di cura (arriva a 20), poi prende 5 danni e il giocatore annulla la cura
- **THEN** il personaggio ha 13 PF (18 − 5), non 5 (15 − 10)

#### Scenario: Riposo lungo dopo l'azione annullata

- **WHEN** il giocatore annulla un danno subito prima di un riposo lungo
- **THEN** dopo il riposo i PF restano al massimo, perché il riposo rigiocato li riporta al massimo comunque

### Requirement: Finestra d'annullamento

Annullare o ripristinare SHALL riuscire solo dentro la finestra di ogni personaggio cambiato: nello scontro aperto, quello scontro dall'ingresso del personaggio; fuori, dal più recente tra l'inizio della sessione in corso e la fine dell'ultimo scontro. Fuori finestra l'app MUST rifiutare tutto l'annullamento, dire perché e offrire «Correggi». Approvato dal proprietario il 2026-12-17 («Fino a fine scontro»); il limite dell'ultimo scontro è una derivazione del coordinatore, da confermare.

#### Scenario: Annullare dentro uno scontro aperto

- **WHEN** durante uno scontro ancora aperto il DM annulla un danno da 8 inflitto al personaggio tre turni prima, dopo il quale il personaggio aveva ricevuto 5 di cura
- **THEN** l'app rigioca lo scontro da quel danno: la cura e i turni dopo si ricalcolano, e la riga del danno resta barrata

#### Scenario: Scontro chiuso: «Correggi» al posto di «Annulla»

- **WHEN** dopo la chiusura dello scontro il giocatore prova ad annullare una cura ricevuta durante lo scontro
- **THEN** l'app non annulla, mostra «Lo scontro è chiuso: usa Correggi» e, con «Correggi», il giocatore registra «−5 PF, cura annullata»: i PF scendono di 5, lo scontro chiuso resta com'era e il diario mostra la correzione come azione nuova

#### Scenario: Cura prima di uno scontro poi chiuso

- **WHEN** il personaggio riceve una cura fuori dagli scontri, poi gioca uno scontro che si chiude, e nella stessa sessione il giocatore prova ad annullare quella cura
- **THEN** l'app rifiuta, perché l'annullamento cambierebbe lo scontro chiuso, e offre «Correggi»

#### Scenario: Fuori dagli scontri, nella sessione in corso

- **WHEN** fuori dagli scontri il giocatore annulla un incantesimo lanciato all'inizio della sessione in corso, senza scontri giocati dopo
- **THEN** l'annullamento riesce: lo slot torna e le azioni dopo si rigiocano

#### Scenario: Sessione finita

- **WHEN** nella sessione della settimana dopo il giocatore prova ad annullare una cura della sessione precedente
- **THEN** l'app non annulla, mostra «La sessione è finita: usa Correggi» e offre «Correggi»; la riga della sessione precedente resta com'era

#### Scenario: Azione su più personaggi con uno fuori finestra

- **WHEN** il DM prova ad annullare un danno ad area su tre personaggi, e uno dei tre è uscito dallo scontro, poi chiuso, dopo quel danno
- **THEN** l'app rifiuta l'annullamento per tutti e tre e offre «Correggi» per ciascuno

### Requirement: Confine della sessione

Fuori dagli scontri, la sessione in corso SHALL finire solo dopo 12 ore senza azioni registrate sul personaggio, mai a mezzanotte: una serata che passa la mezzanotte resta una sola sessione per la finestra d'annullamento. Derivazione del coordinatore, da confermare dal proprietario.

#### Scenario: Serata oltre la mezzanotte

- **WHEN** alle 00:30 il giocatore annulla una cura registrata alle 22:00 della stessa serata, fuori dagli scontri
- **THEN** l'annullamento riesce, perché la sessione non è finita

#### Scenario: Dopo 12 ore senza azioni

- **WHEN** il giorno dopo, più di 12 ore dopo l'ultima azione, il giocatore prova ad annullare una cura della sera prima
- **THEN** l'app mostra «La sessione è finita: usa Correggi»

### Requirement: Chiudere uno scontro con un tiro in sospeso

Lo scontro SHALL chiudersi solo quando nessun tiro chiesto da un annullamento è in sospeso e nessuna azione è a metà (in attesa di un tiro o di una scelta), così nessun valore resta provvisorio. Il DM può annullare l'azione a metà di chiunque; l'app MUST dire «azione annullata» solo quando l'annullamento è salvato, e mostrare un errore se è rifiutato. Derivazione del coordinatore, da confermare dal proprietario.

#### Scenario: Chiudere uno scontro con un tiro chiesto dal rigioco

- **WHEN** un annullamento nello scontro ha chiesto un nuovo tiro su concentrazione, ancora senza risultato, e il DM prova a chiudere lo scontro
- **THEN** l'app non chiude e mostra il tiro in sospeso da risolvere prima della chiusura

#### Scenario: Chiudere uno scontro con un'azione a metà

- **WHEN** il mago ha lanciato Palla di fuoco, ha già colpito il primo goblin e aspetta il tiro dei danni per il secondo, e il DM prova a chiudere lo scontro
- **THEN** l'app non chiude e mostra l'azione del mago con «Completa o annulla prima di chiudere»; se il DM la annulla, il danno al primo goblin sparisce, lo slot del mago torna libero, l'app dice «azione annullata» e lo scontro si chiude

### Requirement: «Correggi»

«Correggi» SHALL registrare un'azione nuova che cambia un valore del personaggio, con il motivo scritto (per esempio «+5 PF, cura annullata»), senza riscrivere né rigiocare azioni passate: scontri chiusi e sessioni passate restano come giocati. La usano il giocatore del personaggio e il DM; si annulla come ogni azione, dentro la finestra. Non è la correzione a mano di un valore calcolato, che resta finché non si toglie. Approvato dal proprietario il 2026-12-17.

#### Scenario: Correggere dopo uno scontro chiuso

- **WHEN** dopo la chiusura di uno scontro il giocatore usa «Correggi» per togliere 5 PF di una cura data per errore nello scontro
- **THEN** i PF scendono di 5, il diario mostra «−5 PF, cura annullata» come azione nuova e lo scontro chiuso mostra ancora i valori di allora

### Requirement: Ciò che cambia rigiocando

Quando rigiocare le azioni dopo quella annullata cambia l'esito di una di esse, la scheda SHALL mostrare cosa è cambiato e scriverlo nel diario.

#### Scenario: Senza la cura il colpo porta a 0

- **WHEN** il personaggio con 10 PF su 20 riceve 6 di cura (16), poi prende 12 danni (4), e il giocatore annulla la cura
- **THEN** rigiocando, il colpo da 12 porta il personaggio a 0 PF, Privo di Sensi e morente; la scheda mostra «Senza la cura, il colpo da 12 porta a 0 PF» e il diario lo registra

#### Scenario: Uno slot che ora manca

- **WHEN** il mago annulla un Recupero arcano e uno slot recuperato era stato speso dopo per un incantesimo
- **THEN** il lancio diventa provvisorio e la scheda chiede come pagarlo: con un altro slot disponibile, come eccezione del tavolo (registrata), oppure togliendo il lancio; gli eventi che ne dipendono restano provvisori finché il giocatore sceglie

#### Scenario: Eccezione già registrata

- **WHEN** il lancio che ora non ha slot era già stato fatto come eccezione del tavolo registrata («fai comunque»)
- **THEN** rigiocando resta un'eccezione registrata, senza nuove domande, e compare tra ciò che è cambiato

#### Scenario: Il giocatore toglie il lancio

- **WHEN** alla richiesta di pagamento il giocatore sceglie di togliere il lancio
- **THEN** il lancio e i suoi effetti spariscono dalla storia, gli eventi successivi si rigiocano senza di essi e il diario lo registra

### Requirement: Riduzioni registrate dopo un annullamento

Un annullamento o un ripristino MUST NOT cambiare da solo una riduzione o un tiro registrati dopo. Quando cambia di una creatura qualcosa oltre ai PF e ai PF temporanei (effetto, condizione, modificatore, resistenza, concentrazione), ogni azione dopo che la tocca SHALL restare com'era, segnata «da rivedere», e il DM o l'autore la sistemano con «Correggi»; il segno torna se un annullamento dopo cambia di nuovo la creatura o se la correzione si annulla. Da confermare dal proprietario.

#### Scenario: Resistenza annullata: il danno dopo è da rivedere

- **WHEN** nello scontro aperto il DM annulla l'incantesimo che dava Resistenza al fuoco al personaggio, che dopo aveva preso 8 danni da fuoco, dimezzati da 16
- **THEN** il danno resta di 8, segnato «da rivedere» con «La Resistenza al fuoco usata qui è stata annullata: il danno registrato era dimezzato»; il DM o l'autore lo sistemano con «Correggi» e il segno sparisce

### Requirement: Richieste nate dall'azione annullata

Le richieste che esistevano solo per l'azione annullata (un tiro salvezza su concentrazione chiesto da un danno, un tiro contro la morte dopo una caduta a 0 PF) SHALL sparire con essa. I risultati che il giocatore aveva scritto per quelle richieste restano nel diario, barrati, e compaiono tra ciò che è cambiato.

#### Scenario: Tiro su concentrazione di un danno annullato

- **WHEN** il personaggio concentrato prende 14 danni, scrive il tiro salvezza su concentrazione e fallisce, e poi il giocatore annulla il danno
- **THEN** la concentrazione torna attiva, il tiro salvezza resta nel diario barrato e la scheda lo mostra tra ciò che è cambiato

### Requirement: Nuovi tiri chiesti dal rigioco

Quando rigiocare le azioni dopo quella annullata crea un tiro che prima non serviva (un tiro su concentrazione, un tiro contro la morte, un danno da tirare), la scheda SHALL fermarsi in quel punto del diario e chiedere il risultato lì; le azioni dopo restano segnate «provvisoria» finché il giocatore non lo scrive, e poi si ricalcolano.

#### Scenario: Senza i PF temporanei serve un tiro contro la morte

- **WHEN** il personaggio con 6 PF e 10 PF temporanei prende 12 danni (resta a 4 PF), poi nel suo turno successivo lancia un incantesimo, e il giocatore annulla i PF temporanei
- **THEN** rigiocando, i 12 danni lo portano a 0 PF; all'inizio di quel turno la scheda chiede un tiro contro la morte, e il lancio dopo resta segnato «provvisorio» finché il giocatore non scrive il tiro

### Requirement: Annullare un'azione che ha cambiato più personaggi

Annullare un'azione che ha cambiato più personaggi (per esempio un danno ad area applicato dal DM a tre personaggi) SHALL toglierne l'effetto da ciascuno, rigiocando le azioni successive di ognuno.

#### Scenario: Danno ad area annullato

- **WHEN** il DM annulla un danno da fuoco applicato a tre personaggi
- **THEN** ognuno dei tre torna come se quel danno non ci fosse stato, e la riga resta barrata nei loro diari

### Requirement: Eccezioni del tavolo

Ogni limite di gioco SHALL essere un avviso che dice la regola e offre «… comunque» («Usa comunque», «Lancia comunque», «Riposa comunque»); la scelta va nel diario come eccezione alla regola. Solo i limiti di sicurezza, privacy e licenza MUST restare rigidi.

#### Scenario: Riposo concesso dal DM

- **WHEN** il personaggio a 0 PF prova un riposo breve e il giocatore sceglie «Riposa comunque»
- **THEN** il riposo avviene e il diario lo segna come eccezione alla regola

#### Scenario: Limite di privacy

- **WHEN** un giocatore prova a cambiare il personaggio di un altro giocatore
- **THEN** l'app non lo permette e non offre nessun «… comunque»
