/* Tiene in memoria la tombola: una volta aperta, si gioca anche senza rete.
   Quando cambi i file, cambia il numero qui sotto. */
const VERSIONE = 'tombola-1';
const FILE = ['./', 'index.html', 'qrcode.js', 'motore.js', 'smorfia.js', 'disegni.js', 'stampa.js', 'incontro.js', 'gioco.js', 'supabase.js',
  'voce/indice.json', 'voce/nicola.mp3', 'voce/sara.mp3', 'manifest.webmanifest', 'icone/192.png'];
addEventListener('install', e => e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSIONE).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const mio = u.origin === location.origin, caratteri = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!mio && !caratteri) return;
  /* prima la rete, così le novità arrivano subito; se manca, la copia. Voci e caratteri non cambiano: prima la copia. */
  const fermo = caratteri || u.pathname.endsWith('.mp3');
  const metti = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSIONE).then(k => k.put(e.request, c)); } return r; };
  e.respondWith(fermo
    ? caches.match(e.request).then(c => c || fetch(e.request).then(metti))
    : fetch(e.request).then(metti).catch(() => caches.match(e.request, { ignoreSearch: true }).then(c => c || caches.match('./'))));
});
