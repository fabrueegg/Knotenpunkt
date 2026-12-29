/* Als App: installieren, ohne Internet spielen, neue Versionen übernehmen. Nur auf der eigenen Webseite aktiv */
'use strict';
(() => {
  const $ = i => document.getElementById(i), app = matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches && !document.fullscreenElement;
  if (app) $('bVoll').hidden = true;
  if (!('serviceWorker' in navigator) || !(location.hostname.endsWith('github.io') || location.hostname === 'localhost')) return;
  let frage = null, neu = null, laedt = false; const zeig = () => { $('bApp').hidden = !frage; $('bNeu').hidden = !neu; $('appR').hidden = !frage && !neu; };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); frage = e; zeig(); });
  addEventListener('appinstalled', () => { frage = null; zeig(); });
  $('bApp').onclick = async () => { const f = frage; if (!f) return; frage = null; f.prompt(); await f.userChoice; zeig(); };
  const nimm = w => { laedt = true; w.postMessage('nimm'); };
  $('bNeu').onclick = () => { const b = $('bNeu'); if (document.querySelector('#mliste [data-s=""]') && !b.classList.contains('warnt')) { b.classList.add('warnt'); b.textContent = 'Die Story bleibt gespeichert, ein freies Spiel musst du vorher sichern. Nochmals tippen'; return; } nimm(neu); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (laedt) { laedt = false; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    if (r.waiting && navigator.serviceWorker.controller) return nimm(r.waiting); // beim Start gleich die neue Version
    const horch = w => { if (!w || !navigator.serviceWorker.controller) return; const da = () => { if (w.state === 'installed') { neu = w; zeig(); } }; w.addEventListener('statechange', da); da(); };
    horch(r.installing); r.addEventListener('updatefound', () => horch(r.installing)); r.update().catch(() => {});
    let t = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - t > 18e5) { t = Date.now(); r.update().catch(() => {}); } });
  }).catch(() => {});
})();
