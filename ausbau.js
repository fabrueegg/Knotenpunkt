/* Bahnhofausbau: weitere Gleise mit Perron neben den bestehenden, bündig oder versetzt, dazu die Unterführung */
'use strict';
const Ausbau = {
  // Lage aller Perrons in Bahnhofskoordinaten: u längs, v quer (positiv = rechts der Achse)
  lage(st) {
    const s = this.stations.get(st); if (!s) return []; const c = Math.cos(s.a), k = Math.sin(s.a);
    return this.halteVon(st).map(h => { const e = this.edges.get(h.e), uv = x => { const q = Netz.at(e, x); return [(q.x - s.x) * c + (q.y - s.y) * k, (q.y - s.y) * c - (q.x - s.x) * k, q.a]; }, A = uv(h.s0), B = uv(h.s1), M = uv((h.s0 + h.s1) / 2), r = Math.cos(M[2] - s.a) >= 0 ? 1 : -1; return { h, e, r, u0: Math.min(A[0], B[0]), u1: Math.max(A[0], B[0]), v: M[1], seite: h.side * r }; });
  },
  ortBei(x, y, r = 1000) { let b = null, d = r; for (const o of this.orte || []) { const k = Math.hypot(o.x - x, o.y - y); if (o.art !== 'gut' && k < d) { d = k; b = o; } } return b; },
  weilBei(x, y) { let b = null, d = 900; for (const o of this.weil || []) { const k = Math.hypot(o.x - x, o.y - y); if (k < d && k > 260) { d = k; b = o; } } return b; },
  entwurf(x, y, a, n, len, typ, z, ks, dv, aus) { // geplanter Bahnhof für die Vorschau: Lage der Gleise und Perrons wie in station()
    const plan = Netz.versatz(n, typ).map((v, i) => { const s = typ === 'D' ? -1 : n === 1 ? -1 : n === 3 ? [1, -1, 1][i] : i % 2 ? 1 : -1; return { v, seite: s, u0: -len / 2, u1: len / 2 }; }), s = { id: -1, x, y, a, z, len, typ, ks, plan, dv, aus, name: '' }; return Object.assign(s, { V: this.vorplatz(s) });
  },
  /* ---------- Strassen im Spielstand: gewachsene mit Schlüssel, eigene mit Nummer, abgerissene ---------- */
  strNeu() { this.strA = new Map(); this.strE = new Map(); this.strX = new Set(); this.zufahrt = null; },
  strJSON() { const f = Q => Q.flat().map(Math.round); return this.strA.size + this.strE.size + this.strX.size ? { r: { a: [...this.strA].map(([k, w]) => [k, w.f || 0, w.k || 0, w.Q ? f(w.Q) : 0]), e: [...this.strE.values()].map(w => [w.id, w.art, w.q, w.k || 0, w.u || 0, f(w.Q)]), x: [...this.strX] } } : {}; },
  strLade(r) { this.strNeu(); const p = L => { const Q = []; for (let i = 0; i < L.length; i += 2) Q.push([L[i], L[i + 1]]); return Q; }; for (const [k, f, c, Q] of r?.a || []) this.strA.set(k, { f, k: c, Q: Q ? p(Q) : null }); for (const [id, art, q, k, u, Q] of r?.e || []) this.strE.set(id, { id, art, q, k, u, Q: p(Q) }); for (const k of r?.x || []) this.strX.add(k); },
  strKosten() { let bau = 0, u = 0; for (const w of this.strE.values()) { bau += w.k; u += w.u; } for (const w of this.strA.values()) bau += w.k || 0; return { bau, unterhalt: u }; },
  strasse(o) { const id = this.id(); this.strE.set(id, { id, ...o }); this.ver++; return id; },
  // Ortsseite des Bahnhofs: k Seite, v Abstand des Empfangsgebäudes von der Achse, h Ausdehnung auf der Rückseite
  vorplatz(s) {
    const o = s.typ === 'P' && this.ortBei ? this.ortBei(s.x, s.y) || (s.ks ? this.weilBei(s.x, s.y) : null) : null, c = Math.cos(s.a), w = Math.sin(s.a), k = s.ks || (o && (o.y - s.y) * c - (o.x - s.x) * w > 0 ? 1 : -1); let v = 0, h = 0;
    for (const p of s.plan || this.lage(s.id)) { v = Math.max(v, k * p.v + (p.seite === k ? 7.2 : 2)); h = Math.max(h, -k * p.v + (p.seite === -k ? 7.2 : 2)); } return { k, v: Math.max(32, v + 13), h, ort: o };
  },
  /* Grundrisse der Bauten: Bahnhofsgebäude und Stromanlagen, damit sich nichts überschneidet */
  bauBoxen(s, n = this.halteVon(s.id).length, V = this.vorplatz(s)) {
    const c = Math.cos(s.a), k = Math.sin(s.a), B = (u, v, l, b) => ({ x: s.x + c * u - k * v, y: s.y + k * u + c * v, a: s.a, l, b, z: s.z, st: s.id, name: s.typ === 'D' ? 'das Depotgebäude' : 'das Bahnhofsgebäude' }), v = V.k * V.v; if (s.typ === 'G') return [B(0, V.k * (V.v + 16), 92, 28)];
    if (s.typ === 'D') { const u = s.len / 2 - 27, R = [B(u + 8, v, 44, 13)]; if (s.dv === 'werk') R.push(B(u - 62, v + V.k * 1.5, 71, 20)); if (s.dv && s.dv !== 'frei') R.push({ ...(s.aus === 2 ? B(0, 0, s.len + 16, n * SPUR + 1) : B(-10, 0, s.len + 34, n * SPUR + 1)), dach: 1 }); return R; } return [B(0, v, (n > 4 ? 78 : n > 2 ? 54 : 34) + 4, 15)];
  },
  alleBoxen() { const R = [...this.stations.values()].filter(s => Math.abs(this.H(s.x, s.y) - s.z) < 6).flatMap(s => this.bauBoxen(s)); for (const o of this.strom.values()) { if (o.art === 'mast') continue; const p = this.stromPunkt(o), r = o.art === 'lauf' ? 26 : 46; R.push({ x: p.x, y: p.y, a: 0, l: r, b: r, z: this.H(p.x, p.y), name: STROM[o.art].name }); } for (const o of this.dreh.values()) R.push({ x: o.x, y: o.y, a: o.a, l: 124, b: 124, z: o.z, name: 'die Drehscheibe' }); return R; },
  inBox(o, x, y, m = 0) { const c = Math.cos(o.a), k = Math.sin(o.a), dx = x - o.x, dy = y - o.y; return Math.abs(dx * c + dy * k) < o.l / 2 + m && Math.abs(dy * c - dx * k) < o.b / 2 + m; },
  gleisInBox(e, o, m = 3.4) { const r = Math.hypot(o.l, o.b) / 2 + m; if (o.x < e.bb[0] - r || o.x > e.bb[2] + r || o.y < e.bb[1] - r || o.y > e.bb[3] + r) return false; for (let s = 0; s <= e.len; s += 5) { const q = Netz.at(e, s); if (Math.abs(q.z - o.z) < 9 && this.inBox(o, q.x, q.y, m)) return true; } return false; },
  boxFrei(L) { // eigene Grundrisse gegen Gleise und fremde Bauten: Grund oder leer
    const A = this.alleBoxen(), ecken = o => { const c = Math.cos(o.a), k = Math.sin(o.a), P = [], n = Math.ceil(o.l / 8), m = Math.ceil(o.b / 8); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (i / n - .5) * o.l, v = (j / m - .5) * o.b; P.push([o.x + c * u - k * v, o.y + k * u + c * v]); } return P; };
    for (const o of L) { for (const e of this.edges.values()) if (this.gleisInBox(e, o)) return `Hier stünde ${o.name} auf einem Gleis`; for (const q of A) if (Math.hypot(q.x - o.x, q.y - o.y) < (q.l + q.b + o.l + o.b) / 2 && (ecken(o).some(p => this.inBox(q, ...p, 2)) || ecken(q).some(p => this.inBox(o, ...p, 2)))) return `Hier steht schon ${q.name}`; } return '';
  },
  gehe(e, d, s, w) { // dem Gleis entlang um w Meter, an Weichen möglichst geradeaus
    for (let i = 0; i < 40; i++) { const rest = d > 0 ? e.len - s : s; if (w <= rest) return { e, d, s: s + d * w, frei: true }; w -= rest; const F = this.weiter(e, d); if (!F.length) return { e, d, s: d > 0 ? e.len : 0, mehr: w };
      const a = this.nodes.get(d > 0 ? e.b : e.a).a, ab = ([f, r]) => { const q = Netz.at(f, r > 0 ? Math.min(60, f.len) : Math.max(0, f.len - 60)), n = Netz.at(f, r > 0 ? 0 : f.len); return Math.abs(Math.sin(Math.atan2(q.y - n.y, q.x - n.x) - a)); }; const [f, r] = [...F].sort((x, y) => ab(x) - ab(y))[0]; e = f; d = r; s = r > 0 ? 0 : f.len; } return { e, d, s, mehr: w };
  },
  // o: {len, kante: 'a' Anfang | 'm' Mitte | 'b' Ende, vers}. k: Seite −1 oder 1
  ausbauPlan(st, k, o = {}) {
    const nein = grund => ({ ok: false, grund, e: [] }), S = this.stations.get(st); if (!S) return nein('Kein Bahnhof'); if (S.typ === 'D') return nein('Tippe das Depot in der Auswahl an, dort lässt es sich ausbauen'); const P = this.lage(st); if (!P.length) return nein('Dieser Bahnhof hat kein Perron'); const len = o.len || 160, c = Math.cos(S.a), w = Math.sin(S.a), gut = S.typ === 'G';
    // äusserstes Gleis auf dieser Seite, auch ohne Perron
    let B = null; const um = Math.max(...P.map(p => p.u1)), un = Math.min(...P.map(p => p.u0)); for (const e of this.edges.values()) for (const f of [.25, .5, .75]) { const q = Netz.at(e, e.len * f), nah = P.some(p => p.e === e) || e.len > 40; const dx = q.x - S.x, dy = q.y - S.y, u = dx * c + dy * w, v = dy * c - dx * w; if (!nah || u < un - 5 || u > um + 5 || Math.abs(v) > 90 || Math.abs(q.z - S.z) > 3 || Math.abs(Math.sin(q.a - S.a)) > .12) continue; if (!B || v * k > B.v * k + 1) B = { e, v, r: Math.cos(q.a - S.a) >= 0 ? 1 : -1 }; }
    if (!B) return nein('Kein Gleis gefunden'); const an = P.filter(p => Math.abs(p.v - B.v) < 2), ref = an[0] || [...P].sort((a, b) => Math.abs(a.v - B.v) - Math.abs(b.v - B.v))[0], aussen = an.some(p => p.seite === k), d = aussen ? (gut ? 18 : 14) : SPUR;
    const m = o.kante === 'a' ? ref.u0 + len / 2 : o.kante === 'b' ? ref.u1 - len / 2 : (ref.u0 + ref.u1) / 2, mitte = m + (o.vers || 0); // Lage des neuen Perrons in u
    const e = B.e, r = B.r; let s0 = null, dist = 1e9; for (let s = 0; s <= e.len; s += 2) { const q = Netz.at(e, s), u = (q.x - S.x) * c + (q.y - S.y) * w; if (Math.abs(u - (ref.u0 + ref.u1) / 2) < dist) { dist = Math.abs(u - (ref.u0 + ref.u1) / 2); s0 = s; } } const uM = (() => { const q = Netz.at(e, s0); return (q.x - S.x) * c + (q.y - S.y) * w; })();
    const at = x => { const g = this.gehe(e, x >= 0 ? r : -r, s0, Math.abs(x)), q = Netz.at(g.e, g.s), a = q.a + (g.d > 0 === x >= 0 ? 0 : Math.PI), t = g.mehr ? g.mehr * Math.sign(x) : 0; return { x: q.x + Math.cos(a) * t, y: q.y + Math.sin(a) * t, z: q.z, a, g, ende: !!g.mehr }; }, ver = x => { const q = at(x); return { x: q.x - Math.sin(q.a) * d * k, y: q.y + Math.cos(q.a) * d * k, z: q.z, a: q.a }; };
    const x0 = mitte - uM - len / 2 - 12, x1 = mitte - uM + len / 2 + 12, A = ver(x0), Z = ver(x1), g = { g: .0455 }; if (Math.max(...P.map(p => p.u1), mitte + len / 2) - Math.min(...P.map(p => p.u0), mitte - len / 2) > 620) return nein('Zu weit weg vom Bahnhof');
    const q = this.loese(A, Z, g); if (!q.ok) return { ...nein(q.grund), e: [q.e] }; if (Math.abs(q.e.gr) > .0125) return nein('Zu steil, Perrons gehen bis 12 ‰');
    const stamm = new Set([e.id]); for (const x of [-1, 1]) for (let i = 20; i < 900; i += 20) { const g = at(x * i); if (g.ende) break; stamm.add(g.g.e.id); }
    let grund = ''; const nah = (p, r) => { for (const f of this.edges.values()) { if (stamm.has(f.id) || p.x < f.bb[0] - r || p.x > f.bb[2] + r || p.y < f.bb[1] - r || p.y > f.bb[3] + r) continue; for (let s = 0; s <= f.len; s += 4) { const q = Netz.at(f, s); if (Math.hypot(q.x - p.x, q.y - p.y) < r && Math.abs(q.z - p.z) < LICHT) return true; } } return false; }, frei = (e, ab, bis, r, ohne) => { for (let s = ab; s <= bis; s += 8) { const p = Netz.at(e, s); if (ohne ? nah(p, r) : this.nahe(p.x, p.y, r, p.z)) return 'Hier liegt schon ein Gleis'; if (this.imPerron(p.x, p.y, p.z)) return 'Ein Perron ist im Weg'; if (this.imSee(p.x, p.y)) return 'Nicht im See'; } return ''; };
    grund = frei(q.e, 0, q.e.len, 6.2); { const M = ver((x0 + x1) / 2), h = Netz.at(q.e, q.e.len / 2); if (!grund && Math.hypot(M.x - h.x, M.y - h.y) > 1.6) grund = 'Das Gleis liegt hier zu stark im Bogen'; } if (!grund && Math.abs(this.H((A.x + Z.x) / 2, (A.y + Z.y) / 2) - S.z) > 22) grund = 'Gelände zu steil';
    const side = (aussen ? -1 : 1) * k; if (!grund) for (let s = 12; s <= q.e.len - 12; s += 8) { const p = Netz.at(q.e, s), y = 4.6 * side; if (this.nahe(p.x - Math.sin(p.a) * y, p.y + Math.cos(p.a) * y, 4.05, p.z)) { grund = 'Zu wenig Platz für das Perron'; break; } }
    // Anschlussweichen beidseits suchen, sonst bleibt das Ende offen
    const lw = d > 10 ? 175 : 130, E = [q.e], W = [null, null]; if (!grund) for (const i of [0, 1]) for (let x = lw; x < lw + 420; x += 20) { const p = at(i ? x1 + x : x0 - x); if (p.ende) break; const { e: f, s } = p.g; if (s < 6 || s > f.len - 6 || f.halte.some(h => s > h.s0 - 6 && s < h.s1 + 6)) continue; const l = this.loese(i ? Z : { e: f.id, s }, i ? { e: f.id, s } : A, g); if (!l.ok || l.e.R < 180 || frei(l.e, 6, l.e.len - 6, 4.2, true)) continue; let quer = false; for (const o of this.edges.values()) if (o !== f) { const t = Netz.schnitt(l.e, o); if (t && t[0] > 3 && t[0] < l.e.len - 3) { quer = true; break; } } if (quer) continue; W[i] = { x: p.x, y: p.y, z: p.z, id: f.id }; E.push(l.e); break; }
    return { ok: !grund, grund, e: E, st, k, len, d, side, A, Z, W, mittel: aussen, offen: W.filter(x => !x).length, betroffen: W.filter(Boolean).map(w => w.id) };
  },
  ausbauKosten(p) { const S = this.stations.get(p.st), t = S.typ; return p.e.reduce((s, e) => s + Kosten.gleis(this, e).bau, 0) + p.W.filter(Boolean).length * PREIS.weiche + p.len * PREIS.perron[t] + Kosten.module(modStd(p.len, t)) + (t === 'P' ? (this.halteVon(p.st).some(h => (h.mod || '').includes('U')) ? 1 : 2) * PREIS.modul.U : 0); },
  ausbauen(p) {
    const o = { g: .0455 }, id = this.gleis(p.A, p.Z, o); if (!id) return null; const e = this.edges.get(id), n = [e.a, e.b]; p.W.forEach((w, i) => { if (!w) return; const f = this.finde(w.x, w.y, w.z); if (f) this.gleis(i ? { n: n[1] } : { e: f.e, s: f.s }, i ? { e: f.e, s: f.s } : { n: n[0] }, o); });
    const S = this.stations.get(p.st), nr = Math.max(0, ...this.halteVon(p.st).map(h => h.nr)) + 1, h = { id: this.id(), st: p.st, nr, e: id, s0: 12, s1: r2(12 + p.len), side: p.side, mod: modStd(p.len, S.typ) }; this.stops.set(h.id, h);
    const L = this.lage(p.st); S.len = Math.round(Math.max(S.len, 2 * Math.max(...L.map(l => Math.max(l.u1, -l.u0))))); this.unterfuehrung(p.st); this.rebuild(); return h.id;
  },
  /* Ab dem zweiten Gleis: Treppen auf jedem Perron, möglichst alle auf gleicher Höhe */
  unterfuehrung(st) {
    const S = this.stations.get(st); if (!S || S.typ !== 'P') return 0; const L = this.lage(st); if (L.length < 2) return 0; const hat = L.filter(p => (p.h.mod || '').includes('U')), ort = p => { const i = p.h.mod.indexOf('U') + .5; return p.r > 0 ? p.u0 + i * SEG : p.u1 - i * SEG; };
    const a = Math.max(...L.map(p => p.u0)), b = Math.min(...L.map(p => p.u1)), ziel = hat.length ? ort(hat[0]) : b - a > 30 ? a + (b - a) * .74 : (a + b) / 2; let n = 0;
    for (const p of L) { if ((p.h.mod || '').includes('U')) continue; const m = Math.ceil((p.h.s1 - p.h.s0 - .5) / SEG), x = Math.max(p.u0 + 10, Math.min(p.u1 - 10, ziel)), i = Math.max(0, Math.min(m - 1, Math.floor((p.r > 0 ? x - p.u0 : p.u1 - x) / SEG))), M = (p.h.mod || '').padEnd(m, '.'); p.h.mod = M.slice(0, i) + 'U' + M.slice(i + 1); n++; }
    return n;
  },
};
if (typeof module !== 'undefined') module.exports = { Ausbau };
