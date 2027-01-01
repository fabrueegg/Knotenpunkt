'use strict';
/* Knotenpunkt – Leistungstest: feste Kamerafahrt durch die fertige Sandbox, misst Bildzeiten, Rechenzeit und Bauzeiten.
   Alles bleibt auf dem Gerät, das Ergebnis gibt man selbst als Text oder Bildschirmfoto weiter. */
const Messlauf = {
  VERSION: 'Prototyp 35', an: false,
  /* n: Name, d: Dauer in s, f: Kamera (t von 0 bis 1), pr: Anteil der vollen Schärfe, 'auto' = Regelung wie im Spiel */
  szenen() {
    const S = (k, x, y, d, yaw, p) => Object.assign(k, { x, y, d, yaw, p, f: null }), tag = g => { g.ed = { h: 11, art: 'klar', kraft: 1, temp: 15, liegt: 0, andrang: 1 }; }, nacht = g => { g.ed = { h: 22, art: 'regen', kraft: 1, temp: 8, liegt: 0, andrang: 1 }; };
    const fahrt = (k, t) => S(k, 7000 + t * 900, -340 + Math.sin(t * 5) * 120, 420, .3 + t * .9, .5);
    return [
      { n: 'Bahnhof, ruhig', d: 5, ein: tag, f: k => S(k, 60, -110, 560, .55, .4) },
      { n: 'Bahnhof, ganz nah', d: 6, f: (k, t) => S(k, -120 + t * 240, -6, 60, 1.2 + t * .5, .2) },
      { n: 'Stadt, Überflug', d: 7, f: fahrt },
      { n: 'Zug verfolgen', d: 7, ein: (g, M) => { M.zug = g.zuege.filter(z => !z.park && z.v > 15).sort((a, b) => b.v - a.v)[0]?.id; }, f: (k, t, g, W, M) => { const z = g.zuege.find(z => z.id === M.zug), q = z && W.ort(g, z, z.h - z.T.len / 2); if (q) S(k, q.x, q.y, 260, .8 + t * .6, .3); else fahrt(k, t); } },
      { n: 'Drehscheibe', d: 5, f: (k, t) => S(k, -1560, 235, 190, t * 1.4, .55) },
      { n: 'Schnell schwenken', d: 7, f: (k, t) => S(k, -9000 + t * 9000, -200, 900, .2, .6) },
      { n: 'Ganze Karte', d: 5, f: (k, t) => S(k, 0, 0, 3000 + t * 9000, .1, .9) },
      { n: 'Nacht und Regen', d: 6, ein: nacht, f: fahrt },
      { n: 'Stadt, 60 % Schärfe', d: 6, ein: tag, pr: .6, f: fahrt },
      { n: 'Stadt, wie im Spiel', d: 9, pr: 'auto', f: fahrt },
      { n: 'Bauen', d: 40, bau: true, f: k => S(k, 3000, -1700, 900, .3, .7) },
      { n: 'Stadt, Schluss', d: 6, f: fahrt },
    ];
  },
  bauten: [
    ['Bahnhof bauen', (N, M) => { const n = new Set(N.stations.keys()); N.station(3000, -1700, .3, 2, 200, 'Test', 'P'); M.neu = [...N.stations.keys()].find(k => !n.has(k)); return 1; }],
    ['Gleis bauen', N => N.gleis({ x: 3600, y: -2300, a: 0 }, { x: 4300, y: -2250, a: .1 })],
    ['Strasse bauen', N => N.strasse({ art: 1, q: 'a', k: 0, u: 0, Q: [[2000, -2300], [2400, -2250], [2900, -2300]] })],
    ['Bahnhof abreissen', (N, M) => { for (const h of N.halteVon(M.neu)) N.loescheHalt(h.id); return 1; }],
  ],
  start(api, alt = api.merken()) {
    if (this.an) return; this.api = api; this.alt = alt; const t0 = performance.now(); navigator.wakeLock?.request('screen').then(w => { this.wach?.release(); this.wach = w; }).catch(() => {}); // Bildschirm bleibt an
    api.mitLaden(() => { try { api.karte(); } catch (e) { console.error(e); this.ende(); return; } this.ladeZ = performance.now(); this.laden = this.ladeZ - t0; this.warmT = 0; this.S = this.szenen(); this.E = []; this.B = []; this.H = []; this.V = []; this.i = -1; this.t = 0; this.roh = null; this.vorTs = 0; this.weg = 0; this.an = true; this.tafel(); });
  },
  tafel(html) {
    let e = this.el; if (!e) { e = this.el = document.createElement('div'); e.id = 'mess'; document.body.append(e); e.onclick = q => { const b = q.target.closest('button')?.dataset.m; if (b === 'aus' || b === 'zu') this.ende(); if (b === 'neu') { this.fertig = false; e.hidden = true; this.start(this.api, this.alt); } if (b === 'kopie') this.kopie(); }; }
    e.hidden = false; e.classList.toggle('voll', !!html); e.innerHTML = html || '<div class="mZeile"><span></span><button data-m="aus">Abbrechen</button></div>';
  },
  zeile(t) { const s = this.el.querySelector('.mZeile span'); if (s && s.textContent !== t) s.textContent = t; },
  /* --- je Bild, aus der Zeichenschleife --- */
  vor(ts) { if (!this.an) return; this.bildMs = this.vorTs ? ts - this.vorTs : 0; this.vorTs = ts; this.m = [performance.now()]; },
  marke() { if (this.an) this.m.push(performance.now()); if (this.an && this.m.length === 4) this.nach(); },
  takt(dt) {
    if (!this.an) return false; const { W, g } = this.api, k = W.k; if (document.hidden) { this.weg++; return true; }
    if (this.i < 0) { this.warmT ||= performance.now() - this.ladeZ; this.t += dt; this.S[0].f(k, 0, g, W, this); W.pr = W.prMax; this.zeile('Aufwärmen'); if (this.t > 2 && (!W.warm?.length || this.t > 14)) this.weiter(); return true; }
    const s = this.S[this.i]; this.t += Math.min(.25, this.bildMs / 1000); if (this.t >= s.d || s.bau && this.bauNr >= this.bauten.length && !this.bauL && this.t > this.bauZ + .8) { this.schluss(); return true; } s.f(k, this.t / s.d, g, W, this); if (s.pr === 'auto') return false; W.pr = W.prMax * (s.pr || 1); return true;
  },
  weiter() { this.i++; this.t = 0; const s = this.S[this.i]; if (!s) return this.auswertung(); s.ein?.(this.api.g, this); if (s.pr === 'auto') { const F = this.api.SF(); F.bew = F.ruh = 9; F.T = []; } this.roh = { ms: [], alle: [], cpu: [], pr: 0, calls: 0, tri: 0, n: 0 }; this.bauNr = this.bauZ = 0; this.bauL = null; this.zeile(`${this.i + 1} von ${this.S.length}: ${s.n}`); },
  nach() { // Bild ist gezeichnet. bildMs ist die Zeit seit dem letzten Bild, ihre Ursache steckt also im Bild davor
    const { W } = this.api, m = this.m, vor = this.vorB, pg = W.R.info.programs.length, tx = W.R.info.memory.textures; this.vorB = { cpu: m[3] - m[0], t: this.t, i: this.i, neu: [pg - (vor?.pg ?? pg), tx - (vor?.tx ?? tx)], pg, tx };
    if (this.i < 0 || !this.roh || document.hidden) return; const s = this.S[this.i], R = this.roh, I = W.R.info.render; if (!s) return;
    if (this.bauT) { const t = performance.now() - this.bauT[1]; this.B.push(this.bauL = { n: this.bauT[0], sicht: t, fertig: t, halt: 0, t0: this.bauT[1] }); this.bauT = null; this.lass = 1; return; } // das neue Gleis steht im Bild
    if (this.bauL) { const L = this.bauL; if (this.lass > 0) this.lass--; else L.halt = Math.max(L.halt, this.bildMs); L.fertig = performance.now() - L.t0; if (!W.lauf) { this.bauL = null; this.bauZ = this.t; this.lass = 2; } return; } // der Rest entsteht, während das Spiel läuft
    if (s.bau) { const j = this.bauNr, b = this.bauten[j]; if (b && this.t > this.bauZ + .8) { this.bauNr++; this.bauT = [b[0], performance.now()]; try { this.api.bauen(() => b[1](this.api.g.netz, this)); } catch (e) { console.error(e); this.bauT = null; } return; } }
    if (this.lass > 0) { this.lass--; return; } if (!this.bildMs) return; if (vor && vor.i === this.i) { R.alle.push(this.bildMs); this.V.push([this.i, this.bildMs]); if (this.bildMs > 45) this.H.push({ i: this.i, n: s.n, t: vor.t, ms: this.bildMs, cpu: vor.cpu, neu: vor.neu }); } if (this.t < .7) return;
    R.ms.push(this.bildMs); R.cpu.push([m[1] - m[0], m[2] - m[1], m[3] - m[2]]); R.pr += W.pr; R.calls += I.calls; R.tri += I.triangles; R.n++;
  },
  schluss() {
    const s = this.S[this.i], R = this.roh, L = R.ms.slice().sort((a, b) => a - b), q = f => L[Math.min(L.length - 1, L.length * f | 0)] || 0, sum = L.reduce((a, b) => a + b, 0), min = Math.min(...R.alle), max = Math.max(...R.alle), mitte = q(.5), c = [0, 1, 2].map(j => R.cpu.reduce((a, b) => a + b[j], 0) / (R.n || 1));
    this.H = this.H.filter(h => h.i !== this.i || h.ms > 2.2 * mitte); if (R.n) this.E.push({ n: s.n, fps: 1000 * R.n / sum, mitte, schlecht: q(.99), min, max, ruck: this.H.filter(h => h.i === this.i).length, cpu: c[0] + c[1] + c[2], c, pr: R.pr / R.n, calls: R.calls / R.n | 0, tri: R.tri / R.n / 1e6 }); this.weiter();
  },
  /* --- Ergebnis --- */
  geraet() {
    const { W } = this.api, gl = W.R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), c = W.R.domElement; let gpu = ''; try { gpu = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); } catch { /* unbekannt */ }
    return { gpu: String(gpu).slice(0, 90), bild: `${c.clientWidth}×${c.clientHeight}, Faktor ${(+devicePixelRatio).toFixed(2)}, volle Schärfe ${W.prMax.toFixed(2)}`, kerne: navigator.hardwareConcurrency || '?', ram: navigator.deviceMemory || '?', br: (navigator.userAgent.match(/(SamsungBrowser|Edg|OPR|Firefox|Chrome|Version)\/[\d.]+/g) || []).join(' ').slice(0, 80), app: matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches };
  },
  urteil() {
    const E = n => this.E.find(e => e.n === n), a = E('Stadt, Überflug'), h = E('Stadt, 60 % Schärfe'), z = E('Stadt, Schluss'), T = []; if (!a) return T;
    const M = this.E.filter(e => e.n !== 'Bauen' && !e.n.includes('60 %')), m = M.reduce((s, e) => s + e.fps, 0) / M.length; T.push(m >= 50 ? 'Läuft flüssig.' : m >= 30 ? 'Läuft ordentlich, mit Reserven nach oben.' : 'Ruckelt spürbar.');
    { const w = this.H.slice().sort((a, b) => b.ms - a.ms)[0]; T.push(w ? `${this.H.length} Ruckler, der längste ${Math.round(w.ms)} ms bei «${w.n}».` : 'Keine Ruckler.'); }
    if (Math.min(...M.map(e => e.fps)) < 54) { if (h && h.fps > a.fps * 1.15) T.push('Engpass ist der Grafikchip: Mit weniger Bildpunkten wird es deutlich schneller.'); else if (M.some(e => e.fps < 54 && e.cpu > 700 / e.fps)) T.push('Engpass ist der Prozessor.'); else T.push('Engpass ist die Menge an Objekten im Bild, nicht die Schärfe.'); }
    if (z && z.fps < a.fps * .85) T.push(`Am Schluss ${Math.round((1 - z.fps / a.fps) * 100)} % langsamer als am Anfang, das Gerät drosselt vermutlich wegen Wärme.`); if (this.weg) T.push('Die App war zwischendurch im Hintergrund, der Test ist deshalb ungenau.'); return T;
  },
  text() {
    const g = this.geraet(), f = (v, n = 1) => v.toFixed(n); return [`Knotenpunkt Leistungstest, ${this.VERSION}`, `Grafik: ${g.gpu}`, `Bild: ${g.bild}`, `Kerne ${g.kerne}, RAM ${g.ram} GB, ${g.br}${g.app ? ', App' : ''}`, `Karte laden: ${f(this.laden / 1000)} s, danach aufwärmen ${f(this.warmT / 1000)} s`, '', 'Szene | B/s | Bildzeit ms min/Mitte/1 %/max | Ruckler | CPU ms (Betrieb+Fahrzeuge+Bild) | Schärfe | Aufrufe | Mio Dreiecke',
      ...this.E.map(e => [e.n, f(e.fps, 0), [e.min, e.mitte, e.schlecht, e.max].map(v => f(v, 0)).join('/'), e.ruck, `${f(e.cpu)} (${e.c.map(v => f(v)).join('+')})`, f(e.pr, 2), e.calls, f(e.tri, 2)].join(' | ')), '', 'Ruckler: Szene | nach s | Bildzeit ms | davon CPU ms | neue Programme+Texturen', ...(this.H.length ? this.H.slice().sort((a, b) => b.ms - a.ms).slice(0, 12).map(h => [h.n, f(h.t), f(h.ms, 0), f(h.cpu, 0), h.neu.join('+')].join(' | ')) : ['keine']), '', 'Bauen | sichtbar nach ms | ganz fertig nach ms | längstes Bild dabei ms', ...this.B.map(b => [b.n, ...[b.sicht, b.fertig, b.halt].map(Math.round)].join(' | ')), '', ...this.urteil()].join('\n');
  },
  auswertung() {
    this.schlafen(); this.an = false; this.fertig = true; let vor = null; try { vor = JSON.parse(localStorage.getItem('knotenpunkt.mess')); } catch { /* erster Lauf */ } const T = this.txt = this.text(), jetzt = Object.fromEntries(this.E.map(e => [e.n, Math.round(e.fps)])); try { localStorage.setItem('knotenpunkt.mess', JSON.stringify(jetzt)); } catch { /* ohne Speicher kein Vergleich */ }
    const kl = v => v >= 50 ? 'gut' : v >= 30 ? 'mittel' : 'schlecht', g = this.geraet(), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    this.tafel(`<div class="mBox"><h2>Leistungstest</h2><p>${this.urteil().map(esc).join(' ')}</p>${this.kurve()}<div class="row"><button class="haupt" data-m="kopie">Ergebnis kopieren</button><button data-m="neu">Nochmals messen</button><button data-m="zu">Schliessen</button></div><table><tr><th>Szene<th>Bilder/s${vor ? '<th>letztes Mal' : ''}<th>Bildzeit min–max<th>Ruckler</tr>${this.E.map(e => `<tr><td>${esc(e.n)}<td><b class="${kl(e.fps)}">${Math.round(e.fps)}</b>${vor ? `<td>${Number.isFinite(vor[e.n]) ? vor[e.n] : '–'}` : ''}<td>${Math.round(e.min)}–${Math.round(e.max)} ms<td>${e.ruck || '–'}</tr>`).join('')}</table><table><tr><th>Bauen<th>sichtbar<th>ganz fertig</tr>${this.B.map(b => `<tr><td>${esc(b.n)}<td>${(b.sicht / 1000).toFixed(2)} s<td>${(b.fertig / 1000).toFixed(1)} s</tr>`).join('')}<tr><td>Karte laden<td colspan="2">${(this.laden / 1000).toFixed(1)} s, danach ${(this.warmT / 1000).toFixed(1)} s aufwärmen</tr></table><p class="fein">${esc(g.gpu)}, ${esc(g.bild)}</p><p class="fein" role="status">Das Ergebnis enthält nur Messwerte und Angaben zu Browser, Grafikchip und Bildschirm. Es wird nichts verschickt.</p><textarea readonly rows="4" hidden></textarea></div>`);
  },
  kurve() { // Bildzeit über den ganzen Lauf, höchster Wert je Spalte
    const V = this.V, n = V.length; if (!n) return ''; const B = 300, H = 74, S = Array.from({ length: B }, () => 0), y = v => H - Math.min(1, Math.sqrt(Math.min(v, 250) / 250)) * (H - 4), f = v => v > 45 ? 'schlecht' : v > 25 ? 'mittel' : 'gut'; V.forEach(([, v], i) => { const k = i * B / n | 0; S[k] = Math.max(S[k], v); });
    return `<svg class="mKurve" viewBox="0 0 338 ${H}" role="img" aria-label="Verlauf der Bildzeit">${S.map((v, k) => v ? `<path class="${f(v)}" d="M${k + .5} ${H}V${y(v).toFixed(1)}"/>` : '').join('')}${[17, 50, 200].map(v => `<path class="linie" d="M0 ${y(v).toFixed(1)}H${B}"/><text x="${B + 3}" y="${(y(v) + 3).toFixed(1)}">${v} ms</text>`).join('')}</svg><p class="fein">Bildzeit über den ganzen Lauf. Je niedriger, desto flüssiger: 17 ms sind 60 Bilder pro Sekunde, rote Spitzen sind Ruckler.</p>`;
  },
  async kopie() { const p = this.el.querySelector('[role=status]'); try { await navigator.clipboard.writeText(this.txt); p.textContent = 'Kopiert. Füge den Text im Chat ein.'; } catch { const a = this.el.querySelector('textarea'); a.hidden = false; a.value = this.txt; a.select(); p.textContent = 'Der Text ist markiert, bitte selbst kopieren.'; } },
  schlafen() { this.wach?.release().catch(() => {}); this.wach = null; },
  ende() { this.schlafen(); this.an = false; this.fertig = false; if (this.el) this.el.hidden = true; const alt = this.alt; this.alt = null; this.api.mitLaden(() => this.api.zurueck(alt)); },
};
