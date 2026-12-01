# PROJECT EDEN — Architettura tecnica (proposta)

> Stato: **APPROVATA** dal committente il 2026-12-01, con le precisazioni E-13…E-17 (`DECISIONI.md`).
> Motore: Godot 4.7.2 stable · GDScript tipizzato · single-player · offline-first

---

## 1. Principi

1. **La simulazione è il gioco, la scena è una vista.** Tutto lo stato della colonia vive in `core/` come dati puri (nessun `Node`). Le scene 3D sono *proiezioni* di una piccola parte degli NPC. Si può simulare un secolo in headless senza aprire una scena.
2. **Un'unica fonte di verità per NPC.** Esiste un solo record per abitante, qualunque sia il livello di dettaglio. I livelli cambiano *quanto spesso e quanto finemente* si aggiorna, mai *quali regole* si applicano.
3. **Determinismo.** RNG con seme per colonia e per NPC: stessa partita + stessi input = stessi risultati. Indispensabile per test, debug e benchmark ripetibili.
4. **Budget prima delle feature.** Ogni sistema dichiara un budget in ms/frame ed è misurato dal banco di prova automatico.
5. **Dati in Resource, ID stringa stabili nei salvataggi, logica pura testata in headless.**
6. **Nessuna funzionalità dichiarata senza test.**

---

## 2. Struttura delle cartelle

```
project.godot
autoload/        # Pochi singleton: EventBus, SimHost (ponte scena↔simulazione), Settings, SaveService
core/            # LOGICA PURA, testata headless, nessuna dipendenza dalla scena
  sim/           # ColonySim, scheduler a tick, bucket LOD, RNG
  npc/           # NpcRecord, NpcStore (SoA), aspetto, competenze, inventario
  needs/         # Bisogni fisici e psicologici, curve di decadimento
  personality/   # Tratti (OCEAN + tratti specifici), sviluppo con l'esperienza
  ai/
    utility/     # Considerazioni, curve di risposta, selezione dell'obiettivo
    goap/        # Stato-mondo a bit, azioni, pianificatore A*, cache dei piani
    actions/     # Definizioni azione (precondizioni, effetti, costo, durata, età minima)
  memory/        # Memorie episodiche, salienza, decadimento, consolidamento in opinioni
  social/        # Grafo relazioni sparso, interazioni, compatibilità, coppie
  demography/    # Fasi di vita, decisione di avere figli, gravidanza, nascita, tetto popolazione
  genetics/      # Genoma semplificato, ereditarietà probabilistica
  genealogy/     # Registro parentele, query (nonni, cugini…), archivio defunti
  health/        # Salute, malattie, incidenti, mortalità (modello di rischio)
  survival/      # Cibo, acqua, temperatura, sonno
  economy/       # Risorse, magazzini, produzione, agricoltura, costruzione
  colony/        # Direttive, priorità, turni, regole, spedizioni, professioni
  world/         # Griglia, chunk, generazione procedurale, meteo, stagioni
  language/      # Interfaccia LLM opzionale, generatore offline, validatore
  save/          # Serializzazione, versioni, migrazioni, backup
data/            # Resource (.tres): azioni, edifici, risorse, malattie, configurazioni
systems/         # Nodi/scene: camera isometrica, vista NPC, pool, edifici, terreno
ui/              # Pannelli; layout separati desktop/ e mobile/ su view-model comuni
tests/           # unit/, integration/, soak/ (simulazioni lunghe), benchmark/
tools/           # benchmark CLI, screenshot, build
docs/
```

---

## 3. Modello dati dell'abitante (progettato insieme alla demografia)

Ogni abitante è un `NpcRecord` con **ID stringa stabile** (`npc_000123`, mai riutilizzato) e un indice intero interno usato solo a runtime.

