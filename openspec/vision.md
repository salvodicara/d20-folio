# Visione del prodotto

d20 Folio è la scheda digitale e il compagno di sessione per giocare a D&D 2024, al tavolo vero o online accanto a un tavolo virtuale. Oggi serve i due gruppi del proprietario; la qualità è quella di un prodotto pubblico, che un giorno potrà anche guadagnare. La promessa: tu decidi cosa fare, Folio fa i conti, tiene la traccia di tutto e ti spiega ogni numero con la regola ufficiale da cui viene, così il tavolo pensa al gioco e al ruolo.

Questo documento è la visione, non una specifica: dice dove va il prodotto. Le specifiche in `openspec/specs/` dicono cosa fa l'app oggi; le modifiche in `openspec/changes/` portano l'app verso questa visione. Quando una specifica o una modifica contraddice la visione, vince la frase datata più recente del proprietario e l'altra si corregge con una modifica.

## Giocatore, tavolo e DM

Folio è ottimo anche per un solo giocatore che lo usa da solo, e migliora a ogni persona del tavolo che lo usa. Tre livelli servono per la prossima campagna (proprietario, 2026-12-11): la scheda del giocatore (creare, giocare, salire di livello); l'aiutante del tavolo (scontro condiviso, iniziativa, diario comune); il DM dentro l'app (tutte le schede, mostri e scontri).

**Priorità se il tempo non basta** (proprietario, 2026-12-17): prima la scheda del giocatore, completa e perfetta; poi lo scontro condiviso; poi il DM, che può arrivare anche dopo l'inizio della campagna.

**Nessuna data fissa** (proprietario, 2026-12-17): la campagna comincia quando l'app è pronta.

Esempi: il DM dice «prendi 8 danni da fuoco» e solo quel giocatore usa l'app: la scheda applica resistenze e PF temporanei senza bisogno di nessun altro. Chi non usa l'app non blocca nessuno. Un compagno con la scheda di carta si aggiunge allo scontro con nome, iniziativa e PF indicativi.

## Compagno, non tavolo virtuale

Folio accompagna il gioco al tavolo vero e accanto a qualsiasi tavolo virtuale, senza legarsi a un prodotto: mappe, segnalini, dadi e video restano agli altri strumenti. Nessuna mappa propria nella prossima versione (proprietario, 2026-12-11). Il testo dell'app non nomina prodotti di terzi.

## Dadi al tavolo, conti nell'app

**Folio non tira i dadi** (proprietario, 2026-12-17, sostituisce i dadi nell'app decisi l'11 dicembre). I dadi si tirano al tavolo o sul tavolo virtuale. L'app dice sempre cosa tirare e cosa sommare (per esempio «1d20+5», «2d6+3 taglienti»). Chiede il risultato solo quando le serve per aggiornare la scheda: tiri contro la morte, tiri salvezza su concentrazione, Dadi Vita in un riposo, danni presi, cure ricevute. Quando il giocatore scrive un d20, l'app calcola l'esito: totale, colpito o mancato contro una CA o CD nota, critico con 20 o con un intervallo allargato. Per attacchi e prove scrivere il d20 è sempre facoltativo.

## Ogni valore spiegato, con la regola ufficiale

È stata la lamentela principale del gruppo in questa campagna: non si capiva da dove venissero i valori (proprietario, 2026-12-17). Ogni valore che l'app mostra o cambia (CA, bonus per colpire, CD, un cambio di PF, una risorsa spesa, una condizione aggiunta o tolta, vantaggio, critici, effetti di un riposo) si apre a richiesta in una spiegazione con:

1. le parti del calcolo, ciascuna con il suo nome;
2. la regola ufficiale da cui viene, citata con fonte e sezione o pagina (per esempio «Regole base 2024 · Classe Armatura» o «SRD 5.2.1 · Incantesimi · Guarigione»), con il testo breve della regola leggibile sul posto;
3. ogni correzione a mano o regola della casa, segnata come tale.

Non tutto è sullo schermo insieme: l'essenziale si vede, il resto si apre a richiesta, ma nulla resta senza spiegazione. Come le app ufficiali e i videogiochi che ti dicono il perché. Toccare un numero o il suo nome apre la sua spiegazione. Per farlo, ogni dato delle regole e ogni regola di calcolo porta la sua fonte e un testo breve in italiano e in inglese. La base di conoscenza delle regole deve essere perfetta. Il testo delle regole del pacchetto privato resta nel pacchetto; il testo pubblico cita quei libri solo per nome.

## I dati sono il centro del prodotto

(proprietario, 2026-12-17) Le regole vivono in **file di dati, mai nel codice**: un file per elemento, ordinati in cartelle per tipo, come fanno le app migliori. Ogni fatto ha una sola fonte. Gli elementi si collegano per identificatori stabili invece di copiarsi: una sottoclasse punta alla sua classe, un privilegio all'incantesimo che dà, un mostro alle condizioni che infligge. Un controllo automatico verifica che nessun collegamento porti al vuoto. Le traduzioni usano gli stessi identificatori. Il motore e l'app sono lettori sottili di questi dati.

## Telefono e computer, entrambi completi

Ogni schermata è completa e curata sia su telefono sia su computer, con composizioni pensate per ciascuno. Durante il gioco il telefono è il caso principale, perché il computer spesso tiene chat e mappa; creazione, preparazione e lettura calma favoriscono il computer.

## Regole fedeli, flessibilità del tavolo

Folio segue le regole 2024 come sono scritte e lascia al tavolo l'ultima parola: ogni valore calcolato si può correggere a mano, nulla è obbligatorio, ogni azione si annulla fino alla fine dello scontro o della sessione e dopo si corregge con «Correggi», e l'homebrew usa gli stessi meccanismi del contenuto ufficiale. Quando la regola limiterebbe una scelta, l'app avvisa e lascia fare («lancia comunque»), e lo scrive nel diario.

