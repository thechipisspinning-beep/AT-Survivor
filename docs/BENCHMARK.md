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
