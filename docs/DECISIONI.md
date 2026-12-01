# PROJECT EDEN — Registro decisioni

> Le decisioni marcate **PROPOSTA** attendono l'approvazione del committente.

| ID | Decisione | Motivazione | Stato |
|----|-----------|-------------|-------|
| E-01 | Il progetto vive nel repository `AT-Survivor` (vuoto), separato da *Animal World* (`gioco.gioia`) | Giochi diversi; nessun rischio di toccare un progetto funzionante | PROPOSTA |
| E-02 | Godot 4.7.2 stable, GDScript tipizzato, stessa toolchain e runner di test già collaudati su Animal World | Ambiente verificato in questo container; riuso di infrastruttura propria | PROPOSTA |
| E-03 | Simulazione in `core/` senza nodi; scene come viste | Testabilità headless, LOD, avanti veloce | PROPOSTA |
| E-04 | Ibrido Utility AI (cosa) + GOAP (come) + memoria + grafo sociale | Richiesto; separa priorità e pianificazione | PROPOSTA |
| E-05 | Pathfinding a griglia (`AStarGrid2D`) + flow field, non NavigationServer3D | Scalabilità a centinaia di agenti su mobile | PROPOSTA |
| E-06 | Salvataggi JSON compressi (Zstd), versionati, con migrazioni e 3 backup | Leggibilità + dimensione contenuta | PROPOSTA |
| E-07 | LLM opzionale, disattivato di default, nessun servizio a pagamento senza autorizzazione | Requisito offline e di costo | PROPOSTA |
| E-08 | Tempo: 1 anno = 24 giorni di gioco ≈ 4 h a 1×; fasi 0–3/4–11/12–17/18–59/60+ | Generazioni osservabili in una partita | PROPOSTA |
| E-09 | Relazioni sentimentali tra adulti di qualsiasi sesso; nascite (astratte) solo da coppie in grado di procreare; le altre coppie possono adottare orfani | Credibilità e inclusività; l'adozione dà un ruolo ai bambini orfani | PROPOSTA |
| E-10 | Grafica low-poly generata da script (nessun asset esterno), stile originale | Nessun costo né licenze; prestazioni mobile | PROPOSTA |
| E-11 | Simulazione su thread singolo in v1; GDExtension C++ solo se i benchmark lo dimostrano necessario | Determinismo e semplicità prima dell'ottimizzazione | PROPOSTA |
| E-12 | Niente combattimento tra NPC; i conflitti sono verbali/sociali; i pericoli vengono dall'ambiente | Coerenza con un survival gestionale centrato sulla comunità | PROPOSTA |
