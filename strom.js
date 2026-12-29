/* Bahnstrom: Wasserkraftwerke, Netzanschluss, Übertragungsleitungen und Unterwerke. Reine Logik, läuft auch in Node.
   Leistung in Megawatt, Energie in Megawattstunden. Die Uhr des Spiels ist auch die Uhr des Stroms. */
'use strict';
const STROM = {
  uw: { name: 'Unterwerk', preis: 1.2e7, plus: 7e6, mw: 15, um: 10, max: 45, unterhalt: 2.5e5 },        // speist die Fahrleitung
  umf: { name: 'Netzanschluss', preis: 2.2e7, plus: 1.4e7, mw: 10, um: 10, max: 60, unterhalt: 4e5 },   // Frequenzumformer zum Landesnetz
  lauf: { name: 'Laufkraftwerk', preis: 9e6, jeMW: 2.2e6, unterhalt: 2.5e5 }, stau: { name: 'Speicherkraftwerk', preis: 2.4e7, jeMW: 1.4e6, unterhalt: 7e5 }, mast: { name: 'Abspannmast', preis: 2e5, unterhalt: 4000 },
  leitung: 450, rohr: 9000, leitungU: 6,      // je Meter
  nah: 1500, voll: 9000, weit: 17000, rest: .3, // Meter: Gleis zum Unterwerk, volle Spannung, Ende der Speisung; Restleistung am Ende
  bezug: 150, verkauf: 45, verlust: 1.05,      // Franken je MWh
};
const mwText = x => (Math.abs(x) < 9.95 ? x.toFixed(1) : String(Math.round(x))) + ' MW', mwhText = x => Math.round(x).toLocaleString('de-CH') + ' MWh';

