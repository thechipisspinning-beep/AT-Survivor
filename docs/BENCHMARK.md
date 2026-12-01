# PROJECT EDEN — Benchmark

> Il supporto a N abitanti si dichiara **solo** con scenari di simulazione reali (non di calibrazione) che rispettano i budget di `ARCHITETTURA.md` §4 sui dispositivi di riferimento (E-15). **Ad oggi nessun supporto è dichiarato.**

Comando: `godot --headless --path . -s res://tools/benchmark.gd -- [--sizes=10,50,100,250,500,1000] [--steps=100] [--filter=...]` → `build/benchmark/report.md` e `report.json`. La CI esegue il benchmark a ogni push e ne allega il report.

## Storico

### M0 — 2026-12-01 · solo calibrazione dell'infrastruttura
Ambiente: container di sviluppo, Intel Xeon 2,10 GHz (4 thread), Godot 4.7.2 headless, build di debug.

| Scenario | 10 | 50 | 100 | 250 | 500 | 1.000 |
|---|---:|---:|---:|---:|---:|---:|
| `calibrazione_bisogni_soa` (9 bisogni, array compatti) — media ms/tick | 0,004 | 0,019 | 0,043 | 0,090 | 0,189 | 0,376 |
| `calibrazione_utility_completa` (12 obiettivi × 4 considerazioni, tutti gli NPC ogni tick) — media ms/tick | 0,042 | 0,207 | 0,440 | 1,196 | 2,443 | 3,961 |

**Lettura**: l'aggiornamento dei bisogni a 1.000 abitanti costa ~0,4 ms per tick; la valutazione Utility "ingenua" di tutti gli abitanti a ogni tick costa ~4 ms, cioè l'intero budget di simulazione su PC. Conferma la scelta di scaglionare le decisioni (ARCHITETTURA §4). Questi numeri **non** misurano il gioco: servono come riferimento per i benchmark reali da M2 in poi.

### M1 — 2026-12-01 · rendering della zona iniziale (non è un benchmark di NPC)
Mappa 96×96 celle (9 chunk), 860 elementi (alberi, rocce, rovine), vista dell'intera mappa (zoom massimo).

| Misura | Valore |
|---|---|
| Triangoli in scena | terreno 20.612 + elementi 85.426 |
| Draw call (Forward+ / Mobile) | 72 / 44 |
| Primitive disegnate per frame, ombre incluse (Forward+) | 279.040 (446.404 prima di E-20) |
| Costo CPU degli script del mondo (`world._process`, headless) | ~0,01 ms per frame |
| FPS con rendering **software** llvmpipe (nessuna GPU, 4 thread CPU) | 7,5 (Forward+), 8,6 (Mobile) |

**Lettura**: il costo CPU della logica è trascurabile; il frame è dominato dal rasterizzatore software della CPU, che **non** rappresenta una GPU reale. I valori di draw call e primitive sono bassi per una GPU desktop, ma i **60 fps su PC non sono stati misurati** su hardware reale. Comando per misurarli: `godot --path . -- --scene=res://scenes/world/world.tscn --cam-zoom=110 --perf=10` (oppure l'eseguibile Linux/Windows prodotto dalla CI con gli stessi argomenti dopo `--`).
