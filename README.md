# Ipernova

Roguelike "survivor" con grafica neon. Nessuna installazione: apri `index.html` nel browser e premi **GIOCA**.

| Comando | Azione |
| --- | --- |
| WASD / frecce | muoviti |
| Spazio / Shift | scatto (invulnerabile per un attimo) |
| automatico | tutte le armi mirano e sparano da sole |
| P / Esc | pausa (mostra armi e moduli) |
| M | audio on/off |
| Touch | trascina per muoverti, secondo dito o tasto SCATTO per scattare |

## Armi (fino a 6 insieme, 5–6 livelli ciascuna)
Impulsore · Lancia fotonica (raggio laser) · Sciame di missili a ricerca · Bobina tesla · Onda pulsar · Disco rimbalzante · Lame orbitali · Frammentatore · Drone gregario

## Moduli passivi
Danno, ricarica, proiettili extra, area, velocità, salute, rigenerazione, magnete, critici, corazza, scatto con onda d'urto, colpi esplosivi, arco voltaico, riparazione.

## Nemici
Drone, Sciame, Dardo (carica), Vipera (serpente a segmenti), Scissore (si divide), Detonatore (esplode), Torretta, Spettro (si teletrasporta), Bruto, Custode (scudo frontale che blocca i colpi), Cecchino (mirino laser), Alveare (genera sciami). Ogni tanto compaiono nemici **élite** dorati, più forti e con ricompense migliori.

## Boss (circa ogni 3 minuti, a rotazione)
- **PRISMA**: spirali e anelli di proiettili, evoca droni.
- **IDRA**: serpente gigante; il corpo spara raffiche laterali.
- **NUCLEO**: occhio con raggi laser rotanti e sfere a ricerca.

Ogni boss sconfitto porta in un nuovo **settore** con una palette diversa (viola, abisso, brace, tossina) e la musica cambia tonalità.

## Grafica
Rendering in Canvas 2D con post-processing WebGL: bloom a più livelli, onde d'urto che deformano lo schermo, aberrazione cromatica, curvatura da monitor, linee di scansione e grana. Griglia elastica illuminata dalla nave, stelle in parallasse, nemici che si frantumano in schegge. Se il dispositivo rallenta, la risoluzione interna si abbassa da sola; senza WebGL il gioco usa un bloom semplificato.

## File
- `index.html`: pagina, stile e interfaccia
- `js/util.js` utilità e palette dei settori · `js/audio.js` audio sintetizzato · `js/data.js` nemici, armi e moduli
- `js/post.js` effetti WebGL · `js/game.js` logica di gioco · `js/render.js` disegno della scena · `js/ui.js` interfaccia e ciclo principale
