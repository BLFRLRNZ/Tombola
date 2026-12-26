/* Il punto d'incontro tra i telefoni. Il telefono col tabellone manda sempre lo stato intero
   della partita, gli altri lo ricevono: se un messaggio si perde, il successivo rimette tutto a posto.
   - Fuori da Claude usa Supabase Realtime: nessun account, chi ha il codice entra.
   - Dentro Claude usa i dati della pagina: li vede chi ha un account Claude.
   - Senza né l'uno né l'altro si gioca lo stesso, ascoltando i numeri. */
window.Incontro = (() => {
  'use strict';
  const SUPABASE = { url: 'https://bkouwunvgcyjgqxyhfki.supabase.co', chiave: 'sb_publishable_qwx4ujgXQb9nR3K3ykm35A_qIbbNs-4' };
  const PAGINA_CLAUDE = 'https://claude.ai/artifact/V78dfYXhw4cMuVXRwgtY2j';

  const casuale = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  let uid;
  try { uid = localStorage.getItem('tombola.io') || casuale(); localStorage.setItem('tombola.io', uid); } catch { uid = casuale(); }

  /* Quello che arriva da fuori non è mai fidato: si tiene solo ciò che ha la forma giusta. */
  const id = s => String(s ?? '').replace(/[^\w-]/g, '').slice(0, 24);
  const nome = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
  const interi = (v, max, quanti) => Array.isArray(v) ? [...new Set(v.filter(x => Number.isInteger(x) && x >= 1 && x <= max))].slice(0, quanti) : [];
  function pulisci(d) {
    if (!d || typeof d !== 'object') return null;
    const premi = {};
    for (const p of Motore.PREMI) {
      const x = d.premi && d.premi[p.id];
      if (x && Array.isArray(x.chi)) premi[p.id] = {
        a: Number.isInteger(x.a) ? x.a : 0,
        chi: x.chi.slice(0, 60).map(k => ({ g: id(k?.g), nome: nome(k?.nome), c: interi([k?.c], 900, 1)[0] || 1, r: [0, 1, 2].includes(k?.r) ? k.r : -1 }))
      };
    }
    return {
      id: id(d.id), estratti: interi(d.estratti, 90, 90), premi,
      giocatori: (Array.isArray(d.giocatori) ? d.giocatori : []).slice(0, 80).map(g => ({ id: id(g?.id), nome: nome(g?.nome), dev: id(g?.dev), attesa: !!g?.attesa, n: +g?.n || 0, cartelle: interi(g?.cartelle, 900, 24) })),
      mazzo: Math.max(0, Math.min(240, Math.round(+d.mazzo) || 0)),
      posta: Math.max(0, Math.min(100000, Math.round(+d.posta) || 0)), unita: d.unita === 'fagioli' ? 'fagioli' : 'euro',
      tombolino: !!d.tombolino, fine: !!d.fine, t: +d.t || 0
    };
  }

  /* ---------- Supabase ---------- */
  let sb;
  const conSupabase = () => sb ||= new Promise((ok, no) => {
    if (window.supabase) return ok();
    const s = document.createElement('script');
    s.src = 'supabase.js'; s.onload = ok; s.onerror = no; document.head.append(s);
  }).then(() => window.supabase.createClient(SUPABASE.url, SUPABASE.chiave, { auth: { persistSession: false, autoRefreshToken: false } }));

  function canale(codice, collegato, prepara) {
    let ch, chiuso = false;
    conSupabase().then(c => {
      if (chiuso) return;
      ch = c.channel('tombola-' + codice, { config: { broadcast: { self: false }, presence: { key: uid } } });
      prepara(ch);
      ch.subscribe(st => { if (!chiuso) collegato(st === 'SUBSCRIBED', ch); });
    }).catch(() => collegato(false));
    return {
      manda: (event, payload) => ch && ch.state === 'joined' ? ch.send({ type: 'broadcast', event, payload }).catch(() => {}) : null,
      chiudi: () => { chiuso = true; if (ch) conSupabase().then(c => c.removeChannel(ch)).catch(() => {}); }
    };
  }
  const viaSupabase = {
    tengo(codice, { entra, scelta, collegati, rete }) {
      let ultimo = null;
      const c = canale(codice, (si, ch) => { rete(si); if (si) { ch.track({ r: 'tabellone' }); if (ultimo) c.manda('stato', ultimo); } }, ch => ch
        .on('broadcast', { event: 'ciao' }, () => ultimo && c.manda('stato', ultimo))
        .on('broadcast', { event: 'entra' }, ({ payload: p }) => entra({ dev: id(p?.dev), nome: nome(p?.nome) }))
        .on('broadcast', { event: 'scelta' }, ({ payload: p }) => scelta({ dev: id(p?.dev), n: +p?.n || 0, cartelle: interi(p?.cartelle, 240, 24) }))
        .on('presence', { event: 'sync' }, () => collegati(new Set(Object.keys(ch.presenceState()).filter(k => k !== uid)))));
      return { manda: s => { ultimo = s; c.manda('stato', s); }, chiudi: c.chiudi };
    },
    seguo(codice, { stato, rete }) {
      let sentito = false, giri = 0;
      const saluta = () => c.manda('ciao', { dev: uid });
      const c = canale(codice, (si, ch) => { rete(si && sentito); if (si) { ch.track({ r: 'gioco' }); saluta(); } }, ch => ch
        .on('broadcast', { event: 'stato' }, ({ payload }) => { const d = pulisci(payload); if (d) { sentito = true; rete(true); stato(d); } }));
      const ritmo = setInterval(() => { if (!sentito && giri++ < 60) saluta(); }, 2500);
      /* il telefono è rimasto in tasca: al ritorno si risaluta finché il tabellone non risponde */
      const torna = () => { if (!document.hidden) { sentito = false; giri = 0; saluta(); } };
      document.addEventListener('visibilitychange', torna);
      return {
        entra: n => c.manda('entra', { dev: uid, nome: n }),
        scelta: (cartelle, n) => c.manda('scelta', { dev: uid, cartelle, n }),
        chiudi: () => { clearInterval(ritmo); document.removeEventListener('visibilitychange', torna); c.chiudi(); }
      };
    }
  };

  /* ---------- dentro Claude ---------- */
  let db = null;
  const viaClaude = {
    tengo(codice, { rete }) {
      let scrive = false, prossimo = null, rotto = false;
      const manda = async s => {
        if (rotto) return;
        prossimo = s;
        if (scrive) return;
        scrive = true;
        while (prossimo && !rotto) {
          const x = prossimo; prossimo = null;
          try { await db.doc('partite/' + codice).set(x); rete(true); }
          catch (e) { if (['invalid_argument', 'revoked', 'not_granted', 'quota_exceeded'].includes(e?.code)) { rotto = true; rete(false); } }
        }
        scrive = false;
      };
      return { manda, chiudi() { rotto = true; } };
    },
    seguo(codice, { stato, rete }) {
      const basta = db.doc('partite/' + codice).onSnapshot(s => {
        const d = s.exists && pulisci(s.data());
        if (d) { rete(true); stato(d); }
      }, () => rete(false));
      return { entra() {}, scelta() {}, chiudi: basta };
    }
  };

  const io = { uid, tipo: '', via: null, puoEntrare: false, nome, pagina: () => window.claude ? PAGINA_CLAUDE : location.href.split('#')[0] };
  io.pronto = (async () => {
    if (window.claude?.use) {
      try { db = await window.claude.use('db'); } catch { db = null; }
      if (db) { io.tipo = 'claude'; io.via = viaClaude; }
    } else if (SUPABASE.url) { io.tipo = 'supabase'; io.via = viaSupabase; io.puoEntrare = true; }
    return io.tipo;
  })();
  /* L'ultima partita lasciata a metà, se il telefono ha perso la memoria. Solo dentro Claude, solo per chi possiede la pagina. */
  io.recente = async () => {
    await io.pronto;
    if (io.tipo !== 'claude') return null;
    try {
      const u = await window.claude.use('user');
      if (!u || !await u.isOwner()) return null;
      const q = await db.collection('partite').orderBy('t', 'desc').limit(1).get();
      const doc = q.docs[0], d = doc && pulisci(doc.data());
      return d && d.estratti.length && !d.fine && Date.now() - d.t < 12 * 36e5 ? { codice: doc.id, ...d } : null;
    } catch { return null; }
  };
  return io;
})();
