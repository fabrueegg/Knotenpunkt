/* Offline-Speicher der App. VERSION und DATEIEN schreibt version.py, nicht von Hand ändern */
const VERSION = '68ad74fd48';
const DATEIEN = ["app.js", "ausbau.js", "bauhilfe.js", "bauten.js", "depot.js", "depotbild.js", "detail.js", "dreh.js", "drehbild.js", "fahrzeuge.js", "flotte.js", "flur.js", "gelaende.js", "geld.js", "gueterwagen.js", "haeuser.js", "himmel.js", "icon-192.png", "icon-512.png", "icon-maske.png", "index.html", "inter.woff2", "kacheln.js", "koepfe.js", "lastwagen.js", "lehre.js", "leute.js", "manifest.webmanifest", "markt.js", "messlauf.js", "natur.js", "natur2.js", "ortsbild.js", "schilder.js", "signale.js", "sim.js", "spiel.js", "stadt.js", "story.js", "strassen.js", "strassenbild.js", "strom.js", "style.css", "testland-stand.js", "testland.js", "three.min.js", "verlad.js", "vorplatz.js", "wege.js", "welt-daten.js", "welt.js", "welt2.js", "wetter.js", "zentrale.js", "zuege.js"];
const LAGER = 'knotenpunkt-' + VERSION;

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
  for (const k of await caches.keys()) if (k.startsWith('knotenpunkt-') && k !== LAGER) await caches.delete(k);
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const basis = new URL('./', self.location).href; if (!u.href.startsWith(basis)) return;
  const f = u.pathname.slice(new URL(basis).pathname.length) || 'index.html';
  if (DATEIEN.includes(f)) e.respondWith(caches.open(LAGER).then(c => c.match(f)).then(r => r || fetch(e.request)));
});
