# Andrea in mutande — Audit grafico (Graphic Overhaul 2.0)

Data: 4 dicembre 2026 · Versione analizzata: commit `9a815fd` (dopo l'audit tecnico).
Copia di sicurezza intatta (sola lettura): `backup/index_pre_graphic_2_0.html`
(SHA-256 `e86e357f…059c`, identica a `index.html` prima di qualsiasi modifica).

Schermate "prima" (18 schermate per dispositivo, generate con Playwright/Chromium, rendering software):
`docs/gfx/prima_iPhoneSE.jpg`, `docs/gfx/prima_iPhone13.jpg`, `docs/gfx/prima_Desktop.jpg`.

## Quadro generale

Il gioco non è "forme geometriche": negli aggiornamenti precedenti (grafica v6 e v7) è già stato portato a
uno stile cartoon con contorno scuro (`INK`), sprite in cache con luce di bordo, pavimenti a blocchi
in cache (`getChunk`), luci e maschera di buio, color grading, font Lilita One incluso.
Il punto di partenza è quindi buono: il lavoro utile è **rifinitura, coerenza e leggibilità**, non un
rifacimento. Rifare da zero tutti gli sprite sarebbe un rischio alto (centinaia di righe di disegno
procedurale verificate) con poco guadagno.

Elementi già sani dal punto di vista delle prestazioni: nessun `shadowBlur`, nessun `ctx.filter`,
sprite pre-renderizzati (`sprite()`), pavimento pre-renderizzato a blocchi, tetto di 180 particelle e
110 numeri di danno, qualità bassa automatica.

## Analisi per area

| # | Area | Funzioni | Stato attuale | Problemi | Proposta | Priorità |
|---|---|---|---|---|---|---|
| 1 | Rendering generale | `draw()`, `view()`, `getChunk`, `colorGrade`, `drawWorldFX`, `drawScreenFX` | Buono, a strati | Qualità solo **alta/bassa**: sui telefoni medi si salta da "tutto" a "quasi niente" | Tre livelli (Bassa/Media/Alta) + Automatica che scende e risale con isteresi | Alta |
| 2 | Protagonista e personaggi | `drawAT`/`_drawATRaw`, `CHARS` | Buono, espressivo, animazione di respiro/camminata/attacco | Nessuna posa di vittoria; ridisegnato ogni frame con ~20 gradienti (accettabile per 1 personaggio) | Salto/festa nella schermata di vittoria; nessun cambio di sagoma (già distinte per colori/capelli) | Media |
| 3 | Nemici | `enemySprite`, `drawEnemy`, painters `impPainter`…`miniSlimePainter` | Sprite a 2 fotogrammi, schiacciamento, lampo bianco quando colpiti | Comparsa istantanea (spuntano dal nulla); etichetta "LC" piccola (10 px) | Animazione di comparsa (solo grafica, nessun effetto su hitbox); etichetta più leggibile | Media |
| 4 | Élite | `drawEnemy` (ramo `e.el`), `makeElite` | Alone giallo + anello tratteggiato + scritta "ÉLITE" | Poco contrasto nelle mappe chiare (cucina); pericolo comunicato quasi solo con il colore | Corona/simbolo "!" a forma propria sopra la testa, anello più marcato, contorno colorato | Alta |
| 5 | Boss | `drawBossOverlay`, `bossSpecial`, `TELE`/`drawTele`, banner fasi | Barra vita, fasi, zone rosse annunciate | Entrata e cambio fase senza impatto nel mondo (solo banner) | Onde d'urto e polvere a terra all'entrata e a ogni cambio fase | Media |
| 6 | Mappe | `buildChunkCantina/Garden/Kitchen`, `addProps`, `drawTops`, `drawAmbient` | Cantina ricca; Giardino buio; Cucina a scacchi | Cucina: scacchiera piatta e ripetitiva; Giardino: poco leggibile su schermi luminosi | Cucina: piastrelle con fughe, usura, macchie e tappeti (tutto nel blocco in cache, costo per frame zero); Giardino: luce ambiente leggermente più alta | Media |
| 7 | Armi e proiettili | `drawSock`, `drawMelon`, `drawCT`, `drawHair`, `drawKickShoe`, `drawDroneProj`, `drawTrainWeapon`, `projTrail` | Riconoscibili; evoluzioni con colori diversi | Le **Fusioni** non hanno identità visiva propria; impatti tutti simili (solo particelle) | Scia arcobaleno + scintille per le armi fuse; anello d'impatto breve sui colpi forti | Alta |
| 8 | Particelle | `spawnP`, aggiornamento in `update` | Tetto 180 | Array ricreato con `filter` a ogni frame (spazzatura per il garbage collector) | Riutilizzo degli oggetti (pool) e tetto per livello di qualità (90/150/180) | Alta |
| 9 | Menu | `menu()`, `menuView()` | Titolo animato, mappa in sottofondo | Molto spazio vuoto; pulsanti senza animazione di pressione | Pulsanti con pressione/hover e comparsa a cascata | Media |
| 10 | HUD | `#hud`, `drawScreenFX`, `RUN.objs` | Compatto, verificato su iPhone SE; frecce ai bordi per boss, élite e forzieri già presenti | In Ondate nessuna indicazione degli **ultimi nemici** fuori schermo (segnalato nell'audit tecnico) | Frecce ai bordi verso gli ultimi nemici in Ondate | Alta |

> Correzione durante il lavoro: in una prima stesura questa riga diceva che mancavano anche le frecce per boss ed élite. Leggendo `drawScreenFX` è risultato che esistevano già; è stato aggiunto solo il caso delle Ondate.
| 11 | Carte level-up | `levelUp()`, CSS `.card` | Belle, con rarità e sinergie | Su iPhone SE non ci stanno (serve scorrere per Rilancia/Salta) | Versione compatta per schermi bassi: tutte le carte e i pulsanti visibili | Alta |
| 12 | Negozio | `shop()` | Ordinato a schede | Acquisto senza feedback visivo | Lampo e "+1" sul prodotto comprato | Bassa |
| 13 | Vittoria/sconfitta | `victoryUI`, `deathUI`, `runSummaryHTML` | Riepilogo completo | Schermate statiche | Comparsa animata dei blocchi, coriandoli alla vittoria | Bassa |
| 14 | Missioni/statistiche | `missionsUI`, `statsUI` | Liste con barre | Coerenti con il resto | Solo pressione dei pulsanti (comune) | Bassa |
| 15 | Tower Defense | `drawTower`/torri, `showTdBar`, `openTowerMenu` | Torri disegnate, percorso, barra costruzione | Range della torre visibile solo nel menu | Nessun cambio importante (rischio di regressioni nei bug TD già corretti) | Bassa |
| 16 | Transizioni | CSS `#ov` | Alcune animazioni (`cardIn`, `chPop`) | Le schermate compaiono di colpo | Dissolvenza breve dell'overlay (160 ms, non blocca i tocchi) | Media |

## Rischi tecnici

1. **Comandi touch**: le modifiche all'interfaccia non devono toccare i gestori `onpointer*` (corretti nell'audit precedente).
2. **Test esistenti** basati sui testi dei pulsanti: nessun testo esistente va cambiato.
3. **Prestazioni**: tutto ciò che è decorativo va nel blocco in cache o è limitato per qualità.
4. **Bilanciamento**: `enemyCap()` dipende da `QUAL.low`; il livello "Media" deve mantenere 140 nemici come "Alta" per non cambiare il gioco.
5. **Salvataggi**: la nuova opzione `SV.opt.q='med'` è un valore in più dello stesso campo; i vecchi valori restano validi.

## Fuori portata (dichiarato)

- Ridisegnare da zero gli sprite di personaggi, nemici e boss: rischio alto e nessun problema concreto da risolvere.
- Immagini esterne: nessuna, tutto con Canvas 2D e CSS.
- Verifica su iPhone reale: non disponibile in questo ambiente.

## Piano di implementazione (gruppi, test dopo ognuno)

1. **G1** Design system (token CSS + `THEME` JS), qualità a tre livelli, pool particelle.
2. **G2** Élite, comparsa nemici, onde d'urto boss, posa di vittoria.
3. **G3/G4** Pavimento cucina e luce giardino; identità Fusioni, impatti, evoluzioni.
4. **G5** Level-up compatto per iPhone SE, micro-animazioni, transizioni, feedback negozio, frecce fuori schermo.
5. **G6** Tutte le suite, partite lunghe, misure FPS, schermate "dopo", `GRAPHIC_OVERHAUL_REPORT.md`.