/* ---------- Bauten im Gleisnetz ---------- */
const Stromnetz = {
  stromPunkt(o) { return o.art === 'stau' ? { x: o.ux, y: o.uy, z: o.uz } : o; },
  stromKosten() { // {bau, unterhalt} aller Stromanlagen
    let bau = 0, u = 0; for (const o of this.strom.values()) { const S = STROM[o.art]; bau += S.preis + (S.plus ? (o.mw - S.mw) / S.um * S.plus : 0) + (S.jeMW ? o.mw * S.jeMW : 0) + (o.art === 'stau' ? o.rohr * STROM.rohr : 0); u += S.unterhalt; }
    for (const l of this.ltg.values()) { const d = this.ltgLen(l); bau += d * STROM.leitung; u += d * STROM.leitungU; } return { bau, unterhalt: u };
  },
  ltgLen(l) { const a = this.stromPunkt(this.strom.get(l.a)), b = this.stromPunkt(this.strom.get(l.b)); return Math.hypot(a.x - b.x, a.y - b.y); },
  einzug(x, y, z) { let n = 0; for (let a = -2500; a <= 2500; a += 125) for (let b = -2500; b <= 2500; b += 125) if (a * a + b * b < 6.25e6 && this.gel.hb(x + a, y + b) > z + 6) n++; return n * .0156; }, // Quadratkilometer, die höher liegen
  gleisNah(x, y, r) { let b = null; for (const e of this.edges.values()) { if (x < e.bb[0] - r || x > e.bb[2] + r || y < e.bb[1] - r || y > e.bb[3] + r) continue; const n = e.xs.length, k = Math.max(1, n >> 5); for (let i = 0; i < n; i += k) { const d = Math.hypot(e.xs[i] - x, e.ys[i] - y); if (d < r && (!b || d < b.d)) b = { d, e, s: e.cum[i] }; } } if (b) for (let s = Math.max(0, b.s - 60); s <= Math.min(b.e.len, b.s + 60); s += 6) { const q = Netz.at(b.e, s), d = Math.hypot(q.x - x, q.y - y); if (d < b.d) { b.d = d; b.s = s; } } return b; },
  platzFrei(x, y, r) { // Bauplatz abseits von Gleisen, Orten und anderen Anlagen
    if (Math.abs(x) > this.gel.R.x0 * -1 - 300 || Math.abs(y) > this.gel.R.y0 * -1 - 300) return 'Zu nah am Kartenrand'; if (this.imSee(x, y)) return 'Nicht im See'; const t = this.gleisNah(x, y, r + 8); if (t) return 'Zu nah am Gleis';
    for (const o of this.strom.values()) { const p = this.stromPunkt(o); if (Math.hypot(p.x - x, p.y - y) < r + (o.art === 'mast' ? 12 : 45)) return 'Hier steht schon eine Anlage'; } for (const s of this.stations.values()) if (Math.hypot(s.x - x, s.y - y) < r + 60) return 'Zu nah am Bahnhof'; return '';
  },
  /* Wasserweg eines Speicherkraftwerks: fast ebener Stollen im Berg zum Wasserschloss, dann das Druckrohr hinab zur Zentrale. Das Wasser fliesst nie aufwärts. */
  wasserweg(o) { // {S: Stollen, D: Druckrohr} als [x, y, z, Boden], oder null
    const key = [o.x, o.y, o.z, o.ux, o.uy, this.gel.v].join(), K = this.wwK ||= new Map(); if (K.has(key)) return K.get(key); if (K.size > 40) K.clear();
    const G = this.gel, h = (x, y) => G.h(x, y, G.b), zs = o.z - 12, c = Math.cos(o.a), k = Math.sin(o.a), ufer = (x, y) => { const dx = x - o.x, dy = y - o.y, u = dx * c + dy * k, v = dy * c - dx * k, l = Math.hypot(u / o.rx, v / o.ry) || 1; return [o.x + dx / l * .9, o.y + dy / l * .9]; };
    const linie = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / d)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }, Z = [o.ux, o.uy], uz = h(...Z);
    const blank = (a, b) => { let n = 0; const P = linie(a, b, 90); for (const p of P.slice(1)) { const e = Math.hypot(p[0] - o.x, p[1] - o.y); if (e > o.rx * 1.25 && h(...p) < zs + 4) n++; } return n * 90; }, steigt = (a, b) => { let t = 1e9, s = 0; for (const p of linie(a, b, 45)) { const q = h(...p); if (q > t) s += Math.min(60, q - t); t = Math.min(t, q); } return s; };
    const x0 = Math.min(o.x, Z[0]) - 700, x1 = Math.max(o.x, Z[0]) + 700, y0 = Math.min(o.y, Z[1]) - 700, y1 = Math.max(o.y, Z[1]) + 700, C = [], st = Math.max(70, (x1 - x0) / 45, (y1 - y0) / 45);
    for (let x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) { const q = h(x, y), d = Math.hypot(x - Z[0], y - Z[1]); if (q < zs + 5 || q > zs + 95 || d < 90 || Math.hypot(x - o.x, y - o.y) < o.rx * 1.15) continue; C.push({ w: [x, y], n: d * 1.9 + Math.hypot(x - o.x, y - o.y) * .7 + (q - zs) * 3 }); }
    let b = null; for (const q of C.sort((a, b) => a.n - b.n).slice(0, 260)) { if (b && q.n > b.n) break; const s = q.n + steigt(q.w, Z) * 14, a = ufer(...q.w), nimm = (P, l) => { let n = s + l * .7; for (let i = 1; i < P.length; i++) { n += blank(P[i - 1], P[i]) * 5; if (b && n >= b.n) return; } b = { n, P }; }; if (b && s >= b.n) continue; nimm([a, q.w], 0);
      if (blank(a, q.w) > 0) { const l = Math.hypot(q.w[0] - a[0], q.w[1] - a[1]), nx = -(q.w[1] - a[1]) / l, ny = (q.w[0] - a[0]) / l; for (const f of [.35, .65]) for (const m of [-.5, -.3, -.15, .15, .3, .5]) { const M = [a[0] + (q.w[0] - a[0]) * f + nx * l * m, a[1] + (q.w[1] - a[1]) * f + ny * l * m]; nimm([ufer(...M), M, q.w], l * (Math.sqrt(1 + 4 * m * m) - 1)); } } }
    let r = null; if (b) {
      const S = []; let l = 0; for (let i = 1; i < b.P.length; i++) for (const p of linie(b.P[i - 1], b.P[i], 45).slice(i > 1 ? 1 : 0)) { const v = S[S.length - 1]; if (v) l += Math.hypot(p[0] - v[0], p[1] - v[1]); S.push([p[0], p[1], zs - l * .004, h(...p)]); }
      const D = []; let z = S[S.length - 1][2], d = 0; const w = b.P[b.P.length - 1], L = linie(w, Z, 13), lang = Math.hypot(Z[0] - w[0], Z[1] - w[1]); for (const p of L) { if (Math.hypot(p[0] - Z[0], p[1] - Z[1]) < 20) break; const g = this.H(...p), v = D[D.length - 1]; z = Math.min(z - .04, g + 1.9); z = Math.max(z, Math.min(v ? v[2] : 1e9, uz + 1.5)); if (v) d += Math.hypot(p[0] - v[0], p[1] - v[1], z - v[2]); D.push([p[0], p[1], z, g]); } void lang; r = { S, D, stollen: Math.round(l), druck: Math.round(d + 20) };
    } K.set(key, r); return r;
  },
  stromPlan(art, x, y, B) { // Entwurf: {o, grund, preis}. Speicherkraftwerk: x, y Stausee, B Standort der Zentrale
    const z = this.H(x, y), S = STROM[art], o = { art, x: r2(x), y: r2(y), z: r2(z), mw: S.mw || 0 }; let grund = '';
    if (art === 'uw' || art === 'umf') { grund = this.platzFrei(x, y, 40) || (this.gel.neigung(x, y) > .3 ? 'Zu steil, wähle flacheren Boden' : ''); if (art === 'uw') { const t = this.gleisNah(x, y, STROM.nah); if (!t) grund ||= `Höchstens ${STROM.nah} m vom Gleis entfernt`; else o.gleis = t; } }
    if (art === 'mast') grund = this.platzFrei(x, y, 6);
    if (art === 'lauf') { const b = this.gel.bachNah(x, y, 140); if (!b) grund = 'Nur an einem Bach'; else { Object.assign(o, { x: r2(b.x), y: r2(b.y), z: r2(this.H(b.x, b.y)), a: r2(b.a), mw: Math.round((1.2 + 3.8 * b.t) * 10) / 10 }); if (b.t < .25) grund = 'Zu wenig Wasser, weiter unten am Bach bauen'; grund ||= this.platzFrei(b.x, b.y, 30); for (const k of this.strom.values()) if (k.art === 'lauf' && k.bach === b.i) grund ||= 'Dieser Bach wird schon genutzt'; o.bach = b.i; } }
    if (art === 'stau') {
      const e = 220, gx = this.H(x + e, y) - this.H(x - e, y), gy = this.H(x, y + e) - this.H(x, y - e), st = Math.hypot(gx, gy) / (2 * e); Object.assign(o, { a: r2(Math.atan2(gx, -gy)), rx: 270, ry: 165 }); // Längsachse quer zum Hang
      const tal = Math.min(...[1500, 2500, 3500].flatMap(r => [0, 1, 2, 3, 4, 5, 6, 7].map(k => this.H(x + Math.cos(k * .785) * r, y + Math.sin(k * .785) * r)))); if (st > .42) grund = 'Zu steil für einen Stausee'; else if (z - tal < 90) grund = 'Zu tief gelegen, höher am Berg bauen';
      if (Math.abs(x) > -this.gel.R.x0 - 700 || Math.abs(y) > -this.gel.R.y0 - 700) grund ||= 'Zu nah am Kartenrand'; if (this.gleisNah(x, y, 480)) grund ||= 'Zu nah am Gleis'; for (const q of this.orte || []) if (Math.hypot(q.x - x, q.y - y) < 900) grund ||= 'Zu nah an ' + q.name; for (const q of this.stations.values()) if (Math.hypot(q.x - x, q.y - y) < 800) grund ||= 'Zu nah am Bahnhof'; for (const q of this.strom.values()) { const p = this.stromPunkt(q); if (q.art === 'stau' && Math.hypot(q.x - x, q.y - y) < 2600) grund ||= 'Zu nah an einem anderen Stausee, das Wasser reicht nicht für beide'; else if (Math.hypot(p.x - x, p.y - y) < 420) grund ||= 'Hier steht schon eine Anlage'; } if (this.see && ((x - this.see.x) / (this.see.rx + 500)) ** 2 + ((y - this.see.y) / (this.see.ry + 500)) ** 2 < 1) grund ||= 'Zu nah am See';
      o.km2 = this.einzug(x, y, z); if (B) { const uz = this.H(B.x, B.y), h = z - uz, d = Math.hypot(B.x - x, B.y - y); Object.assign(o, { ux: r2(B.x), uy: r2(B.y), uz: r2(uz), h: Math.round(h), rohr: 0 }); o.zu = Math.round(.0013 * o.km2 * Math.max(0, h) * 10) / 10; o.mw = Math.max(1, Math.round(o.zu * 4)); o.mwh = o.mw * 5; if (d < 380) grund ||= 'Zentrale weiter vom Stausee entfernt bauen'; else if (h < 60) grund ||= 'Die Zentrale muss mindestens 60 m tiefer liegen'; else if (this.gel.neigung(B.x, B.y) > .4) grund ||= 'Standort der Zentrale ist zu steil'; else if (d > 4500) grund ||= 'Druckleitung zu lang, höchstens 4.5 km'; grund ||= this.platzFrei(B.x, B.y, 45); if (!grund) { const w = this.wasserweg(o); if (w) o.rohr = w.stollen + w.druck; else grund = 'Kein Weg fürs Wasser, Zentrale näher an den Berghang setzen'; } delete o.km2; }
    }
    const t = this.strom.size ? 0 : 0; return { o, grund, ok: !grund, preis: t + S.preis + (S.jeMW ? o.mw * S.jeMW : 0) + (o.rohr || 0) * STROM.rohr };
  },
  stromBauen(p) { if (!p.ok) return null; const { gleis, ...o } = p.o; o.id = this.id(); this.strom.set(o.id, o); this.rebuild(); return o.id; },
  leitungPlan(a, b) { const A = this.strom.get(a), B = this.strom.get(b); if (!A || !B || a === b) return { grund: 'Zwei verschiedene Anlagen wählen' }; for (const l of this.ltg.values()) if (l.a === a && l.b === b || l.a === b && l.b === a) return { grund: 'Diese Leitung gibt es schon' }; const l = { a, b }, d = this.ltgLen(l); return d > 9000 ? { grund: 'Höchstens 9 km am Stück, setze einen Abspannmast dazwischen', d } : { ok: true, l, d, preis: d * STROM.leitung }; },
  leitungBauen(p) { if (!p.ok) return null; const id = this.id(); this.ltg.set(id, { id, ...p.l }); this.ver++; return id; },
  stromWeg(id) { if (this.strom.delete(id)) for (const l of [...this.ltg.values()]) if (l.a === id || l.b === id) this.ltg.delete(l.id); this.ltg.delete(id); this.rebuild(); },
  stromInseln() { // zusammenhängende Leitungsnetze
    const V = new Map(), r = []; for (const l of this.ltg.values()) for (const [a, b] of [[l.a, l.b], [l.b, l.a]]) (V.get(a) || V.set(a, []).get(a)).push(b); const da = new Set(); for (const o of this.strom.values()) { if (da.has(o.id)) continue; const I = [], S = [o.id]; da.add(o.id); while (S.length) { const i = S.pop(); I.push(this.strom.get(i)); for (const j of V.get(i) || []) if (!da.has(j)) { da.add(j); S.push(j); } } r.push(I); } return r;
  },
  speisung() { // kürzester Gleisweg jedes Knotens zum nächsten Unterwerk
    if (this.spV === this.ver) return this.sp; this.spV = this.ver; const K = new Map(), T = new Map(), H = []; for (const o of this.strom.values()) if (o.art === 'uw') { const t = this.gleisNah(o.x, o.y, STROM.nah); if (!t) continue; (T.get(t.e.id) || T.set(t.e.id, []).get(t.e.id)).push([o.id, t.s, t.d]); H.push([t.s + t.d, t.e.a, o.id], [t.e.len - t.s + t.d, t.e.b, o.id]); }
    while (H.length) { let m = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[m][0]) m = i; const [d, n, u] = H.splice(m, 1)[0]; if (K.has(n)) continue; K.set(n, [d, u]); if (d > STROM.weit) continue; for (const E of this.nodes.get(n)?.ends || []) for (const [e, r] of E) { const q = r > 0 ? e.b : e.a; if (!K.has(q)) H.push([d + e.len, q, u]); } }
    return this.sp = { K, T };
  },
  einspur() { // Gleise ohne Ausweichmöglichkeit: Brücken im Graphen
    if (this.esV === this.ver) return this.es; this.esV = this.ver; const R = new Set(), nr = new Map(), tief = new Map(), V = new Map(); let t = 0; for (const e of this.edges.values()) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) (V.get(a) || V.set(a, []).get(a)).push([b, e.id]);
    for (const w of V.keys()) { if (nr.has(w)) continue; nr.set(w, ++t); tief.set(w, t); const S = [[w, 0, 0]]; while (S.length) { const f = S[S.length - 1], [n, von] = f, L = V.get(n); if (f[2] < L.length) { const [m, id] = L[f[2]++]; if (id === von) continue; if (nr.has(m)) tief.set(n, Math.min(tief.get(n), nr.get(m))); else { nr.set(m, ++t); tief.set(m, t); S.push([m, id, 0]); } } else { S.pop(); const p = S[S.length - 1]; if (p) { tief.set(p[0], Math.min(tief.get(p[0]), tief.get(n))); if (tief.get(n) > nr.get(p[0])) R.add(von); } } } }
    return this.es = R;
  },
  speiseBei(e, s) { // {u Unterwerk, d Gleisweg}
    const { K, T } = this.speisung(), a = K.get(e.a), b = K.get(e.b); let r = null; const nimm = (u, d) => { if (!r || d < r.d) r = { u, d }; }; if (a) nimm(a[1], a[0] + s); if (b) nimm(b[1], b[0] + e.len - s); for (const [u, q, d] of T.get(e.id) || []) nimm(u, Math.abs(q - s) + d); return r;
  },
};
const spannung = d => d <= STROM.voll ? 1 : Math.max(STROM.rest, 1 - (1 - STROM.rest) * (d - STROM.voll) / (STROM.weit - STROM.voll)); // Anteil der vollen Leistung