## Homebrew dell'autore, condiviso nei tavoli

Un contenuto homebrew **appartiene a chi lo crea**, si riusa in tutte le sue campagne e si condivide in un tavolo; resta invisibile a chi non è in quelle campagne (proprietario, 2026-12-17, sostituisce «visibile solo nella sua campagna»). Funziona come il contenuto ufficiale, calcoli compresi. Per la prossima campagna bastano **moduli semplici** per oggetti, incantesimi e mostri (bonus, danni, tiri salvezza, usi, resistenze); l'editor completo di ogni mattone arriva dopo.

Esempio: il DM crea «Spada del gelo», +1 al colpire e 1d6 danni da freddo in più, e la dà a un giocatore: la scheda la tratta come un'arma ufficiale.

## Automazione massima, il giocatore decide solo

Folio automatizza tutto ciò che si può ricavare e chiede al giocatore solo ciò che l'app non può sapere: cosa vuole fare, il risultato di un dado quando serve, un numero detto dal DM. Spese di slot e risorse, effetti con durata, condizioni e ripristini avvengono da soli. Usare un privilegio che dura (come Ira) lo accende da solo.

## Trasparenza, senza spiegare l'app

Ogni cosa che Folio fa da solo è visibile e spiegata nel minor numero di parole chiare, per esempio «Concentrazione persa: 0 PF». Folio non spiega come funziona l'app (niente «tocca qui»): spiega la regola e il risultato.

## L'essenziale a colpo d'occhio, il resto a richiesta

Ogni schermata mostra senza tocchi solo ciò che serve più spesso. Toccare un numero apre la sua spiegazione; toccare un incantesimo, un'arma, un oggetto, un mostro, un privilegio o una regola apre il dettaglio completo (prima in breve, poi il testo intero). Una sola ricerca, raggiungibile da ogni schermata, trova tutto.

## Aiuta il principiante, non frena l'esperto

Per un nuovo personaggio una riga di consiglio discreta è accesa (per esempio «Consiglio: Pugnale sul nemico più vicino»); l'esperto la spegne e la scelta resta. Il consiglio non limita: tutte le azioni restano raggiungibili e l'app non decide mai per il giocatore.

## La sessione si scrive da sola

Tutto ciò che i personaggi di una campagna fanno nell'app finisce in ordine in un diario, senza che nessuno prenda appunti. Dal diario Folio costruisce un resoconto deterministico, soprattutto degli scontri, da copiare con un solo «Copia» per scrivere la cronaca; il racconto e i dialoghi li scrivono le persone.

## Bello, coinvolgente, coerente

Folio sembra un client di gioco moderno, curato, rapido e divertente, con un solo sistema visivo e tema scuro. Lo stile si decide nella fase stile, da prototipi animati ispirati ai client di MTG Arena e League of Legends; D&D Beyond vale per le funzioni, non per l'aspetto; Roll20 e Foundry non sono modelli visivi. Ogni schermata copia uno schema già provato. Illustrazioni generate in un solo stile, icone da una libreria professionale.

## Italiano e inglese

Ogni testo visibile esiste in italiano e in inglese, con i termini ufficiali D&D 2024 di ciascuna lingua. I dati salvano identificatori, mai etichette tradotte.

## Contenuti SRD pubblici, pacchetto privato per il gruppo

Il contenuto SRD 5.2.1 è pubblico e incluso. Tutto il resto delle regole e dei testi vive nel pacchetto privato, che resta completo e utilizzabile per i gruppi del proprietario e non raggiunge mai il repository pubblico né persone non autorizzate. Le immagini sono originali, mai copiate. Una persona fuori dai gruppi vede solo il contenuto SRD e i propri contenuti homebrew.

## Nessuna IA dentro l'app

Folio non chiama servizi di intelligenza artificiale nella prossima versione (proprietario, 2026-12-11): nessun costo e nessun dato inviato fuori. Il resoconto della sessione si copia con un tocco per usarlo in un'IA esterna, se il giocatore vuole.

## I personaggi salvati non si perdono mai

I personaggi e le campagne dei giocatori veri restano intatti a ogni aggiornamento. Ogni cambio ai dati salvati passa da copia di sicurezza, prova a secco, sì del proprietario, applicazione ripetibile e verifica.

**Rilascio della ricostruzione** (proprietario, 2026-12-17): ogni tipo di dato delle regole ricostruito va in produzione appena verificato, con i personaggi identici tranne le correzioni elencate; senza perdere di vista la ristrutturazione (niente lavori laterali). La nuova interfaccia arriva quando è completa.

## Per chi, oggi e dopo

Folio ha la qualità di un prodotto pubblico, chiaro anche a chi non conosce D&D, ma fino alla fine della prossima campagna lo usano solo i due gruppi del proprietario; l'apertura ad altri si decide dopo (proprietario, 2026-12-11). Il nome resta «d20 Folio» fino a un eventuale lancio. Un'API pubblica del motore è fuori dalla prossima campagna: il motore resta un modulo pulito che potrebbe diventarlo.

## Guadagnare un giorno, entro i limiti di licenza

Folio costa il meno possibile oggi (piano gratuito dei servizi, nessuna spesa senza il sì del proprietario) e può diventare un prodotto che guadagna. Il modello di guadagno si decide dopo la prossima campagna (proprietario, 2026-12-11). Si può vendere solo ciò che è SRD o originale; il pacchetto privato non sta mai dietro un pagamento né viene distribuito, e la sua consegna protetta si accende prima di qualsiasi apertura, senza cambiare nulla per i gruppi. Un'offerta pubblica contiene solo SRD, contenuti originali e l'homebrew dei singoli utenti.
