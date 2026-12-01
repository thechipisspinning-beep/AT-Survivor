# PROJECT EDEN — Roadmap per milestone

> Stato: **APPROVATA** il 2026-12-01 (con precisazioni E-13…E-17)
>
> | M | Stato |
> |---|---|
> | M0 | ✅ Chiusa il 2026-12-01: tutti i criteri verificati (CI verde: test, benchmark, build Linux/Windows/Android) |
> | M1 | 🟡 Implementata e testata; criterio “60 fps su PC” **non verificabile in questo ambiente** (nessuna GPU) — in attesa di conferma, vedi `STATO_LAVORI.md` |
> | M2+ | Non iniziate |
> Ogni milestone: requisiti → implementazione → test → documentazione → criteri di accettazione verificati → commit/tag Git.
> Una milestone si chiude solo con **tutti** i criteri verificati; ciò che non è verificabile qui (es. iOS) viene dichiarato.
> L'ordine segue quello obbligatorio del committente; M0 è la preparazione tecnica.

| M | Titolo | Requisiti principali | Criteri di accettazione |
|---|--------|---------------------|-------------------------|
| **M0** | Infrastruttura | Progetto Godot 4.7.2, struttura cartelle, runner di test headless, CI (test + build Linux), banco di benchmark, `strings.csv`, palette/materiali, preset di esportazione PC e Android | Test e build verdi in CI; `tools/benchmark.gd` produce un report; warning di tipo trattati come errori |
| **M1** | Fondamenta e mondo isometrico | Camera ortografica isometrica (pan, zoom, rotazione 90°, touch), griglia a chunk, zona iniziale fatta a mano, terreno low-poly, ciclo giorno/notte, calendario a tick con velocità 0/1/3/10× | Screenshot verificati; test del calendario; 60 fps su PC con la mappa iniziale |
| **M2** | NPC e movimento | `NpcRecord` **completo di campi demografici** (fasi, genoma, famiglia, archivio — anche se vuoti), `NpcStore` SoA, ID stabili, pathfinding a griglia, pool di scene NPC, selezione e scheda NPC base | 100 NPC si muovono senza incastrarsi; test su ID unici e pathfinding |
| **M3** | Bisogni e personalità | Bisogni fisici/psicologici con curve, OCEAN + tratti, salute di base, sonno, temperatura | Test unitari sulle curve; un NPC lasciato senza cibo vede salire la fame in modo prevedibile |
| **M4** | Utility AI | Obiettivi, considerazioni, pesi della personalità, inerzia, rivalutazione su eventi, pannello “Perché?” | Test di scenario: due NPC con personalità opposte fanno scelte diverse nella stessa situazione; nessun cambio d'obiettivo ogni tick |
| **M5** | GOAP | Stato a bit, azioni in Resource, A* limitato, cache, ripianificazione al fallimento, bacheca con prenotazioni | Test: “affamato + magazzino vuoto” → raccoglie, deposita, mangia; nessuna risorsa presa da due NPC |
| **M6** | Raccolta e costruzione | Risorse, inventari, magazzini, cantieri collaborativi, agricoltura di base, produzione, direttive/priorità/professioni base | Una colonia di 10 NPC sopravvive 1 anno senza intervento; test sulle quantità (niente risorse negative o duplicate) |
| **M7** | Memoria | Memorie episodiche, salienza, decadimento, opinioni, influenza sulle decisioni | Test: un NPC che ha subito un incidente in un luogo lo evita per un periodo; limite memorie rispettato |
| **M8** | Relazioni | Grafo sparso, interazioni, compatibilità, amicizie, attrazione, coppie, separazioni, pannello relazioni | Soak 5 anni: coppie formate solo tra adulti compatibili dopo interazioni ripetute; separazioni avvengono per conflitto, non a caso |
| **M9** | Sistema demografico | `DemographyConfig`, fasi di vita, famiglie, pannello demografia con tutti gli indicatori richiesti | Indicatori del pannello verificati contro conteggi indipendenti nei test |
| **M10** | Nascite e crescita | Decisione condivisa di avere figli, gravidanza astratta, prenotazione del posto, bambini con attività per età, educazione, apprendimento per osservazione | Soak 50 anni: `vivi + riserve` **mai** oltre il limite (anche con limite 20) da nessuna via d'ingresso (nascite, arrivi); adozioni senza nuovi abitanti; riserve salvate e ricaricate correttamente; nessun bambino in lavori da adulti; bambini acquisiscono competenze osservando |
| **M11** | Ereditarietà e genealogia | Genoma, ereditarietà probabilistica, `InheritanceConfig` con peso genetico per caratteristica (E-13), albero genealogico navigabile (legami biologici e adottivi) | Test statistici su 10.000 nascite simulate (distribuzioni attese); query nonni/nipoti/fratelli corrette su alberi di prova |
| **M12** | Invecchiamento e morte | Rischio per età, malattie, incidenti, ambiente, lutto, eredità, archivio defunti | Soak 100 anni: aspettativa di vita nei parametri; i morti non agiscono mai; genealogia dei defunti consultabile |
| **M13** | Simulazione multi-livello | L1/L2/L3, bucket, promozione/retrocessione, avanti veloce | Suite `tests/consistency/` in CI: stesso scenario in L1/L2/L3 e misto → grandezze conservative identiche, statistiche entro tolleranza; nessun NPC “teletrasportato” in modo incoerente |
| **M14** | AI linguistica | `LanguageProvider`, generatore offline, validatore JSON, provider esterno opzionale disattivato | Il gioco funziona interamente offline; test del validatore con risposte malformate/malevole: nessuna modifica allo stato |
| **M15** | Mondo procedurale | Chunk procedurali con seme, biomi, fiumi, rovine, meteo e stagioni completi, spedizioni | Stesso seme = stesso mondo; spedizioni simulate in L3 |
| **M16** | UI gestionale | Tutti i pannelli, layout desktop e mobile separati, turni, regole, scorte, statistiche, registro eventi, impostazioni | Screenshot desktop e mobile; navigazione completa da touch e da mouse |
| **M17** | Salvataggi | Salvataggio completo, versioni, migrazioni, backup, anti-duplicati | Round-trip identico; caricamento di salvataggi delle versioni precedenti; test di corruzione → si usa il backup |
| **M18** | Ottimizzazione PC e mobile | Profilazione, MultiMesh, renderer Mobile, regolatore adattivo di `max_full_npcs` (E-15), GDExtension solo per colli di bottiglia misurati (E-17) | Budget del §4 rispettati su PC; build Android funzionante; iOS: preset pronto, verifica dichiarata come non eseguibile qui |
| **M19** | Benchmark fino a 1.000 | Benchmark 10/50/100/250/500/1.000 + soak 100 anni a 1.000 | Report in `docs/BENCHMARK.md`; supporto a 1.000 dichiarato **solo** se i budget sono rispettati |

## Nota sull'ordine
Il sistema demografico è **progettato** ora (vedi `ARCHITETTURA.md` §3 e §6) e i suoi campi esistono dal modello dati di M2; le milestone 9–12 ne implementano il comportamento. I benchmark sono attivi da M0 e misurati a ogni milestone, non solo in M19, per accorgersi presto dei problemi di prestazioni.

## Prima tappa giocabile
Dopo M6: una piccola colonia autonoma che sopravvive, osservabile in isometrico. Dopo M12: una colonia che vive per generazioni.