| Gruppo | Contenuto | Note |
|--------|-----------|------|
| Identità | id, nome, cognome/linea familiare, sesso biologico, data di nascita (tick), luogo di nascita | Immutabili |
| Stato di vita | `LifeStage` (INFANZIA, FANCIULLEZZA, ADOLESCENZA, ADULTO, ANZIANO), vivo/morto, causa e data di morte | Fasi calcolate dall'età e da `DemographyConfig` |
| Genoma | alleli per occhi/capelli/pelle, valori poligenici (statura, corporatura), predisposizioni caratteriali, potenziale di apprendimento | Immutabile dopo la nascita |
| Aspetto | derivato dal genoma + età (capelli grigi, statura che cresce) | Calcolato, non salvato due volte |
| Personalità | 5 assi OCEAN (0–1) + tratti (coraggioso, pigro, generoso…) | **Predisposizione genetica + esperienze** con peso genetico **per caratteristica** (§6.5); cambia lentamente nell'infanzia/adolescenza, quasi stabile da adulti |
| Bisogni | fame, sete, energia/sonno, calore, salute, socialità, sicurezza, svago, scopo | Hot data in array compatti |
| Competenze | livello + esperienza per ~12 abilità (raccolta, agricoltura, costruzione, cucina, medicina, caccia/pesca, artigianato, insegnamento…) | Velocità di apprendimento = potenziale genetico × età × insegnante |
| Professione | assegnata dal giocatore o scelta autonomamente; preferenze e interessi | Bambini: nessuna professione |
| Obiettivi personali | 1–3 obiettivi a lungo termine (diventare guaritore, costruire casa, avere famiglia…) | Influenzano l'Utility AI |
| Relazioni | riferimenti agli archi del grafo sociale | Vedi §6 |
| Famiglia | genitori (2 ID), partner attuale, ex-partner, figli, `family_id` | Mai cancellati, anche dopo la morte |
| Memoria | memorie episodiche + opinioni consolidate | Vedi §5 |
| Inventario | piccolo inventario personale (slot) | |
| Posizione | cella del mondo, attività corrente, livello LOD | |

**Archivio dei defunti.** Alla morte il record passa in `NpcArchive`: si conservano identità, genoma, parentele, causa di morte, biografia sintetica (memorie più salienti) e statistiche. Le memorie minori vengono scartate per contenere le dimensioni. L'albero genealogico resta navigabile per sempre.

### Layout in memoria
- **Hot data (SoA, `PackedFloat32Array`/`PackedInt32Array`)**: bisogni, posizione, LOD, attività corrente. Aggiornati ogni tick in blocco.
- **Cold data (oggetti `RefCounted`)**: memorie, relazioni, genoma, biografia. Toccati raramente.
- Misura preliminare (container di sviluppo, 4 core): aggiornare 3 bisogni per 1.000 NPC costa **226 µs** con oggetti e **104 µs** con array compatti. Una valutazione Utility completa (12 azioni × 4 considerazioni) per **tutti** i 1.000 NPC costa **5,3 ms**: troppo per un frame → serve lo scaglionamento del §4.

---

## 4. Simulazione a tick e livelli di dettaglio (LOD comportamentale)

**Tempo.** Il tempo simulato avanza a tick fissi (1 tick = 1 minuto di gioco), indipendenti dal frame rate. Velocità 0×, 1×, 3×, 10× (+ “avanti veloce” headless per i test). Calendario: anni → 4 stagioni → giorni (durate configurabili, §10).

| Livello | Chi | Frequenza | Cosa si simula |
|---------|-----|-----------|----------------|
| **L1 Completa** | NPC entro il raggio della camera (max configurabile, default 80) | ogni tick + movimento ogni frame | Pathfinding reale, animazioni, Utility+GOAP passo per passo, interazioni faccia a faccia, percezione |
| **L2 Leggera** | NPC fuori vista ma “attivi” nella colonia | ogni 10–30 tick, distribuiti in bucket | Bisogni aggregati, attività astratte con durata (es. “raccoglie legna al bosco nord per 90 min” → produce N legna), relazioni con chi svolge la stessa attività, memorie importanti |
| **L3 Astratta** | NPC in spedizione, zone non caricate, avanti veloce | 1 volta al giorno di gioco | Invecchiamento, consumi, produzione statistica, crescita, nascite/morti, evoluzione relazioni, eventi familiari |