/* ---------- Betrieb: Verbrauch, Erzeugung, Speicher ---------- */
const Stromwirtschaft = {
  stromNeu() { this.strom = { fuell: {}, verkauf: true, std: [], aus: 0, gut: 0, vk: 0, eig: 0 }; this.stromLauf(); },
  stromLauf() { this.sl = { sum: new Map(), last: new Map(), f: new Map(), dt: 0, prod: 0, verbr: 0, bezug: 0, verk: 0, inh: 0, voll: 0, ohne: 0, inseln: [], uw: [] }; },
  stromFuell(o) { return Math.min(o.mwh, this.strom.fuell[o.id] ??= o.mwh * .35); },
  zugStrom(z, dt, v0, dh, ds) { // Energie eines Schritts dem nächsten Unterwerk belasten, liefert nichts
    const T = z.T, m = T.t, v = z.v, W = m * (.54 * (v * v - v0 * v0) + 9.81 * dh + (.015 + .000045 * v * v * (200 / T.len) ** .3) * ds), kw = (W > 0 ? W / .85 : W * .6) / dt + T.len * (T.fracht ? .3 : 1.1);
    z.mw = (z.mw || 0) + (kw / 1000 - (z.mw || 0)) * Math.min(1, dt / 8); const p = z.path.find(p => p.o + p.len >= z.h) || z.path[z.path.length - 1], e = this.netz.edges.get(p.e); if (!e) return; const b = this.netz.speiseBei(e, Math.max(0, Math.min(e.len, this.sOf(p, z.h)))), S = this.sl; z.uw = b?.u || 0; z.sp = b ? spannung(b.d) : STROM.rest; S.sum.set(z.uw, (S.sum.get(z.uw) || 0) + kw / 1000 * dt);
  },
  saft(z) { return (z.sp ?? 1) * (z.uw ? this.sl.f.get(z.uw) ?? 1 : 1); }, // verfügbarer Anteil der Zugleistung
  stromTakt(dt) {
    const S = this.sl; if ((S.dt += dt) < 1) return; const t = S.dt, h = t / 3600, N = this.netz, Q = this.strom; S.dt = 0; if (S.v !== N.ver) { S.v = N.ver; S.inseln = N.stromInseln(); S.f.clear(); }
    const st = Math.floor(this.t / 3600); let R = Q.std[Q.std.length - 1]; if (!R || R.h !== st) { Q.std.push(R = { h: st, p: 0, v: 0, b: 0, k: 0 }); if (Q.std.length > 13) Q.std.shift(); }
    const mehr = 1 + .1 * (this.story?.bonus?.energie || 0); let prod = 0, verbr = 0, bez = 0, verk = 0, inh = 0, voll = 0, fluss = 0, knapp = false; S.uw = [];
    for (const u of new Set([...S.sum.keys(), ...S.last.keys()])) { const p = (S.sum.get(u) || 0) / t, l = S.last.get(u) ?? p; S.last.set(u, l + (p - l) * Math.min(1, t / 45)); if (u && !N.strom.has(u)) S.last.delete(u); } S.sum.clear();
    for (const I of S.inseln) {
      const U = I.filter(o => o.art === 'uw'), lauf = I.filter(o => o.art === 'lauf').reduce((s, o) => s + o.mw, 0) * mehr, F = I.filter(o => o.art === 'stau'), netz = I.filter(o => o.art === 'umf').reduce((s, o) => s + o.mw, 0); let need = 0; for (const o of U) { o.last_ = Math.max(0, S.last.get(o.id) || 0); need += Math.min(o.last_, o.mw * 1.3); } need *= STROM.verlust;
      for (const o of F) Q.fuell[o.id] = Math.min(o.mwh, this.stromFuell(o) + o.zu * mehr * h); let rest = need - lauf, da = lauf; const satz = F.map(o => ({ o, m: Math.min(o.mw, Q.fuell[o.id] / h) })), kann = satz.reduce((s, q) => s + q.m, 0);
      if (rest > 0 && kann > 0) { const p = Math.min(rest, kann); fluss -= p; for (const q of satz) Q.fuell[q.o.id] = Math.max(0, Q.fuell[q.o.id] - p * q.m / kann * h); rest -= p; da += p; } let b = 0; if (rest > .001) { b = Math.min(rest, netz); rest -= b; }
      if (Q.verkauf && netz) { let v = Math.min(netz, Math.max(0, lauf - need)); for (const o of F) if (Q.fuell[o.id] > o.mwh * .9) { const p = Math.min(o.zu * mehr * 1.5, netz - v, o.mw); if (p > 0) { v += p; da += p; fluss -= p; Q.fuell[o.id] -= p * h; } } verk += v; }
      for (const o of F) fluss += o.zu * mehr;
      const f = need > .01 ? Math.max(.15, 1 - Math.max(0, rest) / need) : lauf + kann + netz > 0 ? 1 : .15; prod += da; verbr += need; bez += b; for (const o of F) { inh += Q.fuell[o.id]; voll += o.mwh; }
      for (const o of U) { const k = f * Math.min(1, o.mw * 1.3 / Math.max(.01, o.last_)); S.f.set(o.id, k); if (k < .9 && o.last_ > .2) knapp = true; S.uw.push({ o, last: o.last_, f: k, quelle: lauf + netz > 0 || F.length > 0 }); }
    }
    const ohne = S.last.get(0) || 0; Object.assign(S, { fluss, prod, verbr: verbr + ohne, bezug: bez, verk, inh, voll, knapp, ohne });
    R.p += prod * h; R.v += S.verbr * h; R.b += bez * h; R.k += verk * h; Q.vk += verk * h; Q.eig += prod * h; Q.aus = knapp ? Q.aus + t : 0; Q.gut = !knapp && this.zuege.length ? Q.gut + t : 0;
    if (bez) this.buche('strom', -bez * h * STROM.bezug * JAHR); if (verk) this.buche('stromV', verk * h * STROM.verkauf * JAHR);
    if (Q.aus > 300 && !S.warnt) { S.warnt = true; const u = S.uw.filter(u => u.f < .9).sort((a, b) => a.f - b.f)[0]; this.melde(u ? u.quelle ? u.last > u.o.mw * 1.25 ? 'Ein Unterwerk ist überlastet. Baue es aus oder setze ein zweites an die Strecke.' : 'Der Strom reicht nicht. Die Züge fahren mit halber Kraft, es braucht mehr Kraftwerke oder Netzanschluss.' : 'Ein Unterwerk hat keinen Strom. Verbinde es mit einer Leitung.' : 'Der Strom ist knapp', 'warn'); } if (!Q.aus) S.warnt = false;
  },
};
if (typeof module !== 'undefined') module.exports = { STROM, Stromnetz, Stromwirtschaft, spannung, mwText, mwhText };
