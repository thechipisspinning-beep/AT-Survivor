# PROJECT EDEN — Stato dei lavori

## 2026-12-01 — Sessione 1: analisi e piano tecnico
**Fatto**
- Analisi dei repository: `AT-Survivor` vuoto (solo README) → scelto come sede del progetto; `gioco.gioia` è un altro gioco (*Animal World*) e non viene toccato.
- Ambiente verificato: Godot 4.7.2 stable scaricato da GitHub e funzionante in headless; `xvfb-run` disponibile per screenshot; 4 core, 15 GB RAM.
- Micro-benchmark GDScript (1.000 NPC): bisogni 226 µs (oggetti) / 104 µs (array compatti); Utility AI completa 5,3 ms → serve scaglionamento.
- Documenti: `ARCHITETTURA.md`, `ROADMAP.md`, `DECISIONI.md`, `GDD.md`, questo file.

**Non fatto (di proposito)**: nessun codice di gioco. Si attende l'approvazione del piano.

**Prossimo passo**: dopo l'approvazione, M0 (infrastruttura) e M1 (mondo isometrico).

## 2026-12-01 — Sessione 2: piano approvato, M0 e M1

**Documenti**: piano approvato; aggiunte le precisazioni del committente E-13…E-17 (ereditabilità per caratteristica, coerenza tra livelli con test, `max_full_npcs` configurabile e adattivo, `PopulationLedger` con riserve/adozioni/decessi, niente C++ senza collo di bottiglia misurato) in `DECISIONI.md`, `ARCHITETTURA.md`, `ROADMAP.md`.

### M0 — Infrastruttura ✅ chiusa
| Criterio | Esito |
|---|---|
| Progetto Godot 4.7.2, struttura cartelle, autoload (EventBus, Settings, DevTools) | ✅ |
| Runner di test headless; warning di tipo come errori | ✅ (`untyped_declaration=2`, verificato da test) |
| CI: import, test, benchmark, build Linux, Windows, **Android (APK debug)** | ✅ verde su GitHub Actions (run 46727655618) |
| Banco di benchmark con report Markdown/JSON | ✅ `tools/benchmark.gd`, risultati in `BENCHMARK.md` |
| `strings.csv` (it/en), palette, materiali condivisi | ✅ con test sulle regole (colori solo da palette, chiavi complete, `core/` puro) |
| Basi per la simulazione: `IdAllocator` (ID mai riutilizzati, anche con salvataggi vecchi), `DeterministicRng` (salvabile, flussi indipendenti), impostazioni con `max_full_npcs` 16–256 (PC 80, mobile 40) | ✅ testate |

Non verificato: l'APK Android **non è stato installato su un dispositivo** (solo prodotto e firmato in CI). La build Windows non è stata avviata (solo prodotta). La build Linux è stata avviata qui (Vulkan Forward+, software).

Bug trovati e corretti in M0: cartelle vuote assenti in un clone pulito facevano fallire i test in CI (corretto e verificato su clone pulito).

### M1 — Mondo isometrico 🟡 implementata, un criterio in attesa
| Criterio | Esito |
|---|---|
| Camera ortografica isometrica (35,264°), spostamento WASD/frecce/trascinamento, zoom rotella/±/pizzico, rotazione a scatti di 90° (Q/E, due dita), limiti del mondo | ✅ test unitari e di integrazione; screenshot con le 4 rotazioni. Touch: logica implementata e testata nei calcoli, **non provata su un touchscreen reale** |
| Griglia a chunk 32×32 (celle da 2 m), terreno e altezze, salvabile | ✅ test (incluso round-trip) |
| Zona iniziale fatta a mano (96×96: valle, fiume, laghetto, collina, rovine, vecchi campi, boschi) | ✅ `data/maps/start_zone.json`, test su elementi progettati e su posizionamento valido |
| Terreno low-poly + elementi in MultiMesh | ✅ test sulle mesh (normali piatte, pareti, dimensioni) |
| Ciclo giorno/notte con stagioni (alba/tramonto per stagione) | ✅ test + screenshot giorno/tramonto/notte (`docs/img/`) |
| Calendario a tick (1 tick = 1 min) con velocità 0/1/3/10×, recupero dei tick oltre il limite per frame | ✅ test (esattamente 1.440 tick per giorno reale, indipendente dai frame) |
| Barra del tempo localizzata, pulsanti velocità | ✅ test di integrazione |
| Compatibilità renderer Mobile (Android) | ✅ la scena si avvia e disegna con `--rendering-method mobile`; le ombre degli oggetti non compaiono in Mobile (da rivedere in M18) |
| **60 fps su PC con la mappa iniziale** | ⚠️ **non verificabile qui**: l'ambiente non ha GPU (rendering software ~8 fps). Misure indirette: 72 draw call, ~279k primitive, logica ~0,01 ms/frame (`BENCHMARK.md`). Serve una misura su un PC reale |

Bug trovati e corretti in M1: scritture sulla griglia perse (gli array compatti in un Dictionary sono copie) — trovato dai test; colori per vertice interpretati come lineari (scena sbiadita) — trovato dagli screenshot; normali smussate sui bordi delle scogliere — trovato dai test.

**Test**: 68 superati, 0 falliti.

**Prossimo passo**: confermare il criterio dei 60 fps (o accettare le misure indirette), poi M2 (NPC e movimento). M2 **non** è iniziata.

### Anteprima web per iPhone (E-22)
- Export web (Compatibility, senza thread); motore (39,5 MB) e dati compressi con gzip e decompressi nel browser, per rispettare i limiti di tipo e dimensione della pagina.
- Verificato in locale con Chromium headless (WebGL via SwiftShader) a 844×390 con tocco: caricamento, schermata iniziale, tocco su “Inizia” → mondo, suggerimenti touch. **Non verificato** su Safari/iPhone reale (serve `DecompressionStream`, Safari 16.4+).
- Corretta la sovraesposizione del renderer Compatibility (classe `Lighting`), utile anche ai telefoni Android più vecchi.
- Pubblicata: https://claude.ai/artifact/46T3n5gucPSBDbZsCcE2uv (privata).
