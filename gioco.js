/* La tombola: schermate, animazioni, voce. Le regole stanno in motore.js, il dialogo tra telefoni in incontro.js. */
{
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const M = Motore, calmo = matchMedia('(prefers-reduced-motion:reduce)');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const attesa = ms => new Promise(r => setTimeout(r, ms));
  const plurale = (n, uno, tanti) => n === 1 ? uno : tanti;
  const elenco = v => v.length < 2 ? v.join('') : v.slice(0, -1).join(', ') + ' e ' + v.at(-1);

  /* ---------- memoria ---------- */
  const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
  const nuovoCodice = () => String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000);
  const nuovoId = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  const partitaNuova = () => ({
    v: 1, id: nuovoId(), codice: nuovoCodice(), estratti: [], premi: {}, segni: {},
    giocatori: [{ id: 'a', nome: '', cartelle: [] }], mazzo: M.MAZZO, posta: 20, unita: 'euro', tombolino: false
  });

  let S = null;                    // la partita di chi tiene il tabellone
  let Q = null;                    // il telefono di chi gioca: { codice, mie, segni, nome, diretta, visti, id }
  let ruolo = '', vista = 'casa';
  let O = { voce: 'nicola', suoni: true, auto: 0, segno: 'finestra', sole: true, soleOspite: false, ...leggi('tombola.opzioni', {}) };
  let filtro = '', per = '', cercato = 0, collegati = new Set(), inRete = false, via = null;

  const salva = () => { if (ruolo === 'host') scrivi('tombola.partita', S); if (ruolo === 'ospite') scrivi('tombola.ospite', { codice: Q.codice, mie: Q.mie, segni: Q.segni, nome: Q.nome, diretta: Q.diretta, id: Q.id }); };
  const salvaOpzioni = () => scrivi('tombola.opzioni', O);

  /* quello che c'è da mostrare, su qualunque telefono */
  const P = () => ruolo === 'host' ? S : Q.stato || { codice: Q.codice, estratti: [], premi: {}, giocatori: [], posta: 0, unita: 'euro', tombolino: false };
  const nomeDi = (g, tutti) => g.nome || 'Giocatore ' + (tutti.indexOf(g) + 1);
  const conNomi = v => v.map(g => ({ ...g, nome: nomeDi(g, v) }));
  const inGioco = () => S.giocatori.filter(g => !g.attesa);
  const quanteCartelle = p => p.giocatori.reduce((a, g) => a + g.cartelle.length, 0);
  function finita(p = S) {
    if (p.estratti.length === 90) return true;
    const t = p.premi.tombola;
    return !!t && (!p.tombolino || !!p.premi.tombolino || quanteCartelle(p) <= t.chi.length);
  }
  const soldi = (n, u) => u === 'fagioli' ? `${n} ${plurale(n, 'fagiolo', 'fagioli')}` : (n / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const monte = p => M.montepremi(quanteCartelle(p), p.posta, p.unita === 'fagioli' ? [1] : [10, 5, 1], p.tombolino);
  const conti = p => M.spartisci(monte(p).parti, p.premi, p.unita !== 'fagioli');

  /* ---------- pezzi ---------- */
  const gettone = (n, extra = '', stile = '') => `<span class="gettone ${n === 6 || n === 9 ? 'sotto' : ''} ${extra}" ${stile ? `style="${stile}"` : ''}><b>${n}</b></span>`;
  const insegna = t => [...t].map(c => `<span class="gettone" aria-hidden="true"><b>${c}</b></span>`).join('');
  const TINTE = ['#2340a0', '#0e7480', '#c25a08', '#8a5f00', '#6e2a66', '#3f4c63'];
  const DISEGNO = { fagioli: 'fagiolo', mandarino: 'buccia' };
  const cosa = (v, righe) => {
    const manca = 15 - v.tot;
    if (!manca) return 'Tombola!';
    if (manca <= 3) return manca === 1 ? 'manca 1 alla tombola' : `mancano ${manca} alla tombola`;
    return { 5: 'cinquina', 4: 'quaterna', 3: 'terno', 2: 'ambo' }[v.max] || '';
  };
  const casellaCarta = (n, on) => n
    ? `<button class="n ${on ? 'on' : ''}" data-n="${n}" aria-pressed="${on}" style="--r:${n * 37 % 70 - 35}deg"><b>${n}</b>${DISEGNO[O.segno] ? `<svg aria-hidden="true"><use href="#${DISEGNO[O.segno]}"/></svg>` : ''}</button>`
    : '<i class="v"></i>';
  function carta(codice, c, nome, usciti, { righe = [0, 1, 2], vinta = false, stato = true, stile = '' } = {}) {
    const m = M.cartella(codice, c), v = M.valuta(m, usciti);
    return `<article class="cartella segno-${O.segno} ${vinta ? 'vinta' : ''}" data-c="${c}" style="--tinta:${TINTE[(c - 1) % 6]};${stile}" aria-label="Cartella ${c}"><header><b>${esc(nome)}</b><span>cartella ${c}</span><em>${stato ? cosa(v) : ''}</em></header><div class="numeri">${righe.map(r => m[r].map(n => casellaCarta(n, n && usciti.has(n))).join('')).join('')}</div></article>`;
  }

  /* ---------- audio ---------- */
  let ac = null, indice = null;
  const nastri = {}, ORDINE = [...Array.from({ length: 90 }, (_, i) => String(i + 1)), ...M.PREMI.map(p => p.id), 'inizio'];
  function audio() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
    }
    if (ac.state !== 'running') ac.resume().catch(() => { });
    return ac;
  }
  /* ogni voce è un solo mp3 con tutte le chiamate in fila: l'indice dice dove tagliare */
  const prepara = v => nastri[v] ||= Promise.all([
    indice ||= fetch('voce/indice.json').then(r => r.json()),
    fetch(`voce/${v}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
  ]).catch(() => { delete nastri[v]; indice = null; return null; });
  async function pezzoVoce(nome) {
    const t = await prepara(O.voce), i = ORDINE.indexOf(String(nome));
    return t && i >= 0 ? t[1].slice(t[0][O.voce][i], t[0][O.voce][i + 1]) : null;
  }
  async function parla(nome, testo) {
    if (O.voce === 'muta' || ruolo !== 'host') return;
    const a = audio(), b = a && await pezzoVoce(nome);
    if (b) {
      const suono = await new Promise(r => a.decodeAudioData(b, r, () => r(null)));
      if (suono) return new Promise(r => { const s = a.createBufferSource(); s.buffer = suono; s.connect(a.destination); s.onended = r; s.start(); setTimeout(r, suono.duration * 1000 + 500); });
    }
    if ('speechSynthesis' in window) return new Promise(r => {
      const u = new SpeechSynthesisUtterance(testo); u.lang = 'it-IT'; u.rate = .95; u.onend = u.onerror = r;
      speechSynthesis.cancel(); speechSynthesis.speak(u); setTimeout(r, 5000);
    });
  }
  const suono = {
    colpo(t, f, vol, dura = .05) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + dura);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dura);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dura + .02);
    },
    scossa() { for (let i = 0; i < 17; i++) this.colpo(ac.currentTime + i * .036 + Math.random() * .02, 900 + Math.random() * 1500, .05 + Math.random() * .09, .03); },
    tac() { this.colpo(ac.currentTime, 620, .32, .07); this.colpo(ac.currentTime + .004, 1700, .12, .025); },
    clac() { this.colpo(ac.currentTime, 1400, .16, .03); this.colpo(ac.currentTime + .03, 700, .14, .04); },
    corda(t, f, vol, dura) {
      for (const [k, v] of [[1, 1], [2, .5], [3, .28], [4.01, .12]]) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + dura / k ** .4);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dura + .05);
      }
    },
    /* musichetta di vittoria per mandolino e basso, in re maggiore a tempo di tarantella.
       Note in semitoni dal re, durate in ottavi. Corta per gli altri premi, intera per la tombola. */
    festa(grande) {
      const re = 293.66, h = n => re * 2 ** (n / 12), ott = .122, t0 = ac.currentTime + .06;
      const squillo = [[-5, 1], [0, 1], [4, 1], [7, 3], [4, 1.5], [7, 1.5]];
      const ballo = [[12, 1], [11, 1], [12, 1], [14, 1], [12, 1], [11, 1], [9, 1], [11, 1], [12, 1], [7, 3], [5, 1], [7, 1], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1], [4, 1], [5, 1], [4, 3],
        [12, 1], [11, 1], [12, 1], [14, 1], [12, 1], [11, 1], [9, 1], [11, 1], [12, 1], [16, 3], [14, 1], [12, 1], [11, 1], [9, 1], [11, 1], [7, 1], [12, 3], [12, 3]];
      const bassi = [0, 0, -7, 0, -7, 0, -5, 0, 0, 0, -7, 0, -5, -5, 0, 0];
      const canto = grande ? [...squillo, ...ballo] : [...squillo, [12, 3]];
      let t = t0;
      for (const [n, d] of canto) {
        /* le note lunghe si fanno col tremolo, come sul mandolino */
        const giri = d >= 1.5 ? Math.round(d * 2) : 1;
        for (let i = 0; i < giri; i++) this.corda(t + i * ott * d / giri, h(n + 12), i ? .075 : .13, giri > 1 ? .16 : .3);
        t += d * ott;
      }
      if (grande) bassi.forEach((n, i) => { const b = t0 + (9 + i * 3) * ott; this.corda(b, h(n - 12), .15, .5); for (const k of [4, 7]) this.corda(b + 2 * ott, h(n + k), .05, .18); });
      for (const [i, n] of [0, 4, 7, 12, 16, 24].entries()) this.corda(t + i * .035, h(n), .1, 1.7);
      this.corda(t, h(-12), .16, 1.6);
    }
  };
  const suona = (k, ...a) => { if (O.suoni && audio()) try { suono[k](...a); } catch { } };

  /* ---------- schermate ---------- */
  function vai(v) {
    vista = v; document.body.dataset.vista = v;
    
    $$('#barra .voce').forEach(b => b.dataset.vai === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    if (v === 'cartelle') disegnaCarte();
    if (v === 'giocatori') disegnaGiocatori();
    if (v === 'scegli') disegnaScelta();
    if (v === 'opzioni') disegnaOpzioni();
    if (v === 'tabellone') disegnaTabellone();
    scrollTo(0, 0);
  }
  function disegnaTabellone() { chiamata(); griglia(); premi(); }

  function chiamata(animata) {
    const p = P(), n = p.estratti.at(-1), k = $('#chiamata');
    k.classList.toggle('attesa', !n); k.classList.remove('arriva');
    $('#c-num').innerHTML = `<b>${n || '?'}</b>`; $('#c-num').classList.toggle('sotto', n === 6 || n === 9);
    if (!n) {
      $('#c-nomi').innerHTML = ruolo === 'host' ? '<strong>Tocca il panariello</strong><span>Dentro ci sono 90 numeri.</span>' : '<strong>Si aspetta il primo numero</strong><span>Lo estrae chi tiene il tabellone.</span>';
      return;
    }
    $('#c-fig').innerHTML = figura(n);
    $('#c-nomi').innerHTML = `<strong style="--lettere:${Math.max(9, SMORFIA[n][0].length)}">${SMORFIA[n][0]}</strong><span>${SMORFIA[n][1]}</span>`;
    const largo = innerWidth >= 860;
    $('#c-prima').innerHTML = p.estratti.slice(0, -1).slice(largo ? -6 : -4).reverse().map(x => `<li>${gettone(x)}</li>`).join('');
    if (animata) { void k.offsetWidth; k.classList.add('arriva'); }
  }
  function griglia(cade) {
    const p = P(), su = new Set(p.estratti), g = $('#griglia'), ultimo = p.estratti.at(-1);
    if (!g.children.length) {
      let h = '';
      for (let z = 0; z < 6; z++) h += `<i class="zona" style="grid-area:${(z >> 1) * 4 + 1}/${z % 2 * 6 + 1}/span 3/span 5"></i>`;
      for (let n = 1; n <= 90; n++) { const r = Math.floor((n - 1) / 10), c = (n - 1) % 10; h += `<button class="casella" data-n="${n}" style="grid-area:${r + 1 + Math.floor(r / 3)}/${c + 1 + (c > 4)}"><b>${n}</b>${figura(n)}</button>`; }
      g.innerHTML = h;
    }
    for (const b of g.querySelectorAll('.casella')) {
      const n = +b.dataset.n, on = su.has(n);
      b.classList.toggle('on', on); b.classList.toggle('ultimo', n === ultimo); b.classList.toggle('cade', n === cade);
      b.setAttribute('aria-label', `${n}, ${SMORFIA[n][1]}${on ? ', uscito' : ''}`);
    }
  }
  function premi() {
    const p = P(), lista = M.premiInGioco(p.tombolino), ce = quanteCartelle(p), q = ce && p.posta ? conti(p) : null, pross = M.prossimo(p.premi, p.tombolino);
    const h = lista.map(x => {
      const v = p.premi[x.id], chi = v && [...new Set(v.chi.map(k => k.nome))];
      return `<li class="${v ? 'preso' : pross && pross.id === x.id ? 'ora' : ''}"><b>${x.nome}</b><span>${v ? esc(chi[0]) + (chi.length > 1 ? ' +' + (chi.length - 1) : '') : q ? soldi(q[x.id].tot, p.unita) : 'da vincere'}</span></li>`;
    }).join('');
    for (const u of [$('#premi'), $('#premi-carte')]) { u.hidden = !ce; u.style.setProperty('--quanti', lista.length === 6 ? 3 : 5); u.innerHTML = h; }
  }

  /* ---------- estrazione ---------- */
  let occupato = false, corre = false, orologio = 0;
  function etichetta() {
    const t = !S ? '' : finita() ? 'Nuova partita' : !S.estratti.length ? 'Comincia' : O.auto ? corre ? 'Pausa' : 'Riparti' : 'Estrai';
    $('#pesca span').textContent = t; $('#pesca').setAttribute('aria-label', t === 'Estrai' || t === 'Comincia' ? t + ': estrai un numero' : t);
    $('#pesca').classList.toggle('invita', !occupato && !corre && S && !S.estratti.length);
  }
  function tocca() {
    audio();
    if (finita()) return apriNuova();
    if (!S.estratti.length) {
      const manca = conNomi(S.giocatori).filter(g => !g.attesa && !g.cartelle.length).map(g => g.nome);
      if (manca.length) {
        $('#w-testo').textContent = !quanteCartelle(S) ? 'Nessuno ha ancora scelto le cartelle. Se cominci adesso, questo telefono fa solo da tabellone.'
          : `${elenco(manca)} non ${plurale(manca.length, 'ha', 'hanno')} ancora scelto. Se cominci adesso ${plurale(manca.length, 'entra', 'entrano')} dalla prossima partita.`;
        $('#d-via').showModal(); return;
      }
    }
    if (O.auto) {
      if (corre) { ferma(); return; }
      corre = true;
    }
    pesca();
  }
  $('#w-via').addEventListener('click', () => { S.giocatori.forEach(g => { if (!g.cartelle.length) g.attesa = true; }); $('#d-via').close(); tocca(); });
  function ferma() { corre = false; clearTimeout(orologio); etichetta(); }
  async function pesca() {
    if (occupato || !S || finita()) return;
    occupato = true; clearTimeout(orologio);
    if (vista !== 'tabellone' && vista !== 'cartelle') vai('tabellone'); else scrollTo({ top: 0, behavior: calmo.matches ? 'auto' : 'smooth' });
    const primo = !S.estratti.length;
    if (primo) { sveglio(); $('#pesca').classList.add('scuote'); await Promise.race([parla('inizio', 'Attenzione, si comincia'), attesa(2400)]); }
    const n = M.estrai(S.estratti);
    S.estratti.push(n);
    const nuovi = M.assegna(S.codice, conNomi(S.giocatori).filter(g => !g.attesa), S.estratti, S.premi, S.tombolino);
    salva(); etichetta();
    await lancia(n);
    mostraUscito(n, true); suona('tac');
    const detto = Promise.race([parla(n, `${n}. ${SMORFIA[n][1]}`), attesa(4500)]);
    trasmetti();
    await attesa(calmo.matches ? 0 : 240);
    if (vista === 'tabellone') griglia(n);
    occupato = false; etichetta();
    if (nuovi.length) {
      occupato = true;
      await Promise.all([detto, attesa(700)]);
      premi(); occupato = false; festa(nuovi.at(-1), P(), conNomi(S.giocatori)); etichetta();
    } else {
      premi(); await detto;
      if (corre && !occupato && !finita()) orologio = setTimeout(pesca, Math.max(600, O.auto * 1000 - 3000));
    }
    if (finita()) ferma();
  }
  function mostraUscito(n, animato) {
    if (vista === 'cartelle') { pannello(); if (O.sole) copri(n); } else chiamata(animato);
  }
  /* chiude le finestrelle con quel numero su tutte le cartelle in vista */
  function copri(n) {
    $$(`#carte .n[data-n="${n}"]`).forEach(b => {
      b.classList.add('on'); b.setAttribute('aria-pressed', true);
      const k = b.closest('.cartella'); k.querySelector('em').textContent = cosa(M.valuta(M.cartella(P().codice, +k.dataset.c), P().estratti));
    });
  }
  /* il gettone salta fuori dal panariello e vola sulla carta */
  async function lancia(n) {
    const b = $('#pesca');
    b.classList.remove('invita');
    if (calmo.matches) return;
    b.classList.add('scuote'); suona('scossa');
    await attesa(560);
    b.classList.remove('scuote');
    const da = b.getBoundingClientRect(), a = (vista === 'cartelle' ? $('#ospite .gettone') : $('#c-num')).getBoundingClientRect(), v = document.createElement('div');
    v.id = 'volo'; v.style.setProperty('--g', a.width + 'px'); v.innerHTML = gettone(n, '', `--g:${a.width}px`);
    document.body.append(v);
    const x0 = da.left + da.width / 2 - a.width / 2, y0 = da.top - 76 - a.height / 2, su = Math.min(a.top, y0) - 60;
    try {
      await v.animate([
        { transform: `translate(${x0}px,${y0}px) scale(.26) rotate(0)` },
        { transform: `translate(${(x0 * .55 + a.left * .45)}px,${Math.max(8, su)}px) scale(.95) rotate(250deg)`, offset: .55, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: `translate(${a.left}px,${a.top}px) scale(1) rotate(360deg)` }
      ], { duration: 620, easing: 'cubic-bezier(.1,.7,.5,1)' }).finished;
    } catch { }
    v.remove();
  }
  let blocco = null;
  async function sveglio() { try { blocco = await navigator.wakeLock.request('screen'); } catch { } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ruolo === 'host' && S.estratti.length && !finita()) sveglio(); });

  /* ---------- vincite ---------- */
  /* Sul telefono di chi vince: "Hai vinto" e quanto. Sul tabellone e sugli altri: chi ha vinto e quanto. */
  function festa(idPremio, p, tutti) {
    const pr = M.PREMI.find(x => x.id === idPremio), v = p.premi[idPremio], su = new Set(p.estratti.slice(0, v.a)), ospite = ruolo !== 'host';
    const c = p.posta ? conti({ ...p, giocatori: tutti })[idPremio] : null, nomi = [...new Set(v.chi.map(k => k.nome))];
    const mie = ospite ? v.chi.filter(k => Q.mie.includes(k.c)).length : 0, altri = [...new Set(v.chi.filter(k => !Q?.mie?.includes(k.c)).map(k => k.nome))];
    const premio = pr.nome.toLowerCase(), somma = n => soldi(c.testa * n, p.unita);
    $('#v-titolo').style.setProperty('--g', `min(54px, calc((min(430px, 100vw - 28px) - 44px) / ${pr.nome.length} - 3px))`);
    $('#v-titolo').innerHTML = insegna(pr.nome.toUpperCase()) + `<span class="solo-voce">${pr.nome}</span>`;
    $('#d-vince .foglio').classList.toggle('mia', mie > 0);
    $('#v-chi').innerHTML = mie
      ? c ? `Hai vinto<b>${somma(mie)}</b>` : `Hai fatto ${premio}!`
      : c ? nomi.length === 1 ? `${esc(nomi[0])} ha vinto<b>${somma(v.chi.length)}</b>` : `${esc(elenco(nomi))} hanno vinto<b>${soldi(c.testa * v.chi.length, p.unita)}</b>`
        : `${esc(elenco(nomi))} ${nomi.length === 1 ? 'ha' : 'hanno'} fatto ${premio}`;
    const divisa = v.chi.length > 1 && nomi.length > 1;
    $('#v-poi').hidden = !divisa || (mie > 0 && !altri.length);
    $('#v-poi').textContent = mie ? `Hai diviso il premio con ${elenco(altri)}.` : c ? `Ogni cartella vincente prende ${somma(1)}.` : 'Il premio si divide.';
    $('#vincitori').innerHTML = v.chi.map(k => `<li>${carta(p.codice, k.c, k.nome, su, { righe: k.r < 0 ? [0, 1, 2] : [k.r], stato: false })}</li>`).join('');
    const fine = !ospite && finita();
    $('#v-tasti').innerHTML = fine ? '<button class="tasto forte" data-chiudi data-poi="nuova">Nuova partita</button><button class="tasto chiaro" data-chiudi>Guarda il tabellone</button>'
      : `<button class="tasto forte" data-chiudi data-poi="avanti">${idPremio === 'tombola' && !ospite ? 'Avanti, c’è il tombolino' : 'Avanti'}</button>`;
    const d = $('#d-vince'); if (!d.open) d.showModal();
    d.classList.remove('apre'); void d.offsetWidth; d.classList.add('apre');
    const grande = pr.n === 15;
    /* la musichetta suona sul tabellone e sul telefono di chi ha vinto, gli altri guardano */
    if (!ospite || mie) suona('festa', grande);
    if (!ospite) setTimeout(() => parla(idPremio, pr.nome + '!'), grande ? 500 : 250);
    coriandoli(grande ? 170 : mie || !ospite ? 70 : 20, grande ? 7000 : 2600);
  }
  function coriandoli(quanti, dura) {
    if (calmo.matches) return;
    $('#coriandoli')?.remove();
    const c = document.createElement('canvas'); c.id = 'coriandoli'; ($('#d-vince').open ? $('#d-vince') : document.body).append(c);
    const k = Math.min(devicePixelRatio || 1, 2), W = c.width = innerWidth * k, H = c.height = innerHeight * k, x = c.getContext('2d');
    const col = ['#ff9a2e', '#fffdf9', '#4a63cf', '#f4d194', '#ffcf5c', '#d3203b'];
    const v = Array.from({ length: quanti }, (_, i) => ({ x: Math.random() * W, y: -Math.random() * H * .9 - 20, w: (6 + Math.random() * 8) * k, h: (9 + Math.random() * 9) * k, r: Math.random() * 6, vr: Math.random() * .2 - .1, vy: (3 + Math.random() * 3.4) * k, o: Math.random() * 6, c: col[i % col.length], t: i % 4 === 0 }));
    const t0 = performance.now(); let prima = t0;
    (function giro(t) {
      const dt = Math.min(3, (t - prima) / 16.7); prima = t;
      x.clearRect(0, 0, W, H);
      x.globalAlpha = Math.min(1, Math.max(0, (dura - (t - t0)) / 600));
      for (const p of v) {
        p.y += p.vy * dt; p.o += .05 * dt; p.r += p.vr * dt; const px = p.x + Math.sin(p.o) * 22 * k;
        x.save(); x.translate(px, p.y); x.rotate(p.r); x.fillStyle = p.c;
        if (p.t) { x.beginPath(); x.arc(0, 0, p.w * .75, 0, 7); x.fill(); } else x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.o * 1.7)) + 1);
        x.restore();
      }
      if (t - t0 < dura && c.isConnected) requestAnimationFrame(giro); else c.remove();
    })(t0);
  }

  /* ---------- cartelle ---------- */
  function disegnaCarte() {
    const h = $('#carte'), sotto = $('#sotto-carte'), osp = $('#ospite'), sole = $('#o-sole');
    premi();
    if (ruolo === 'host') {
      sole.checked = O.sole; sole.closest('label').hidden = false; sotto.innerHTML = '';
      const tutti = conNomi(S.giocatori).filter(g => g.cartelle.length), su = new Set(S.estratti);
      if (filtro && !tutti.some(g => g.id === filtro)) filtro = '';
      osp.hidden = !tutti.length; if (tutti.length) pannello();
      $('#filtri').hidden = tutti.length < 2;
      $('#filtri').innerHTML = [{ id: '', nome: 'Tutti' }, ...tutti].map(g => `<button data-f="${g.id}" aria-pressed="${filtro === g.id}">${esc(g.nome)}</button>`).join('');
      $('#t-cartelle').textContent = 'Cartelle';
      const mostra = tutti.filter(g => !filtro || g.id === filtro);
      h.innerHTML = mostra.map(g => g.cartelle.map(c => carta(S.codice, c, g.nome, O.sole ? su : new Set(S.segni[c] || []), { vinta: Object.values(S.premi).some(p => p.chi.some(k => k.c === c && p.a === S.estratti.length)) })).join('')).join('')
        || `<div class="carta vuoto">${figura(10)}<p>Nessuna cartella in questo telefono.<br>Fai scegliere chi gioca, oppure usa solo il tabellone con le cartelle che hai in casa.</p><button class="tasto blu" data-vai="giocatori">Vai a chi gioca</button></div>`;
      return;
    }
    const viva = !!Q.stato, su = new Set(viva && O.soleOspite ? Q.stato.estratti : null);
    $('#filtri').hidden = true; sole.closest('label').hidden = !viva; sole.checked = O.soleOspite;
    $('#t-cartelle').textContent = Q.nome ? 'Cartelle di ' + Q.nome : 'Le mie cartelle';
    pannello();
    const chi = c => viva && conNomi(Q.stato.giocatori).find(g => g.cartelle.includes(c))?.nome || Q.nome || 'Partita ' + Q.codice;
    h.innerHTML = Q.mie.map(c => carta(Q.codice, c, chi(c), O.soleOspite && viva ? su : new Set(Q.segni[c] || []))).join('')
      || `<div class="carta vuoto">${figura(60)}<p>${Q.inAttesa || viva && io() && Q.stato.estratti.length ? 'La partita è già cominciata. Scegli le cartelle appena ne comincia un’altra.' : !viva ? 'Sto cercando il tabellone…' : io() ? 'Non hai ancora scelto le cartelle.' : 'Non sei più nella lista di chi gioca.'}</p></div>`;
    const prima = viva && Q.diretta && io() && !Q.stato.estratti.length && !Q.inAttesa;
    sotto.innerHTML = !viva && Q.mie.length ? '<button class="tasto" id="b-svuota">Libera le cartelle</button><button class="tasto" id="b-cambia">Cambia cartelle</button>'
      : prima ? `<button class="tasto ${Q.mie.length ? '' : 'forte'}" id="b-cambia">${Q.mie.length ? 'Cambia cartelle' : 'Scegli le cartelle'}</button>`
        : viva && Q.diretta && !io() ? '<button class="tasto" id="b-cambia">Rientra</button>' : '';
  }
  /* in cima alle cartelle: l'ultimo numero uscito, o cosa fare se i numeri non arrivano qui */
  function pannello() {
    const osp = $('#ospite'), host = ruolo === 'host', viva = host || !!Q.stato; osp.hidden = false;
    const n = viva && P().estratti.at(-1);
    osp.innerHTML = n ? `${gettone(n)}<div><strong>${SMORFIA[n][0]}</strong>${SMORFIA[n][1]}</div><div class="mini">${figura(n)}</div>`
      : viva ? `${gettone('?')}<div><strong>Tutto pronto</strong>${host ? 'Tocca il panariello per cominciare.' : 'Si aspetta il primo numero.'}</div><span></span>`
        : `${gettone(Q.codice, '', 'font-size:18px')}<div><strong>Ascolta e tocca</strong>Quando chiamano un tuo numero, toccalo per coprirlo.</div><span></span>`;
  }
  $('#carte').addEventListener('click', e => {
    const b = e.target.closest('.n'); if (!b) return;
    const c = +b.closest('.cartella').dataset.c, n = +b.dataset.n, host = ruolo === 'host', viva = host || !!Q.stato;
    if (host ? O.sole : O.soleOspite && viva) return;
    const segni = (host ? S : Q).segni, v = new Set(segni[c] || []);
    if (!v.has(n) && viva && !P().estratti.includes(n)) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); avviso(`Il ${n} non è ancora uscito`); return; }
    v.has(n) ? v.delete(n) : v.add(n); segni[c] = [...v]; salva(); suona('clac');
    b.classList.toggle('on', v.has(n)); b.setAttribute('aria-pressed', v.has(n));
    b.closest('.cartella').querySelector('em').textContent = cosa(M.valuta(M.cartella(P().codice, c), v));
  });
  $('#o-sole').addEventListener('change', e => { O[ruolo === 'host' ? 'sole' : 'soleOspite'] = e.target.checked; salvaOpzioni(); disegnaCarte(); });
  $('#filtri').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filtro = b.dataset.f; disegnaCarte(); } });
  $('#sotto-carte').addEventListener('click', e => {
    if (e.target.id === 'b-svuota') { Q.segni = {}; salva(); disegnaCarte(); }
    if (e.target.id === 'b-cambia') { if (Q.diretta && io()) return apriScelta(); via?.chiudi(); via = null; apriEntra(Q.codice); }
  });

  /* ---------- chi gioca, prezzo, montepremi ---------- */
  const inCorso = () => S.estratti.length > 0 && !finita();
  const PREZZI = { euro: [10, 20, 50, 100], fagioli: [1, 2, 5, 10] };
  function disegnaGiocatori() {
    const v = S.giocatori, corso = inCorso(), fuoco = document.activeElement?.closest?.('#lista li')?.dataset.g, cur = fuoco && document.activeElement.selectionStart, scritto = fuoco && document.activeElement.value;
    $('#nota-lista').textContent = corso ? 'La partita è in corso: le cartelle si cambiano alla prossima, i nomi anche adesso.'
      : Incontro.puoEntrare ? 'Chi ha il telefono entra, scrive il nome e sceglie le cartelle. Per gli altri scegli tu.' : 'Per ognuno il nome e le cartelle che si è scelto.';
    $('#lista').innerHTML = v.map((g, i) => {
      const k = g.cartelle.length, suo = g.dev && !g.attesa, vivo = suo && collegati.has(g.dev);
      const nota = g.attesa ? 'entra dalla prossima partita'
        : !k ? suo ? vivo ? 'sta scegliendo dal suo telefono' : 'non ha scelto, telefono scollegato' : 'deve ancora scegliere'
          : `${plurale(k, 'cartella', 'cartelle')} ${elenco(g.cartelle.map(String))}` + (S.posta ? `, paga ${soldi(k * S.posta, S.unita)}` : '') + (suo && !vivo && inRete ? ', telefono scollegato' : '');
      return `<li data-g="${g.id}"><input id="g-${g.id}" value="${esc(g.nome)}" placeholder="Giocatore ${i + 1}" maxlength="16" autocomplete="off" enterkeyhint="done" aria-label="Nome del giocatore ${i + 1}">
        <button class="tasto scegli ${k || g.attesa || suo ? '' : 'manca'}" data-scegli ${corso || g.attesa ? 'disabled' : ''}>${k ? `${k} ${plurale(k, 'cartella', 'cartelle')}` : 'Scegli'}</button>
        <button class="piccolo" data-togli aria-label="Togli ${esc(nomeDi(g, v))}" ${corso && !g.attesa ? 'disabled style="opacity:.25"' : ''}>${icona('via')}</button><small>${nota}</small></li>`;
    }).join('');
    $('#b-aggiungi').disabled = corso; $('#b-aggiungi').innerHTML = icona('piu') + (Incontro.puoEntrare ? 'Aggiungi chi non ha il telefono' : 'Aggiungi giocatore');
    if (fuoco) { const i = $(`#lista li[data-g="${fuoco}"] input`); if (i) { i.value = scritto; i.focus(); try { i.setSelectionRange(cur, cur); } catch { } } }
    $('#codice').textContent = S.codice;
    $('#b-invita').innerHTML = icona('qr') + 'Fai entrare';
    $('#b-stampa-tutte').innerHTML = icona('stampa') + 'Tutto il mazzo'; $('#b-stampa').innerHTML = icona('stampa') + 'Solo le scelte';
    $('#b-stampa').disabled = !quanteCartelle(S);
    $('#nota-carta').textContent = `Stampa le ${S.mazzo} cartelle del mazzo e mettile sul tavolo: chi non ha il telefono sceglie da lì, poi le segni qui col loro numero.`;
    prezzi(); piatto(); statoRete(); etichetta();
  }
  function prezzi() {
    const corso = inCorso(), scelte = PREZZI[S.unita];
    $('#t-prezzo').textContent = corso ? 'Prezzo della cartella' : 'Quanto costa una cartella?';
    $('#prezzi').innerHTML = scelte.map(x => `<label><input type="radio" name="prezzo" id="z-${x}" value="${x}" ${S.posta === x ? 'checked' : ''} ${corso ? 'disabled' : ''}><span>${soldi(x, S.unita).replace(/ fagiol[oi]/, '')}</span></label>`).join('');
    if (document.activeElement !== $('#posta')) $('#posta').value = S.unita === 'fagioli' ? S.posta : (S.posta / 100).toLocaleString('it-IT', { minimumFractionDigits: 2 });
    $('#unita').value = S.unita; $('#posta').disabled = $('#unita').disabled = corso;
  }
  function piatto() {
    const n = quanteCartelle(S), manca = conNomi(S.giocatori).filter(g => !g.attesa && !g.cartelle.length).map(g => g.nome);
    $('#piatto').textContent = S.posta ? soldi(n * S.posta, S.unita) : 'Per la gloria';
    $('#nota-piatto').textContent = !n ? 'Cresce a ogni cartella scelta.' : S.posta ? `${n} ${plurale(n, 'cartella', 'cartelle')} da ${soldi(S.posta, S.unita)}` : `${n} ${plurale(n, 'cartella', 'cartelle')}, senza soldi in gioco`;
    const q = n && S.posta ? conti(S) : null, max = q && Math.max(...Object.values(q).map(x => x.tot));
    $('#barre').innerHTML = q ? M.premiInGioco(S.tombolino).map(p => `<li class="${p.id === 'tombola' ? 'top' : ''}"><span>${p.nome}</span><i style="width:${Math.max(2, q[p.id].tot / max * 100)}%"></i><b>${soldi(q[p.id].tot, S.unita)}</b></li>`).join('') : '';
    const a = $('#nota-attesa'); a.hidden = inCorso() || !n;
    a.textContent = manca.length ? `${plurale(manca.length, 'Deve', 'Devono')} ancora scegliere ${elenco(manca)}: il montepremi può crescere.` : 'Hanno scelto tutti: tocca il panariello e si comincia.';
  }
  $('#lista').addEventListener('input', e => { const g = S.giocatori.find(x => x.id === e.target.closest('li').dataset.g); g.nome = Incontro.nome(e.target.value); salva(); trasmettiPresto(); });
  $('#lista').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('#lista').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const i = S.giocatori.findIndex(x => x.id === b.closest('li').dataset.g), g = S.giocatori[i];
    if ('scegli' in b.dataset) return apriScelta(g.id);
    if ('togli' in b.dataset) S.giocatori.splice(i, 1);
    salva(); trasmetti(); disegnaGiocatori();
  });
  function aggiungi(dati = {}) {
    const g = { id: nuovoId(), nome: '', cartelle: [], ...dati };
    if (inCorso()) g.attesa = true;
    S.giocatori.push(g); S.mazzo = M.allarga(S.giocatori, S.mazzo);
    return g;
  }
  $('#b-aggiungi').addEventListener('click', () => { const g = aggiungi(); salva(); trasmetti(); disegnaGiocatori(); $('#g-' + g.id)?.focus(); });
  $('#prezzi').addEventListener('change', e => { S.posta = +e.target.value; salva(); trasmetti(); prezzi(); disegnaGiocatori(); $('#z-' + S.posta)?.focus(); });
  $('#posta').addEventListener('input', () => {
    const x = parseFloat($('#posta').value.replace(/[^\d,.]/g, '').replace(',', '.')) || 0;
    S.posta = S.unita === 'fagioli' ? Math.min(99, Math.round(x)) : Math.min(10000, Math.round(x * 100)); salva(); prezzi(); piatto(); trasmettiPresto();
  });
  $('#posta').addEventListener('blur', () => disegnaGiocatori());
  $('#unita').addEventListener('change', e => { S.unita = e.target.value; S.posta = S.unita === 'fagioli' ? 5 : 20; salva(); trasmetti(); disegnaGiocatori(); });

  /* ---------- il mazzo sul tavolo ----------
     Chi tiene il tabellone decide chi ha preso prima: gli altri telefoni chiedono, lui conferma.
     Così la stessa cartella non finisce mai a due persone, nemmeno se la toccano insieme. */
  let volute = null, chiesto = 0, ritenta = 0;
  const io = () => Q?.stato?.giocatori.find(g => g.dev === Incontro.uid);
  const chiSceglie = () => ruolo === 'host' ? S.giocatori.find(g => g.id === per) : io();
  function apriScelta(id = '') { per = id; cercato = 0; $('#cerca').value = ''; vai('scegli'); }
  function disegnaScelta() {
    const p = P(), g = chiSceglie();
    if (!g) return vai(ruolo === 'host' ? 'giocatori' : 'cartelle');
    $('#t-scegli').textContent = ruolo === 'host' ? 'Cartelle per ' + nomeDi(g, S.giocatori) : 'Scegli le tue cartelle';
    $('#mazzo').innerHTML = Array.from({ length: p.mazzo }, (_, i) => {
      const c = i + 1;
      return `<button class="cartella posa" data-c="${c}" style="--tinta:${TINTE[i % 6]}"><header><b>Cartella ${c}</b><em></em></header><span class="numeri">${M.cartella(p.codice, c).flat().map(n => n ? `<b class="n" data-n="${n}">${n}</b>` : '<i class="v"></i>').join('')}</span></button>`;
    }).join('');
    aggiornaScelta();
  }
  function aggiornaScelta() {
    const p = P(), g = chiSceglie(); if (!g) return disegnaScelta();
    if ($$('#mazzo .posa').length !== p.mazzo) return disegnaScelta();
    const tutti = conNomi(p.giocatori), di = {}; tutti.forEach(x => x.cartelle.forEach(c => { di[c] = x; }));
    const mie = new Set(ruolo === 'host' ? g.cartelle : volute || g.cartelle), certe = new Set(g.cartelle);
    let viste = 0, libere = 0;
    for (const b of $$('#mazzo .posa')) {
      const c = +b.dataset.c, mia = mie.has(c), presa = !mia && di[c] && di[c].id !== g.id;
      b.classList.toggle('mia', mia); b.classList.toggle('presa', !!presa); b.classList.toggle('aspetta', mia !== certe.has(c));
      b.setAttribute('aria-pressed', mia); b.setAttribute('aria-disabled', !!presa);
      b.querySelector('em').textContent = mia ? !certe.has(c) ? 'un attimo…' : ruolo === 'host' ? 'presa' : 'tua' : presa ? `di ${di[c].nome}` : '';
      const ha = !cercato || !!b.querySelector(`[data-n="${cercato}"]`); b.hidden = !ha;
      if (ha) { viste++; if (!presa) libere++; }
      b.querySelectorAll('.ecco').forEach(x => x.classList.remove('ecco')); if (cercato && ha) b.querySelector(`[data-n="${cercato}"]`).classList.add('ecco');
    }
    const v = $('#cerca-vuoto'); v.hidden = !cercato || libere > 0; if (!v.hidden) v.textContent = `Le cartelle col ${cercato} sono già tutte prese.`;
    const n = mie.size, q = quanteCartelle(p);
    $('#nota-scegli').textContent = (p.posta ? `Ogni cartella costa ${soldi(p.posta, p.unita)}. ` : '') + (p.posta && q ? `Nel piatto ci sono già ${soldi(q * p.posta, p.unita)}.` : 'Tocca quelle che vuoi.');
    $('#conto-quante').textContent = n ? `${n} ${plurale(n, 'cartella', 'cartelle')}` : 'Nessuna cartella';
    $('#conto-soldi').textContent = !n ? 'Tocca quelle che vuoi' : p.posta ? `${ruolo === 'host' ? 'Paga' : 'Paghi'} ${soldi(n * p.posta, p.unita)}` : `${plurale(n, 'La', 'Le')} ${elenco([...mie].sort((a, b) => a - b).map(String))}`;
    $('#b-fatto').disabled = ruolo !== 'host' && !g.cartelle.length;
  }
  function prendi(c) {
    const p = P(), g = chiSceglie(); if (!g) return;
    const di = p.giocatori.find(x => x.id !== g.id && x.cartelle.includes(c));
    if (di) return avviso(`La ${c} è di ${nomeDi(di, p.giocatori)}`);
    const v = new Set(ruolo === 'host' ? g.cartelle : volute || g.cartelle);
    if (!v.has(c) && v.size >= M.MASSIMO) return avviso(`Al massimo ${M.MASSIMO} cartelle a testa`);
    v.has(c) ? v.delete(c) : v.add(c); suona('clac');
    if (ruolo === 'host') { g.cartelle = M.concedi(S.giocatori, g.id, [...v], S.mazzo); S.mazzo = M.allarga(S.giocatori, S.mazzo); salva(); trasmetti(); }
    else { volute = [...v]; chiesto = Math.max(Date.now(), chiesto + 1); chiedi(); }
    aggiornaScelta();
  }
  /* la richiesta porta tutte le cartelle volute e si ripete finché il tabellone non risponde */
  function chiedi(giri = 0) {
    clearTimeout(ritenta);
    if (!volute) return;
    if (giri > 8) { volute = null; avviso('Il tabellone non risponde. Riprova tra poco.'); if (vista === 'scegli') aggiornaScelta(); return; }
    via?.scelta(volute, chiesto);
    ritenta = setTimeout(() => chiedi(giri + 1), 900);
  }
  $('#mazzo').addEventListener('click', e => { const b = e.target.closest('.posa'); if (b) prendi(+b.dataset.c); });
  $('#cerca').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); const n = +e.target.value; cercato = n >= 1 && n <= 90 ? n : 0; aggiornaScelta(); });
  $('#b-caso').addEventListener('click', () => {
    const p = P(), v = new Set(volute || []), f = M.libere(p.giocatori, p.mazzo).filter(c => !v.has(c) && !$(`#mazzo [data-c="${c}"]`).hidden);
    if (!f.length) return avviso('Non ce ne sono di libere');
    const c = f[Math.floor(Math.random() * f.length)]; prendi(c); $(`#mazzo [data-c="${c}"]`).scrollIntoView({ block: 'center', behavior: calmo.matches ? 'auto' : 'smooth' });
  });
  $('#b-fatto').addEventListener('click', () => vai(ruolo === 'host' ? 'giocatori' : 'cartelle'));

  /* ---------- stampa ---------- */
  let scarica = null;
  window.claude?.use?.('downloads').then(d => { scarica = d; }).catch(() => { });
  $('#b-stampa').addEventListener('click', () => stampa(conNomi(S.giocatori).flatMap(g => g.cartelle.map(c => [c, g.nome]))));
  $('#b-stampa-tutte').addEventListener('click', () => stampa(Array.from({ length: S.mazzo }, (_, i) => [i + 1, ''])));
  async function stampa(quali) {
    const carte = quali.map(([c, nome]) => ({ numero: c, nome, righe: M.cartella(S.codice, c) }));
    const dati = cartellePdf(S.codice, carte), nome = `cartelle-tombola-${S.codice}.pdf`;
    if (scarica) { try { await scarica.save({ filename: nome, data: new Blob([dati], { type: 'application/pdf' }) }); } catch (e) { if (e?.code !== 'declined') avviso('Da qui il PDF non si riesce a salvare. Prova ad aprire la pagina dal browser.'); } return; }
    if (window.claude) return avviso('Da qui il PDF non si riesce a salvare. Prova ad aprire la pagina dal browser.');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dati], { type: 'application/pdf' })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }

  /* ---------- far entrare gli altri ---------- */
  let accesso;                      // chi può aprire la pagina, se si sa: owner, users, org, public
  let apriCondividi = null;
  window.claude?.use?.('ui').then(async ui => { if (ui) { const c = await ui.share({ change: s => { accesso = s ? s.access : undefined; if ($('#d-invita').open) invito(); } }); apriCondividi = () => c.set({ open: true }); } }).catch(() => { });
  const link = c => `${Incontro.pagina()}#p-${S.codice}${c?.length ? '-' + c.join('-') : ''}`;
  let invitato = '';
  function qr(testo) {
    const q = qrcode(0, 'M'); q.addData(testo); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 3} ${r + 3}h1v1h-1z`;
    return `<svg id="qr" viewBox="0 0 ${n + 6} ${n + 6}" role="img" aria-label="Codice QR del link" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#101f62"/></svg>`;
  }
  function invito() {
    const gente = conNomi(S.giocatori).filter(g => g.cartelle.length), uno = !Incontro.puoEntrare;
    $('#i-titolo').textContent = 'Fai entrare gli altri';
    let h = '';
    if (!Incontro.pagina()) h = '<p style="margin-top:8px">Il link compare quando la pagina è pubblicata.</p>';
    else if (uno && !gente.length) h = '<p style="margin-top:8px">Prima scegli le cartelle per chi gioca: a ogni nome corrisponde un link con le sue.</p>';
    else {
      const g = uno && (gente.find(x => x.id === invitato) || gente.at(-1)), l = link(g ? g.cartelle : null);
      invitato = g ? g.id : '';
      const testo = uno ? `Tombola! Codice partita ${S.codice}. Ognuno apre il suo link:\n` + gente.map(x => `${x.nome}: ${link(x.cartelle)}`).join('\n') : `Tombola! Apri il link, scrivi il tuo nome e scegli le cartelle: ${l}`;
      if (window.claude && accesso !== 'public') h += `<p class="avviso">${accesso ? 'Per ora la pagina non è aperta a tutti.' : 'Controlla che la pagina sia condivisa.'} Premi Condividi e scegli chiunque abbia il link, altrimenti agli altri non si apre.${apriCondividi ? '<br><button class="tasto" id="i-apri" style="margin-top:10px;width:100%">Condividi</button>' : ''}</p>`;
      if (uno) h += `<div class="scelte-riga" id="i-chi" style="margin-top:12px">${gente.map(x => `<label><input type="radio" name="chi" id="i-${x.id}" value="${x.id}" ${x.id === invitato ? 'checked' : ''}><span>${esc(x.nome)}</span></label>`).join('')}</div>`;
      h += qr(l) + `<p style="text-align:center">${uno ? `${esc(g.nome)} inquadra questo con la fotocamera e trova ${plurale(g.cartelle.length, 'la cartella', 'le cartelle')} ${elenco(g.cartelle.map(String))}.` : `Inquadrate questo con la fotocamera, scrivete il nome e scegliete le cartelle. Oppure aprite la pagina e mettete il codice <b>${S.codice}</b>.`}</p>`;
      h += `<div class="tasti"><a class="tasto blu" href="https://wa.me/?text=${encodeURIComponent(testo)}" target="_blank" rel="noopener">${icona('messaggio')}Su WhatsApp</a><button class="tasto chiaro" id="i-copia">${icona('copia')}Copia link</button></div><p class="collegamento" id="i-link" hidden>${esc(l)}</p>`;
      if (uno) h += `<p style="margin-top:12px;font-size:15.5px;line-height:1.3">Chi ha un account Claude vede anche i numeri in diretta. Gli altri ascoltano e coprono da sé, come alla tombola vera.</p>`;
    }
    $('#i-corpo').innerHTML = h;
  }
  $('#b-invita').addEventListener('click', () => { invito(); $('#d-invita').showModal(); });
  $('#i-corpo').addEventListener('change', e => { if (e.target.name === 'chi') { invitato = e.target.value; invito(); $('#i-' + invitato)?.focus(); } });
  $('#i-corpo').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'i-apri') apriCondividi?.();
    if (b.id === 'i-copia') {
      const t = $('#i-link').textContent;
      try { await navigator.clipboard.writeText(t); b.innerHTML = icona('copia') + 'Copiato'; } catch { $('#i-link').hidden = false; b.innerHTML = 'Tieni premuto e copia'; }
    }
  });

  /* ---------- opzioni ---------- */
  function disegnaOpzioni() {
    const host = ruolo === 'host', f = $('#f-opzioni'), via = host && S.estratti.length && !finita();
    const gruppo = (nome, titolo, voci, val) => `<fieldset class="gruppo"><legend>${titolo}</legend><div class="scelte-riga">${voci.map(([v, t]) => `<label><input type="radio" name="${nome}" id="o-${nome}-${v}" value="${v}" ${String(val) === String(v) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
    f.innerHTML = '<h2>Opzioni</h2>'
      + (!host && Q.diretta ? `<fieldset class="gruppo"><legend><label for="o-nome">Il tuo nome</label></legend><input id="o-nome" class="campo" maxlength="16" autocomplete="off" enterkeyhint="done" value="${esc(Q.nome)}"></fieldset>` : '')
      + (host ? gruppo('voce', 'Chi chiama i numeri', [['nicola', 'Nicola'], ['sara', 'Sara'], ['muta', 'Nessuna voce']], O.voce)
        + gruppo('auto', 'Estrazione automatica', [[0, 'Spenta'], [7, 'Ogni 7 s'], [11, 'Ogni 11 s']], O.auto) : '')
      + gruppo('segno', 'Con cosa si coprono i numeri', [['finestra', 'Finestrelle'], ['fagioli', 'Fagioli'], ['mandarino', 'Bucce']], O.segno)
      + `<fieldset class="gruppo"><label class="levetta"><input type="checkbox" id="o-suoni" ${O.suoni ? 'checked' : ''}><span>Suoni</span></label>`
      + (host ? `<br><label class="levetta"><input type="checkbox" id="o-tombolino" ${S.tombolino ? 'checked' : ''} ${via ? 'disabled' : ''}><span>Tombolino, un premio anche alla seconda tombola</span></label>` : '') + '</fieldset>';
    $('#b-nuova').hidden = !host; $('#b-nuova').closest('.foglio').querySelector('h3').textContent = host ? 'Finita la partita?' : 'Basta così?';
  }
  $('#f-opzioni').addEventListener('change', e => {
    const { name, id, value, checked } = e.target;
    if (name === 'voce') { O.voce = value; aggiornaVoce(); if (value !== 'muta') { audio(); parla(48, 'Quarantotto'); } }
    if (name === 'auto') { O.auto = +value; ferma(); }
    if (id === 'o-nome') { const x = Incontro.nome(value); if (x) { Q.nome = x; via?.entra(x); salva(); } }
    if (name === 'segno') O.segno = value;
    if (id === 'o-suoni') { O.suoni = checked; if (checked) suona('tac'); }
    if (id === 'o-tombolino') { S.tombolino = checked; salva(); trasmetti(); }
    salvaOpzioni();
  });
  function aggiornaVoce() { const b = $('#b-voce'), si = O.voce !== 'muta'; b.hidden = ruolo !== 'host'; b.innerHTML = icona(si ? 'voce' : 'muto'); b.setAttribute('aria-label', si ? 'Voce accesa, tocca per spegnerla' : 'Voce spenta, tocca per accenderla'); }
  $('#b-voce').addEventListener('click', () => { O.voceDi = O.voce !== 'muta' ? O.voce : O.voceDi; O.voce = O.voce !== 'muta' ? 'muta' : O.voceDi || 'nicola'; salvaOpzioni(); aggiornaVoce(); audio(); if (vista === 'opzioni') disegnaOpzioni(); });

  /* ---------- partita nuova ---------- */
  function apriNuova() {
    $('#n-testo').textContent = (inCorso() ? 'La partita in corso si chiude qui. ' : '') + 'Ognuno tiene le sue cartelle, oppure si rimettono tutte sul tavolo e si riscelgono.';
    $('#d-nuova').showModal();
  }
  function ricomincia(daCapo) {
    ferma();
    S.giocatori.forEach(g => { delete g.attesa; if (daCapo) g.cartelle = []; });
    Object.assign(S, { id: nuovoId(), estratti: [], premi: {}, segni: {} });
    salva(); trasmetti(); $('#d-nuova').close(); vai(S.giocatori.some(g => !g.cartelle.length) ? 'giocatori' : 'tabellone'); etichetta();
  }
  $('#n-stesse').addEventListener('click', () => ricomincia(false));
  $('#n-altre').addEventListener('click', () => ricomincia(true));
  $('#b-nuova').addEventListener('click', apriNuova);
  $('#b-casa').addEventListener('click', () => { ferma(); via?.chiudi(); via = null; try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch { } casa(); });

  /* ---------- rete ---------- */
  const pacco = () => ({ v: 2, id: S.id, codice: S.codice, mazzo: S.mazzo, estratti: S.estratti, premi: S.premi, giocatori: conNomi(S.giocatori).map(({ id, nome, cartelle, dev, attesa, n }) => ({ id, nome, cartelle, dev: dev || '', attesa: !!attesa, n: n || 0 })), posta: S.posta, unita: S.unita, tombolino: S.tombolino, fine: finita(), t: Date.now() });
  function trasmetti() { if (ruolo === 'host' && via) via.manda(pacco()); }
  let presto = 0; const trasmettiPresto = () => { clearTimeout(presto); presto = setTimeout(trasmetti, 500); };
  function apriRete() {
    via?.chiudi(); via = null; collegati = new Set(); inRete = false; statoRete();
    if (!Incontro.via) return;
    via = Incontro.via.tengo(S.codice, {
      rete: si => { inRete = si; statoRete(); },
      collegati: chi => { collegati = chi; statoRete(); if (vista === 'giocatori') disegnaGiocatori(); },
      entra: ({ dev, nome }) => {
        if (!dev) return;
        let g = S.giocatori.find(x => x.dev === dev);
        if (g) g.nome = nome || g.nome;
        else { if (S.giocatori.length >= 60) return; g = aggiungi({ dev, nome }); avviso(`${nome || 'Un giocatore'} ${g.attesa ? 'entra dalla prossima' : 'è a tavola'}`); }
        cambiato();
      },
      scelta: ({ dev, n, cartelle }) => {
        const g = S.giocatori.find(x => x.dev === dev);
        if (g && n > (g.n || 0)) {
          g.n = n;
          if (!S.estratti.length && !g.attesa) { g.cartelle = M.concedi(S.giocatori, g.id, cartelle, S.mazzo); S.mazzo = M.allarga(S.giocatori, S.mazzo); }
        }
        cambiato();
      }
    });
    trasmetti();
  }
  function cambiato() {
    salva(); trasmetti();
    if (vista === 'giocatori') disegnaGiocatori();
    if (vista === 'scegli') aggiornaScelta();
    if (vista === 'cartelle' && !S.estratti.length) disegnaCarte(); else premi();
  }
  function statoRete() {
    const s = $('#stato'), n = collegati.size;
    if (ruolo === 'host') { s.hidden = !(Incontro.puoEntrare && inRete); s.classList.toggle('vivo', n > 0); s.querySelector('span').textContent = n ? `${n} ${plurale(n, 'telefono', 'telefoni')}` : 'nessun telefono'; }
    else if (ruolo === 'ospite') { s.hidden = false; s.classList.toggle('vivo', !!Q.stato && inRete); s.querySelector('span').textContent = Q.stato && inRete ? 'in diretta' : 'partita ' + Q.codice; }
    else s.hidden = true;
  }

  /* ---------- il telefono di chi gioca ---------- */
  function segui() {
    via?.chiudi(); via = null; inRete = false; Q.stato = null; document.body.classList.remove('vivo');
    if (!Incontro.via) { statoRete(); return; }
    via = Incontro.via.seguo(Q.codice, { rete: si => { inRete = si; document.body.classList.toggle('vivo', !!Q.stato); statoRete(); }, stato: arriva });
  }
  function arriva(d) {
    const prima = Q.stato, primaVolta = !prima, nuova = Q.id && Q.id !== d.id, n = d.estratti.at(-1);
    if (nuova) { Q.segni = {}; if ($('#d-vince').open) $('#d-vince').close(); }
    Q.id = d.id; Q.stato = { ...d, codice: Q.codice };
    const g = io();
    if (Q.diretta && g) {
      Q.mie = g.cartelle; Q.nome = g.nome; Q.inAttesa = g.attesa;
      if (volute && g.n >= chiesto) {
        const no = volute.filter(c => !g.cartelle.includes(c)), di = no.length && d.giocatori.find(x => x.cartelle.includes(no[0]));
        volute = null; clearTimeout(ritenta);
        if (no.length) avviso(di ? `La ${no[0]} l’ha presa prima ${di.nome}` : `La ${no[0]} non si può prendere`);
      }
      Q.entrando?.(true);
    } else if (Q.diretta && !Q.entrando) { Q.mie = []; Q.inAttesa = false; volute = null; }
    document.body.classList.add('vivo'); statoRete(); salva();
    if (vista === 'entra') return;
    if (vista === 'scegli') { if (n || !g) vai('cartelle'); else aggiornaScelta(); return; }
    if (vista === 'cartelle' && Q.diretta && g && !n && !Q.mie.length && !Q.inAttesa && (nuova || primaVolta)) return vai('scegli');
    const uscito = !primaVolta && n && prima.estratti.at(-1) !== n;
    if (vista === 'cartelle') { if (primaVolta || nuova || !uscito) disegnaCarte(); else { pannello(); premi(); if (O.soleOspite) copri(n); } }
    if (vista === 'tabellone') { chiamata(uscito); griglia(uscito ? n : 0); premi(); }
    const vinti = primaVolta || nuova ? [] : Object.keys(d.premi).filter(k => !prima.premi[k]);
    if (vinti.length) setTimeout(() => { if (Q?.stato?.premi[vinti.at(-1)]) festa(vinti.at(-1), Q.stato, d.giocatori); }, 1900);
  }
  let altre = 24;
  function apriEntra(codice = '') {
    ruolo = 'ospite'; Q = Q || { codice, mie: [], segni: {}, nome: '' };
    document.body.classList.add('ospite');
    $('#e-codice').value = codice; $('#e-nome').value = Q.nome || ''; $('#e-errore').hidden = true;
    modoEntra(Incontro.puoEntrare);
    aggiornaVoce(); numeriEntra(); vai('entra');
  }
  /* col nome si entra in diretta; coi numeri si gioca anche se la rete non c'è */
  function modoEntra(diretto) {
    $('#e-diretto').hidden = !diretto; $('#e-mano').hidden = diretto; $('#e-cambia').hidden = !Incontro.puoEntrare;
    $('#e-cambia').textContent = diretto ? 'Ho già i numeri delle cartelle' : 'Scrivo il nome e le scelgo dal mazzo';
    $('#e-vai').textContent = diretto ? 'Scegli le cartelle' : 'Entra';
    $('#e-nota').textContent = diretto ? 'Il codice lo trovi sul telefono di chi tiene il tabellone.' : 'Codice e numeri te li dice chi tiene il tabellone.';
  }
  $('#e-cambia').addEventListener('click', () => { errore(''); modoEntra($('#e-diretto').hidden); });
  function numeriEntra() { $('#e-numeri').innerHTML = Array.from({ length: altre }, (_, i) => `<button type="button" data-c="${i + 1}" aria-pressed="${Q.mie.includes(i + 1)}">${i + 1}</button>`).join(''); }
  $('#e-altre').addEventListener('click', () => { altre += 24; numeriEntra(); });
  $('#e-numeri').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const c = +b.dataset.c, v = new Set(Q.mie); v.has(c) ? v.delete(c) : v.add(c); Q.mie = [...v].sort((a, b) => a - b); b.setAttribute('aria-pressed', v.has(c)); });
  $('#e-codice').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });
  const errore = t => { $('#e-errore').textContent = t; $('#e-errore').hidden = !t; };
  $('#f-entra').addEventListener('submit', async e => {
    e.preventDefault(); errore('');
    const codice = $('#e-codice').value;
    if (!/^\d{4}$/.test(codice)) return errore('Il codice ha quattro cifre: lo trovi sul telefono col tabellone.');
    audio();
    const diretto = !$('#e-diretto').hidden;
    if (!diretto && !Q.mie.length) return errore('Tocca almeno un numero di cartella.');
    if (diretto && !Incontro.nome($('#e-nome').value)) { $('#e-nome').focus(); return errore('Scrivi il tuo nome: compare a tutti quando vinci.'); }
    if (codice !== Q.codice) { Q.segni = {}; Q.id = ''; }
    Q.codice = codice; Q.diretta = diretto; document.activeElement?.blur?.();
    segui();
    if (diretto) {
      Q.nome = Incontro.nome($('#e-nome').value); Q.mie = [];
      const b = $('#e-vai'); b.disabled = true; b.textContent = 'Busco il tabellone…';
      const ok = await new Promise(r => {
        Q.entrando = r; const t = setInterval(() => via?.entra(Q.nome), 1000); setTimeout(() => r(false), 9000); Q.basta = () => clearInterval(t);
      });
      Q.basta(); delete Q.basta; delete Q.entrando; b.disabled = false; b.textContent = 'Scegli le cartelle';
      if (!ok) { via?.chiudi(); via = null; return errore(`Nessun tabellone risponde al codice ${codice}. Controlla il codice e che il telefono col tabellone sia acceso sulla partita.`); }
    }
    salva(); vai(diretto && !Q.mie.length && !Q.inAttesa && !Q.stato.estratti.length ? 'scegli' : 'cartelle');
  });

  /* ---------- finestre ---------- */
  function mostraNumero(n) {
    const su = P().estratti.indexOf(n);
    $('#d-figura .foglio').innerHTML = `${gettone(n)}<div class="fig-box">${figura(n)}</div><strong id="f-nome">${SMORFIA[n][0]}</strong><p>${SMORFIA[n][1]}</p><p style="font-size:16px;color:#43508c">${su < 0 ? 'Ancora nel panariello.' : `Uscito per ${su + 1}º.`}</p><button class="tasto blu" data-chiudi style="margin-top:8px">Chiudi</button>`;
    $('#d-figura').showModal();
  }
  $('#griglia').addEventListener('click', e => { const b = e.target.closest('.casella'); if (b) mostraNumero(+b.dataset.n); });
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-chiudi]'), d = e.target.closest('dialog'), v = e.target.closest('[data-vai]');
    if (v && ruolo) { ruolo === 'ospite' && v.dataset.vai === 'giocatori' || vai(v.dataset.vai); }
    if (c) { d.close(); if (c.dataset.poi === 'nuova') apriNuova(); if (c.dataset.poi === 'avanti') riparti(); }
    else if (d && e.target === d) d.close();
  });
  const riparti = () => { if (corre && !finita()) { clearTimeout(orologio); orologio = setTimeout(pesca, 900); } };
  $('#d-vince').addEventListener('close', () => { $('#coriandoli')?.remove(); if (vista === 'cartelle') disegnaCarte(); });
  let t = 0;
  function avviso(x) { const a = $('#avviso'); a.textContent = x; a.hidden = false; clearTimeout(t); t = setTimeout(() => { a.hidden = true; }, 2600); }
  $('#pesca').addEventListener('click', tocca);
  document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && ruolo === 'host' && vista === 'tabellone' && !document.querySelector('dialog[open]') && !e.target.closest('button,a,input,select')) { e.preventDefault(); tocca(); } });
  let largo = innerWidth >= 860;
  addEventListener('resize', () => { const l = innerWidth >= 860; if (l !== largo) { largo = l; if (vista === 'tabellone') chiamata(); } });

  /* ---------- casa ---------- */
  function casa() {
    ruolo = ''; document.body.classList.remove('ospite', 'vivo'); statoRete(); aggiornaVoce(); vai('casa');
    const p = leggi('tombola.partita', null), o = leggi('tombola.ospite', null), b = $('#b-riprendi');
    const mostra = (n, titolo, sotto, fai) => { b.hidden = false; b.innerHTML = `${gettone(n)}<span><strong>${titolo}</strong><span>${sotto}</span></span>`; b.onclick = () => { audio(); fai(); }; };
    b.hidden = true;
    if (p?.estratti?.length && !finita(p)) mostra(p.estratti.at(-1), 'Riprendi il tabellone', `Partita ${p.codice}, ${p.estratti.length} ${plurale(p.estratti.length, 'numero uscito', 'numeri usciti')}`, () => tengo(p));
    else if (o?.mie?.length && /^\d{4}$/.test(o.codice)) mostra(o.mie[0], 'Riprendi le cartelle', `Partita ${o.codice}`, () => ospite(o));
    else Incontro.recente().then(r => {
      if (!r || ruolo || !b.hidden) return;
      mostra(r.estratti.at(-1), 'Riprendi il tabellone', `Partita ${r.codice}, ${r.estratti.length} ${plurale(r.estratti.length, 'numero uscito', 'numeri usciti')}`, () => tengo({ ...partitaNuova(), ...r, giocatori: r.giocatori.map(({ attesa, dev, ...g }) => ({ ...g, ...(dev ? { dev } : {}), ...(attesa ? { attesa } : {}) })) }));
    });
  }
  function tengo(p) {
    const nuova = !p; S = p || partitaNuova(); S.segni ||= {}; S.mazzo = M.allarga(S.giocatori, Math.max(S.mazzo || 0, M.MAZZO)); ruolo = 'host';
    if (nuova && !Incontro.puoEntrare) S.giocatori.push({ id: 'b', nome: '', cartelle: [] });
    document.body.classList.remove('ospite', 'vivo'); aggiornaVoce(); etichetta(); apriRete();
    vai(S.estratti.length ? 'tabellone' : 'giocatori'); if (O.voce !== 'muta') prepara(O.voce);
  }
  function ospite(o) {
    ruolo = 'ospite'; document.body.classList.add('ospite'); aggiornaVoce();
    Q = { segni: {}, nome: '', id: '', ...o }; salva(); segui(); vai('cartelle');
  }
  $('#b-tengo').addEventListener('click', () => { audio(); const p = leggi('tombola.partita', null); tengo(p && !p.estratti?.length && p.codice ? p : null); });
  $('#b-entro').addEventListener('click', () => { audio(); Q = null; apriEntra(leggi('tombola.ospite', {}).codice || ''); });
  function dalLink() {
    const m = /^#p-(\d{4})((?:-\d{1,3})*)$/.exec(location.hash); if (!m) return false;
    const mie = m[2].split('-').filter(Boolean).map(Number).filter(x => x > 0 && x <= 900).slice(0, 24), o = leggi('tombola.ospite', null);
    if (mie.length) ospite(o && o.codice === m[1] && String(o.mie) === String(mie) ? o : { codice: m[1], mie });
    else if (o && o.codice === m[1] && o.diretta) ospite(o);
    else { Q = null; apriEntra(m[1]); }
    return true;
  }
  addEventListener('hashchange', dalLink);

  /* ---------- si parte ---------- */
  $('#insegna').innerHTML = $('#insegna-grande').innerHTML = insegna('TOMBOLA');
  $('#b-condividi').innerHTML = icona('condividi'); $$('[data-chiudi].chiudi').forEach(b => { b.innerHTML = icona('via'); });
  for (const [k, n] of [['tabellone', 'Tabellone'], ['cartelle', 'Cartelle'], ['giocatori', 'Giocatori'], ['opzioni', 'Opzioni']]) $(`#barra [data-vai=${k}]`).innerHTML = icona(k) + n;
  $('#b-tengo').innerHTML = `<svg class="fig" viewBox="0 0 190 190" aria-hidden="true"><use href="#panariello" x="10" width="170" height="190"/></svg><span><strong>Tengo il tabellone</strong><span>Estrae i numeri, li chiama a voce e trova chi vince</span></span>`;
  $('#b-entro').innerHTML = `<span>${figura(5)}</span><span><strong>Gioco le cartelle</strong><span>Entro in una partita col suo codice</span></span>`;
  const pos = (html, x, y, l, r = 0, p = 1) => html.replace(/^<(\w+)/, `<$1 style="--x:${x};--y:${y};--l:${l};--r:${r}deg;--p:${p}"`);
  const pezzo = (k, ...a) => pos(`<svg><use href="#${k}"/></svg>`, ...a);
  $('#scena').innerHTML = carta('2512', 4, 'Nonna', new Set(M.cartella('2512', 4).flat().filter((n, i) => n && i % 3 === 1)), { stato: false }).replace('style="', 'style="--x:0;--y:42;--r:-13deg;').replace(/<button/g, '<span').replace(/<\/button>/g, '</span>')
    + pezzo('panariello', 34, 0, 50, 17, .9) + pezzo('mandarino', 76, 54, 27, 8, .9) + pezzo('mandarino', 2, 4, 23, -24, .9)
    + [[25, 3, 34, 12, -14], [77, 27, 22, 11, 20], [90, 87, 32, 13, 12], [48, 62, 66, 15, -9], [13, 57, 85, 12, 16]].map(([n, x, y, l, r]) => pos(gettone(n), x, y, l, r)).join('')
    + [[82, 12, 8, 20], [90, 20, 7, -40], [29, 10, 7, 70], [77, 87, 8, -15], [87, 91, 7, 50], [48, 96, 7, 10]].map(([x, y, l, r]) => pezzo('fagiolo', x, y, l, r, 1.43)).join('');

  const parti = d => {
    if (d?.S && d.ruolo === 'host') { S = d.S; scrivi('tombola.partita', S); }
    Incontro.pronto.then(() => { if (ruolo === 'host') { apriRete(); if (vista === 'giocatori') disegnaGiocatori(); } else if (ruolo === 'ospite' && vista !== 'entra') segui(); });
    if (d?.ruolo === 'host' && d.S) return tengo(d.S);
    if (d?.ruolo === 'ospite' && d.Q?.mie?.length) return ospite(d.Q);
    if (!dalLink()) casa();
  };
  window.claude?.hot?.snapshot?.(() => ({ ruolo, S, Q: Q && { codice: Q.codice, mie: Q.mie, segni: Q.segni, nome: Q.nome, diretta: Q.diretta, id: Q.id } }));
  window.claude?.hot?.ready ? window.claude.hot.ready(parti) : parti(window.claude?.hot?.data ?? {});
  if (window.PROVA) window.PROVA({ get S() { return S; }, get Q() { return Q; }, get O() { return O; }, get ruolo() { return ruolo; }, get via() { return via; }, get collegati() { return collegati; }, pesca, festa, conNomi, vai, tengo, ospite, suono, conti });
}
