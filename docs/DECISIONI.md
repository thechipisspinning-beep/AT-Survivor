# PROJECT EDEN — Registro decisioni

> Piano tecnico (E-01…E-12) **approvato dal committente il 2026-12-01**, con le precisazioni E-13…E-17.

| ID | Decisione | Motivazione | Stato |
|----|-----------|-------------|-------|
| E-01 | Il progetto vive nel repository `AT-Survivor` (vuoto), separato da *Animal World* (`gioco.gioia`) | Giochi diversi; nessun rischio di toccare un progetto funzionante | APPROVATA |
| E-02 | Godot 4.7.2 stable, GDScript tipizzato, stessa toolchain e runner di test già collaudati su Animal World | Ambiente verificato in questo container; riuso di infrastruttura propria | APPROVATA |
| E-03 | Simulazione in `core/` senza nodi; scene come viste | Testabilità headless, LOD, avanti veloce | APPROVATA |
| E-04 | Ibrido Utility AI (cosa) + GOAP (come) + memoria + grafo sociale | Richiesto; separa priorità e pianificazione | APPROVATA |
| E-05 | Pathfinding a griglia (`AStarGrid2D`) + flow field, non NavigationServer3D | Scalabilità a centinaia di agenti su mobile | APPROVATA |
| E-06 | Salvataggi JSON compressi (Zstd), versionati, con migrazioni e 3 backup | Leggibilità + dimensione contenuta | APPROVATA |
| E-07 | LLM opzionale, disattivato di default, nessun servizio a pagamento senza autorizzazione | Requisito offline e di costo | APPROVATA |
| E-08 | Tempo: 1 anno = 24 giorni di gioco ≈ 4 h a 1×; fasi 0–3/4–11/12–17/18–59/60+ | Generazioni osservabili in una partita | APPROVATA |
| E-09 | Relazioni sentimentali tra adulti di qualsiasi sesso; nascite (astratte) solo da coppie in grado di procreare; le altre coppie possono adottare orfani | Credibilità e inclusività; l'adozione dà un ruolo ai bambini orfani | APPROVATA |
| E-10 | Grafica low-poly generata da script (nessun asset esterno), stile originale | Nessun costo né licenze; prestazioni mobile | APPROVATA |
| E-11 | Simulazione su thread singolo in v1; GDExtension C++ solo se i benchmark lo dimostrano necessario | Determinismo e semplicità prima dell'ottimizzazione | APPROVATA |
| E-12 | Niente combattimento tra NPC; i conflitti sono verbali/sociali; i pericoli vengono dall'ambiente | Coerenza con un survival gestionale centrato sulla comunità | APPROVATA |
| E-13 | Il rapporto genetica/esperienza **non** è un valore universale (il 40/60 era solo indicativo): `InheritanceConfig` definisce un peso genetico configurabile **per ogni caratteristica** (aspetto, fisico, singoli tratti di personalità, potenziale di apprendimento, interessi), eventualmente variabile con la fase di vita | Precisazione del committente; caratteristiche diverse hanno ereditabilità diverse | APPROVATA (committente) |
| E-14 | I tre livelli di simulazione applicano **le stesse regole fondamentali** (implementate una sola volta in `core/`); test automatici di coerenza confrontano lo stesso scenario eseguito in L1, L2, L3 e con transizioni miste | Precisazione del committente | APPROVATA (committente) |
| E-15 | Il numero di NPC con scena completa (default 80) è un'impostazione configurabile, con preset per piattaforma e regolatore adattivo alle prestazioni. Il supporto a 1.000 abitanti resta un obiettivo da dimostrare con i benchmark | Precisazione del committente | APPROVATA (committente) |
| E-16 | Un solo `PopulationLedger` gestisce riserve, nascite, arrivi, adozioni (che non creano abitanti), decessi, genealogie e loro salvataggio; invariante `vivi + riserve ≤ limite` verificato sempre, anche al caricamento | Precisazione del committente | APPROVATA (committente) |
| E-17 | Nessuna riscrittura in C++ (GDExtension) senza un collo di bottiglia identificato con il profiler e misurato con i benchmark | Precisazione del committente | APPROVATA (committente) |
| E-18 | Integrazione continua: GitHub Actions esegue import, test e build **Linux** (PC) a ogni push; la build Android è preparata come preset e verrà aggiunta alla CI quando ci sarà contenuto da esportare (richiede SDK Android) | PC e Android come piattaforme da mantenere compatibili; la web build non è un obiettivo | APPROVATA (team) |
| E-19 | La zona iniziale fatta a mano è descritta in JSON (`data/maps/start_zone.json`) come forme (rettangoli, cerchi, percorsi) + aree di elementi sparsi con seme, invece che in una Resource `.tres` | Leggibile e modificabile senza editor (il team lavora senza editor); validata da `MapLoader` con errori espliciti e test | APPROVATA (team) |
| E-20 | Ombre direzionali a 2 cascate, distanza 160 m | Con 4 cascate la mappa intera disegnava ~446k primitive; con 2 ~279k, senza differenze visibili alla distanza isometrica | APPROVATA (team) |
| E-21 | Terreno e oggetti con normali piatte per triangolo (gruppo di smussatura -1) e colori per vertice in sRGB | Stile low-poly coerente; i colori lineari rendevano la scena sbiadita (bug trovato negli screenshot) | APPROVATA (team) |
| E-22 | Anteprima **web** (renderer Compatibility, senza thread) solo per provare il gioco da browser/iPhone, **non** come piattaforma del progetto. Luci compensate per il renderer Compatibility (`Lighting`: sole ×0,58, ambiente ×0,25). Pubblicata come pagina claude.ai privata, non su GitHub Pages | Il committente prova da iPhone (iOS richiede un Mac per la build nativa). GitHub Pages di questo repository è già destinato a un altro progetto (branch `claude/multiplayer-game-5fikp0`, pubblicazione da `main`), quindi non va occupato | APPROVATA (team) |
