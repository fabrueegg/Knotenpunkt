/* Strassen, Feldwege, Bahnübergänge und Verkehr. Reine Logik ohne Grafik. Reagiert auf das Gleisnetz, beeinflusst die Züge nie. */
'use strict';
const rasterS = R => ({ d: 100, x0: R.x0 + 100, y0: R.y0 + 100, nx: (R.nx - 1) / 2 - 1, ny: (R.ny - 1) / 2 - 1 }); let SG = rasterS({ x0: -8000, y0: -6000, nx: 321, ny: 241 }); // 100-m-Raster für die Wegsuche
const zufall = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const STRASSE = [
  { name: 'Hauptstrasse', preis: 4500, unterhalt: 30, b: 3.4 }, { name: 'Nebenstrasse', preis: 2200, unterhalt: 14, b: 2.7 }, { name: 'Feldweg', preis: 500, unterhalt: 3, b: 1.5 },
];
const QUERUNG = { b: { name: 'Übergang', preis: 4e5 }, o: { name: 'Brücke', preis: 2.6e6 }, u: { name: 'Unterführung', preis: 3.2e6 } }, TIEF = 6.1; // Fahrbahn unter der Schienenhöhe
class Strassen {
  constructor() { this.wege = []; this.ue = []; this.autos = []; this.zeit = 0; this.v = 0; }

