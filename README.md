# AT-Survivor

Roguelike "survivor" con grafica neon: un solo file `index.html`, niente dipendenze né build.

**Come giocare:** apri `index.html` nel browser (doppio clic) e premi **GIOCA**.

| Comando | Azione |
| --- | --- |
| WASD / frecce | muoviti |
| Spazio / Shift | scatto (invulnerabile per un attimo) |
| automatico | mira e fuoco sul nemico più vicino |
| P / Esc | pausa (mostra i moduli installati) |
| M | audio on/off |
| Touch | trascina per muoverti, secondo dito o tasto SCATTO per scattare |

## Il gioco
- Sopravvivi il più a lungo possibile in un'arena con griglia elastica che si deforma a ogni esplosione.
- I nemici lasciano cristalli di esperienza: a ogni livello scegli 1 di 3 moduli (comune, raro, epico).
- 15 moduli: cadenza, danno, proiettili multipli, perforazione, lame orbitali, arco voltaico, colpi esplosivi, critici, scatto con onda d'urto, rigenerazione…
- 6 tipi di nemici (drone, dardo che carica, scissore che si divide, torretta, bruto) e il boss **PRISMA** ogni ~3 minuti, con spirali di proiettili.
- Effetti: bloom, particelle additive, scie, screen shake, slow-motion, numeri del danno.
- Audio sintetizzato in tempo reale (WebAudio): effetti e musica synthwave che cresce di intensità.
- Il record resta salvato nel browser.
