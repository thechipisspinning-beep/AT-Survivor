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