**Coerenza tra livelli** (il punto più delicato):
- Le **stesse funzioni di regola** (`needs.decay(dt)`, `skill.learn(dt)`, `social.interact(a,b,kind)`) sono chiamate da tutti i livelli: L2/L3 passano un `dt` più grande e un risultato aggregato. Test automatici verificano che 1 giorno simulato a L1, L2 e L3 produca valori statisticamente equivalenti (tolleranza dichiarata).
- **Invarianti comuni** (E-14): tutti i livelli rispettano le stesse regole fondamentali — conservazione delle risorse (nulla si crea o distrugge fuori dalle azioni), bisogni nei limiti [0,1], età e fasi di vita derivate solo dal tempo, morti che non agiscono, tetto di popolazione, ID unici. Le regole sono implementate **una volta sola** in `core/` e i livelli ne cambiano solo la granularità.
- **Test di coerenza automatici** (`tests/consistency/`): lo stesso scenario con lo stesso seme viene eseguito interamente in L1, interamente in L2, interamente in L3 e con passaggi casuali tra livelli; si confrontano risorse prodotte/consumate, bisogni medi, competenze, relazioni, nascite e morti. Le grandezze conservative devono coincidere esattamente; quelle statistiche entro tolleranze dichiarate nel test. I test girano in CI a ogni push.
- **Promozione L2→L1**: l'NPC viene materializzato nel punto coerente con l'attività corrente (sul luogo di lavoro, a metà percorso) e riprende il piano GOAP dall'azione in corso.
- **Retrocessione L1→L2**: il piano in corso diventa un'attività astratta con tempo residuo stimato.
- Lo scheduler distribuisce gli NPC L2 in **bucket** (es. 30): a ogni tick si aggiorna un solo bucket → carico costante, nessun picco.

**Budget per frame (obiettivi da verificare con i benchmark)**: simulazione ≤ 4 ms su PC medio e ≤ 6 ms su telefono di fascia media a 1.000 abitanti, 1× velocità. Le decisioni AI hanno un budget a tempo (*time slicing*): se scade, le restanti passano al frame successivo.

**Rappresentazione grafica**:
- Pool di scene NPC complete riciclate: **mai 1.000 scene attive**. La dimensione del pool **non è fissa** (E-15): `max_full_npcs` è un'impostazione (default 80, limiti 16–256) con preset per piattaforma (PC/Android) e un **regolatore adattivo** che la riduce quando il tempo di frame supera il budget per più secondi e la riaumenta gradualmente quando c'è margine (con isteresi, per evitare oscillazioni). Gli NPC esclusi restano simulati in L2 e disegnati con MultiMesh.
- NPC visibili ma lontani o in folla: `MultiMeshInstance3D` (impostori low-poly, un draw call).
- NPC non visibili: nessuna rappresentazione.

---

## 5. Intelligenza degli NPC (priorità assoluta)

Architettura a strati, tutta locale e offline:

```
Percezione/Eventi ─► Memoria ─► Utility AI (COSA voglio) ─► GOAP (COME lo ottengo) ─► Esecuzione azioni
        ▲                                │                                                   │
        └──────────── effetti nel mondo, nuove memorie, cambi relazioni ◄────────────────────┘
```