  /* ---------- Rasterkosten und Wegsuche ---------- */
  raster(N) {
    SG = rasterS(N.gel.R);
    const { d, x0, y0, nx, ny } = SG, n = nx * ny, h = this.h = new Float32Array(n), k = this.kost = new Float32Array(n);
    for (let j = 0, i = 0; j < ny; j++) for (let q = 0; q < nx; q++, i++) { const x = x0 + q * d, y = y0 + j * d; h[i] = N.H(x, y); k[i] = N.imSee(x, y) || N.see && ((x - N.see.x) / N.see.rx) ** 2 + ((y - N.see.y) / N.see.ry) ** 2 < 1.35 ? 1e6 : h[i] > 420 ? 6 : 1; }
    const um = (x, y, r, f) => { for (let j = Math.max(0, Math.ceil((y - r - y0) / d)); j <= Math.min(ny - 1, (y + r - y0) / d); j++) for (let q = Math.max(0, Math.ceil((x - r - x0) / d)); q <= Math.min(nx - 1, (x + r - x0) / d); q++) if (Math.hypot(x0 + q * d - x, y0 + j * d - y) < r) f(j * nx + q); };
    for (const e of N.edges.values()) for (let s = 0; s < e.len; s += 45) { const q = Netz.at(e, s); if (N.bauart(q.z, q.x, q.y) === 0) um(q.x, q.y, 75, i => { if (k[i] < 7) k[i] = 7; }); }
    for (const s of N.stations.values()) { const c = Math.cos(s.a), w = Math.sin(s.a), L = s.len / 2 + 330; for (let u = -L; u <= L; u += 60) um(s.x + c * u, s.y + w * u, 72, i => k[i] = 1e5); }
    for (const o of N.strom.values()) { if (o.art === 'mast') continue; const p = N.stromPunkt(o); um(p.x, p.y, 60, i => k[i] = Math.max(k[i], 40)); } for (const o of N.dreh.values()) um(o.x, o.y, 110, i => k[i] = 1e5);
  }
  zelle(x, y) { const { d, x0, y0, nx, ny } = SG; return Math.max(0, Math.min(ny - 1, Math.round((y - y0) / d))) * nx + Math.max(0, Math.min(nx - 1, Math.round((x - x0) / d))); }
  suche(von, ziel) { // Dijkstra zur nächsten Zelle in ziel
    const { nx, ny, d } = SG, n = nx * ny, D = new Float64Array(n).fill(1e15), P = new Int32Array(n).fill(-1), H = [], start = this.zelle(von.x, von.y), h = this.h, k = this.kost;
    const rein = (c, i) => { let q = H.length; H.push([c, i]); while (q) { const p = (q - 1) >> 1; if (H[p][0] <= H[q][0]) break; [H[p], H[q]] = [H[q], H[p]]; q = p; } }, raus = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let q = 0; for (;;) { let m = q, a = 2 * q + 1; if (a < H.length && H[a][0] < H[m][0]) m = a; if (a + 1 < H.length && H[a + 1][0] < H[m][0]) m = a + 1; if (m === q) break;[H[m], H[q]] = [H[q], H[m]]; q = m; } } return t; };
    D[start] = 0; rein(0, start); while (H.length) { const [c, i] = raus(); if (c > D[i]) continue; if (ziel.has(i) && i !== start) { const r = []; for (let q = i; q >= 0; q = P[q]) r.unshift(q); return { r, i, c }; } if (c > 9e5) return null;
      const x = i % nx, y = i / nx | 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b || x + a < 0 || x + a >= nx || y + b < 0 || y + b >= ny) continue; const j = i + a + b * nx, l = a && b ? 1.414 : 1, g = Math.abs(h[j] - h[i]) / (l * d), w = c + l * ((k[i] + k[j]) / 2) * (1 + (g / .055) ** 2 + (g > .14 ? 25 : 0)); if (w < D[j]) { D[j] = w; P[j] = i; rein(w, j); } } }
    return null;
  }
  static glaetten(P, tol = 42) {
    const rdp = (a, b) => { let m = 0, k = -1; const [x1, y1] = P[a], dx = P[b][0] - x1, dy = P[b][1] - y1, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - x1) * dy - (P[i][1] - y1) * dx) / l; if (d > m) { m = d; k = i; } } return m > tol ? [...rdp(a, k), ...rdp(k, b).slice(1)] : [P[a], P[b]]; };
    let Q = rdp(0, P.length - 1); for (let i = 0; i < 4; i++) { const R = [Q[0]]; for (let j = 0; j < Q.length - 1; j++) { const [a, b] = [Q[j], Q[j + 1]], e = i ? .25 : Math.min(.4, 70 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)); if (j) R.push([a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]); if (j < Q.length - 2) R.push([b[0] - (b[0] - a[0]) * e, b[1] - (b[1] - a[1]) * e]); } R.push(Q[Q.length - 1]); Q = R; } return Strassen.teilen(Q);
  }
  static teilen(P, d = 12) { let L = 0; const c = [0]; for (let i = 1; i < P.length; i++) c.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const n = Math.max(1, Math.round(L / d)), R = []; for (let i = 0, j = 1; i <= n; i++) { const s = L * i / n; while (j < P.length - 1 && c[j] < s) j++; const t = (s - c[j - 1]) / (c[j] - c[j - 1] || 1); R.push({ x: P[j - 1][0] + (P[j][0] - P[j - 1][0]) * t, y: P[j - 1][1] + (P[j][1] - P[j - 1][1]) * t }); } return R; }

  /* ---------- Netz aus Dörfern, Landstrassen und Feldwegen ---------- */
  dorfstrassen(N, o) { // Haupt- und Querstrassen in örtlichen Koordinaten (u längs, v quer)
    o.platz = o.tore = null; if ('ODP'.includes(o.typ)) return this.ortsnetz(N, o); const c = Math.cos(o.a), k = Math.sin(o.a), W = (u, v) => [o.x + c * u - k * v, o.y + k * u + c * v], R = []; const strasse = (art, ...Q) => { const P = Strassen.teilen(Q.map(q => W(...q))); let n = P.findIndex(p => N.imSee(p.x, p.y) || N.gel.neigung(p.x, p.y) > .22); if (n < 0) n = P.length; Fl.push(n > 4 ? P.slice(0, n) : []); }, Fl = [], X = i => N.strX.has(`s${o.k}.${i}`);
    const paar = () => { const [r, l] = [X(0) ? [] : Fl[0], X(1) ? [] : Fl[1]]; if (X(2) || !r.length && !l.length) return R; const ein = r.length && l.length; R.push({ art: 1, P: [...l.slice(ein ? 1 : 0).reverse(), ...r], ort: o.k, key: `s${o.k}.${ein ? 2 : r.length ? 0 : 1}`, mi: l.length ? l.length - 1 : 0 }); return R; };
    if (o.typ === 'I') { strasse(1, [0, 8], [70, 8], [112, 14]); strasse(1, [0, 8], [-70, 8], [-112, 14]); return paar(); }
    if (o.typ === 'H') { const v = o.V.k * (o.V.v + 20), e = v + o.V.k * 9; strasse(1, [0, v], [60, v], [82, v + o.V.k * 2], [104, e]); strasse(1, [0, v], [-60, v], [-82, v + o.V.k * 2], [-104, e]); return paar(); }
    if (o.typ === 'G') { const v = o.V.k * Math.max(78, o.V.v + 44); strasse(1, [0, v], [170, v]); strasse(1, [0, v], [-170, v]); return paar(); }
    return R;
  }
  weiler(N) { // kleine Dörfer unabhängig von Bahnhöfen
    const G = N.gel, r = zufall((G.p?.s || 1) * 4001 + 7), O = []; if (!G.p) return O; const f = (x, y) => Math.hypot(G.basis(x + 40, y) - G.basis(x - 40, y), G.basis(x, y + 40) - G.basis(x, y - 40)) / 80;
    for (let i = 0; i < 500 && O.length < (G.p.W ? 9 : 5); i++) { const x = (r() - .5) * (-N.gel.R.x0 * 2 - 5000), y = (r() < .5 ? -1 : 1) * (430 + r() * 1700); if (N.imSee(x, y) || N.see && ((x - N.see.x) / (N.see.rx + 260)) ** 2 + ((y - N.see.y) / (N.see.ry + 260)) ** 2 < 1 || G.basis(x, y) > 240 || f(x, y) > .1 || O.some(o => Math.hypot(o.x - x, o.y - y) < 2000)) continue; O.push({ x, y, a: (r() - .5) * .9, k: 900 + O.length, typ: 'D' }); } return O;
  }
  static rdp(P, tol) { const f = (a, b) => { let m = 0, k = -1; const [x1, y1] = P[a], dx = P[b][0] - x1, dy = P[b][1] - y1, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - x1) * dy - (P[i][1] - y1) * dx) / l; if (d > m) { m = d; k = i; } } return m > tol ? [...f(a, k), ...f(k, b).slice(1)] : [P[a], P[b]]; }; return f(0, P.length - 1); }
  static form(w) { return w.f ? Strassen.teilen(w.Q) : Strassen.glaetten(w.Q); } // f: Linienzug steht fest, sonst Stützpunkte der Wegsuche
  static fest(P) { return Strassen.rdp(P.map(p => [p.x, p.y]), .8); }
  punkte(r) { const { nx, d, x0, y0 } = SG; return r.map(i => [x0 + i % nx * d, y0 + (i / nx | 0) * d]); }
  sperre(N, anl = true) { // Stellen, an denen keine Strasse bleiben kann: Bahnhöfe, Anlagen, Wasser
    const St = [...N.stations.values()].map(s => ({ s, V: N.vorplatz(s), c: Math.cos(s.a), k: Math.sin(s.a) })), A = !anl ? [] : [...N.strom.values()].filter(o => o.art !== 'mast').map(o => N.stromPunkt(o));
    return p => N.imSee(p.x, p.y) || N.drehBei(p.x, p.y, 74) || A.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 34) || St.some(({ s, V, c, k }) => { const dx = p.x - s.x, dy = p.y - s.y, u = Math.abs(dx * c + dy * k), v = (dy * c - dx * k) * V.k; return u < s.len / 2 + 22 && v > -V.h - 5 && v < V.v + 8 && Math.abs(N.H(p.x, p.y) - s.z) < 9; });
  }
  umleiten(N, w, schlecht) { // nur das blockierte Stück neu führen, der Rest bleibt liegen
    let P = Strassen.form(w), neu = false; for (let runde = 0; runde < 4; runde++) {
      const a = P.findIndex(schlecht); if (a < 0) break; let b = a; for (let i = a; i < P.length && i < b + 26; i++) if (schlecht(P[i])) b = i;
      if (a < 6) { P = P.slice(b + 1); neu = true; if (P.length < 8) return null; continue; } if (b > P.length - 7) { P = P.slice(0, a); neu = true; if (P.length < 8) return null; break; }
      let q = null, i0 = 0; for (const vor of [10, 18, 28]) { i0 = Math.max(0, a - vor); const Z = new Map(); for (let i = Math.min(P.length - 1, b + vor); i < Math.min(P.length, b + vor + 14); i++) { const z = this.zelle(P[i].x, P[i].y); if (!Z.has(z)) Z.set(z, i); } q = this.suche(P[i0], Z); if (q && q.c < 9e4) { q.j = Z.get(q.i); break; } q = null; } if (!q || q.r.length * 100 > (b - a) * 12 + 3500) return neu ? { ...w, f: 1, Q: Strassen.fest(P) } : w;
      const M = Strassen.glaetten([[P[i0].x, P[i0].y], ...this.punkte(q.r.slice(1, -1)), [P[q.j].x, P[q.j].y]], 30); if (M.some(schlecht)) return neu ? { ...w, f: 1, Q: Strassen.fest(P) } : w; P = [...P.slice(0, i0), ...M, ...P.slice(q.j + 1)]; neu = true;
    }
    return neu ? { ...w, f: 1, Q: Strassen.fest(P) } : w;
  }
  *anlegen(N, runde = 0) {
    if (!runde) { this.neuGelegt = null; for (const [k, w] of [...N.strA]) if (w.f === 1 && !w.k) N.strA.delete(k); if (N.strA.size && ![...N.strA.values()].some(w => w.f === 2)) for (const [k, w] of [...N.strA]) if (!w.k) N.strA.delete(k); } // Spielstand vor Prototyp 29: automatische Strassen einmal neu legen
    this.raster(N); yield; const O = this.orte, V = [], Z = this.Z = new Map(), A = N.strA, X = N.strX, da = new Set(), nimm = (w, ziel = true) => { V.push(w); if (ziel) w.P.forEach((p, i) => { const z = this.zelle(p.x, p.y); if (!Z.has(z)) Z.set(z, [w, i]); }); }, sperre = this.sperre(N), sperreA = this.sperre(N, false);
    const okey = o => `o${o.k}:${o.x | 0},${o.y | 0},${o.a.toFixed(2)}`; for (const o of O) { o.key = okey(o); o.str = this.dorfstrassen(N, o); } O.sort((a, b) => a.x - b.x); for (const o of O) if (o.tore) { for (const s of o.str) for (let i = 0; i < s.P.length; i += 4) { const z = this.zelle(s.P[i].x, s.P[i].y); this.kost[z] = Math.max(this.kost[z], 14); } } for (const o of O) for (const t of o.tore || []) this.kost[this.zelle(t.x, t.y)] = 1;
    const auto = (key, o) => { const w = A.get(key), r = { art: w.art ?? (key[0] === 'a' ? 1 : 0), key, P: Strassen.form(w), an: o }; return r; };
    const ortZiel = (o, ziel) => { for (const s of o.str) nimm(s, ziel && !o.tore); if (!o.tore) return; if (ziel) for (const t of o.tore) { const z = this.zelle(t.x, t.y); if (!Z.has(z)) Z.set(z, [t.w, t.i, t]); } };
    yield;
    // Bestehende Strassen bleiben liegen und weichen nur dort aus, wo etwas im Weg steht
    const rand = O.length ? [N.gel.R.x0 + 150, -N.gel.R.x0 - 150] : [], anl = [...N.strom.values()].filter(o => o.art !== 'mast' && o.zf !== 0), soll = new Set([...O.map(o => o.key), ...rand.map(x => 'r' + x), ...anl.map(o => `a${o.id}:${N.stromPunkt(o).x | 0}`)]);
    for (const k of [...A.keys()]) { const w = A.get(k); if (!soll.has(k) && k[0] !== 'v' || X.has(k)) { A.delete(k); continue; } if (!w.Q) continue; const u = this.umleiten(N, w, k[0] === 'a' ? sperreA : sperre); if (!u) A.delete(k); else if (u !== w) A.set(k, u); }
    for (const w of N.strE.values()) nimm({ art: w.art, P: Strassen.teilen(w.Q), eigen: w.id, key: 'e' + w.id, q: w.q });
    for (const o of O) { const w = A.get(o.key), hat = !!w || X.has(o.key); if (hat) { da.add(o.key); if (w?.Q) nimm(auto(o.key, o)); } if (hat || o.zf === 0) ortZiel(o, hat); }
    for (const k of A.keys()) if (k[0] !== 'o' && A.get(k).Q) nimm(auto(k), k[0] !== 'a');
    const verbinde = (P, key, kurz = 0) => { let L = this.landweg(N, Array.isArray(P) ? P : [P], Z); if (!L) return null; if (kurz) { const i = L.findIndex(p => Math.hypot(p.x - P.x, p.y - P.y) > kurz); if (i < 0 || i > L.length - 3) return null; L = L.slice(i); } A.set(key, { f: 1, Q: Strassen.fest(L) }); return auto(key); };
    let erst = !da.size && !N.strE.size; const offen = O.filter(o => !da.has(o.key) && o.zf !== 0 && o.str[0]), weit = new Map(offen.map(o => [o, 1e9])); let gesehen = 0; // immer der Ort, der dem Netz am nächsten liegt
    while (offen.length) { for (; gesehen < V.length; gesehen++) { const w = V[gesehen]; if (w.key[0] === 'a') continue; const P = w.P; for (let i = 0; i < P.length; i += 12) for (const o of offen) weit.set(o, Math.min(weit.get(o), Math.hypot(P[i].x - o.x, P[i].y - o.y))); } let nr = 0; if (!erst) offen.forEach((o, i) => { if (weit.get(o) < weit.get(offen[nr])) nr = i; }); const [o] = offen.splice(nr, 1); if (erst) A.set(o.key, { f: 0, Q: null }); else { const w = verbinde(this.anfang(o), o.key); if (w) nimm(w); } ortZiel(o, true); erst = false; }
    for (const x of rand) { const key = 'r' + x; if (A.has(key) || X.has(key)) continue; let b = null; for (let j = -20; j <= 20; j++) { const i = this.zelle(x, j * 100); if (this.kost[i] < 5 && (b === null || this.h[i] < this.h[b])) b = i; } if (b === null) continue; const w = verbinde({ x, y: SG.y0 + (b / SG.nx | 0) * SG.d }, key); if (w) nimm(w); }
    for (const w of V) if (w.key[0] === 'a') w.P.forEach((p, i) => { const z = this.zelle(p.x, p.y); if (!Z.has(z)) Z.set(z, [w, i]); });
    for (const o of anl) { const p = N.stromPunkt(o), key = `a${o.id}:${p.x | 0}`; if (A.has(key) || X.has(key)) continue; const w = verbinde(p, key, 23); if (w) nimm(w); }
    yield;
    { const nr = new Map([...A.keys()].map((k, i) => [k, i])), q = w => w.eigen || w.ort || !nr.has(w.key) ? -1 : nr.get(w.key); V.sort((a, b) => q(a) - q(b)); } // immer in der Reihenfolge, in der sie entstanden sind
    const E = this.entwirren(V), krumm = runde < 2 ? E.filter(e => e.weg > 40 && A.get(e.w.key)?.Q && A.get(e.w.key).f !== 2 && !this.neuGelegt?.has(e.w.key) && !A.get(e.w.key).k) : []; if (krumm.length) { this.neuGelegt = new Set([...(this.neuGelegt || []), ...krumm.map(e => e.w.key)]); for (const e of krumm) A.delete(e.w.key); return yield* this.anlegen(N, runde + 1); }
    for (const e of E) { const i = V.indexOf(e.w); if (e.P) V[i] = { ...e.w, P: e.P }; else V.splice(i, 1); }
    if ([...A.values()].some(w => w.f === 1)) this.verbinden(N, V, A); for (const w of A.values()) if (w.Q && w.f === 1) w.f = 2; this.ecken(V); // geprüft: bleibt ab jetzt liegen
    // Feldwege zweigen quer ab
    const F = []; for (const w of V.filter(w => !w.art && !w.eigen && !w.ort)) { let hz = (N.gel.p?.s || 1) * 31 + 5, nr = 0; for (const c of w.key) hz = (hz * 33 + c.charCodeAt(0)) % 2147483; const r = zufall(hz + 1); for (let i = 14 + (r() * 20 | 0); i < w.P.length - 14; i += 17 + (r() * 24 | 0)) {
      const p = w.P[i], q = w.P[i + 1]; let a = Math.atan2(q.y - p.y, q.x - p.x) + (r() < .5 ? 1.5 : -1.5), x = p.x, y = p.y; const Q = [[x, y]], n = 6 + r() * 17 | 0; let an = null; for (let j = 0; j < n; j++) { a += r() < .2 ? (r() - .5) * 1.1 : (r() - .5) * .12; const X = x + Math.cos(a) * 45, Y = y + Math.sin(a) * 45; if (N.imSee(X, Y) || N.gel.neigung(X, Y) > .3 || Math.abs(X) > -N.gel.R.x0 - 300 || Math.abs(Y) > -N.gel.R.y0 - 300 || this.kost[this.zelle(X, Y)] > 5) break; if (j > 1 && Z.has(this.zelle(X, Y))) { const [o, oi, t] = Z.get(this.zelle(X, Y)), m = o.P[oi]; if (!t && !o.ort && m && Math.hypot(m.x - x, m.y - y) < 130) { an = m; Q.push([m.x, m.y]); } break; } x = X; y = Y; Q.push([x, y]); } const hof = r() < .6 && !an, key = `f${w.key}.${nr++}`; if (Q.length > 3 && !X.has(key)) F.push({ art: 2, P: Strassen.glaetten(Q, 4), hof, key }); } }
    return [...V, ...F];
  }

  /* ---------- An das Gleisnetz anpassen ---------- */
  neu(N) { for (const _ of this.neuFolge(N)); }
  *neuFolge(N) {
    const G = N.gel, land = JSON.stringify(G.p) + !!N.orte; if (land !== this.land) { this.land = land; this.weil = N.orte ? N.orte.map((o, i) => ({ x: o.x, y: o.y, a: o.a, k: 700 + i, typ: o.art === 'gut' ? 'I' : 'O', art: o.art, ew: o.ew, id: o.id, name: o.name })) : this.weiler(N); this.autos = []; } N.weil = N.orte ? null : this.weil;
    const sig = land + '|' + [...N.stations.values()].map(s => { const V = N.vorplatz(s); return [s.id, s.x, s.y, s.a, s.len, s.typ, V.v | 0, V.k, s.zf].join(); }).join('|') + '#' + [...N.strom.values()].map(o => [o.id, o.zf].join()).join() + '#' + [...N.dreh.values()].map(o => [o.x, o.y].join()).join() + '#' + JSON.stringify(N.strJSON().r?.e || 0) + [...N.strX].join() + [...N.strA].map(([k, w]) => k + (w.f ? w.Q.join() : '')).join();
    if (sig !== this.sig) {
      const st = [...N.stations.values()].map(s => ({ x: s.x, y: s.y, a: s.a, k: s.id, typ: s.typ === 'D' ? 'G' : s.typ === 'P' && (N.orte && N.ortBei(s.x, s.y) || s.ks && N.weilBei(s.x, s.y) || s.zf === 0) ? 'H' : s.typ, V: N.vorplatz(s), z: s.z, len: s.len, zf: s.zf ?? 1, neu: !!s.ks })).filter(s => Math.abs(N.H(s.x, s.y) - s.z) < 6);
      this.orte = [...this.weil.filter(w => N.orte || !st.some(s => Math.hypot(s.x - w.x, s.y - w.y) < (s.neu ? 260 : 900))), ...st]; this.roh = yield* this.anlegen(N);
    }
    yield; let K = yield* this.kreuzFolge(N); // liegt ein neues Gleis längs auf einer Strasse, nur dieses Stück neu führen
    const schlecht = K.wege.filter(w => w.zu > 5 && !w.ort && !w.eigen && N.strA.get(w.key)?.Q); if (schlecht.length) { this.raster(N); for (const w of schlecht) { const L = w.P.filter(p => p.weg), a = N.strA.get(w.key), u = this.umleiten(N, a, p => L.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 9)); if (u && u !== a) N.strA.set(w.key, u); else if (!a.f) N.strA.delete(w.key); } this.roh = yield* this.anlegen(N); K = yield* this.kreuzFolge(N); }
    this.sig = land + '|' + sig.slice(land.length + 1, sig.lastIndexOf('#')) + '#' + JSON.stringify(N.strJSON().r?.e || 0) + [...N.strX].join() + [...N.strA].map(([k, w]) => k + (w.f ? w.Q.join() : '')).join();
    const ab = this.abdruck(K); if (ab === this.abD && this.wege.length === K.wege.length) { this.anbindung(N); return; } this.abD = ab;
    this.wege = K.wege; const alt = this.ue; this.ue = K.ue; for (const u of this.ue) { const a = alt.find(a => Math.hypot(a.x - u.x, a.y - u.y) < 5); u.w = a?.w || 0; u.zu = a?.zu || false; } this.knoepfe(); this.knoten(N); this.anbindung(N); this.verkehr(); this.v++;
  }
  /* Wie gut ist ein Bahnhof erreichbar? Ohne Strasse kommen weniger Leute, mit mehreren Hauptstrassen mehr. */
  anbindung(N) {
    const W = this.wege.filter(w => w.an), id = new Map(W.map((w, i) => [w, i])), v = W.map((_, i) => i), f = i => { while (v[i] !== i) i = v[i] = v[v[i]]; return i; }, nb = W.map(() => new Set()); W.forEach((w, i) => { for (const [o] of w.an.flat()) { const j = id.get(o); if (j === undefined) continue; v[f(i)] = f(j); nb[i].add(j); nb[j].add(i); } });
    const M = N.zufahrt = new Map(); for (const s of N.stations.values()) { const E = W.map((w, i) => w.ort === s.id ? i : -1).filter(i => i >= 0); if (!E.length) { M.set(s.id, { f: 1, t: 'gut' }); continue; } const g = f(E[0]), welt = W.some((w, i) => f(i) === g && w.ort !== s.id && (w.ort || w.key?.[0] === 'r'));
      const L = new Set(); for (const e of E) for (const j of nb[e]) if (W[j].ort !== s.id) L.add(j); const A = [...L].map(j => W[j]), haupt = A.reduce((n, w) => n + (w.art ? 0 : Math.min(...[w.P[0], w.P[w.P.length - 1]].map(p => Math.min(...E.map(e => Math.hypot(p.x - W[e].P[0].x, p.y - W[e].P[0].y))))) > 420 ? 2 : 1), 0);
      M.set(s.id, !welt || !A.length ? { f: .55, t: 'keiner' } : A.every(w => w.art === 2) ? { f: .8, t: 'nur Feldweg' } : haupt >= 3 ? { f: 1.15, t: 'sehr gut' } : haupt === 2 ? { f: 1.08, t: 'gut, zwei Hauptstrassen' } : { f: 1, t: 'gut' }); }
  }
  gleisNetz(N) {
    if (this.gnV === N.ver && this.gnN === N) return this.gn; this.gnV = N.ver; this.gnN = N; const Z = 40, S = new Map(), key = (x, y) => Math.floor(x / Z) * 4096 + Math.floor(y / Z); for (const e of N.edges.values()) { const n = Math.max(1, Math.ceil(e.len / 14)); let v = null; for (let i = 0; i <= n; i++) { const s = e.len * i / n, q = Netz.at(e, s); q.s = s; q.t = N.bauart(q.z, q.x, q.y); if (v && !(q.t === 1 && v.t === 1)) { const g = { e, a: v, b: q }, K = new Set([key(v.x, v.y), key(q.x, q.y)]); for (const k of K) (S.get(k) || S.set(k, []).get(k)).push(g); } v = q; } }
    const um = new Set(), leer = []; for (const k of S.keys()) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) um.add(k + a * 4096 + b);
    return this.gn = (x, y) => { if (!um.has(key(x, y))) return leer; const s = new Set(); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const g of S.get(key(x + a * Z, y + b * Z)) || []) s.add(g); return s; };
  }
  kreuzen(N, roh) { const F = this.kreuzFolge(N, roh); for (;;) { const r = F.next(); if (r.done) return r.value; } }
  *kreuzFolge(N, roh = this.roh) {
    const nah = this.gleisNetz(N), wege = [], ue = [];
    let nr = 0; for (const w of roh) {
      if (++nr % 100 === 0) yield; const P = w.P.map(p => ({ ...p })), L = []; let c = 0; P.forEach((p, i) => { if (i) c += Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y); p.s = c; }); const T = [];
      for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], dx = q.x - p.x, dy = q.y - p.y; for (const g of nah(p.x, p.y)) { const ex = g.b.x - g.a.x, ey = g.b.y - g.a.y, D = dx * ey - dy * ex; if (Math.abs(D) < 1e-6) continue; const t = ((g.a.x - p.x) * ey - (g.a.y - p.y) * ex) / D, u = ((g.a.x - p.x) * dy - (g.a.y - p.y) * dx) / D; if (t < 0 || t >= 1 || u < 0 || u > 1) continue; const z = g.a.z + (g.b.z - g.a.z) * u, x = p.x + dx * t, y = p.y + dy * t; T.push({ s: p.s + (q.s - p.s) * t, e: g.e, es: g.a.s + (g.b.s - g.a.s) * u, z, x, y, dz: z - N.H(x, y), w: Math.abs(D) / Math.hypot(dx, dy) / Math.hypot(ex, ey), ra: Math.atan2(ey, ex), sa: Math.atan2(dy, dx) }); } }
      T.sort((a, b) => a.s - b.s); const C = []; for (const t of T) { if (t.dz > 7) continue; const l = C[C.length - 1]; if (l && t.s - l.s1 < 46) { l.T.push(t); l.s1 = t.s; } else C.push({ s0: t.s, s1: t.s, T: [t] }); }
      let ende = P.length; for (const k of C) {
        const m = k.T[k.T.length >> 1], lo = Math.min(...k.T.map(t => t.z)), hi = Math.max(...k.T.map(t => t.z)), weiche = k.T.some(t => { const a = N.nodes.get(t.e.a), b = N.nodes.get(t.e.b); return a.ends.some(x => x.length > 1) && t.es < 70 || b.ends.some(x => x.length > 1) && t.e.len - t.es < 70; });
        if (w.art === 2 && !w.eigen) { const n = P.findIndex(p => p.s > k.s0 - 16); if (n >= 0) ende = Math.min(ende, n); continue; }
        k.art = k.T.some(t => t.dz < -.9 || t.w < .34 || t.e.halte.some(h => t.es > h.s0 - 12 && t.es < h.s1 + 12)) || weiche || hi - lo > .5 || k.T.length > 4 ? 'o' : 'b'; k.nein = w.q === 'b' && k.art === 'o'; if ((w.q === 'o' || w.q === 'u') && w.eigen) k.art = w.q; k.ab = Math.max(6, 4.2 / Math.min(...k.T.map(t => t.w)) + 2); k.z = k.art === 'b' ? (lo + hi) / 2 + .07 : k.art === 'u' ? lo - TIEF : hi + 7.2; Object.assign(k, { x: m.x, y: m.y, a: m.sa, ra: m.ra, weg: null }); L.push(k);
      }
      P.length = Math.max(0, ende); w.zu = 0; if (P.length < 4) continue; const bb = this.bachQuerung(N, P, L, w.haupt ? 3.2 : STRASSE[w.art].b, w); const B = { bb, d: 0, art: w.art, P, L, ort: w.ort, hof: w.hof, key: w.key, eigen: w.eigen, haupt: w.haupt, kern: w.kern, b: w.haupt ? 3.2 : STRASSE[w.art].b, len: P[P.length - 1].s };
      for (const [i, p] of P.entries()) { const q = P[Math.min(P.length - 1, i + 1)], v = P[Math.max(0, i - 1)], l = Math.hypot(q.x - v.x, q.y - v.y) || 1; p.nx = -(q.y - v.y) / l; p.ny = (q.x - v.x) / l; const h = k => N.H(p.x + p.nx * k, p.y + p.ny * k); p.g = Math.max(h(-B.b - .6), h(0), h(B.b + .6)); for (const o of [v, q]) for (const k of [-1, 0, 1]) { const x = (p.x + o.x) / 2 + p.nx * k * (B.b + .3), y = (p.y + o.y) / 2 + p.ny * k * (B.b + .3); p.g = Math.max(p.g, N.H(x, y) - .06); } p.z0 = p.g + .22; }
      for (let r = 0; r < 3; r++) for (let i = 1; i < P.length - 1; i++) P[i].z0 = Math.max(P[i].g + .22, (P[i - 1].z0 + P[i].z0 * 2 + P[i + 1].z0) / 4);
      for (const p of P) { let g = 0, z = p.z0, br = false, imK = false; for (const k of L) { const d = p.s < k.s0 ? k.s0 - p.s : p.s > k.s1 ? p.s - k.s1 : 0, eben = k.art === 'o' ? 16 : 9; if (k.art === 'u' && d < 11) p.unter = true; if (d < 60) imK = true; const hub = Math.abs(k.z - p.z0), ra = Math.max(24, Math.min(hub * 17, p.s < k.s0 ? k.s0 - eben - 1 : B.len - k.s1 - eben - 1)), t = 1 - glatt((d - eben) / ra); if (t > g) { g = t; z = p.z0 + (k.z - p.z0) * t; if (k.art === 'b' && d > 5) z = Math.max(z, p.g + .1); br = k.art === 'o' && d < 24; } } p.tief = L.some(k => k.art === 'u') && p.g - z > .3; if (!br && z > p.z0 + 2 && imK) for (const s of N.stations.values()) { const dx = p.x - s.x, dy = p.y - s.y, c = Math.cos(s.a), k = Math.sin(s.a); if (Math.abs(dx * c + dy * k) < s.len / 2 + 14 && Math.abs(dy * c - dx * k) < 26) { br = true; break; } } p.z = z; p.br = br && !p.tief;
        if (!imK || L.some(k => k.T.some(t => t.w < .2))) { for (const q of nah(p.x, p.y)) { if (Math.abs(q.a.z - p.z) > 5.5) continue; const dx = q.b.x - q.a.x, dy = q.b.y - q.a.y, t = Math.max(0, Math.min(1, ((p.x - q.a.x) * dx + (p.y - q.a.y) * dy) / (dx * dx + dy * dy))); if (Math.hypot(q.a.x + dx * t - p.x, q.a.y + dy * t - p.y) < B.b + 3.2) { p.weg = true; w.zu++; break; } } } }
      this.bachHoehe(P, B, L);
      for (const k of L) { k.weg = B; if (k.art === 'b') ue.push(k); } wege.push(B);
    }
    return { wege, ue };
  }
  /* Bäche: jede Querung bekommt eine kleine Brücke, nahe Querungen teilen sich eine. Fügt Stützpunkte an den Widerlagern ein */
  bachQuerung(N, P, L, b, w) {
    const R = [], M = N.gel.p ? N.gel.bachNetz(N.orte || []) : null, len = P[P.length - 1].s; if (!M?.size) return R; const um = M.um ||= (() => { const U = new Set(); for (const k of M.keys()) { const q = k.indexOf(','), x = +k.slice(0, q), y = +k.slice(q + 1); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) U.add((x + a + 4096) * 8192 + y + c + 4096); } return U; })(); const st = this.stB?.v === N.ver ? this.stB.L : (this.stB = { v: N.ver, L: [...N.stations.values()] }).L;
    for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy); if (l < .01 || !um.has((Math.floor(p.x / 40) + 4096) * 8192 + Math.floor(p.y / 40) + 4096)) continue; const da = new Set(); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const g of M.get((Math.floor(p.x / 40) + a) + ',' + (Math.floor(p.y / 40) + c)) || []) { if (da.has(g)) continue; da.add(g); const ex = g.b[0] - g.a[0], ey = g.b[1] - g.a[1], D = dx * ey - dy * ex; if (Math.abs(D) < 1e-6) continue; const t = ((g.a[0] - p.x) * ey - (g.a[1] - p.y) * ex) / D, u = ((g.a[0] - p.x) * dy - (g.a[1] - p.y) * dx) / D; if (t < 0 || t >= 1 || u < 0 || u > 1) continue; const x = p.x + dx * t, y = p.y + dy * t, s = p.s + l * t, n = Math.max(.3, Math.abs(D) / l / Math.hypot(ex, ey));
      if (N.imSee(x, y) || st.some(s => Math.hypot(s.x - x, s.y - y) < s.len / 2 + 95)) continue; const h = Math.min(26, (g.w + 1.3) / n + b * Math.sqrt(1 - n * n) / n); R.push({ s0: s - h, s1: s + h, m: s, w: g.w, z: N.H(x, y) + .2, x, y, a: Math.atan2(ey, ex) }); } }
    R.sort((a, b) => a.s0 - b.s0); const G = []; for (const r of R) { const l = G[G.length - 1]; if (l && r.s0 - l.s1 < 9) { l.s1 = Math.max(l.s1, r.s1); l.w = Math.max(l.w, r.w); l.z = Math.max(l.z, r.z); l.q.push(r); } else G.push({ ...r, q: [r] }); }
    const gut = G.filter(k => k.s0 > 9 && k.s1 < len - 9 && k.s1 - k.s0 < 95 && !L.some(l => k.s1 > l.s0 - l.ab - 15 && k.s0 < l.s1 + l.ab + 15 || l.art !== 'b' && k.s1 > l.s0 - 60 && k.s0 < l.s1 + 60)); for (const k of gut) { k.s0 = Math.max(4, k.s0); k.s1 = Math.min(len - 4, k.s1); { const f = Math.min(1, (Math.min(k.s0, len - k.s1, ...L.map(l => Math.max(l.s0 - k.s1, k.s0 - l.s1) - l.ab)) + 6) / 28); k.hub = Math.max(.75, f * 1.75); } k.hub = Math.min(k.hub, w.art === 2 ? .95 : k.w > 2.1 ? w.ort ? 1.35 : 1.75 : 1.2); }
    for (const k of gut) for (const s of [k.s0, k.s1]) { let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i], t = (s - a.s) / (b.s - a.s || 1), n = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s, fix: 1 }; P.splice(i, 0, n); if (i > 1 && !a.fix && s - a.s < 2.5) P.splice(i - 1, 1); else if (i + 1 < P.length - 1 && !b.fix && b.s - s < 2.5) P.splice(i + 1, 1); }
    return gut;
  }
  bachHoehe(P, B, L) { // Fahrbahn über den Brücken anheben, Rampen beidseits
    for (const k of B.bb) { const bei = s => { let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i]; return a.z + (b.z - a.z) * (s - a.s) / (b.s - a.s || 1); }, st = Math.max(-.08, Math.min(.08, (bei(k.s1) - bei(k.s0)) / (k.s1 - k.s0))), m = (k.s0 + k.s1) / 2; let z = (bei(k.s0) + bei(k.s1)) / 2; for (const q of k.q) z = Math.max(z, q.z + k.hub - st * (q.m - m)); { let n = z; for (const p of P) { const d = p.s < k.s0 ? k.s0 - p.s : p.s > k.s1 ? p.s - k.s1 : 0; if (d && d < 50) n = Math.max(n, p.g + .22 - .085 * d - st * ((p.s < m ? k.s0 : k.s1) - m)); } z = Math.min(n, z + (B.ort ? 1 : 4.5)); } k.st = st; k.zm = z; k.sm = m;
      for (const p of P) { const d = p.s < k.s0 ? k.s0 - p.s : p.s > k.s1 ? p.s - k.s1 : 0, vor = p.s < m; if (d > 34) continue; let ra = Math.min(30, vor ? k.s0 - 2 : B.len - k.s1 - 2); for (const l of L) if (vor ? l.s1 < k.s0 : l.s0 > k.s1) ra = Math.min(ra, (vor ? k.s0 - l.s1 : l.s0 - k.s1) - l.ab); const t = d ? 1 - glatt(d / Math.max(4, ra)) : 1, soll = z + st * (Math.max(k.s0, Math.min(k.s1, p.s)) - m); if (soll > p.z || !d) p.z += (soll - p.z) * t; if (!d) p.bb = k; } }
  }
  static at(w, s) { const P = w.P; let i = Math.min(P.length - 2, Math.max(0, Math.floor(s / (w.len / (P.length - 1))))); while (i > 0 && P[i].s > s) i--; while (i < P.length - 2 && P[i + 1].s < s) i++; const a = P[i], b = P[i + 1], t = (s - a.s) / (b.s - a.s || 1); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, a: Math.atan2(b.y - a.y, b.x - a.x), nx: a.nx, ny: a.ny, st: Math.atan2(b.z - a.z, b.s - a.s || 1), weg: a.weg || b.weg }; }

  /* ---------- Entwürfe für Vorschau und Werkzeug ---------- */
  zufahrtPlan(N, o) { // Strasse, die ein Bahnhof oder eine Anlage hier von selbst bekäme
    if (!this.Z || !this.kost) return null; const k0 = this.kost, k = this.kost = k0.slice(), { d, x0, y0, nx, ny } = SG, um = (x, y, r) => { for (let j = Math.max(0, Math.ceil((y - r - y0) / d)); j <= Math.min(ny - 1, (y + r - y0) / d); j++) for (let q = Math.max(0, Math.ceil((x - r - x0) / d)); q <= Math.min(nx - 1, (x + r - x0) / d); q++) if (Math.hypot(x0 + q * d - x, y0 + j * d - y) < r) k[j * nx + q] = 1e5; }; let P = o;
    if (o.V) { const c = Math.cos(o.a), w = Math.sin(o.a), v = o.typ !== 'P' ? o.V.k * Math.max(78, o.V.v + 44) : o.V.k * (o.V.v + 20); for (let u = -o.len / 2 - 330; u <= o.len / 2 + 330; u += 60) um(o.x + c * u, o.y + w * u, 72); const e = o.typ === 'I' ? 112 : o.typ !== 'P' ? 170 : 104, q = u => ({ x: o.x + c * u - w * v, y: o.y + w * u + c * v }); P = [{ ...q(-e), a: o.a + Math.PI }, { ...q(e), a: o.a }, { ...q(0), a: o.a + o.V.k * Math.PI / 2 }]; }
    if (o.V && o.typ === 'P' && !(o.V.ort || o.zf === 0)) { const O = { ...o, k: o.id > 0 ? o.id : N.nid }; O.str = this.ortsnetz(N, O); if (O.str.length) P = this.anfang(O); } const L = this.landweg(N, Array.isArray(P) ? P : [{ ...P, a: o.V ? o.a + o.V.k * Math.PI / 2 : null }], this.Z); this.kost = k0; return L;
  }
  anfang(o) { if (o.tore) return o.tore; const P = o.str[0].P, m = P[o.str[0].mi || 0], n = P.length - 1, e = (p, q) => ({ x: p.x, y: p.y, a: Math.atan2(p.y - q.y, p.x - q.x) }); return [e(P[0], P[2]), e(P[n], P[n - 2]), { x: m.x, y: m.y, a: o.V ? o.a + o.V.k * Math.PI / 2 : null }]; } // Ortseingänge oder Vorplatz
  landweg(N, von, Z) { // günstigste Verbindung ab einem der Anfänge, mündet rechtwinklig oder läuft in einen Ortseingang
    let b = null; for (const p of von) { const q = this.suche(p, Z); if (q && (!b || q.c < b.q.c)) b = { p, q }; } if (!b) return null; const { p, q } = b, [zw, zi, tor] = Z.get(q.i), e = tor || zw.P[zi], M = this.punkte(q.r.slice(1, -1)), v = M[M.length - 1] || [p.x, p.y]; let a1 = tor ? tor.a : null;
    if (a1 === null) { const s = zw.P[Math.max(0, zi - 1)], t = zw.P[Math.min(zw.P.length - 1, zi + 1)], a = Math.atan2(t.y - s.y, t.x - s.x); const n = zw.P.length - 1; a1 = zi < 2 && n > 2 ? Math.atan2(zw.P[0].y - zw.P[2].y, zw.P[0].x - zw.P[2].x) : zi > n - 2 && n > 2 ? Math.atan2(zw.P[n].y - zw.P[n - 2].y, zw.P[n].x - zw.P[n - 2].x) : a + (Math.cos(a) * (v[1] - e.y) - Math.sin(a) * (v[0] - e.x) > 0 ? 1 : -1) * Math.PI / 2; }
    return this.zug(N, [[p.x, p.y], ...M, [e.x, e.y]], { a0: p.a, a1 });
  }
  nah(x, y, r) { let b = null; for (const w of this.wege) { if (w.P[0].x === undefined) continue; for (const p of w.P) { const d = Math.hypot(p.x - x, p.y - y); if (d < r && (!b || d < b.d)) b = { d, w, s: p.s, p }; } } return b; }
  bauPlan(N, P, art, q) { // Strasse entlang P prüfen und bepreisen
    const nein = grund => ({ grund, ok: false, P }); if (P.length < 4) return nein('Zu kurz'); const B = this.kreuzen(N, [{ art, P, eigen: -1, q }]).wege[0]; if (!B) return nein('Zu kurz'); const T = STRASSE[art], R = N.gel.R; let grund = ''; const sp = this.sperre(N);
    let st = 0; for (let i = 0; i < B.P.length; i++) { const p = B.P[i]; if (Math.abs(p.x) > -R.x0 - 60 || Math.abs(p.y) > -R.y0 - 60) grund ||= 'Kartenrand'; if (N.imSee(p.x, p.y)) grund ||= 'Nicht durch den See'; else if (i > 2 && i < B.P.length - 3 && !p.br && !p.unter && sp(p)) grund ||= 'Hier steht ein Bahnhof oder eine Anlage'; const v = B.P[Math.max(0, i - 4)], l = p.s - v.s; if (l > 30) st = Math.max(st, Math.abs(p.z - v.z) / l); }
    let k = B.len * T.preis * (1 + Math.min(1.5, st * 6)); const n = { b: 0, o: 0, u: 0 }; for (const c of B.L) { n[c.art]++; k += QUERUNG[c.art].preis * (art === 2 ? .6 : 1) * (c.art === 'b' ? 1 : 1 + (c.s1 - c.s0) / 40); if (c.nein) grund ||= 'Hier geht kein Bahnübergang (Weiche, Perron oder zu schräg), wähle Brücke oder Unterführung'; if (c.art === 'u' && c.z < 1 && N.see && ((c.x - N.see.x) / (N.see.rx + 250)) ** 2 + ((c.y - N.see.y) / (N.see.ry + 250)) ** 2 < 1) grund ||= 'So nah am See läuft eine Unterführung voll'; if (c.art !== 'b' && Math.min(c.s0, B.len - c.s1) < 75) grund ||= 'Zu wenig Platz für die Rampe, beginne und ende 80 m neben dem Gleis'; }
    if (B.zu > 3) grund ||= 'Liegt auf dem Gleis'; if (st > (art === 2 ? .22 : .15)) grund ||= `Zu steil: ${Math.round(st * 100)} %, erlaubt ${art === 2 ? 22 : 15} %`; return { ok: !grund, grund, B, P, art, q, n, st, len: B.len, preis: k, u: B.len * T.unterhalt };
  }
  linie(N, a, b, h, hang) { // Punkte von a nach b: im Bogen aus Richtung h oder mit Wegsuche dem Hang nach
    const c = Math.hypot(b.x - a.x, b.y - a.y), ch = Math.atan2(b.y - a.y, b.x - a.x); if (hang && c > 260) { const q = this.suche(a, new Set([this.zelle(b.x, b.y)])); if (q) return this.zug(N, [[a.x, a.y], ...this.punkte(q.r.slice(1, -1)), [b.x, b.y]], { a0: h }); }
    const dh = h == null ? 0 : Math.atan2(Math.sin(h - ch), Math.cos(h - ch)); if (Math.abs(dh) < .03 || Math.abs(dh) > 1.3) return Strassen.teilen([[a.x, a.y], [b.x, b.y]]); const k = Netz.bogen(a.x, a.y, ch + dh, b.x, b.y, ch - dh), Q = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; Q.push([0, 1].map(j => u * u * u * k[j] + 3 * u * u * t * k[2 + j] + 3 * u * t * t * k[4 + j] + t * t * t * k[6 + j])); } return Strassen.teilen(Q);
  }
  anschluesse(w) { const L = []; for (const [o, s] of w.an?.flat() || []) if (o !== w) L.push(s < 9 ? 0 : s > o.len - 9 ? o.len : s); const E = [0, w.len]; for (const o of this.wege) for (const [z, s] of o.an?.flat() || []) if (z === w) E.push(s); return [...new Set(E)].sort((a, b) => a - b); }
  stueck(w, s) { const E = this.anschluesse(w); let a = 0, b = w.len; for (const x of E) { if (x <= s && x > a) a = x; if (x > s && x < b) b = x; } if (a < 30) a = 0; if (b > w.len - 30) b = w.len; return [a, b]; } // zwischen zwei Kreuzungen
  verlegPlan(N, w, s, z) { // w bei s über den Punkt z führen
    if (w.ort) return { grund: 'Dorfstrassen lassen sich nur abreissen' }; const [a, b] = this.stueck(w, s), p = Strassen.at(w, s), d = Math.hypot(z.x - p.x, z.y - p.y), sp = Math.max(150, d * 1.7), s0 = Math.max(a, s - sp), s1 = Math.min(b, s + sp); if (s - s0 < 40 || s1 - s < 40) return { grund: 'Zu nah an einer Kreuzung' };
    const A = Strassen.at(w, s0), E = Strassen.at(w, s1), h = Math.atan2(E.y - A.y, E.x - A.x), bz = (p, hp, q, hq) => { const c = Math.hypot(q.x - p.x, q.y - p.y) / 3, k = [p.x, p.y, p.x + Math.cos(hp) * c, p.y + Math.sin(hp) * c, q.x - Math.cos(hq) * c, q.y - Math.sin(hq) * c, q.x, q.y]; return Array.from({ length: 21 }, (_, i) => { const t = i / 20, u = 1 - t; return [0, 1].map(j => u * u * u * k[j] + 3 * u * u * t * k[2 + j] + 3 * u * t * t * k[4 + j] + t * t * t * k[6 + j]); }); };
    const f = (p, s) => s < 1 || s > w.len - 1 ? null : p.a, M = [...bz(A, f(A, s0) ?? Math.atan2(z.y - A.y, z.x - A.x), z, h), ...bz(z, h, E, f(E, s1) ?? Math.atan2(E.y - z.y, E.x - z.x)).slice(1)], alt = w.P.map(p => [p.x, p.y]), Q = [...alt.filter((_, i) => w.P[i].s < s0 - 2), ...M, ...alt.filter((_, i) => w.P[i].s > s1 + 2)], e = w.eigen ? N.strE.get(w.eigen) : null, q = this.bauPlan(N, Strassen.teilen(Q), w.art, e?.q || 'a'), l = Strassen.teilen(M).length * 12; return { ...q, w, preis: l * STRASSE[w.art].preis + (q.n ? (q.n.o * QUERUNG.o.preis + q.n.u * QUERUNG.u.preis) * .3 : 0), Q: Strassen.fest(Strassen.teilen(Q)), neuP: q.B?.P.filter(p => p.s > s0 - 13 && p.s < q.len - (w.len - s1) + 13) };
  }
  verlegen(N, q) { const w = q.w; if (w.eigen) { const e = N.strE.get(w.eigen); e.Q = q.Q; e.k += q.preis; } else if (N.strA.has(w.key)) { const a = N.strA.get(w.key); N.strA.set(w.key, { ...a, f: 1, Q: q.Q, k: (a.k || 0) + q.preis }); } else { N.strX.add(w.key); N.strasse({ art: w.art, q: 'a', Q: q.Q, k: q.preis, u: 0 }); } N.ver++; return 1; }
  abreissen(N, w, s) { // zwischen zwei Kreuzungen, Dorfstrassen ganz
    const [a, b] = w.ort || w.art === 2 && !w.eigen ? [0, w.len] : this.stueck(w, s), P = [], teil = (x, y) => { const L = w.P.filter(p => p.s >= x - .1 && p.s <= y + .1); if (y - x > 40 && L.length > 3) P.push(Strassen.fest(L)); }; teil(0, a); teil(b, w.len); const e = w.eigen ? N.strE.get(w.eigen) : null; if (e) N.strE.delete(e.id); else { N.strX.add(w.key); N.strA.delete(w.key); }
    for (const Q of P) N.strasse({ art: w.art, q: e?.q || 'a', Q, k: 0, u: e ? e.u * .5 : 0 }); N.ver++; return 1;
  }

  /* ---------- Verkehr ---------- */
  knoepfe() { // Anschlüsse am Strassenende: [Strasse, Position]
    const W = this.wege.filter(w => w.art < 2 || w.eigen); for (const w of W) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of w.P) { if (q.x < a) a = q.x; if (q.x > c) c = q.x; if (q.y < b) b = q.y; if (q.y > d) d = q.y; } w.kasten = [a - 15, b - 15, c + 15, d + 15]; }
    for (const w of W) w.an = [w.P[0], w.P[w.P.length - 1]].map(p => { const r = []; for (const o of W) { const B = o.kasten; if (p.x < B[0] || p.x > B[2] || p.y < B[1] || p.y > B[3]) continue; let b = null, d = 15; for (const q of o.P) { const k = Math.hypot(q.x - p.x, q.y - p.y); if (k < d) { d = k; b = q; } } if (b && o !== w) r.push([o, b.s]); } return r; });
  }
  verkehr() {
    const W = this.wege.filter(w => w.art < 2 && w.len > 60); this.enden = W.flatMap(w => [0, 1].filter(e => !w.an[e].length).map(e => [w, e])); const L = W.reduce((s, w) => s + w.len * (w.art ? .6 : 1), 0), n = Math.min(this.max || 110, Math.round(L / 260)), r = this.r ||= zufall(271); this.autos = this.autos.filter(a => { const w = W.find(w => w.art === a.w.art && Math.abs(w.len - a.w.len) < .5 && Math.hypot(w.P[0].x - a.w.P[0].x, w.P[0].y - a.w.P[0].y) < 1); a.w = w; a.kr = null; return !!w; }).slice(0, n);
    while (this.autos.length < n && L) { let q = r() * L, w = W[0]; for (const k of W) { q -= k.len * (k.art ? .6 : 1); if (q <= 0) { w = k; break; } } const t = r(); this.autos.push({ w, s: r() * w.len, d: r() < .5 ? 1 : -1, v: 0, typ: t < .78 ? 0 : t < .93 ? 1 : 2, f: r(), vm: .85 + r() * .25 }); }
  }
  schranken(g, dt) { // zu, sobald eine gesicherte Fahrstrasse den Übergang bald erreicht
    if (this.ue.length) { for (const u of this.ue) u.soll = false; const E = new Map(); for (const u of this.ue) for (const t of u.T) (E.get(t.e.id) || E.set(t.e.id, []).get(t.e.id)).push([u, t.es]);
      for (const z of g.zuege) for (const p of z.path) { const l = E.get(p.e); if (l) for (const [u, s] of l) { const c = p.o + (p.d > 0 ? s : p.len - s); if (c > z.h - z.T.len - 6 && c < z.auth + 1 && c - z.h < Math.max(120, z.v * 26)) u.soll = true; } } }
    for (const u of this.ue) { u.zu = u.soll; u.w = Math.max(0, Math.min(1, u.w + (u.soll ? dt / 5 : -dt / 4))); }
  }
  schritt(dt) {
    this.zeit += dt; const G = new Map(); for (const a of this.autos) { if (a.kr) { this.imKreisel(a, dt); continue; } const k = a.w; let l = G.get(k); if (!l) G.set(k, l = [[], []]); l[a.d > 0 ? 0 : 1].push(a); }
    for (const [w, l] of G) l.forEach((A, i) => { const d = i ? -1 : 1; A.sort((a, b) => (b.s - a.s) * d); A.forEach((a, j) => {
      const la = [5, 10, 12][a.typ]; let v = (w.art ? 12 : a.typ === 1 ? 20 : 22) * a.vm, frei = 1e9; if (j) { const o = A[j - 1]; frei = (o.s - a.s) * d - [5, 10, 12][o.typ] / 2 - la / 2 - 2.5; if (frei < -8) frei = 1e9; }
      for (const u of w.L) if (u.art === 'b' && (u.soll || u.w > .25)) { const q = d > 0 ? u.s0 - u.ab - 1.5 - a.s : a.s - u.s1 - u.ab - 1.5, k = q - la / 2; if (k > -1.5 && k < frei) frei = k; }
      const kr = w.kr.length && this.vorKreisel(a, la); if (a.kr) return; if (kr) { frei = Math.min(frei, kr.stopp); if (kr.langsam) v = Math.min(v, 7.5); }
      if (a.typ === 2) for (const h of w.halte) { const q = (h - a.s) * d; if (q < -8 || q > 60) { if (a.hw === h) a.hw = 0; } else if (a.hw !== h && q > -2) { frei = Math.min(frei, q + .6); if (q < 1.2 && a.v < .6 && (a.hz = (a.hz || 7) - dt) < 0) { a.hw = h; a.hz = 0; } } }
      const rest = d > 0 ? w.len - a.s : a.s; if (rest < 25) v = Math.min(v, 7); v = Math.min(v, Math.sqrt(Math.max(0, 2 * 2.4 * (frei - .6)))); a.v = a.v < v ? Math.min(v, a.v + 1.6 * dt) : Math.max(v, a.v - 6 * dt); a.s += a.v * d * dt;
      if (a.s < .5 || a.s > w.len - .5) { const an = (d > 0 ? w.an[1] : w.an[0]).filter(x => x[0].len > 40); if (an.length) { const gw = o => o.art ? o.haupt ? 3 : 1 : 5; let z = this.r() * an.reduce((n, x) => n + gw(x[0]), 0), nr = 0; while (nr < an.length - 1 && (z -= gw(an[nr][0])) > 0) nr++; const [o, s] = an[nr]; a.w = o; a.d = s < 8 ? 1 : s > o.len - 8 ? -1 : this.r() < .5 ? 1 : -1; a.s = Math.max(1, Math.min(o.len - 1, s)); } else { const [o, e] = this.enden.length ? this.enden[this.r() * this.enden.length | 0] : [w, d > 0 ? 1 : 0]; a.w = o; a.d = e ? -1 : 1; a.s = e ? o.len - 1 : 1; a.v = 0; } } }); });
  }
}
Object.assign(Strassen.prototype, typeof Wege !== 'undefined' ? Wege : require('./wege.js').Wege);
if (typeof module !== 'undefined') module.exports = { Strassen, STRASSE, QUERUNG };
