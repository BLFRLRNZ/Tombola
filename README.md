# Tombola di Natale

La tombola napoletana da giocare in famiglia, ognuno dal proprio telefono.

Un telefono tiene il tabellone: estrae i 90 numeri dal panariello, li chiama a voce con la smorfia
e trova da solo chi fa ambo, terno, quaterna, cinquina e tombola. Gli altri aprono il link (o
inquadrano il codice QR), scrivono il nome e scelgono le cartelle dal mazzo. Chi preferisce la carta
stampa il mazzo e sceglie dal tavolo.

## Cartelle, prezzo e montepremi

- Il mazzo parte da 24 cartelle, tutte diverse. Quando ne restano meno di sei libere se ne aggiungono altre sei.
- Una cartella presa non si può riprendere. Se due la toccano insieme, va a chi arriva prima al tabellone.
- Chi tiene il tabellone mette il prezzo. Il montepremi cresce a ogni cartella scelta e si divide da solo:
  ambo 10%, terno 15%, quaterna 20%, cinquina 25%, tombola 30%, arrotondati alle monete da 10 o 5 centesimi.
  Quello che avanza va alla tombola. Le quote stanno in cima a `motore.js`.

## File

| File | Cosa fa |
| --- | --- |
| `index.html` | schermate e stile |
| `motore.js` | le regole: cartelle in serie da sei, estrazione, premi, montepremi |
| `gioco.js` | quello che succede sullo schermo: animazioni, voce, cartelle, vincite |
| `incontro.js` | il collegamento tra i telefoni (Supabase Realtime) |
| `smorfia.js` | nomi, significati e figure dei 90 numeri |
| `disegni.js` | panariello, mandarini, fagioli, icone |
| `stampa.js` | le cartelle in PDF, sei per foglio A4 |
| `voce/` | le chiamate registrate, due voci |
| `sw.js`, `manifest.webmanifest` | per installarla e giocare senza rete |

## Come si parlano i telefoni

Le cartelle non viaggiano in rete: ogni telefono le ricostruisce dal codice della partita.
Il telefono col tabellone manda a tutti lo stato intero della partita dopo ogni numero e ogni scelta, sul
canale `tombola-<codice>`. Gli altri gli mandano solo il nome e le cartelle che vorrebbero: decide lui. Nel database non viene salvato niente. L'indirizzo e la chiave pubblica del
progetto Supabase stanno in cima a `incontro.js`.

## Provarla sul computer

Serve un piccolo server, per esempio `python3 -m http.server`, poi si apre `http://localhost:8000`.

Le regole si controllano da sole con `node prove/motore.test.js`: genera migliaia di cartelle e gioca
migliaia di partite intere, verificando numeri, vincite e montepremi.

## Crediti

Figure della smorfia: [game-icons.net](https://game-icons.net), di Lorc, Delapouite e altri autori,
licenza [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), ritoccate.
Codici QR: qrcode-generator di Kazuhiko Arase (MIT). Collegamento: supabase-js (MIT).
Voci sintetiche: Kokoro (Apache 2.0). Caratteri: Alfa Slab One e Alegreya Sans (OFL).
