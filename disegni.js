/* Tutto quello che si vede disegnato: panariello, mandarini, fagioli, icone.
   I disegni finiscono in un foglio nascosto e si richiamano con <use href="#nome">. */
(function () {
  'use strict';
  const misto = (a, b, t) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  /* luce da sinistra in alto: 1 = pieno sole, 0 = ombra */
  const vimini = l => l > .5 ? misto('#d59a4b', '#f8d596', (l - .5) * 2) : misto('#7d4d1d', '#d59a4b', l * 2);
  const n = x => +x.toFixed(1);

  function panariello() {
    const prof = [[50, 41], [62, 43], [84, 63], [110, 80], [140, 88], [168, 86], [192, 76], [212, 62]];
    const largo = y => {
      for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) {
        const [a, b] = prof[i - 1], [c, d] = prof[i], t = (y - a) / (c - a);
        return b + (d - b) * t * t * (3 - 2 * t);
      }
      return 62;
    };
    let s = '<path d="M69 50C69 66 48 80 34 106 18 136 18 170 34 196c8 14 24 24 76 24s68-10 76-24c16-26 16-60 0-90-14-26-35-40-35-56z" fill="#5d3512"/>';
    for (let r = 0, y = 62; y < 208; y += 10.6, r++) {
      const m = largo(y);
      for (let g = -81 + (r % 2 ? 9 : 0); g <= 82; g += 18) {
        const t = g * Math.PI / 180, x = 110 + m * Math.sin(t), luce = Math.max(0, Math.cos(t + .62));
        const rx = Math.max(1.4, m * Math.cos(t) * .165 + 1.2);
        s += `<ellipse cx="${n(x)}" cy="${n(y + 9 * Math.cos(t))}" rx="${n(rx)}" ry="5.3" fill="${vimini(luce * (.96 - r * .014))}"/>`;
        if (luce > .55 && Math.abs(g) < 72) s += `<ellipse cx="${n(x - rx * .1)}" cy="${n(y + 9 * Math.cos(t) - 2)}" rx="${n(rx * .62)}" ry="1.3" fill="#fff3d2" opacity=".55"/>`;
      }
    }
    const treccia = (cx, cy, a, b, da, fino, passo, gr) => {
      let o = '';
      for (let g = da; g <= fino; g += passo) {
        const t = g * Math.PI / 180, x = cx + a * Math.cos(t), y = cy + b * Math.sin(t);
        const l = .52 - .42 * Math.cos(t);
        o += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${gr}" ry="${n(gr * .58)}" transform="rotate(${n(-34 * Math.sin(t) + (Math.sin(t) > 0 ? 8 : -8))} ${n(x)} ${n(y)})" fill="${vimini(l)}" stroke="#5d3512" stroke-width="1.1"/>`;
      }
      return o;
    };
    const legnetto = (x, y, r, num) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#d-legno)" stroke="#8a5a22" stroke-width="1"/><circle cx="${x}" cy="${y}" r="${r * .78}" fill="none" stroke="#b0122a" stroke-opacity=".5"/><text x="${x}" y="${y + r * .36}" text-anchor="middle" font-family="'Alfa Slab One',serif" font-size="${r}" fill="#b0122a">${num}</text>`;
    s += treccia(110, 208, 66, 13, 0, 180, 15, 8);
    /* nastro */
    s += '<path d="M66 66c16 12 72 12 88 0l3 12c-20 13-74 13-94 0z" fill="#1b2f8a"/><path d="M66 66c16 12 72 12 88 0l1 4c-18 12-72 12-90 0z" fill="#4a63cf"/>';
    s += '<path d="M150 74c12-20 34-24 38-14 4 9-14 19-38 14zM150 76c6 20 24 30 32 24 8-7-8-22-32-24z" fill="#24409f"/><path d="M150 74c12-12 26-16 30-11-6 6-16 11-30 11z" fill="#4a63cf"/><path d="M146 82c2 22-4 38-12 50l13-4 7 11c8-18 8-38 2-56z" fill="#1b2f8a"/><circle cx="149" cy="76" r="7.5" fill="#4a63cf"/>';
    /* bocca con i numeri che spuntano */
    s += treccia(110, 48, 47, 13, 180, 360, 15, 8);
    s += '<ellipse cx="110" cy="49" rx="42" ry="11" fill="#3b1f08"/>';
    s += `<g clip-path="url(#d-bocca)">${legnetto(90, 46, 15, 25)}${legnetto(131, 45, 15, 71)}${legnetto(111, 41, 16, 48)}</g>`;
    s += treccia(110, 48, 47, 13, 0, 180, 15, 8);
    return s;
  }

  const mandarino = `
    <circle cx="60" cy="68" r="48" fill="url(#d-mand)"/>
    <path d="M60 116a48 48 0 0 0 48-48c0-16-8-30-19-39 10 34-13 66-57 74 8 8 17 13 28 13z" fill="#c9480a" opacity=".42"/>
    ${[[34, 60], [44, 78], [30, 80], [58, 92], [72, 74], [84, 60], [80, 88], [50, 54], [94, 76], [66, 106], [44, 100], [70, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#d8590c" opacity=".7"/>`).join('')}
    <path d="M26 52c5-12 14-19 26-21" fill="none" stroke="#ffe2a8" stroke-width="7" stroke-linecap="round" opacity=".75"/>
    <path d="M60 34l5-9 3 9 9-1-6 7 6 6-9 0-3 8-5-7-9 2 4-8-7-6z" fill="#2f7a48"/>
    <path d="M62 30C58 8 78-6 112 2c-4 26-24 38-50 28z" fill="#2f7a48"/><path d="M62 30C74 12 92 4 112 2c-4 26-24 38-50 28z" fill="#1f5c38"/><path d="M64 29C78 16 92 8 108 4" stroke="#7fbf83" stroke-width="1.6" fill="none"/>`;

  const fagiolo = `
    <path d="M5 21C4 9 15 2 26 6c5 2 8 4 13 1 8-5 19 0 20 11 1 13-12 22-28 22S6 33 5 21z" fill="#ecd3bd"/>
    <path d="M59 18c1 13-12 22-28 22S6 33 5 21c7 9 16 11 27 10 12-1 21-4 27-13z" fill="#c4977f"/>
    <path d="M13 12c4-3 9-3 9 0s-8 5-9 3-2-2 0-3zM43 11c5-1 8 2 7 4s-8 1-9-1 0-3 2-3zM16 23c3-1 7 1 6 3s-6 2-8 0 0-3 2-3zM30 14c4-1 6 1 5 4s-6 2-7 0 0-3 2-4zM33 25c4-1 8 1 7 3s-7 3-8 1-1-3 1-4zM48 21c3-1 6 0 5 3s-6 3-7 1 0-4 2-4z" fill="#8f2438"/>
    <path d="M11 13c3-4 8-5 13-4M44 9c4-2 8-1 10 2" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".75"/>`;

  const buccia = `
    <path d="M4 40C4 20 18 5 40 5c14 0 20 9 15 18-3 5-1 9 1 14 4 11-10 20-27 20C15 57 4 52 4 40z" fill="#ffe9c4"/>
    <path d="M4 38C5 19 18 5 40 5c13 0 18 8 13 16-4 6-5 9-2 15 4 10-9 16-24 15C13 50 4 48 4 38z" fill="#ff962a"/>
    <path d="M4 38c0 10 9 12 23 13 15 1 28-5 24-15-7 7-16 9-27 8-9 0-16-1-20-6z" fill="#e36c0e"/>
    <path d="M12 26C17 17 26 12 38 12" stroke="#ffd48a" stroke-width="4" stroke-linecap="round" fill="none" opacity=".85"/>
    ${[[22, 26], [32, 21], [44, 18], [17, 35], [28, 34], [38, 30], [42, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#d85f08"/>`).join('')}`;

  /* icone a tratto, 24x24 */
  const I = {
    tabellone: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.3h18M3 14.6h18M9 4v16M15 4v16"/>',
    cartelle: '<rect x="2.5" y="7" width="15" height="11" rx="2"/><path d="M6.5 7V6a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-2M6 11h3M12 11h2.5M6 14.5h2M11 14.5h3"/>',
    giocatori: '<circle cx="9" cy="8.2" r="3.4"/><path d="M2.8 19.5c.5-4 3-6 6.200-6s5.700 2 6.200 6M15.500 5.200a3.200 3.200 0 0 1 0 6M17.500 13.900c2.200.600 3.500 2.500 3.800 5.600"/>',
    opzioni: '<path d="M4 7h9M18.500 7H20M4 17h2M11.500 17H20"/><circle cx="15.700" cy="7" r="2.600"/><circle cx="8.700" cy="17" r="2.600"/>',
    voce: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.300 4.300 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
    muto: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
    condividi: '<path d="M12 15V3.500M8 7.200l4-3.800 4 3.800M6.500 11H5v9.500h14V11h-1.500"/>',
    qr: '<rect x="3.500" y="3.500" width="6.500" height="6.500" rx="1"/><rect x="14" y="3.500" width="6.500" height="6.500" rx="1"/><rect x="3.500" y="14" width="6.500" height="6.500" rx="1"/><path d="M14 14h2.500v2.500M20.500 14v3M14 20.500h2.500M20.500 20.500h-1"/>',
    stampa: '<path d="M7 9V3.500h10V9M7 17H4.500a1.500 1.500 0 0 1-1.500-1.500v-5A1.500 1.500 0 0 1 4.500 9h15a1.500 1.500 0 0 1 1.500 1.500v5a1.500 1.500 0 0 1-1.500 1.500H17"/><path d="M7 14h10v6.500H7z"/>',
    piu: '<path d="M12 5v14M5 12h14"/>', meno: '<path d="M5 12h14"/>', via: '<path d="M6 6l12 12M18 6L6 18"/>',
    copia: '<rect x="8.500" y="8.500" width="12" height="12" rx="2"/><path d="M15.500 8.500v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    messaggio: '<path d="M4 5.500h16v11H11l-4.500 4v-4H4z"/>'
  };

  let f = '';
  for (let i = 1; i <= 90; i++) f += `<symbol id="f${i}" viewBox="0 0 512 512"><g fill="currentColor">${SMORFIA[i][2]}</g></symbol>`;
  for (const k in I) f += `<symbol id="i-${k}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[k]}</g></symbol>`;
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="d-legno" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#ffefcc"/><stop offset=".42" stop-color="#f1ca8a"/><stop offset="1" stop-color="#bf8340"/></radialGradient>
    <radialGradient id="d-mand" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#ffc25e"/><stop offset=".5" stop-color="#ff932a"/><stop offset="1" stop-color="#e2660d"/></radialGradient>
    <clipPath id="d-bocca"><path d="M60 0h100v49a42 11 0 0 1-92 0H60z"/></clipPath></defs>
    <symbol id="panariello" viewBox="10 14 190 212">${panariello()}</symbol>
    <symbol id="mandarino" viewBox="6 -4 112 124">${mandarino}</symbol>
    <symbol id="fagiolo" viewBox="4 0 60 42">${fagiolo}</symbol>
    <symbol id="buccia" viewBox="2 0 60 60">${buccia}</symbol>${f}</svg>`);

  window.icona = (k, c = '') => `<svg class="ico ${c}" aria-hidden="true"><use href="#i-${k}"/></svg>`;
  /* figura della smorfia stampata a due colori: prima il mandarino, un po' fuori registro, poi il blu */
  window.figura = k => `<svg class="fig" viewBox="-4 -4 536 532" aria-hidden="true"><use class="fuori" href="#f${k}" width="512" height="512"/><use href="#f${k}" width="512" height="512"/></svg>`;
})();
