/* Bauhilfen fürs Gleisnetz: Parallelgleise, Perron-Baukasten, Signalvorschläge, Blockabschnitte */
'use strict';
const SEG = 20; // Länge eines Perronmoduls
const MODULE = {
  D: { name: 'Dach', hilfe: 'Trocken warten, mehr Reisende' }, B: { name: 'Bänke', hilfe: 'Sitzbänke und Anzeige' },
  W: { name: 'Warteraum', hilfe: 'Verglaster Warteraum' }, U: { name: 'Unterführung', hilfe: 'Sicherer Zugang zu allen Gleisen' }, '.': { name: 'Leer', hilfe: 'Modul entfernen' },
};
const modStd = (len, typ) => { const n = Math.ceil((len - .5) / SEG); return Array.from({ length: n }, (_, i) => typ === 'D' ? '' : typ === 'G' ? '.' : (i + .5) / n > .28 && (i + .5) / n < .7 ? 'D' : '.').join(''); };
const winkelVon = (n, side) => n.a + (side ? Math.PI : 0); // Richtung, in der ein Gleis auf dieser Seite wegführt
const Bauhilfe = {
  finde(x, y, z) { let b = null; for (const e of this.edges.values()) { if (x < e.bb[0] - 3 || x > e.bb[2] + 3 || y < e.bb[1] - 3 || y > e.bb[3] + 3) continue; for (let i = 1; i < e.xs.length; i++) { const dx = e.xs[i] - e.xs[i - 1], dy = e.ys[i] - e.ys[i - 1], l = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - e.xs[i - 1]) * dx + (y - e.ys[i - 1]) * dy) / l)), d = Math.hypot(e.xs[i - 1] + dx * t - x, e.ys[i - 1] + dy * t - y), s = e.cum[i - 1] + t * (e.cum[i] - e.cum[i - 1]); if (d < 2.5 && (!b || d < b.d) && Math.abs(Netz.at(e, s).z - z) < 3) b = { e: e.id, s, d }; } } return b; },
  imPerron(x, y, z) { // liegt ein Gleis durch diesen Punkt zu nah an einem Perron?
    for (const h of this.stops.values()) { const e = this.edges.get(h.e); if (!e || this.stations.get(h.st)?.typ === 'D' || x < e.bb[0] - 12 || x > e.bb[2] + 12 || y < e.bb[1] - 12 || y > e.bb[3] + 12 || Math.abs(e.za - z) > 5) continue; for (let s = h.s0; s <= h.s1; s += 6) { const q = Netz.at(e, s), dx = x - q.x, dy = y - q.y; if (Math.abs(dx * Math.cos(q.a) + dy * Math.sin(q.a)) > 5) continue; const o = (dy * Math.cos(q.a) - dx * Math.sin(q.a)) * h.side; if (o > 1 && o < 8.6) return h; } } return null;
  },

  /* ---------- Gleisführung: verlässt ein offenes Ende immer geradeaus, Ziele dahinter erreicht ein Bogen ---------- */
  richtungen(A, ziel) { // mögliche Fahrtrichtungen an einem Anker, null = frei
    if (A.n) { const n = this.nodes.get(A.n), o = [0, 1].filter(s => !n.ends[s].length), f = ziel ? Math.PI : 0; return (o.length === 1 ? o : [0, 1]).map(s => norm(winkelVon(n, s) + f)); }
    const a = this.anker(A).a; return a === null ? null : [a, norm(a + Math.PI)];
  },
  bogenweg(p, h, q, hb, R) { // kürzester Weg Bogen, Gerade, Bogen mit Radius R; hb null = Richtung am Ziel frei
    const m = w => { w %= 2 * Math.PI; if (w < 0) w += 2 * Math.PI; return w > 6.2822 ? 0 : w; }, C = (P, s, w) => [P.x - Math.sin(w) * R * s, P.y + Math.cos(w) * R * s]; let best = null;
    for (const s1 of [1, -1]) for (const s2 of hb === null ? [0] : [1, -1]) {
      const c = C(p, s1, h), d = s2 ? C(q, s2, hb) : [q.x, q.y], k = R * (s1 - s2), dx = d[0] - c[0], dy = d[1] - c[1], D = Math.hypot(dx, dy); if (D < Math.abs(k) + 1e-6) continue;
      const L = Math.sqrt(D * D - k * k), t = Math.atan2(dy, dx) + Math.atan2(k, L), w1 = m(s1 * (t - h)), w2 = s2 ? m(s2 * (hb - t)) : 0, len = (w1 + w2) * R + L; if ([w1 * R, L, w2 * R].some(v => v > .6 && v < 17)) continue; if (!best || len < best.len) best = { s1, s2, w1, w2, L, t, len, R };
    } return best;
  },
  fuehre(A, B, o = {}) {
    const a = this.anker(A), b = this.anker(B), ch = Math.atan2(b.y - a.y, b.x - a.x), HA = this.richtungen(A), HB = this.richtungen(B, true), gut = H => !H || H.some(h => Math.cos(h - ch) > .5), einzeln = q => ({ ...q, e: [q.e], len: q.e.len, R: q.e.R, gr: q.e.gr, punkte: [], A, B });
    const direkt = gut(HA) && gut(HB) ? this.loese(A, B, o) : null; if (direkt && (direkt.ok || !/Radius/.test(direkt.grund)) || !HA || Math.hypot(b.x - a.x, b.y - a.y) < 15) return einzeln(direkt || this.loese(A, B, o));
    const K = []; for (const R of [600, 500, 420, 350, 300, 260, 225, 195, 170, RMIN + 3]) for (const h of HA) for (const hb of HB || [null]) { const w = this.bogenweg(a, h, b, hb, R); if (w && w.w1 + w.w2 < (hb === null ? 4.4 : 5.6)) K.push({ ...w, h, hb }); }
    if (!K.length) { const h = HA[0], s = (b.y - a.y) * Math.cos(h) - (b.x - a.x) * Math.sin(h) > 0 ? 1 : -1, r = RMIN + 3, q = this.loese({ ...a, a: h }, { x: a.x + r * (Math.cos(h) - Math.sin(h) * s), y: a.y + r * (Math.sin(h) + Math.cos(h) * s), z: a.z, a: h + s * Math.PI / 2 }, { g: 1 }); return { ...einzeln(q), ok: false, grund: `Zu eng für einen Bogen mit ${RMIN} m Radius, wähle das Ziel weiter weg` }; }
    const kurz = Math.min(...K.map(k => k.len)), w = K.filter(k => k.len < kurz * 1.25).sort((x, y) => y.R - x.R || x.len - y.len)[0], P = []; let x = a.x, y = a.y, h = w.h, l = 0;
    const bogen = (s, v) => { const n = Math.ceil(v / .84 - 1e-6), d = v / n; for (let i = 0; i < n; i++) { const c = 2 * w.R * Math.sin(d / 2); x += Math.cos(h + s * d / 2) * c; y += Math.sin(h + s * d / 2) * c; h += s * d; P.push({ x, y, a: h, l: l += d * w.R }); } };
    if (w.w1 * w.R > .6) bogen(w.s1, w.w1); if (w.L > .6) { x += Math.cos(w.t) * w.L; y += Math.sin(w.t) * w.L; h = w.t; P.push({ x, y, a: h, l: l += w.L }); } if (w.w2 * w.R > .6) bogen(w.s2, w.w2); P.pop();
    const g = o.g || GMAX, max = (g - 4e-4) * w.len, m = o.modus || 'auto'; let zb = b.z; if (!B.n && !B.e && B.z === undefined) { zb = m === 'auf' ? a.z + max : m === 'ab' ? a.z - max : (m === 'halt' ? a.z : b.z) + (o.dz || 0); zb = Math.max(a.z - max, Math.min(a.z + max, zb)); }
    for (const p of P) p.z = a.z + (zb - a.z) * p.l / w.len; const S = [{ ...a, a: w.h }, ...P, B.n || B.e || B.par ? { ...b, a: w.hb } : { x: b.x, y: b.y, z: zb, a: w.t }]; let grund = Math.abs(zb - a.z) / w.len > g + 5e-5 ? `Zu steil: ${Math.round(Math.abs(zb - a.z) / w.len * 1000)} ‰, erlaubt ${Math.round(g * 1000)} ‰` : '';
    const e = []; for (let i = 1; i < S.length; i++) { const q = this.loese(S[i - 1], S[i], { g: g + 5e-4 }); if (!q.ok) grund ||= q.grund; e.push(q.e); }
    return { ok: !grund, grund, e, ha: w.h, hb: S[S.length - 1].a, za: a.z, zb, len: w.len, R: w.w1 + w.w2 > .01 ? w.R : 1e5, gr: (zb - a.z) / w.len, punkte: P, A, B, zielA: w.t };
  },
  fuehreBauen(q, o) { // legt die geplanten Abschnitte, liefert den letzten Knoten
    if (!q.ok) return null; const g = { ...o, g: (o.g || GMAX) + (q.punkte.length ? 6e-4 : 0) }; if (!q.punkte.length) { const id = this.gleis(q.A, q.B, g); return id ? this.edges.get(id).b : null; }
    const b = this.anker(q.B); let v = q.A; for (const p of q.punkte) { const id = this.gleis(v, { x: p.x, y: p.y, z: p.z, a: p.a }, g); if (!id) return null; v = { n: this.edges.get(id).b }; }
    let Z = q.B; if (Z.e) { const f = this.finde(b.x, b.y, b.z); if (!f) return null; Z = { e: f.e, s: f.s }; } else if (!Z.n) Z = { x: b.x, y: b.y, z: q.zb, a: q.hb }; const id = this.gleis(v, Z, g); return id ? this.edges.get(id).b : null;
  },

  /* ---------- Parallelgleis: folgt einem bestehenden Gleis von A nach B, d > 0 rechts in Richtung A nach B ---------- */
  parallelPlan(A, B, d, weichen) {
    const nein = grund => ({ ok: false, grund, e: [], punkte: [] }), E = this.edges, a = E.get(A.e), b = E.get(B.e); if (!a || !b) return nein('Zwei Punkte auf demselben Gleiszug wählen');
    let L; if (a === b) { if (Math.abs(A.s - B.s) < 20) return nein('Zweiten Punkt weiter entfernt wählen'); const r = B.s > A.s ? 1 : -1; L = [{ e: a, d: r, u: Math.abs(B.s - A.s), s: A.s }]; }
    else { const w = this.weg([{ e: A.e, d: 1, s: A.s }, { e: A.e, d: -1, s: A.s }], [{ e: B.e, s0: B.s, s1: B.s }]); if (!w) return nein('Diese Punkte sind nicht verbunden'); const l = [{ e: a, d: w.quelle.d }, ...w.items.map(i => ({ e: E.get(i.e), d: i.d }))]; L = l.map((p, i) => { const s = i ? (p.d > 0 ? 0 : p.e.len) : A.s, t = i === l.length - 1 ? B.s : p.d > 0 ? p.e.len : 0; return { ...p, s, u: Math.abs(t - s) }; }); }
    const rechts = L[L.length - 1].d > 0 ? d : -d; let G = 0; const kn = []; for (const p of L) { p.o = G; G += p.u; kn.push(G); } if (G > 9000) return nein('Zu lang, höchstens 9 km auf einmal');
    const at = u => { let p = L[0]; for (const q of L) if (q.o <= u) p = q; const q = Netz.at(p.e, p.s + p.d * (u - p.o)); return { x: q.x, y: q.y, z: q.z, a: q.a + (p.d > 0 ? 0 : Math.PI) }; }, ver = u => { const q = at(u); return { x: q.x - Math.sin(q.a) * rechts, y: q.y + Math.cos(q.a) * rechts, z: q.z, a: q.a }; };
    const lw = Math.abs(d) > 10 ? 175 : 130; if (weichen && G < 2 * lw + 60) return nein(`Zu kurz: mit Weichen mindestens ${2 * lw + 60} m, jetzt ${Math.round(G)} m`); if (G < 30) return nein('Zu kurz');
    const u0 = weichen ? lw : 0, u1 = weichen ? G - lw : G, U = [u0]; const rein = u => { if (u > U[U.length - 1] + 40 && u < u1 - 40) U.push(u); };
    let v = u0; for (let u = u0 + 20; u < u1; u += 20) { const k = kn.find(k => k >= u - 20 && k < u); if (k) { rein(k); v = U[U.length - 1]; } if (Math.abs(norm(at(u).a - at(v).a)) > .35 || u - v > 700) { rein(u); v = U[U.length - 1]; } } U.push(u1);
    const P = U.map(ver); if (!weichen) for (const i of [0, P.length - 1]) for (const n of this.nodes.values()) if (Math.hypot(n.x - P[i].x, n.y - P[i].y) < 4 && Math.abs(n.z - P[i].z) < 1 && Math.abs(Math.sin(n.a - P[i].a)) < .06 && (!n.ends[0].length || !n.ends[1].length)) P[i] = { n: n.id };
    let grund = ''; const e = [], o = { g: .0455 }, dazu = (a, b, mitte) => { const q = this.loese(a, b, o); if (!q.ok) grund ||= q.grund; e.push(q.e); for (let s = mitte ? 12 : 40; s < q.e.len - (mitte ? 11 : 39); s += 12) { const p = Netz.at(q.e, s); if (mitte && this.nahe(p.x, p.y, Math.min(6.2, Math.abs(d) - 1.8), p.z)) grund ||= 'Auf dieser Seite liegt schon ein Gleis'; if (this.imPerron(p.x, p.y, p.z)) grund ||= Math.abs(d) > 10 ? 'Ein Perron ist im Weg' : 'Ein Perron ist im Weg, wähle 14 m Abstand'; } };
    if (weichen) { for (const u of [0, G]) { const q = at(u), f = this.finde(q.x, q.y, q.z); if (f && E.get(f.e).halte.some(h => f.s > h.s0 - 4 && f.s < h.s1 + 4)) grund = 'Die Weiche läge am Perron'; } dazu({ e: A.e, s: A.s }, P[0]); }
    for (let i = 1; i < P.length; i++) dazu(P[i - 1], P[i], true); if (weichen) dazu(P[P.length - 1], { e: B.e, s: B.s });
    return { ok: !grund, grund, e, punkte: P, weichen: weichen ? [at(0), at(G)] : null, len: G };
  },
  parallel(p) {
    const o = { g: .0455 }, r = []; let v = p.punkte[0]; for (let i = 1; i < p.punkte.length; i++) { const id = this.gleis(v, p.punkte[i], o); if (!id) return null; r.push(id); const e = this.edges.get(id); if (i === 1) p.nA = e.a; v = { n: e.b }; }
    if (p.weichen) { const [a, b] = p.weichen, x = this.finde(a.x, a.y, a.z), i = x && this.gleis({ e: x.e, s: x.s }, { n: p.nA }, o), y = this.finde(b.x, b.y, b.z), j = i && y && this.gleis({ n: v.n }, { e: y.e, s: y.s }, o); if (!j) return null; r.push(i, j); } return r;
  },

  /* ---------- Perron-Baukasten ---------- */
  perronFrei(e, s0, s1, side) { for (let s = s0; ; s = Math.min(s1, s + 8)) { const q = Netz.at(e, s); if (this.nahe(q.x - Math.sin(q.a) * 4.6 * side, q.y + Math.cos(q.a) * 4.6 * side, 4.05, q.z)) return false; if (s >= s1) return true; } },
  // Verschiebt ein Gleisende nach aussen; anschliessende Gleise werden neu gelegt. Liefert Plan oder Grund.
  schiebePlan(eid, ende, k) {
    const e = this.edges.get(eid), n = this.nodes.get(ende > 0 ? e.b : e.a), m = this.nodes.get(ende > 0 ? e.a : e.b), h = winkelVon(n, ende > 0 ? e.sb : e.sa) + Math.PI, neu = { x: n.x + Math.cos(h) * k, y: n.y + Math.sin(h) * k, z: n.z + e.gr * k * ende }, F = [], ort = q => q === n ? neu : q;
    const lege = f => { const A = this.nodes.get(f.a), B = this.nodes.get(f.b), a = ort(A), b = ort(B), q = Netz.derive({ p: Netz.bogen(a.x, a.y, winkelVon(A, f.sa), b.x, b.y, winkelVon(B, f.sb) + Math.PI) }); q.gr = (b.z - a.z) / q.len; q.knick = Math.max(Math.abs(norm(winkelVon(A, f.sa) - Math.atan2(b.y - a.y, b.x - a.x))), Math.abs(norm(winkelVon(B, f.sb) + Math.PI - Math.atan2(b.y - a.y, b.x - a.x)))); return q; };
    for (const f of [...n.ends[0], ...n.ends[1]].map(x => x[0])) { if (f === e) continue; const q = lege(f); if (f.halte.length) return { grund: 'Das nächste Gleis hat selber ein Perron' }; if (q.len < 25 || q.knick > 1.2 || q.R < Math.min(RMIN, f.R)) return { grund: 'Kein Platz: die nächste Weiche ist zu nah' }; if (Math.abs(q.gr) > Math.max(.0405, Math.abs(f.gr) + .001)) return { grund: 'Die Anschlussstrecke würde zu steil' }; F.push([f, q]); }
    return { e, q: lege(e), n, neu, F };
  },
  schiebe(p, ende) {
    const { e, q, n, neu, F } = p, D = q.len - e.len, s1 = Math.max(0, ...e.halte.map(h => h.s1)), s0 = Math.min(e.len, ...e.halte.map(h => h.s0));
    for (const g of e.sig) if (ende > 0 ? g.s > s1 - 1 : g.s > s0 - 1) g.s = r2(g.s + D); if (ende < 0) for (const h of e.halte) { h.s0 = r2(h.s0 + D); h.s1 = r2(h.s1 + D); }
    n.x = r2(neu.x); n.y = r2(neu.y); n.z = r2(neu.z); for (const [f, r] of [[e, q], ...F]) { const d = r.len - f.len; if (f !== e) for (const g of f.sig) g.s = r2(Math.max(1, Math.min(r.len - 1, f.a === n.id ? g.s + d : g.s))); f.p = r.p.map(r2); Netz.derive(f); }
  },
  verlaengernPlan(hid, ende, k = 40) {
    const h = this.stops.get(hid), e = this.edges.get(h.e), rest = ende > 0 ? e.len - h.s1 : h.s0, not = Math.max(0, k - Math.max(0, rest - 22)); if (h.s1 - h.s0 + k > 440) return { grund: 'Längste Perrons messen rund 420 m' };
    const nb = e.halte.find(o => o !== h && (ende > 0 ? o.s0 >= h.s1 - 1 && o.s0 < h.s1 + k + 20 : o.s1 <= h.s0 + 1 && o.s1 > h.s0 - k - 20)); if (nb) return { grund: 'Hier steht schon ein anderes Perron' };
    let plan = null; if (not > .5) { plan = this.schiebePlan(e.id, ende, not); if (plan.grund) return plan; } const E = plan ? plan.q : e, z = plan ? { ...E, za: e.za, zb: e.zb } : e, a = ende > 0 ? h.s1 : h.s0 + (ende < 0 && plan ? plan.q.len - e.len : 0) - k; if (a < 1) return { grund: 'Kein Platz am Gleisende' };
    if (!this.perronFrei(z, a, a + k, h.side)) return { grund: 'Zu wenig Platz bis zum Nachbargleis' }; return { h, k, ende, plan, e: z, a, b: a + k, betroffen: [e.id, ...(plan?.F || []).map(f => f[0].id)] };
  },
  verlaengere(p) { const { h, k, ende, plan } = p; if (plan) this.schiebe(plan, ende); h.mod ??= modStd(h.s1 - h.s0); const n = '.'.repeat(k / SEG); if (ende > 0) { h.mod = h.mod.padEnd(Math.ceil((h.s1 - h.s0 - .5) / SEG), '.') + n; h.s1 = r2(h.s1 + k); } else { h.s0 = r2(h.s0 - k); h.mod = n + h.mod; } const s = this.stations.get(h.st); if (s) s.len = Math.max(s.len, h.s1 - h.s0); this.rebuild(); return h.id; },
  komfort(st) { // Mehr Reisende durch gute Ausstattung: Faktor ab 1
    const H = this.halteVon(st); let D = 0, n = 0, B = 0, W = 0, U = 0; for (const h of H) for (const c of h.mod || '') { n++; if (c === 'D') D++; if (c === 'B') B++; if (c === 'W') W++; if (c === 'U') U++; }
    return 1 + (n ? Math.min(1, D / n / .7) * .12 : 0) + Math.min(.06, B * .02) + Math.min(.1, W * .05) + (U && H.length > 1 ? .1 : 0);
  },

  /* ---------- Signalvorschläge ---------- */
  // Geht ab Knoten n entgegen der Fahrtrichtung über Gleis e zurück, bis Weiche, Perron oder Ende. d: Fahrtrichtung auf n zu
  zulauf(e, d, ab = 0, arten = 'HK') {
    const N = this.nodes, T = []; let o = -ab, w; for (let i = 0; i < 60; i++) {
      T.push({ e, d, o }); const S = [...e.sig].filter(g => g.dir === d && arten.includes(g.kind)).map(g => ({ g, u: o + (d > 0 ? e.len - g.s : g.s) })).filter(x => x.u > .5).sort((a, b) => a.u - b.u), P = e.halte.map(h => [o + (d > 0 ? e.len - h.s1 : h.s0), (h.s1 - h.s0) / 2]).filter(u => u[0] > -.5).sort((a, b) => a[0] - b[0]), H = P.map(p => p[0]);
      if (S.length && (!H.length || S[0].u < H[0] + P[0][1])) return { T, frei: S[0].u, sig: S[0].g }; if (H.length) return { T, frei: H[0], perron: true };
      o += e.len; const n = N.get(d > 0 ? e.a : e.b), s = d > 0 ? e.sa : e.sb; w = n.ends[1 - s]; if (!w.length) return { T, frei: o, ende: true }; if (w.length > 1 || n.ends[s].length > 1) return { T, frei: o, weiche: true }; if (o > 4000) return { T, frei: o }; const [f, r] = w[0]; e = f; d = -r;
    } return { T, frei: o };
  },
  zulaufOrt(Z, u) { let p = Z.T[0]; for (const q of Z.T) if (q.o <= u) p = q; const s = Math.max(1, Math.min(p.e.len - 1, p.d > 0 ? p.e.len - (u - p.o) : u - p.o)); return { e: p.e.id, s, dir: p.d }; },
  doppelspur(Z) { // Nachbargleis neben langer Strecke: 1 rechts, -1 links in Fahrtrichtung, 0 keines
    if (Z.frei < 1200) return 0; const o = this.zulaufOrt(Z, Z.frei / 2), e = this.edges.get(o.e), q = Netz.at(e, o.s), a = q.a + (o.dir > 0 ? 0 : Math.PI); for (const k of [1, -1]) if (this.nahe(q.x - Math.sin(a) * 9 * k, q.y + Math.cos(a) * 9 * k, 6, q.z)) return k; return 0;
  },
  // Abschnitte zwischen Hauptsignalen, benachbarte in verschiedenen Farben
  bloecke() {
    const T = [], v = [], f = i => { while (v[i] !== i) i = v[i] = v[v[i]]; return i; }, kn = new Map(), G = []; for (const e of this.edges.values()) { const S = [0, ...e.sig.filter(g => g.kind !== 'V').map(g => g.s), e.len]; let vor = -1; for (let i = 1; i < S.length; i++) { const t = T.length; T.push({ e, a: S[i - 1], b: S[i] }); v.push(t); if (vor >= 0) G.push([vor, t]); vor = t; if (i === 1) { const k = kn.get(e.a); k === undefined ? kn.set(e.a, t) : v[f(t)] = f(k); } if (i === S.length - 1) { const k = kn.get(e.b); k === undefined ? kn.set(e.b, t) : v[f(t)] = f(k); } } }
    const F = new Map(), nb = new Map(); for (const [a, b] of G) { const x = f(a), y = f(b); if (x === y) continue; for (const [p, q] of [[x, y], [y, x]]) (nb.get(p) || nb.set(p, new Set()).get(p)).add(q); }
    T.forEach((t, i) => { const r = f(i); if (!F.has(r)) { const b = new Set([...(nb.get(r) || [])].map(q => F.get(q))); let k = 0; while (b.has(k)) k++; F.set(r, k); } t.f = F.get(r); t.r = r; }); return T.filter(t => t.b - t.a > .5);
  },
};
if (typeof module !== 'undefined') module.exports = { Bauhilfe, MODULE, SEG, modStd };
