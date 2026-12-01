# PROJECT EDEN — Stato dei lavori

## 2026-12-01 — Sessione 1: analisi e piano tecnico
**Fatto**
- Analisi dei repository: `AT-Survivor` vuoto (solo README) → scelto come sede del progetto; `gioco.gioia` è un altro gioco (*Animal World*) e non viene toccato.
- Ambiente verificato: Godot 4.7.2 stable scaricato da GitHub e funzionante in headless; `xvfb-run` disponibile per screenshot; 4 core, 15 GB RAM.
- Micro-benchmark GDScript (1.000 NPC): bisogni 226 µs (oggetti) / 104 µs (array compatti); Utility AI completa 5,3 ms → serve scaglionamento.
- Documenti: `ARCHITETTURA.md`, `ROADMAP.md`, `DECISIONI.md`, `GDD.md`, questo file.

**Non fatto (di proposito)**: nessun codice di gioco. Si attende l'approvazione del piano.

**Prossimo passo**: dopo l'approvazione, M0 (infrastruttura) e M1 (mondo isometrico).