### 5.1 Utility AI — scelta dell'obiettivo
- Obiettivi candidati: Mangiare, Bere, Dormire, Scaldarsi, Lavorare (professione/direttiva), Socializzare, Aiutare qualcuno, Curare un malato, Educare un figlio, Giocare/Imparare (bambini), Corteggiare, Riposare, Perseguire obiettivo personale, Fuggire da pericolo.
- Punteggio = prodotto di **considerazioni** con curve di risposta (urgenza del bisogno, direttive del giocatore, distanza, ora/turno, stagione) **× pesi della personalità × modificatori della memoria** (es. “ho avuto paura del bosco” riduce il desiderio di andarci; “Marta mi ha aiutato” aumenta il desiderio di aiutarla).
- Inerzia: un obiettivo in corso riceve un bonus per evitare cambi continui; un cambio avviene se il nuovo punteggio supera la soglia (cambio d'obiettivo quando necessario, non a ogni tick).
- Rivalutazione: periodica scaglionata + immediata su eventi rilevanti (fame critica, pericolo, richiesta d'aiuto).
- **Spiegabilità**: ogni decisione registra le 3 considerazioni principali → la scheda NPC mostra “Perché sta facendo questo?”.

### 5.2 GOAP — pianificazione
- Stato del mondo dal punto di vista dell'NPC come **bitset** (ha_cibo, cibo_in_magazzino, ha_attrezzo, è_al_magazzino, …) + pochi valori numerici.
- Azioni definite come Resource (`data/actions/*.tres`): precondizioni, effetti, costo (modulato da personalità e competenze), durata, età minima, luogo.
- Pianificatore A* con limite di profondità (≤ 6 azioni) e di nodi; **cache dei piani** per (obiettivo, firma dello stato) condivisa tra NPC.
- Ripianificazione quando un'azione fallisce (risorsa sparita, percorso bloccato) → gli NPC “risolvono problemi” (es. il magazzino è vuoto → vado a raccogliere → poi mangio).
- **Collaborazione**: azioni multi-agente tramite una bacheca condivisa (*blackboard* della colonia) con prenotazioni (cantiere che chiede 3 costruttori, trasporto di carichi pesanti, cura di un malato). Le prenotazioni evitano che 10 NPC vadano a prendere lo stesso tronco.

### 5.3 Direttive del giocatore
Il giocatore non comanda gli individui: imposta priorità per professione, turni, regole (razionamento, coprifuoco, chi può uscire), zone e spedizioni. Le direttive entrano nell'Utility AI come considerazioni pesate; la personalità determina quanto un NPC le rispetta (coscienziosità alta = disciplinato).

### 5.4 Memoria
- Memoria episodica: `{id, tipo, tick, luogo, soggetti, valenza emotiva, salienza}`.
- Salienza decade nel tempo; eventi forti (nascita di un figlio, morte di un amico, incidente) decadono lentamente.
- **Consolidamento**: memorie ripetute diventano *opinioni* (“Luca è affidabile”, “il fiume è pericoloso”) che influenzano decisioni e relazioni.
- Limite per NPC (es. 48 episodi attivi + opinioni) per contenere memoria e salvataggi.
- Bambini: la memoria si sviluppa con l'età (capacità e durata crescenti); le esperienze dell'infanzia modificano i tratti di personalità.

### 5.5 Sistema sociale
- **Grafo sparso**: archi solo tra chi si conosce (limite ~60 per NPC → ≤ 60.000 archi a 1.000 abitanti).
- Valori per arco: familiarità, simpatia, fiducia, attrazione, romanticismo, conflitto + tipo (parente, amico, partner, ex).
- Interazioni: conversazione, aiuto, dono, lavoro insieme, insegnamento, litigio verbale (niente combattimento), corteggiamento.
- **Compatibilità** calcolata da personalità, interessi, valori, storia comune (memorie).
- Coppie: nascono solo da attrazione e romanticismo cresciuti nel tempo con entrambi consenzienti (decisione di ciascuno); si mantengono con interazioni positive; si rompono se conflitto e insoddisfazione persistono. **Nessun accoppiamento casuale per aumentare la popolazione.**

### 5.6 AI linguistica opzionale (LLM)
- Interfaccia `LanguageProvider` con due implementazioni: **`OfflineProvider`** (default, frasi a modelli/grammatiche alimentate dalla memoria e dalla personalità) e un provider esterno opzionale, **disattivato** finché il committente non autorizza un servizio (nessun servizio a pagamento senza autorizzazione).
- Usata **solo** per: dialoghi su richiesta del giocatore, diari/biografie, e rare decisioni “narrative” (es. come risolvere un litigio). Mai per le azioni quotidiane.
- Le risposte devono essere JSON conforme a uno schema; il **validatore** accetta solo intenti di una lista chiusa, con ID esistenti e valori nei limiti; ciò che è accettato passa dallo stesso sistema di azioni degli NPC. Tutto il resto viene scartato e si usa l'offline. Chiamate asincrone, con limite di frequenza e cache.

---

## 6. Demografia, nascite, crescita, ereditarietà, genealogia, morte

Progettata fin da subito nel modello dati (§3): fasi di vita, genoma, famiglia e archivio esistono dalla Milestone 2, anche se popolati solo più avanti.

### 6.1 Configurazione (`DemographyConfig`, Resource)
- `max_population` (default **1.000**, configurabile), durata di ogni fase in anni di gioco, gestazione, intervallo minimo tra nascite, età fertili, parametri del rischio di morte.

### 6.2 Decisione di avere figli
Valutata periodicamente da **ciascun partner** di una coppia stabile; si procede solo se entrambi lo desiderano. Fattori: qualità e durata della relazione, compatibilità, desiderio individuale (personalità, obiettivi, età, figli già avuti), stabilità della colonia (cibo procapite, alloggio disponibile, eventi recenti), condizioni familiari (figli piccoli, salute), **tetto di popolazione**.
Rappresentazione astratta: “aspettano un bambino” → gestazione → nascita (evento nel registro).

### 6.3 Tetto di popolazione e riserve (invariante forte, E-16)
Invariante verificato a ogni modifica e in ogni salvataggio: **`vivi + riserve_attive ≤ max_population`**, sempre.
- Un unico servizio, `PopulationLedger`, è l'**unico punto** che può aggiungere o togliere abitanti. Ogni ingresso passa da una **riserva** con ID stabile (`res_000042`), tipo e stato:
  - *Gravidanza*: riserva creata al concepimento (solo se c'è posto), convertita in abitante alla nascita, rilasciata in caso di gravidanza interrotta (evento astratto, salute).
  - *Nuovi arrivati* (sopravvissuti trovati in spedizione, eventi): riserva creata prima di accettarli; se non c'è posto, l'evento viene rifiutato.
  - *Adozione*: **non** crea abitanti e non consuma riserve: cambia solo i tutori legali di un NPC già vivo; la genealogia biologica resta intatta e i legami adottivi sono registrati a parte (genitori biologici vs adottivi).
- *Decesso*: libera un posto, sposta il record nell'archivio, aggiorna famiglie (vedovanza, orfani → candidati all'adozione) senza mai cancellare parentele.
- Abbassare il limite in partita non uccide nessuno e non annulla gravidanze in corso: blocca solo nuove riserve finché `vivi + riserve` non scende sotto il nuovo limite.
- **Salvataggi**: si salvano riserve, contatori degli ID e registro; al caricamento l'invariante e la coerenza (ogni riserva di gravidanza ha una madre viva, nessun ID duplicato, nessun genitore nato dopo il figlio) vengono verificati prima di avviare la simulazione.
- **Test**: soak di 100 anni con limiti bassi (es. 20) e alti; test di stress con decessi/nascite/adozioni/arrivi nello stesso tick; round-trip di salvataggio con riserve aperte; test che tentano di superare il limite da ogni via d'ingresso.

### 6.4 Bambini e crescita
- Fasi: Infanzia (accuditi, nessuna azione produttiva), Fanciullezza (gioco, osservazione, scuola, piccoli compiti sicuri), Adolescenza (apprendistato, compiti leggeri), Adulto, Anziano (lavoro ridotto, insegnamento, saggezza).
- Le azioni hanno `min_stage`: i bambini **non possono** essere assegnati come lavoratori.
- **Apprendimento per osservazione**: un bambino vicino a un adulto che lavora guadagna esperienza (maggiore se genitore o insegnante); edificio scuola + professione insegnante.
- Interessi personali emergono dalle attività che gli danno soddisfazione.

### 6.5 Ereditarietà
- Tratti discreti (occhi, capelli): due alleli per locus, uno da ciascun genitore, dominanza semplificata + piccola probabilità di mutazione.
- Tratti continui (statura, corporatura, predisposizioni caratteriali, potenziale di apprendimento): media dei genitori + rumore gaussiano + regressione verso la media della popolazione.
- **Peso genetico differenziato e configurabile** (E-13): non esiste un rapporto unico. `InheritanceConfig` (Resource) definisce **per ogni caratteristica** un `heritability` (quota dalla predisposizione genetica) e la plasticità rispetto all'esperienza, eventualmente variabile con la fase di vita. Valori iniziali indicativi, da tarare con i test: aspetto fisico (occhi, capelli) 1,0 (nessun effetto dell'esperienza); statura/corporatura ~0,8 (+ nutrizione nell'infanzia); singoli assi di personalità 0,3–0,5 (es. estroversione più ereditabile della gradevolezza); potenziale di apprendimento ~0,5; interessi ~0,2. Il valore effettivo = `h · predisposizione + (1−h) · componente appresa`, dove la componente appresa nasce dalle esperienze (memorie, educazione, ambiente familiare). Competenze **mai** ereditate: si eredita solo il potenziale. I valori 40/60 citati in fase di proposta erano solo un ordine di grandezza per la personalità.

### 6.6 Genealogia
- Registro permanente `id → {padre, madre, partners[], figli[]}` per vivi e morti.
- Query: genitori, figli, fratelli/fratellastri, partner, nonni, nipoti (figli dei figli e figli dei fratelli), antenati fino a N generazioni, discendenti; con cache invalidata alle nascite.
- Il pannello mostra un albero navigabile; i defunti appaiono con date e causa di morte.

### 6.7 Invecchiamento e morte
- Rischio di morte giornaliero = componente per età (curva di Gompertz) + malattie + incidenti sul lavoro (legati a competenza e rischio dell'attività) + pericoli ambientali (freddo, fame, sete, alluvioni).
- Morte permanente; evento nel registro; lutto nelle memorie di parenti e amici; eredità dell'inventario; partner diventa vedovo/a.

---

## 7. Mondo

- **Isometria**: `Camera3D` ortografica con angolo isometrico, rotazione a scatti di 90°, zoom; controlli mouse/tastiera e touch.
- **Griglia logica** a celle (2 m) divisa in chunk 32×32. Ogni cella: terreno, risorsa, edificio, percorribilità, fertilità.
- **Mondo ibrido**: zona iniziale costruita a mano (Resource di mappa) circondata da territori procedurali (`FastNoiseLite` con seme: biomi, foreste, fiumi, rovine). Generazione deterministica per chunk.
- **Pathfinding**: `AStarGrid2D` per chunk + percorsi gerarchici tra chunk, **flow field** condivisi verso destinazioni frequenti (magazzino, mensa, case), cache dei percorsi. Il `NavigationServer3D` non è adatto a 1.000 agenti su mobile; si usa solo per i dettagli di L1 se serve.
- **Meteo e stagioni**: temperatura, pioggia, neve; influiscono su agricoltura, salute, bisogni.

## 8. Salvataggi
- Formato: dizionari serializzati in JSON, **compressi** (`FileAccess.open_compressed`, Zstd) — leggibili per debug, compatti per 1.000 vivi + migliaia di defunti.
- **Versione dello schema** in testa; catena di **migrazioni** `v1→v2→…` testate con file di esempio di ogni versione.
- Scrittura atomica (file temporaneo + rinomina), **backup a rotazione** (ultimi 3) + autosalvataggio.
- **Anti-duplicati**: al caricamento si ricostruiscono gli indici e si verifica l'unicità di ID di NPC, famiglie, eventi, edifici; un ID duplicato è un errore bloccante con messaggio chiaro, non viene “aggiustato” in silenzio. Contatori di ID salvati, mai riutilizzati.
- Test: salva → carica → salva produce file identici (round-trip).

## 9. Interfaccia
- View-model comuni (dati) + layout separati **desktop** (pannelli affiancati, tooltip, scorciatoie) e **mobile** (schede a tutto schermo, bersagli touch grandi, gesti).
- Pannelli: Panoramica colonia, Scheda NPC (con “perché”), Relazioni, Famiglie e genealogia, Demografia (popolazione, adulti/bambini/anziani, nascite, decessi, tasso di crescita, famiglie, età media, capacità abitativa, popolazione massima, grafici storici), Risorse, Costruzioni, Professioni, Registro eventi, Impostazioni.
- Tutti i testi in `localization/strings.csv` (it, en).

## 10. Configurazione del tempo (proposta, modificabile)
- 1 giorno di gioco = 10 minuti reali a 1× · 1 stagione = 6 giorni · 1 anno = 24 giorni ≈ 4 ore a 1× (≈ 25 min a 10×).
- Fasi: Infanzia 0–3, Fanciullezza 4–11, Adolescenza 12–17, Adulto 18–59, Anziano 60+; speranza di vita media ≈ 70 anni.
- Una generazione (~25 anni) ≈ 10 ore a 10×: le generazioni sono osservabili in una partita lunga. Tutti i valori in `DemographyConfig` e `CalendarConfig`.

## 11. Test e verifica
- **Unit** (core puro): bisogni, curve, pianificatore GOAP, ereditarietà (distribuzioni statistiche), genealogia, migrazioni.
- **Integrazione**: giornata completa di una colonia di 10 NPC; promozione/retrocessione LOD.
- **Soak**: 100+ anni simulati in headless con seme fisso; invarianti: tetto mai superato, nessun ID duplicato, genealogia coerente (nessuno è antenato di sé stesso), nessun NPC morto che agisce, risorse mai negative.
- **Coerenza tra livelli** (`tests/consistency/`): vedi §4.
- **Benchmark** (`tools/benchmark.gd`): 10, 50, 100, 250, 500, 1.000 abitanti; misura ms/tick per sistema, memoria, dimensione e tempo di salvataggio; risultati in `docs/BENCHMARK.md`. Il supporto a 1.000 NPC è un **obiettivo da dimostrare**: si dichiara solo dopo aver rispettato i budget sui dispositivi di riferimento (E-15).
- **CI** GitHub Actions: test + build a ogni push.

## 12. Difficoltà tecniche individuate

| # | Difficoltà | Mitigazione |
|---|------------|-------------|
| R1 | GDScript è ~10–50× più lento del C++: la valutazione AI completa di 1.000 NPC costa 5,3 ms (misurato) | Scaglionamento, time slicing, cache dei piani, SoA. Piano B (E-17): porting in GDExtension C++ **solo** di un collo di bottiglia identificato con il profiler e misurato con i benchmark, dopo aver esaurito le ottimizzazioni in GDScript, con decisione registrata e confronto prima/dopo |
| R2 | Coerenza tra i tre livelli di simulazione | Stesse funzioni di regola con `dt`; test di equivalenza statistica |
| R3 | Pathfinding di centinaia di agenti su mobile | Griglia + flow field + percorsi gerarchici; solo L1 fa pathfinding reale |
| R4 | Equilibrio demografico (estinzione o esplosione) | Decisione di nascita sensibile alle risorse; simulazioni soak con grafici; parametri in Resource |
| R5 | Crescita illimitata di memorie/relazioni/defunti nei salvataggi | Limiti per NPC, consolidamento, archivio compatto, compressione; benchmark sulla dimensione dei salvataggi dopo 100 anni |
| R6 | “Intelligenza” percepita: NPC che sembrano casuali | Inerzia, obiettivi personali, memorie che cambiano il comportamento, pannello “perché”, test di scenario (es. “con il magazzino vuoto, l'NPC affamato va a raccogliere”) |
| R7 | iOS: l'esportazione richiede macOS + Xcode, non disponibili in questo ambiente | Preset di esportazione preparato; build e test iOS a carico di chi ha un Mac. Android esportabile se si installa l'SDK nell'ambiente |
| R8 | LLM: costi, latenza, risposte non valide | Opzionale e disattivato di default, validatore a lista chiusa, fallback offline |
| R9 | Prestazioni grafiche su mobile | Renderer Mobile, MultiMesh, pool limitato, stile low-poly, LOD grafico |
| R10 | Determinismo con multithreading | Simulazione su thread singolo in v1; parallelismo (`WorkerThreadPool`) solo per lavori indipendenti e solo se i benchmark lo richiedono |
