# Istruzioni per Claude Code — PROJECT EDEN

Survival gestionale 3D isometrico, **Godot 4.7.2 / GDScript tipizzato**. Lingua di lavoro: italiano. Documentazione in `docs/`.

## Regole del committente
- Procedere per milestone (`docs/ROADMAP.md`); chiudere una milestone solo a criteri verificati.
- Non dichiarare completato ciò che non è testato; dichiarare sempre cosa è verificato e cosa no.
- Non sostituire sistemi funzionanti senza necessità. Nessun servizio a pagamento senza autorizzazione.
- Decisioni importanti in `docs/DECISIONI.md`; a ogni sessione aggiornare `docs/STATO_LAVORI.md`.
- Supporto a 1.000 NPC dichiarabile solo dopo i benchmark (`docs/BENCHMARK.md`).

## Vincoli tecnici
- Seguire `docs/ARCHITETTURA.md`: simulazione pura in `core/` (testata headless), scene come viste, ID stringa stabili mai riutilizzati, dati in Resource.
- Il gioco deve funzionare interamente offline; l'LLM è opzionale e le sue risposte vanno validate.
- Testi solo tramite `localization/strings.csv`.

## Comandi
- Godot: `godot` (4.7.2). Se manca, scaricarlo da GitHub Releases (vedi `.github/workflows/ci.yml`).
- Import (necessario dopo un clone): `godot --headless --path . --import`
- Test: `godot --headless --path . -s res://tests/run_tests.gd` (`-- --filter=nome` per filtrare)
- Benchmark: `godot --headless --path . -s res://tools/benchmark.gd -- --sizes=10,100,1000`
- Screenshot (Vulkan software: richiede `mesa-vulkan-drivers`): `xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --rendering-driver vulkan -- --lang=it --shot=2:/percorso.png --quit-at=2.5` (opzioni in `autoload/dev_tools.gd`)
- Mondo con opzioni di sviluppo: `-- --scene=res://scenes/world/world.tscn --hour=19.5 --day=3 --speed=0 --cam-zoom=110 --cam-rot=1 --perf=10` (`--perf` stampa FPS, draw call e primitive)
- Mappa input (dopo modifiche a `tools/setup_input_map.gd`): `godot --headless --path . -s res://tools/setup_input_map.gd`
- Build Linux: `mkdir -p build/linux && godot --headless --path . --export-release "Linux" build/linux/project_eden.x86_64`
- Build Android: solo in CI (l'SDK Android non è scaricabile da questo ambiente: `dl.google.com` è bloccato dalla rete).

## Regole verificate dai test (`tests/unit/test_project_rules.gd`)
- Colori solo da `art/palette.gd`; materiali da `Materials`.
- Ogni chiave `tr("...")` esiste in `localization/strings.csv` con tutte le lingue.
- `core/` non dipende dalla scena né dagli autoload.
