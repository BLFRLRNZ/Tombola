/* Regole della tombola: cartelle, estrazione, premi e montepremi.
   Qui non c'è niente che tocchi la pagina, così si può provare da solo (vedi prove/). */
(function (radice) {
  'use strict';

  const PREMI = [
    { id: 'ambo', nome: 'Ambo', n: 2 },
    { id: 'terno', nome: 'Terno', n: 3 },
    { id: 'quaterna', nome: 'Quaterna', n: 4 },
    { id: 'cinquina', nome: 'Cinquina', n: 5 },
    { id: 'tombola', nome: 'Tombola', n: 15 },
    { id: 'tombolino', nome: 'Tombolino', n: 15 }
  ];
  const QUOTE = { ambo: 10, terno: 15, quaterna: 20, cinquina: 25, tombola: 30 };
  const QUOTE_TOMBOLINO = { ambo: 10, terno: 15, quaterna: 20, cinquina: 20, tombolino: 10, tombola: 25 };

  /* Numeri casuali ma sempre uguali a parità di seme: è così che ogni telefono
     ricostruisce le stesse cartelle conoscendo solo il codice della partita. */
  function dado(seme) {
    let h = 1779033703 ^ seme.length;
    for (let i = 0; i < seme.length; i++) { h = Math.imul(h ^ seme.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
    let a = (h ^= h >>> 16) >>> 0;
    return () => {
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function mescola(v, r) {
    v = v.slice();
    for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
    return v;
  }
  const fino = n => Array.from({ length: n }, (_, i) => i);

  /* Quanti numeri di ogni decina vanno in ciascuna delle 6 cartelle di una serie.
     Prima colonna 1-9, ultima 80-90, le altre da dieci: in tutto 90. */
  const COLONNE = [9, 10, 10, 10, 10, 10, 10, 10, 11];
  function conteggi(r) {
    for (;;) {
      const T = fino(6).map(() => Array(9).fill(1)), manca = Array(6).fill(6);
      let ok = true;
      for (const c of mescola(fino(9), r)) {
        for (let x = COLONNE[c] - 6; x > 0 && ok; x--) {
          const p = fino(6).filter(i => manca[i] > 0 && T[i][c] < 3);
          if (!p.length) { ok = false; break; }
          const m = Math.max(...p.map(i => manca[i])), q = p.filter(i => manca[i] >= m - 1);
          const i = q[Math.floor(r() * q.length)];
          T[i][c]++; manca[i]--;
        }
        if (!ok) break;
      }
      if (ok && manca.every(x => x === 0)) return T;
    }
  }
  /* Sistema i numeri su tre righe da cinque, evitando file troppo piene o troppo vuote. */
  function righe(cnt, r) {
    let meglio = null, voto = Infinity;
    for (let k = 0; k < 60 && voto > 0; k++) {
      const g = fino(3).map(() => Array(9).fill(0)), posti = [5, 5, 5];
      for (const c of mescola(fino(9), r).sort((a, b) => cnt[b] - cnt[a])) {
        for (const i of mescola(fino(3), r).sort((a, b) => posti[b] - posti[a]).slice(0, cnt[c])) { g[i][c] = 1; posti[i]--; }
      }
      if (posti.some(x => x !== 0)) continue;
      let v = 0;
      for (const riga of g) for (let c = 1, fila = 1; c < 9; c++) { fila = riga[c] === riga[c - 1] ? fila + 1 : 1; if (fila > (riga[c] ? 3 : 2)) v++; }
      if (v < voto) { voto = v; meglio = g; }
    }
    return meglio;
  }

  const memoria = new Map();
  function serie(codice, k) {
    const chiave = codice + '/' + k;
    if (memoria.has(chiave)) return memoria.get(chiave);
    const r = dado('tombola:' + chiave), T = conteggi(r);
    const mazzi = fino(9).map(c => {
      const da = c === 0 ? 1 : c * 10;
      return mescola(fino(COLONNE[c]).map(i => da + i), r);
    });
    const sei = T.map(cnt => {
      const g = righe(cnt, r);
      for (let c = 0; c < 9; c++) {
        const num = mazzi[c].splice(0, cnt[c]).sort((a, b) => a - b);
        for (let i = 0; i < 3; i++) if (g[i][c]) g[i][c] = num.shift();
      }
      return g;
    });
    memoria.set(chiave, sei);
    return sei;
  }
  /* Cartella numero n (da 1 in su): 3 righe per 9 colonne, 0 dove la casella è vuota. */
  const cartella = (codice, n) => serie(codice, Math.floor((n - 1) / 6))[(n - 1) % 6];

  function valuta(cart, usciti) {
    const s = usciti instanceof Set ? usciti : new Set(usciti);
    const per = cart.map(r => r.filter(x => x && s.has(x)).length);
    return { righe: per, tot: per[0] + per[1] + per[2], max: Math.max(...per) };
  }

  /* Sorteggio vero, non ricavato dal codice: chi conosce il codice non può indovinare i numeri. */
  function estrai(usciti) {
    const s = new Set(usciti), dentro = [];
    for (let i = 1; i <= 90; i++) if (!s.has(i)) dentro.push(i);
    if (!dentro.length) return 0;
    const b = new Uint32Array(1), limite = Math.floor(4294967296 / dentro.length) * dentro.length;
    do { radice.crypto.getRandomValues(b); } while (b[0] >= limite);
    return dentro[b[0] % dentro.length];
  }

  const premiInGioco = conTombolino => PREMI.filter(p => conTombolino || p.id !== 'tombolino');

  /* Dopo un'estrazione dice quali premi sono stati vinti e da chi. Aggiorna `premi`. */
  function assegna(codice, giocatori, estratti, premi, conTombolino) {
    const s = new Set(estratti), carte = [], nuovi = [];
    for (const g of giocatori) for (const c of g.cartelle) { const m = cartella(codice, c); carte.push({ g, c, m, v: valuta(m, s) }); }
    for (const p of premiInGioco(conTombolino)) {
      if (premi[p.id]) continue;
      let vince;
      if (p.id === 'tombolino') {
        if (!premi.tombola || premi.tombola.a === estratti.length) break;
        const gia = new Set(premi.tombola.chi.map(x => x.c));
        vince = carte.filter(k => k.v.tot === 15 && !gia.has(k.c));
      } else if (p.n === 15) vince = carte.filter(k => k.v.tot === 15);
      else vince = carte.filter(k => k.v.max >= p.n);
      if (!vince.length) break;
      premi[p.id] = { a: estratti.length, chi: vince.map(k => ({ g: k.g.id, nome: k.g.nome, c: k.c, r: p.n === 15 ? -1 : k.v.righe.indexOf(k.v.max) })) };
      nuovi.push(p.id);
    }
    return nuovi;
  }
  const prossimo = (premi, conTombolino) => premiInGioco(conTombolino).find(p => !premi[p.id]) || null;

  /* Divide il montepremi in parti che si pagano con le monete: prima prova a tagli da 10 e 5
     centesimi, e solo se il piatto è troppo piccolo scende al centesimo. La tombola resta sempre
     il premio più alto e si prende quello che avanza dagli arrotondamenti. */
  function montepremi(cartelle, posta, tagli, conTombolino) {
    const q = conTombolino ? QUOTE_TOMBOLINO : QUOTE, tot = cartelle * posta, monete = tagli.filter(t => t > 1);
    const netta = p => p.tombola > p.cinquina && p.ambo > 0, pari = p => p.tombola >= p.cinquina && p.ambo > 0;
    const prove = [[monete, netta], [monete, pari], [[1], netta], [[1], pari], [[1], p => p.tombola >= p.cinquina]];
    for (const [quali, giusto] of prove) for (const taglio of quali) for (const su of [.5, 0]) {
      const parti = {};
      let dati = 0;
      for (const p of premiInGioco(conTombolino)) {
        if (p.id === 'tombola') continue;
        parti[p.id] = Math.floor(tot * q[p.id] / 100 / taglio + su) * taglio;
        dati += parti[p.id];
      }
      parti.tombola = tot - dati;
      if (giusto(parti)) return { tot, parti };
    }
  }

  /* Quanto prende davvero ciascuna cartella vincente. Se un premio si divide e avanza qualcosa
     che non si può dare in monete, quel resto passa alla tombola ancora da vincere. */
  function spartisci(parti, premi, conMonete) {
    const conti = {}, moneta = conMonete && Object.values(parti).every(x => x % 5 === 0) ? 5 : 1;
    let resto = 0;
    for (const p of PREMI) {
      if (!(p.id in parti)) continue;
      const v = premi[p.id], quanti = v ? v.chi.length : 0, prima = p.id === 'tombola' ? resto : 0;
      const tot = parti[p.id] + prima, testa = quanti ? Math.floor(tot / quanti / moneta) * moneta || Math.floor(tot / quanti) : tot, avanzo = quanti ? tot - testa * quanti : 0;
      if (p.n < 15 && !(premi.tombola && premi.tombola.a <= v?.a)) resto += avanzo;
      conti[p.id] = { tot, testa, quanti, avanzo };
    }
    return conti;
  }

  /* Il mazzo sul tavolo: 24 cartelle tutte diverse, tra cui ognuno sceglie.
     Quando ne restano poche se ne aggiungono altre sei, così ce n'è sempre. */
  const MAZZO = 24, MASSIMO = 12;
  const prese = giocatori => new Set(giocatori.flatMap(g => g.cartelle));
  const libere = (giocatori, mazzo) => { const p = prese(giocatori); return fino(mazzo).map(i => i + 1).filter(c => !p.has(c)); };
  function allarga(giocatori, mazzo) { while (libere(giocatori, mazzo).length < 6 && mazzo < 240) mazzo += 6; return mazzo; }
  /* Di quelle che uno vorrebbe, le cartelle che può avere davvero: del mazzo e non già prese da altri. */
  function concedi(giocatori, id, volute, mazzo) {
    const altri = prese(giocatori.filter(g => g.id !== id));
    return [...new Set(volute)].filter(c => Number.isInteger(c) && c >= 1 && c <= mazzo && !altri.has(c)).slice(0, MASSIMO).sort((x, y) => x - y);
  }

  radice.Motore = { PREMI, premiInGioco, dado, serie, cartella, valuta, estrai, assegna, prossimo, montepremi, spartisci, MAZZO, MASSIMO, libere, allarga, concedi };
  if (typeof module !== 'undefined') module.exports = radice.Motore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
