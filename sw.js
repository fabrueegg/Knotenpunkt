/* Offline-Speicher der App. VERSION und DATEIEN schreibt version.py, nicht von Hand ändern */
const VERSION = 'd3527c16ae';
const DATEIEN = ["app.js", "ausbau.js", "bauhilfe.js", "bauten.js", "depot.js", "depotbild.js", "detail.js", "fahrzeuge.js", "flotte.js", "gelaende.js", "geld.js", "haeuser.js", "himmel.js", "icon-192.png", "icon-512.png", "icon-maske.png", "index.html", "koepfe.js", "lastwagen.js", "lehre.js", "leute.js", "manifest.webmanifest", "markt.js", "natur.js", "natur2.js", "ortsbild.js", "signale.js", "sim.js", "spiel.js", "stadt.js", "story.js", "strassen.js", "strassenbild.js", "strom.js", "style.css", "three.min.js", "verlad.js", "wege.js", "welt-daten.js", "welt.js", "welt2.js", "wetter.js", "zentrale.js", "zuege.js"];
const LAGER = 'knotenpunkt-' + VERSION, SCHRIFT = 'knotenpunkt-schrift';

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(LAGER);
  await Promise.all(DATEIEN.map(async f => {
    const r = await fetch(`${f}?v=${VERSION}`, { cache: 'reload' }); // ?v= umgeht alte Zwischenspeicher
    if (!r.ok) throw Error(f);
    await c.put(f, r);
  }));
})()));
self.addEventListener('message', e => { if (e.data === 'nimm') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('knotenpunkt-') && k !== LAGER && k !== SCHRIFT) await caches.delete(k);
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith((async () => {
    const c = await caches.open(SCHRIFT), da = await c.match(e.request); if (da) return da;
    const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r;
  })());
  const basis = new URL('./', self.location).href; if (!u.href.startsWith(basis)) return;
  const f = u.pathname.slice(new URL(basis).pathname.length) || 'index.html';
  if (DATEIEN.includes(f)) e.respondWith(caches.open(LAGER).then(c => c.match(f)).then(r => r || fetch(e.request)));
});
