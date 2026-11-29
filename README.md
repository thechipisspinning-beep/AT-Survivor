# AT-Survivor

## Le banane di Alice

Gioco HTML in un solo file: `banane-di-alice/index.html` (si apre direttamente nel browser; `index.html` nella radice porta al gioco, utile per GitHub Pages).

Struttura a "run" in stile roguelike:
- tre livelli (piantagione, mercato, spiaggia) da 30 secondi, ognuno con un obiettivo di punti (150, 300, 450): se non lo raggiungi la run finisce;
- punti: ogni cm di banana gialla vale 1, nera 2, d'oro 3, gigante 4, moltiplicati dalla serie;
- dopo ogni livello la bottega offre 3 potenziamenti a caso tra 12 (cesto più largo, scarpe veloci, calamita, lente magica, quadrifoglio, ritmo, cuore di riserva, clessidra, caschetto, suole antiscivolo, fischietto, salvadanaio), pagati con le monete raccolte; le offerte si possono rimescolare;
- sfida finale contro Tommaso Perla: 35 secondi, vince chi raccoglie più banane (in caso di pareggio, 10 secondi di supplementari);
- ostacoli: noci di cocco, bucce, scimmia ladra; bolle con aiuti validi per il livello in corso;
- musica di sottofondo generata con Web Audio, classifica dei primi 5 salvata nel browser.
