/* Cartelle di carta: scrive il PDF riga per riga, sei cartelle per foglio A4 orizzontale. */
(function (radice) {
  'use strict';
  const SPECIALI = { '’': '\\222', '‘': '\\221', '“': '\\223', '”': '\\224', '–': '\\226', '…': '\\205', '€': '\\200' };
  const testo = s => [...String(s)].map(c => {
    const k = c.codePointAt(0);
    if (SPECIALI[c]) return SPECIALI[c];
    if (c === '(' || c === ')' || c === '\\') return '\\' + c;
    return k >= 32 && k < 127 ? c : k >= 160 && k < 256 ? '\\' + k.toString(8).padStart(3, '0') : '?';
  }).join('');
  const n = x => +x.toFixed(2);

  /* carte: [{ numero, nome, righe: 3x9 }] */
  function cartellePdf(codice, carte) {
    const W = 842, H = 595, M = 28, GX = 26, GY = 20, w = (W - 2 * M - GX) / 2, h = (H - 2 * M - 2 * GY) / 3, testa = 23, cw = w / 9, ch = (h - testa) / 3;
    const pagine = [];
    for (let p = 0; p < carte.length; p += 6) {
      let s = '0.6 0.65 0.8 RG 0.5 w [4 4] 0 d ';
      s += `${W / 2} 12 m ${W / 2} ${H - 12} l S `;
      for (let i = 1; i < 3; i++) { const y = n(M + i * h + (i - .5) * GY); s += `12 ${y} m ${W - 12} ${y} l S `; }
      s += '[] 0 d\n';
      carte.slice(p, p + 6).forEach((k, i) => {
        const x = M + (i % 2) * (w + GX), y = H - M - Math.floor(i / 2) * (h + GY) - h;
        s += '0.106 0.184 0.541 rg 0.106 0.184 0.541 RG\n';
        s += `BT /F1 13 Tf ${n(x + 1)} ${n(y + h - 15)} Td (Cartella ${k.numero}) Tj ET `;
        s += `BT /F2 13 Tf ${n(x + 98)} ${n(y + h - 15)} Td (${testo(k.nome)}) Tj ET `;
        s += `BT /F2 9.5 Tf ${n(x + w - 98)} ${n(y + h - 15)} Td (Tombola, partita ${testo(codice)}) Tj ET\n`;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
          const v = k.righe[r][c], cx = x + c * cw, cy = y + (2 - r) * ch, mx = cx + cw / 2, my = cy + ch / 2;
          if (v) {
            const t = String(v), g = 27;
            s += `0.063 0.122 0.384 rg BT /F1 ${g} Tf ${n(mx - t.length * .556 * g / 2)} ${n(my - g * .36)} Td (${t}) Tj ET\n`;
          } else {
            s += `0.918 0.933 0.988 rg ${n(cx)} ${n(cy)} ${n(cw)} ${n(ch)} re f 0.78 0.82 0.95 rg `;
            const a = 9, b = 2.6, pt = [[0, a], [b, b], [a, 0], [b, -b], [0, -a], [-b, -b], [-a, 0], [-b, b]];
            s += pt.map(([dx, dy], j) => `${n(mx + dx)} ${n(my + dy)} ${j ? 'l' : 'm'}`).join(' ') + ' f\n';
          }
        }
        s += '0.106 0.184 0.541 RG 0.7 w ';
        for (let c = 1; c < 9; c++) s += `${n(x + c * cw)} ${n(y)} m ${n(x + c * cw)} ${n(y + 3 * ch)} l S `;
        for (let r = 1; r < 3; r++) s += `${n(x)} ${n(y + r * ch)} m ${n(x + w)} ${n(y + r * ch)} l S `;
        s += `1.8 w ${n(x)} ${n(y)} ${n(w)} ${n(3 * ch)} re S\n`;
      });
      pagine.push(s);
    }
    const ogg = ['<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Count ${pagine.length} /Kids [${pagine.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
    pagine.forEach((s, i) => ogg.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      `<< /Length ${s.length} >>\nstream\n${s}\nendstream`));
    let pdf = '%PDF-1.4\n';
    const dove = ogg.map((o, i) => { const q = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return q; });
    const xref = pdf.length;
    pdf += `xref\n0 ${ogg.length + 1}\n0000000000 65535 f \n` + dove.map(q => String(q).padStart(10, '0') + ' 00000 n \n').join('');
    pdf += `trailer\n<< /Size ${ogg.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return Uint8Array.from(pdf, c => c.charCodeAt(0));
  }
  radice.cartellePdf = cartellePdf;
  if (typeof module !== 'undefined') module.exports = cartellePdf;
})(typeof globalThis !== 'undefined' ? globalThis : this);
