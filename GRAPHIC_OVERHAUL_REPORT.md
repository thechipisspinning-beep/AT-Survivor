# Andrea in mutande — Graphic Overhaul 2.0: report finale

Data: 4 dicembre 2026. Base: commit `9a815fd` (dopo l'audit tecnico).
Copia di sicurezza intatta: `backup/index_pre_graphic_2_0.html` (SHA-256 `e86e357f…059c`, mai modificata).
Analisi iniziale: `GRAPHIC_AUDIT.md`. Schermate prima/dopo: `docs/gfx/prima_*.jpg` e `docs/gfx/dopo_*.jpg`
(18 schermate per dispositivo: iPhone SE, iPhone 13, Desktop 1280×720).

Lavoro fatto **sul codice esistente**: `index.html` passa da 5146 a 5318 righe (+206 / −34 nel diff).
Nessuna funzione di gioco eliminata, nessun testo esistente cambiato, nessun numero di bilanciamento toccato.

---

## A. Modifiche effettuate (per gruppo)

| Gruppo | Commit | Contenuto |
|---|---|---|
| Backup + audit | `073d3b1` | Copia di sicurezza, `GRAPHIC_AUDIT.md` (16 aree), schermate "prima" |
| G1 Design system | `ef3b8c9` | Token CSS (raggi, ombre, colori di rarità, pericolo, testo, font, tempi di animazione); oggetto `THEME` in JS; qualità **Automatica / Alta / Media / Bassa**; particelle riutilizzate (pool) con tetto per livello |
| G2 Personaggi e nemici | `0a29af0` | Élite con **corona e gemma "!"** (forma, non solo colore) e anello rosso pulsante a terra; comparsa dei nemici con piccolo "pop" e sbuffo di polvere; **onde d'urto** all'entrata del boss e a ogni cambio fase; anelli all'attivazione del potere; vittoria con personaggio che salta e coriandoli |
| G3/G4 Mappe ed effetti | `52f2cab` | Cucina: piastrelle con fughe, sfumature, usura, piastrelle decorate, tappeti a righe (tutto nel blocco di pavimento in cache); decorazione "formaggio" sostituita da una fetta di cipolla (si confondeva con il formaggio raccoglibile); tappi rossi resi metallici (sembravano pericoli); giardino meno buio. **Fusioni** con identità arcobaleno: scia, alone attorno ai meloni orbitanti, alone del formaggio, capelli; anello d'impatto breve per colpi di Fusione, critici ed evoluzioni |
| G5 Interfaccia | `5fb3440` | Level-up compatto su schermi bassi (iPhone SE: tutte le carte e Rilancia/Escludi/Salta visibili senza scorrere); pulsanti con pressione/hover e comparsa a cascata; dissolvenza delle schermate; negozio con lampo e "−N 🧀" all'acquisto e scossa quando mancano i formaggi; in Ondate frecce 👀 ai bordi verso gli ultimi ≤5 nemici; rispetto di "riduci movimento" del sistema |
| Correzione | `5ab10e1` | La qualità automatica scende subito a Bassa se i fotogrammi superano 45 ms in media (prima servivano due passaggi) |
| G6 | (questo commit) | Livello Media reso più leggero (maschera della luce a risoluzione ridotta, scia delle Fusioni con 3 cerchi invece di 6), misure, regressione, report |

## B. File e funzioni modificate

Solo `index.html` (più documenti e schermate).

- **CSS**: blocco `:root` con i token; `.b` (transizioni, pressione); `#ov` (`ovIn`, `btnIn`); `#ov.lvSheet` in `@media (max-height:700px)`; `.bought`, `.denied`, `.fxChip`; `.heroWin`, `.confetti`; `@media (prefers-reduced-motion)`.
- **JS nuovo**: `THEME`, `QUAL.lvl/med/ema`, `PART_CAP`, `PPOOL`, `RINGS`/`ring()`/`drawRings()`, `eliteBadge()`, `easeBack()`, `gfxEnemyTick()`, `confetti()`, `isFus()`, `fusCol()`, `fusTrail()`, `impactRing()`, `fusionAuras()`.
- **JS modificato**: `spawnP` e aggiornamento particelle (pool), `draw()` (calcolo qualità, `LS` della luce, polvere e alone delle luci per livello), `drawEnemy` (comparsa, anello élite, corona, etichetta LC 11 px), `buildChunkKitchen`, `addProps` (tipo 5, tappi), `mapInfo` del giardino, `colorGrade` (solo Alta), `projTrail`, `hit` (chiama `impactRing`, solo grafica), `drawScreenFX` (frecce Ondate), opzioni (4 livelli di qualità).
- **Involucri** (stesso schema già usato nel file): `update`, `useAbility`, `victoryUI`, `drawHair`, `shop`, `levelUp` (tramite `MutationObserver`).

Nessuna modifica a: hitbox, collisioni, `enemyCap()` (Media tiene 140 nemici come Alta), danni, velocità, ricariche, tetti dei proiettili (8 calzini, 16 meloni, 6 per gli altri), salvataggi, ID AdMob, configurazione Capacitor.

## C. Miglioramenti visivi principali

1. Élite riconoscibili a colpo d'occhio anche su mappe chiare (corona + "!" + anello rosso).
2. Boss: entrata e cambi fase si "sentono" nel mondo, non solo nel banner.
3. Nemici che compaiono con un piccolo pop invece di spuntare dal nulla.
4. Cucina non più scacchiera piatta; giardino più leggibile.
5. Niente decorazioni che sembrano raccoglibili o pericoli.
6. Fusioni con identità propria (arcobaleno), distinte dalle evoluzioni.
7. Level-up utilizzabile su iPhone SE senza scorrere.
8. Interfaccia più viva (pressione, comparsa, dissolvenza) e feedback di acquisto.
9. Ondate: si trovano gli ultimi nemici.
10. Vittoria festosa.

## D. Prestazioni (misurate)

**Ambiente:** container Linux, Chromium headless di Playwright con **rendering software** (nessuna GPU), emulazione iPhone 13 (390×844, DPR 3). Gli FPS assoluti sono quindi molto più bassi di un telefono reale: contano i confronti.
**Scenario identico prima/dopo:** Cantina, 140 nemici in movimento (2 élite), calzino/melone/formaggio/drone Lv5, Fusioni attive su calzino e melone, 1,5 s di riscaldamento + 5 s di misura. "Draw" = tempo medio della funzione `draw()`. CPU x4 = rallentamento CDP per simulare un telefono lento.

| CPU | Qualità | Draw PRIMA | Draw DOPO | FPS prima → dopo | Particelle max dopo |
|---|---|---|---|---|---|
| x1 | Alta | 4,92 ms | 4,72 ms | 24 → 24 | 180 |
| x1 | Media | — (non esisteva) | 4,07 ms | — → 25 | 150 |
| x1 | Bassa | 2,49 ms | 2,52 ms | 31 → 31 | 90 |
| x4 | Alta | 19,19 ms | 18,66 ms | 6 → 6 | 180 |
| x4 | Media | — | 15,76 ms | — → 6 | 150 |
| x4 | Bassa | 11,49 ms | 11,74 ms | 7 → 7 | 90 |

Lettura: nonostante gli effetti nuovi, il costo per fotogramma è **invariato** entro il rumore di misura (±0,5 ms circa); le particelle in Bassa sono la metà. Prima della correzione di G6 il livello Media costava quasi quanto Alta (4,6 ms): è stato alleggerito e ora costa circa il 15% in meno di Alta. L'FPS qui è limitato soprattutto dalla composizione software della pagina, quindi cambia poco.
Altre misure: con CPU x4 e 140 nemici la qualità automatica scende a Bassa (`low:true`) in pochi secondi (test `a1`); limitatore rimosso a Lv100: massimo 44 proiettili e 6 coltelli contemporanei.

## E. Test eseguiti (sulla versione finale)

| Suite | PASS | FAIL |
|---|---|---|
| test (20), t1 (18), t2 (9), t3 (12), t4 (18), t5 (8), t6 (17), t7 (10), t8 (8), t12 (29), t13 (24), t14 (23), t15 (11) | 207 | 0 |
| a1 (audit: input, danni, salvataggio, prestazioni) | 13 | 0 |
| **Suite esistenti (14)** | **220** | **0** |
| g1t (qualità e particelle, nuova) | 12 | 0 |
| g5t (interfaccia, nuova) | 7 | 0 |
| **Totale** | **239** | **0** |

Nota onesta sui numeri: nei messaggi precedenti avevo indicato "240 controlli" per le suite esistenti e "259" in totale. Ricontando riga per riga gli output, le 14 suite esistenti danno **220** controlli e il totale è **239**. Non è sparito nessun test: era un errore di somma mio.

Controlli aggiuntivi: `a12` (polyfill per iOS vecchi) 0 errori; `a7` (13 schermate su iPhone SE: niente scorrimento orizzontale, niente pulsanti fuori schermo o troppo piccoli) nessun problema; `a4` (crawler di tutti i pulsanti dei menu) nessun errore; galleria di 54 schermate (3 dispositivi) 0 errori JS.
**Partite lunghe (soak):** Classica 32 min vinta (7048 uccisioni, livello 39), Ondate 15 min (onda 25), Tower Defense 15 min (onda 27): 0 errori.
**Level-up peggior caso su iPhone SE:** 521 px di contenuto su 568 disponibili.

## F. Compatibilità

| Ambiente | Stato |
|---|---|
| Desktop (Chromium) | Verificato con test automatici e schermate |
| iPhone SE / iPhone 13 | Verificato **in emulazione** (dimensioni, DPR, touch di Playwright), non su telefono reale |
| Safari iOS reale | **Non verificato** (nessun dispositivo disponibile); usate solo API Canvas/CSS già presenti nel gioco, polyfill `roundRect` testato |
| Capacitor / AdMob | Non toccati; **non verificati su dispositivo** |
| Offline | Nessuna risorsa esterna aggiunta (tutto disegnato con Canvas 2D e CSS) |

## G. Problemi rimasti

- Gli sprite di personaggi, nemici e boss non sono stati ridisegnati da zero (scelta dichiarata nell'audit: rischio alto, nessun problema concreto).
- Tower Defense: nessun cambio grafico importante, per non rischiare regressioni sui bug TD già corretti.
- Il menu principale ha solo le nuove animazioni, non un nuovo layout.
- Le misure di prestazioni sono in rendering software: i numeri reali su iPhone saranno diversi (di solito molto migliori).

## H. Salvataggi

Formato invariato. L'unica novità è il valore `'med'` nel campo già esistente `SV.opt.q`; i vecchi valori (`'high'`, `'low'`, automatico) restano validi. Il test dei vecchi salvataggi (`t15`) e il test esporta/importa/ricarica (`a1`) passano.

## I. Non verificato

- Funzionamento e FPS su iPhone reale, Safari reale, app Capacitor con AdMob.
- "Sensazione" di gioco a mano (le partite lunghe sono state giocate da un automatismo).
- Leggibilità per persone con daltonismo verificata solo nel design (forme + colore), non con utenti.

## L. Prossimi miglioramenti possibili

1. Prova su iPhone reale e regolazione delle soglie della qualità automatica in base agli FPS reali.
2. Pose dedicate (vittoria/sconfitta) negli sprite dei personaggi.
3. Grafica Tower Defense: anteprima del raggio della torre durante il posizionamento.
4. Menu principale con illustrazione di sfondo più ricca.
