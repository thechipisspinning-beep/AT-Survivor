# AT-Survivor — Isola alla deriva

Gioco **multiplayer online nel browser** per 2–4 persone (si può giocare anche da soli).
Una tempesta avanza da ovest: ogni giocatore ha una zattera, raccoglie rottami, la ingrandisce,
costruisce attrezzi e cerca di raggiungere l'isola a est prima che la tempesta lo travolga.
Le zattere si possono **agganciare** (risorse in comune, più spinta) e **sganciare** (per esplorare
in direzioni diverse o passare tra gli scogli).

## Come si gioca
| Azione | Tastiera | Telefono |
|---|---|---|
| Remare | WASD / frecce | trascina il dito a sinistra (joystick) |
| Agganciarsi a una zattera vicina | Spazio | pulsante *Aggancia* |
| Sganciarsi | X | pulsante *Sgancia* |
| Costruire | B (menu) o 1–5 | pulsante *Costruisci* |

- Rottami: 🪵 legno, 🪢 corda, 🐟 cibo, 💧 acqua. Basta passarci sopra.
- Costruzioni: **piattaforma** (3🪵), **vela** (5🪵 2🪢, più velocità), **rete** (2🪵 3🪢, raccoglie da lontano),
  **depuratore** (4🪵 1🪢, acqua ogni 20 s), **lenza** (2🪵 2🪢, cibo ogni 24 s).
- Fame e sete calano: si mangia e beve da soli finché ci sono scorte. A zero, si perde salute.
- Scogli: ogni urto strappa una tavola. Nella tempesta le onde spingono indietro e strappano tavole.
- Se la zattera affonda si nuota: si risale su quella di un amico o si afferra un rottame di legno
  per improvvisarne una nuova.
- Chi tocca l'isola è salvo. La partita finisce quando nessuno è più in mare.

## Multigiocatore
- Chi preme **Crea partita online** ospita: riceve un codice di 5 lettere e un link da condividere.
  Gli altri scrivono il codice (o aprono il link) e premono **Entra**.
- Connessione **peer-to-peer WebRTC** tramite [PeerJS](https://peerjs.com) (libreria inclusa in `vendor/`).
  Per far incontrare i giocatori si usa il servizio pubblico gratuito di PeerJS (0.peerjs.com) e i suoi
  server TURN per le reti più restrittive. Nessun server da pagare o mantenere.
- Chi ospita esegue la simulazione e la invia agli altri 15 volte al secondo: deve tenere il gioco
  aperto e in primo piano fino alla fine della partita.

## Struttura
| Percorso | Contenuto |
|---|---|
| `index.html`, `css/` | Pagina e interfaccia |
| `js/config.js` | Tutte le regole numeriche (velocità, costi, tempesta…) |
| `js/sim.js` | Simulazione pura (nessun DOM né rete), testata |
| `js/net.js` | Rete: PeerJS e trasporto locale per i test |
| `js/render.js` | Disegno su canvas, tutto procedurale |
| `js/input.js` | Tastiera e joystick touch |
| `js/main.js` | Menu, stanza, partita, interfaccia |
| `js/strings.js` | Testi (italiano) |
| `tests/` | Test della simulazione (Node) e prova nel browser (Playwright) |

Nessuna fase di build: sono file statici.

## Sviluppo
```sh
npm test                               # test della simulazione (Node 22)
python3 -m http.server 8080            # poi apri http://localhost:8080
node tests/e2e.mjs http://localhost:8080 [cartella-screenshot]   # prova nel browser (richiede Playwright)
```
Parametri utili nell'URL:
- `?net=local` — multigiocatore tra schede dello stesso browser (senza Internet), usato dai test.
- `?peerhost=127.0.0.1&peerport=9000&peersecure=0` — usa un server PeerJS locale invece di quello pubblico.
  Con `E2E_QUERY='peerhost=…'` la prova nel browser usa il vero WebRTC.

## Pubblicazione
Il workflow `.github/workflows/ci.yml` esegue i test a ogni push e, sul ramo `main`, pubblica il gioco
su GitHub Pages. Va abilitato una volta: *Settings → Pages → Source: GitHub Actions*.

## Stato (2026-12-01)
Verificato:
- 17 test della simulazione (movimento, raccolta, costruzioni, aggancio, scogli, tempesta, nuoto, fame/sete, arrivo, fine).
- Prova nel browser (Chromium) sia con il trasporto locale sia con **WebRTC reale** tramite un server PeerJS locale:
  partita da solo, stanza con due giocatori, movimento dell'ospite, aggancio, raccolta sincronizzata, fine partita,
  nuova partita, uscita di chi ospita, controlli touch su telefono emulato.
- Bilanciamento con giocatori automatici su 6 mondi: chi schiva gli scogli arriva in ~5 min senza vele, ~3 min con le vele;
  la tempesta raggiunge l'isola dopo ~6 min.

Non ancora verificato:
- Partite tra dispositivi reali su reti diverse tramite il servizio pubblico PeerJS (dall'ambiente di sviluppo non è raggiungibile).
- Partite a 4 giocatori su rete reale e prestazioni su telefoni poco potenti.
- Safari / iOS.

Idee per dopo: suoni, squalo che morde le tavole, riconnessione di chi perde la linea, classifica dei tempi.

## Licenze
Codice del gioco: del proprietario del repository. PeerJS: licenza MIT (`vendor/peerjs-LICENSE.txt`).
