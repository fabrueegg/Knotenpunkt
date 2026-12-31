/* Simulationskern: Gleisnetz, Fahrstrassen, Signale, Züge, Fahrplan. Ohne Grafik, läuft auch in Node.
   Einheiten: Meter, Sekunden. Ebene x (Ost), y (Süd). */
'use strict';
if (typeof module !== 'undefined') Object.assign(globalThis, require('./gelaende.js'), require('./flotte.js'), require('./geld.js'), require('./wetter.js'), require('./bauhilfe.js'), require('./ausbau.js'), require('./welt-daten.js'), require('./markt.js'), require('./strom.js'), require('./depot.js'), require('./dreh.js'), require('./signale.js'));
const SPUR = 8;            // Gleisabstand
const GMAX = .027;         // Regel-Höchststeigung 27 ‰ wie auf den alten Bergstrecken
const RMIN = 150;          // kleinster Radius
const SICHT = 300;         // Sichtweite auf ein Hauptsignal
const V_NETZ = 160;        // Höchstgeschwindigkeit mit Aussensignalen
const NAMEN = ['Aarwil', 'Birchegg', 'Chrüzmatt', 'Dornach-Feld', 'Emmigen', 'Föhrenau', 'Gürbenbach', 'Hinterwil', 'Ifenthal', 'Juchlishof', 'Känerboden', 'Lochmüli', 'Moosbrugg', 'Niederlinden', 'Oberrüti', 'Pfaffwil', 'Rossmatt', 'Seefeldegg', 'Tannenried', 'Unterwasen', 'Vordermoos', 'Wigglisau', 'Zelgli'];
const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
const r2 = x => Math.round(x * 100) / 100;

class Netz {
  constructor() { this.nodes = new Map(); this.edges = new Map(); this.signals = new Map(); this.stations = new Map(); this.stops = new Map(); this.strom = new Map(); this.ltg = new Map(); this.dreh = new Map(); this.strNeu(); this.ver = 0; this.nid = 1; this.see = null; this.vz = null; this.onSplit = null; this.setGelaende(null); this.rebuild(); }
  setGelaende(p) { this.gel = new Gelaende(p); this.see = p?.see || null; const o = typeof p?.ort === 'string' && Object.hasOwn(ORTSKARTEN, p.ort) ? ORTSKARTEN[p.ort] : null; if (o || this.ortK) this.orte = o; this.ortK = !!o; this.planSig = null; }
  H(x, y) { return this.gel.h(x, y); }
  grundZ(x, y) { return this.vz ?? Math.max(this.H(x, y) + KOFFER, (this.seeZ(x, y) ?? -104) + 5); }
  id() { return this.nid++; }
  static out(n, side) { const k = side ? -1 : 1; return [Math.cos(n.a) * k, Math.sin(n.a) * k]; }

  /* ---------- Geometrie ---------- */
  static derive(e) {
    const p = e.p, ch = Math.hypot(p[6] - p[0], p[7] - p[1]), n = Math.max(6, Math.min(240, Math.ceil(ch / 8)));
    const xs = [], ys = [], cum = [0]; let k = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      xs.push(u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6]);
      ys.push(u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]);
      if (i) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
      const dx = 3 * (u * u * (p[2] - p[0]) + 2 * u * t * (p[4] - p[2]) + t * t * (p[6] - p[4])), dy = 3 * (u * u * (p[3] - p[1]) + 2 * u * t * (p[5] - p[3]) + t * t * (p[7] - p[5]));
      const ax = 6 * (u * (p[4] - 2 * p[2] + p[0]) + t * (p[6] - 2 * p[4] + p[2])), ay = 6 * (u * (p[5] - 2 * p[3] + p[1]) + t * (p[7] - 2 * p[5] + p[3]));
      k = Math.max(k, Math.abs(dx * ay - dy * ax) / Math.pow(dx * dx + dy * dy || 1e-9, 1.5));
    }
    e.xs = xs; e.ys = ys; e.cum = cum; e.len = cum[n]; e.R = k < 1e-5 ? 1e5 : 1 / k;
    e.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return e;
  }
  static at(e, s) {
    const c = e.cum; let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    const f = (s - c[lo]) / (c[hi] - c[lo]), dx = e.xs[hi] - e.xs[lo], dy = e.ys[hi] - e.ys[lo];
    return { x: e.xs[lo] + dx * f, y: e.ys[lo] + dy * f, z: (e.za || 0) + ((e.zb || 0) - (e.za || 0)) * Math.max(0, Math.min(1, s / e.len)), a: Math.atan2(dy, dx), t: (lo + f) / (c.length - 1) };
  }
  static bogen(ax, ay, ha, bx, by, hb) { // Fahrtrichtung ha bei A, hb bei B
    const c = Math.hypot(bx - ax, by - ay), ch = Math.atan2(by - ay, bx - ax);
    const th = (Math.abs(norm(ha - ch)) + Math.abs(norm(hb - ch))) / 2, h = c / (3 * Math.cos(th / 2) ** 2);
    return [ax, ay, ax + Math.cos(ha) * h, ay + Math.sin(ha) * h, bx - Math.cos(hb) * h, by - Math.sin(hb) * h, bx, by];
  }
  anker(A) { // -> x,y,a (a=null wenn frei)
    if (A.n) { const n = this.nodes.get(A.n); return { x: n.x, y: n.y, z: n.z, a: n.a }; }
    if (A.e) { const q = Netz.at(this.edges.get(A.e), A.s); return { x: q.x, y: q.y, z: q.z, a: q.a }; }
    return { x: A.x, y: A.y, z: A.z ?? this.grundZ(A.x, A.y), a: A.a ?? null };
  }
  loese(A, B, o = {}) { // o: g Höchststeigung, modus auto|halt|auf|ab, dz Zuschlag
    const a = this.anker(A), b = this.anker(B); if (Math.hypot(b.x - a.x, b.y - a.y) < .5) b.x += .5; const c = Math.hypot(b.x - a.x, b.y - a.y), ch = Math.atan2(b.y - a.y, b.x - a.x);
    const pass = x => Math.cos(x - ch) >= 0 ? x : norm(x + Math.PI);
    let ha = a.a === null ? null : pass(a.a), hb = b.a === null ? null : pass(b.a);
    if (ha === null && hb === null) ha = hb = ch;
    else if (hb === null) hb = 2 * ch - ha; else if (ha === null) ha = 2 * ch - hb;
    const e = Netz.derive({ p: Netz.bogen(a.x, a.y, ha, b.x, b.y, hb) });
    let grund = ''; const g = o.g || GMAX, za = a.z; let zb = b.z;
    if (!B.n && !B.e && B.z === undefined) {
      const m = o.modus || 'auto', max = (g - 2e-4) * e.len;
      zb = m === 'auf' ? za + max : m === 'ab' ? za - max : (m === 'halt' ? za : b.z) + (o.dz || 0); zb = Math.max(za - max, Math.min(za + max, zb));
    }
    e.za = za; e.zb = zb; e.gr = (zb - za) / e.len;
    if (c < 15) grund = 'Zu kurz';
    else if (Math.abs(norm(ha - ch)) > 1.5 || Math.abs(norm(hb - ch)) > 1.5 || e.R < RMIN) grund = 'Radius zu eng (min. ' + RMIN + ' m)';
    else if (Math.abs(e.gr) > g + 5e-5) grund = `Zu steil: ${Math.round(Math.abs(e.gr) * 1000)} ‰, erlaubt ${Math.round(g * 1000)} ‰`;
    else if ((this.see || this.gel.fl.length) && e.xs.some((x, i) => za + e.gr * e.cum[i] < (this.seeZ(x, e.ys[i]) ?? -99) + 3)) grund = 'Zu tief über dem See, höher bauen';
    else grund = this.engstelle(e, A, B);
    return { e, ha, hb, za, zb, ok: !grund, grund };
  }
  engstelle(e, A, B) { // Kreuzungen brauchen gleiche Höhe oder genug Abstand
    for (const f of this.edges.values()) {
      if (e.bb[0] > f.bb[2] || f.bb[0] > e.bb[2] || e.bb[1] > f.bb[3] || f.bb[1] > e.bb[3]) continue;
      const x = Netz.schnitt(e, f); if (!x || x[0] < 4 || x[0] > e.len - 4) continue;
      const d = Math.abs(Netz.at(e, x[0]).z - Netz.at(f, x[1]).z);
      if (d > .5 && d < LICHT) return `Kreuzt ein Gleis mit nur ${d.toFixed(1)} m Abstand, nötig sind ${LICHT} m`;
    }
    return '';
  }
  // Länge der Kunstbauten und Abschnitte: 0 offen, 1 Tunnel, 2 Brücke
  bauart(z, x, y) { const d = z - KOFFER - this.H(x, y); return d < -TUNNEL_AB ? 1 : d > BRUECKE_AB ? 2 : 0; }
  abschnitte(e) {
    const n = Math.max(2, Math.ceil(e.len / 9)), r = []; let t = -1;
    for (let i = 0; i <= n; i++) { const s = e.len * i / n, q = Netz.at(e, s), k = this.bauart(q.z, q.x, q.y); if (k !== t) { if (r.length) r[r.length - 1].b = s; r.push({ t: k, a: s, b: e.len }); t = k; } }
    return r.filter(k => k.b - k.a > .5);
  }
  nahe(x, y, r, z) { for (const e of this.edges.values()) { if (x < e.bb[0] - r || x > e.bb[2] + r || y < e.bb[1] - r || y > e.bb[3] + r) continue; for (let s = 0; s <= e.len; s += Math.min(r, 8)) { const q = Netz.at(e, s); if (Math.hypot(q.x - x, q.y - y) < r && Math.abs(q.z - z) < LICHT) return e; } } return null; }
  // Kehre ab einem offenen Gleisende: Kreisbogen mit gleichmässiger Steigung
  kehrePlan(nid, seite, R, winkel, g) {
    const n = this.nodes.get(nid), fr = n.ends[0].length ? 1 : 0; let h = n.a + (fr ? Math.PI : 0), x = n.x, y = n.y, z = n.z; const r = [], k = Math.round(winkel / 45);
    for (let i = 0; i < k; i++) { const m = h + seite * Math.PI / 8, c = 2 * R * Math.sin(Math.PI / 8); x += Math.cos(m) * c; y += Math.sin(m) * c; z += g * R * Math.PI / 4; h += seite * Math.PI / 4; r.push({ x, y, z, a: h }); }
    let A = { x: n.x, y: n.y, z: n.z, a: n.a }, grund = ''; const e = r.map(p => { const q = this.loese(A, p, { g: Math.abs(g) + 5e-4 }); if (!q.ok) grund ||= q.grund; A = p; return q.e; }); return { punkte: r, e, ok: !grund, grund };
  }
  kehre(nid, seite, R, winkel, g) { const p = this.kehrePlan(nid, seite, R, winkel, g); if (!p.ok) return null; let n = nid; for (const q of p.punkte) { const e = this.gleis({ n }, q, { g: Math.abs(g) + 5e-4 }); if (!e) return n === nid ? null : n; n = this.edges.get(e).b; } return n; }
  seeZ(x, y) { const s = this.see; if (s && ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1.03) return 0; return this.gel.fl.length ? this.gel.seeBei(x, y, 1.02)?.z ?? null : null; } // Wasserspiegel oder null
  imSee(x, y) { return this.seeZ(x, y) !== null; }
  knoten(A, h, z) { // Anker -> Knoten-Id, Seite, auf der ein Gleis in Richtung h abgeht
    let id = A.n;
    if (A.e) id = this.split(A.e, A.s).n;
    if (!id) { id = this.id(); this.nodes.set(id, { id, x: r2(A.x), y: r2(A.y), z: r2(z), a: h }); }
    return [id, Math.cos(this.nodes.get(id).a - h) >= 0 ? 0 : 1];
  }
  gleis(A, B, o) {
    const q = this.loese(A, B, o); if (!q.ok) return null;
    const alt = A.e;
    const [a, sa] = this.knoten(A, q.ha, q.za);
    if (alt && B.e === alt) { const m = this.letzterSplit; B = B.s <= m.l1 ? { e: m.e1, s: B.s } : { e: m.e2, s: B.s - m.l1 }; }
    const [b, sb] = this.knoten(B, q.hb + Math.PI, q.zb);
    if (a === b) return null;
    for (const e of this.edges.values()) if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) if (Math.abs(e.len - q.e.len) < 1) return null;
    const id = this.id();
    this.edges.set(id, Netz.derive({ id, a, sa, b, sb, p: q.e.p.map(r2), br: o?.br || 0 }));
    this.rebuild(); return id;
  }
  split(eid, s) {
    const e = this.edges.get(eid);
    if (s < 1) return { n: e.a }; if (s > e.len - 1) return { n: e.b };
    const q = Netz.at(e, s), t = q.t, p = e.p, L = (i, j, a) => a[i] + (a[j] - a[i]) * t;
    const m = []; for (let k = 0; k < 6; k++) m.push(L(k, k + 2, p));
    const o = []; for (let k = 0; k < 4; k++) o.push(L(k, k + 2, m));
    const x = L(0, 2, o), y = L(1, 3, o), n = this.id();
    this.nodes.set(n, { id: n, x, y, z: q.z, a: Math.atan2(o[3] - o[1], o[2] - o[0]) });
    const e1 = Netz.derive({ id: this.id(), a: e.a, sa: e.sa, b: n, sb: 1, br: e.br, p: [p[0], p[1], m[0], m[1], o[0], o[1], x, y] });
    const e2 = Netz.derive({ id: this.id(), a: n, sa: 0, b: e.b, sb: e.sb, br: e.br, p: [x, y, o[2], o[3], m[4], m[5], p[6], p[7]] });
    this.edges.delete(eid); this.edges.set(e1.id, e1); this.edges.set(e2.id, e2);
    for (const g of this.signals.values()) if (g.e === eid) { if (g.s <= e1.len) g.e = e1.id; else { g.e = e2.id; g.s = Math.min(e2.len, g.s - e1.len); } }
    for (const g of this.stops.values()) if (g.e === eid) { if ((g.s0 + g.s1) / 2 <= e1.len) { g.e = e1.id; g.s1 = Math.min(g.s1, e1.len); } else { g.e = e2.id; g.s0 = Math.max(0, g.s0 - e1.len); g.s1 -= e1.len; } }
    this.letzterSplit = { e1: e1.id, e2: e2.id, l1: e1.len };
    if (this.onSplit) this.onSplit(eid, e1, e2);
    this.rebuild(); return { n };
  }
  loescheGleis(id) {
    const e = this.edges.get(id); if (!e) return;
    this.edges.delete(id);
    for (const g of [...this.signals.values()]) if (g.e === id) this.signals.delete(g.id);
    for (const g of [...this.stops.values()]) if (g.e === id) this.loescheHalt(g.id);
    for (const n of [e.a, e.b]) if (![...this.edges.values()].some(f => f.a === n || f.b === n)) this.nodes.delete(n);
    this.rebuild();
  }
  loescheHalt(id) {
    const h = this.stops.get(id); this.stops.delete(id);
    if (h && ![...this.stops.values()].some(o => o.st === h.st)) this.stations.delete(h.st);
  }
  signal(e, s, dir, kind) { const g = { id: this.id(), e, s: r2(s), dir, kind, hold: false }; this.signals.set(g.id, g); this.rebuild(); return g.id; }
  freierName() { const u = new Set([...this.stations.values()].map(s => s.name)); return NAMEN.find(n => !u.has(n)) || 'Station ' + this.nid; }
  static versatz(n, typ) { return typ === 'D' ? Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * SPUR) : n === 1 ? [0] : n === 2 ? [-4, 4] : n === 3 ? [-7, 7, 15] : [-15, -7, 7, 15]; }
  station(x, y, a, n, len, name, typ = 'P', z, ks, zf) { // legt n Gleise mit Perrons an
    const st = { id: this.id(), name: name || this.freierName() + (typ === 'G' ? ' Güter' : ''), x: r2(x), y: r2(y), a, z: r2(z ?? this.grundZ(x, y)), typ, pl: true, len, ks, zf };
    this.stations.set(st.id, st); this.rebuild(); const Z = st.z; const res = { id: st.id, A: [], B: [], e: [] };
    const c = Math.cos(a), s = Math.sin(a), l = len / 2 + 25;
    Netz.versatz(n, typ).forEach((o, i) => {
      const ox = x - s * o, oy = y + c * o;
      const e = this.gleis({ x: ox - c * l, y: oy - s * l, z: Z }, { x: ox + c * l, y: oy + s * l, z: Z }), E = this.edges.get(e);
      const side = typ === 'D' ? -1 : n === 1 ? -1 : n === 3 ? [-1, -1, 1][i] : i % 2 ? 1 : -1;
      const side2 = typ !== 'D' && n === 3 && i === 0 ? 1 : side;
      const h = { id: this.id(), st: st.id, nr: i + 1, e, s0: 25, s1: 25 + len, side: side2, mod: modStd(len, typ) }; this.stops.set(h.id, h);
      res.A.push(E.a); res.B.push(E.b); res.e.push(e);
    });
    this.unterfuehrung(st.id); this.rebuild(); return res;
  }
  perron(eid, s, side, len, name) { // Perron an bestehendem Gleis
    const e = this.edges.get(eid); if (e.len < 60 || Math.abs(e.gr) > .0125) return null;
    len = Math.min(len, e.len - 6);
    const s0 = Math.max(3, Math.min(e.len - len - 3, s - len / 2)), q = Netz.at(e, s0 + len / 2);
    if ([...this.stops.values()].some(h => h.e === eid && h.s0 < s0 + len + 20 && h.s1 > s0 - 20)) return null;
    if (!this.perronFrei(e, s0, s0 + len, side)) return null;
    let st = null; for (const t of this.stations.values()) if (t.typ !== 'D' && Math.hypot(t.x - q.x, t.y - q.y) < 160 && Math.abs(t.z - q.z) < 4) st = t;
    if (!st) { st = { id: this.id(), name: name || this.freierName(), x: r2(q.x), y: r2(q.y), a: q.a, z: r2(q.z), typ: 'P', pl: !this.bauart(q.z, q.x, q.y), len }; this.stations.set(st.id, st); }
    const nr = Math.max(0, ...[...this.stops.values()].filter(h => h.st === st.id).map(h => h.nr)) + 1;
    const h = { id: this.id(), st: st.id, nr, e: eid, s0: r2(s0), s1: r2(s0 + len), side, mod: modStd(len, st.typ) }; this.stops.set(h.id, h); this.unterfuehrung(st.id); this.rebuild(); return h.id;
  }

  /* ---------- Abgeleitete Daten ---------- */
  rebuild() {
    const N = this.nodes, E = [...this.edges.values()]; this.ver++;
    const teiche = [...this.strom.values()].filter(o => o.art === 'stau'), plaetze = [...this.strom.values()].filter(o => o.art !== 'mast' && o.art !== 'lauf').map(o => this.stromPunkt(o)).concat(this.drehPlaetze()), sig = [...this.stations.values()].map(s => [s.id, s.x, s.y, s.z, s.pl].join()).join('|') + '#' + [...teiche, ...plaetze].map(o => [o.x, o.y, o.z, o.r].join()).join('|'); if (sig !== this.planSig) { this.planSig = sig; this.gel.planie([...this.stations.values()], teiche, plaetze); }
    for (const n of N.values()) n.ends = [[], []];
    for (const e of E) { N.get(e.a).ends[e.sa].push([e, 1]); N.get(e.b).ends[e.sb].push([e, -1]); e.sig = []; e.halte = []; e.kreuz = []; e.za = N.get(e.a).z; e.zb = N.get(e.b).z; e.gr = (e.zb - e.za) / e.len; }
    for (const g of this.signals.values()) this.edges.get(g.e)?.sig.push(g);
    for (const h of this.stops.values()) this.edges.get(h.e)?.halte.push(h);
    for (const e of E) {
      e.sig.sort((a, b) => a.s - b.s);
      e.weiche = N.get(e.a).ends[e.sa].length > 1 || N.get(e.b).ends[e.sb].length > 1;
      e.vl = Math.min(V_NETZ, Math.floor((e.weiche ? 2.95 : 4.6) * Math.sqrt(e.R) / 5) * 5) / 3.6;
    }
    // Ketten zwischen Weichen: legen Signale nur in eine Richtung, gilt sie als Regelrichtung
    const seen = new Set();
    for (const e of E) {
      if (seen.has(e.id)) continue; const kette = [[e, 1]]; seen.add(e.id);
      for (const d0 of [1, -1]) { let c = e, d = d0; for (;;) {
        const nx = this.weiter(c, d), n = N.get(d > 0 ? c.b : c.a);
        if (nx.length !== 1 || n.ends[0].length !== 1 || n.ends[1].length !== 1 || seen.has(nx[0][0].id)) break;
        [c, d] = nx[0]; seen.add(c.id); kette.push([c, d * d0]);
      } }
      let f = 0, b = 0; for (const [c, o] of kette) for (const g of c.sig) if (g.kind !== 'V') g.dir * o > 0 ? f++ : b++;
      for (const [c, o] of kette) c.falsch = f && !b ? -o : b && !f ? o : 0;
    }
    const R = E.map((e, i) => i).sort((i, j) => E[i].bb[0] - E[j].bb[0]), nah = []; // von West nach Ost: nur Gleise vergleichen, die sich überlappen können
    for (let u = 0; u < R.length; u++) { const i = R[u], A = E[i].bb; for (let v = u + 1; v < R.length; v++) { const j = R[v], B = E[j].bb; if (B[0] > A[2]) break; if (A[1] <= B[3] && B[1] <= A[3]) nah.push(i < j ? i * 65536 + j : j * 65536 + i); } }
    for (const k of nah.sort((a, b) => a - b)) {
      const a = E[k / 65536 | 0], b = E[k % 65536];
      if (a.a === b.a || a.a === b.b || a.b === b.a || a.b === b.b) continue;
      const x = Netz.schnitt(a, b); if (x && Math.abs(Netz.at(a, x[0]).z - Netz.at(b, x[1]).z) < LICHT - .5) { a.kreuz.push([x[0], b.id, x[1]]); b.kreuz.push([x[1], a.id, x[0]]); }
    }
  }
  static schnitt(a, b) {
    for (let i = 1; i < a.xs.length; i++) for (let j = 1; j < b.xs.length; j++) {
      const x1 = a.xs[i - 1], y1 = a.ys[i - 1], dx = a.xs[i] - x1, dy = a.ys[i] - y1, x3 = b.xs[j - 1], y3 = b.ys[j - 1], ex = b.xs[j] - x3, ey = b.ys[j] - y3;
      const D = dx * ey - dy * ex; if (Math.abs(D) < 1e-9) continue;
      const t = ((x3 - x1) * ey - (y3 - y1) * ex) / D, u = ((x3 - x1) * dy - (y3 - y1) * dx) / D;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [a.cum[i - 1] + t * (a.cum[i] - a.cum[i - 1]), b.cum[j - 1] + u * (b.cum[j] - b.cum[j - 1])];
    }
    return null;
  }
  weiter(e, d) { const n = this.nodes.get(d > 0 ? e.b : e.a), s = d > 0 ? e.sb : e.sa; return n.ends[1 - s]; }
  halteVon(st, nr) { return [...this.stops.values()].filter(h => h.st === st && (!nr || h.nr === nr)).sort((a, b) => a.nr - b.nr); }

  /* ---------- Wegsuche (Dijkstra über gerichtete Gleise) ---------- */
  weg(quellen, ziele, strafe) {
    const Z = new Map(ziele.map(h => [h.e, h])), dist = new Map(), prev = new Map(), offen = [];
    const key = (e, d) => e.id * 2 + (d > 0 ? 1 : 0);
    for (const q of quellen) {
      const e = this.edges.get(q.e), h = Z.get(q.e);
      if (h && q.s !== undefined && ((h.s0 + h.s1) / 2 - q.s) * q.d > 50) return { items: [], quelle: q, halt: h, kosten: 0 };
      const k = key(e, q.d); dist.set(k, q.c || 0); prev.set(k, { q }); offen.push([q.c || 0, e, q.d, k]);
    }
    const fertig = new Set();
    while (offen.length) {
      let m = 0; for (let i = 1; i < offen.length; i++) if (offen[i][0] < offen[m][0]) m = i;
      const [c, e, d, k] = offen.splice(m, 1)[0]; if (fertig.has(k)) continue; fertig.add(k);
      if (Z.has(e.id) && !prev.get(k).q) {
        const items = []; let kk = k, p; while (!(p = prev.get(kk)).q) { items.unshift({ e: p.e.id, d: p.d }); kk = p.k; }
        return { items, quelle: p.q, halt: Z.get(e.id), kosten: c };
      }
      for (const [f, fd] of this.weiter(e, d)) {
        const fk = key(f, fd); if (fertig.has(fk)) continue;
        let w = c + f.len / f.vl + (f.falsch === fd ? 600 + f.len / 5 : 0) + (f.halte.length && !Z.has(f.id) ? 15 + this.depotUmweg(f) : 0) + (strafe ? strafe(f, fd) : 0);
        if (w < (dist.get(fk) ?? 1e12)) { dist.set(fk, w); prev.set(fk, { e: f, d: fd, k }); offen.push([w, f, fd, fk]); }
      }
    }
    return null;
  }
  toJSON() {
    const w = (m, f) => [...m.values()].map(o => f.map(k => o[k]));
    return { v: 2, nid: this.nid, gel: this.gel.p, see: this.see, n: w(this.nodes, ['id', 'x', 'y', 'a', 'z']), e: w(this.edges, ['id', 'a', 'sa', 'b', 'sb', 'p', 'br']), g: w(this.signals, ['id', 'e', 's', 'dir', 'kind', 'hold']), t: w(this.stations, ['id', 'name', 'x', 'y', 'a', 'z', 'typ', 'pl', 'len', 'ks', 'zf', 'dv', 'aus']), h: w(this.stops, ['id', 'st', 'nr', 'e', 's0', 's1', 'side', 'mod']), ...(this.strom.size ? { w: [...this.strom.values()].map(({ last_, ...o }) => o), l: w(this.ltg, ['id', 'a', 'b']) } : {}), ...(this.dreh.size ? { d: [...this.dreh.values()] } : {}), ...this.strJSON() };
  }
  load(j) {
    const r = (a, f) => new Map(a.map(v => [v[0], Object.fromEntries(f.map((k, i) => [k, v[i]]))]));
    this.nid = j.nid; this.setGelaende(j.gel || (j.see ? { s: 3, see: j.see } : null)); this.see = j.see || null;
    this.nodes = r(j.n, ['id', 'x', 'y', 'a', 'z']); for (const n of this.nodes.values()) n.z ??= 0; this.edges = r(j.e, ['id', 'a', 'sa', 'b', 'sb', 'p', 'br']); this.strom = new Map((j.w || []).map(o => [o.id, { ...o }])); this.ltg = r(j.l || [], ['id', 'a', 'b']); this.drehLade(j.d); this.strLade(j.r);
    for (const e of this.edges.values()) Netz.derive(e);
    this.signals = r(j.g, ['id', 'e', 's', 'dir', 'kind', 'hold']); this.stations = r(j.t, ['id', 'name', 'x', 'y', 'a', 'z', 'typ', 'pl', 'len', 'ks', 'zf', 'dv', 'aus']); for (const s of this.stations.values()) { s.z ??= 0; s.typ ??= 'P'; s.pl ??= true; s.len ??= 200; } this.stops = r(j.h, ['id', 'st', 'nr', 'e', 's0', 's1', 'side', 'mod']); for (const h of this.stops.values()) h.mod ??= modStd(h.s1 - h.s0, this.stations.get(h.st)?.typ);
    this.rebuild(); return this;
  }
}

Object.assign(Netz.prototype, Bauhilfe, Ausbau, Stromnetz, DepotNetz, DrehNetz, SigNetz);
if (typeof module !== 'undefined') Object.assign(globalThis, { Netz, norm, r2, RMIN, SPUR });
/* ================= Betrieb ================= */
class Betrieb {
  constructor(netz) {
    this.netz = netz; this.t = 6 * 3600 - 300; this.zuege = []; this.linien = []; this.zid = 1; this.log = []; this.meld = [];
    this.stat = { an: 0, puenkt: 0, serie: 0, best: 0, versp: 0, ausfall: 0, fracht: 0 }; this.finNeu(2e8);
    netz.onSplit = (id, e1, e2) => { for (const z of this.zuege) {
      const i = z.path.findIndex(p => p.e === id); if (i < 0) continue; const p = z.path[i], o = p.o;
      const a = { e: e1.id, d: p.d, len: e1.len }, b = { e: e2.id, d: p.d, len: e2.len }, [f, g] = p.d > 0 ? [a, b] : [b, a];
      f.o = o; g.o = o + f.len; z.path.splice(i, 1, f, g);
    } for (const z of this.zuege) this.zielSetzen(z); };
  }
  melde(txt, art, z) { this.meld.push({ t: this.t, txt, art, z: z?.id }); if (this.meld.length > 60) this.meld.shift(); }

  /* ---------- Linien und Fahrplan ---------- */
  neueLinie(o) {
    const L = Object.assign({ id: this.netz.id(), name: 'S' + (this.linien.length + 1), typ: 'flirt', farbe: ['#d8232a', '#1f5fbf', '#1c8a4c', '#e07a00', '#7a3f9d', '#008a9a'][this.linien.length % 6], halte: [], takt: 30, erste: 0, zurueck: true, aktiv: true, k: null }, o);
    this.linien.push(L); this.planen(L); return L;
  }
  planen(L) { L.steil = 0;
    this.markt = null; L.plan = null; L.fehler = ''; L.warn = ''; const N = this.netz;
    L.halte = L.halte.filter(h => N.stations.has(h.st));
    if (L.halte.length < 2) { L.fehler = 'Mindestens zwei Halte wählen'; return; }
    const seq = L.halte.map(h => ({ ...h })); if (L.zurueck) for (let i = L.halte.length - 2; i >= 0; i--) seq.push({ ...L.halte[i] });
    const T = typVon(L.typ) || typVon(L.typ = 'flirt'); let t = 0; const plan = [{ ...seq[0], an: 0, ab: 0 }]; let vor = null;
    for (let i = 1; i < seq.length; i++) {
      const name = k => N.stations.get(seq[k].st).name;
      const A = vor ? [vor] : N.halteVon(seq[i - 1].st, seq[i - 1].nr), Z = N.halteVon(seq[i].st, seq[i].nr);
      const q = []; for (const h of A) for (const d of [1, -1]) q.push({ e: h.e, d, s: (h.s0 + h.s1) / 2, h });
      let w = Z.length && q.length ? N.weg(q, Z) : null;
      if (!w && vor) { const q2 = []; for (const h of N.halteVon(seq[i - 1].st, seq[i - 1].nr)) for (const d of [1, -1]) q2.push({ e: h.e, d, s: (h.s0 + h.s1) / 2, h }); w = q2.length && Z.length ? N.weg(q2, Z) : null; }
      if (!w) { L.fehler = `Kein Fahrweg ${name(i - 1)} – ${name(i)}. Müsste der Zug unterwegs wenden, füge dort einen Halt ein.`; return; }
      const f = this.fahrzeit(T, w); L.steil = Math.max(L.steil || 0, w.steil); if (w.steil > T.steig + .6) { L.fehler = `${T.kurz} schafft ${T.steig} ‰, zwischen ${name(i - 1)} und ${name(i)} sind es ${Math.round(w.steil)} ‰`; return; } if (w.zuSteil) L.warn = `Zwischen ${name(i - 1)} und ${name(i)} ist es für diesen Zug zu steil, er schleicht`; t += Math.ceil((f * 1.08 + 12) / 30) * 30; const an = t;
      const wende = L.zurueck && i === L.halte.length - 1;
      t += Math.max(30, (seq[i].halt || 0) * 60, wende ? (T.umsetzen ? 240 : 180) : 0); plan.push({ ...seq[i], an, ab: t, km: w.km, weg: w.items.map(i => i.e) }); vor = w.halt;
    }
    L.plan = plan; if (L.k === null || L.k === undefined) this.taktReset(L);
  }
  taktReset(L) { const V = this.vorlauf(L); L.k = Math.ceil((this.t + Math.max(30, V?.vl || 0) - L.erste * 60) / (L.takt * 60)); L.bk = null; for (const z of this.zuege) if (z.L === L.id) z.fuer = null; }
  fahrzeit(T, w) { // idealer Fahrzeitrechner
    const N = this.netz, items = [{ e: w.quelle.e, d: w.quelle.d }, ...w.items]; let o = 0;
    for (const p of items) { const e = N.edges.get(p.e); p.o = o; p.len = e.len; p.vl = e.vl * (T.neige && !e.weiche && e.vl < 44 ? T.neige : 1); p.g = e.gr * p.d; o += e.len; }
    w.steil = 0; { let v = null; for (const p of items) { const l = v && Math.abs(v.g - p.g) < .002 ? v.l + p.len : p.len; v = { g: p.g, l }; if (l > T.len * .4) w.steil = Math.max(w.steil, p.g * 1000); } }
    const h0 = w.quelle.h, a = h0 ? (h0.s0 + h0.s1) / 2 : w.quelle.s, c0 = items[0].d > 0 ? a : items[0].len - a;
    const l = items[items.length - 1], m = (w.halt.s0 + w.halt.s1) / 2, c1 = l.o + (l.d > 0 ? m : l.len - m);
    let c = c0, v = 0, t = 0, lahm = 0, gi = 0; w.zuSteil = false; w.km = (c1 - c0) / 1000;
    while (c < c1 - 1 && t < 7200) {
      let vz = Math.min(T.v / 3.6, Math.sqrt(2 * T.b * (c1 - c)) + .3);
      for (const p of items) { if (p.o + p.len < c - T.len / 2 || p.o - c > 4000) continue; vz = Math.min(vz, p.o <= c ? p.vl : Math.sqrt(p.vl ** 2 + 2 * T.b * (p.o - c))); }
      v = v > vz ? vz : Math.max(0, Math.min(vz, v + this.kraft(T, v, items[gi].g))); c += v; t++; while (gi < items.length - 1 && items[gi].o + items[gi].len < c - T.len / 2) gi++;
      if (v < 4 && vz > 6 && c > c0 + 50 && ++lahm > 40) w.zuSteil = true;
    }
    return t;
  }
  kraft(T, v, g = 0, saft = 1) { // m/s² nach Leistung, Fahrwiderstand und Steigung
    const a = Math.min(T.a, T.kw * saft * .85 / (T.t * 1.08 * Math.max(v, 1))) - (.015 + .00009 * v * v * (200 / T.len) ** .3 * .5) - 9.81 * g;
    return v < 2.8 ? Math.max(a, .03) : g > 0 ? a : Math.max(.02, a);
  }
  hoehe(z, c) { let p = z.path[0]; for (const q of z.path) if (q.o <= c) p = q; const e = this.netz.edges.get(p.e); return e ? Netz.at(e, Math.max(0, Math.min(e.len, this.sOf(p, c)))).z : 0; }

  /* ---------- Fahrstrassen ---------- */
  sOf(p, c) { return p.d > 0 ? c - p.o : p.len - (c - p.o); }
  belegt(z, c0, c1) { // Gleisabschnitte, Weichen und Kreuzungen eines Bereichs
    const iv = [], kn = [], N = this.netz;
    for (const p of z.path) {
      const a = Math.max(c0, p.o), b = Math.min(c1, p.o + p.len);
      if (p.o >= c0 - .01 && p.o < c1 - .01) { const e = N.edges.get(p.e); if (e) kn.push(p.d > 0 ? e.a : e.b); }
      if (b - a > .05) { const s = this.sOf(p, a), t = this.sOf(p, b); iv.push({ e: p.e, a: Math.min(s, t), b: Math.max(s, t), d: p.d }); }
    }
    return { iv, kn };
  }
  heck(z) { return z.h - z.T.len; }
  konflikt(z, c0, c1) {
    const m = this.belegt(z, c0, c1), N = this.netz;
    for (const u of this.zuege) {
      if (u === z) continue; const o = this.belegt(u, this.heck(u) - 12, u.auth);
      if (o.kn.some(k => m.kn.includes(k))) return u;
      for (const i of m.iv) {
        const kr = N.edges.get(i.e).kreuz;
        for (const j of o.iv) {
          if (i.e === j.e && i.a < j.b - .1 && j.a < i.b - .1) return u;
          for (const [s, f, fs] of kr) if (f === j.e && s >= i.a && s <= i.b && fs >= j.a && fs <= j.b) return u;
        }
      }
    }
    return null;
  }
  // Ausfahrt nur, wenn der nächste Bahnhof ein Gleis frei hat, das kein Gegenzug besetzt. Sonst stehen sich am Ende alle im Weg.
  voll(z, i) {
    const N = this.netz, k = z.path.find(p => p.o < z.auth + .01 && p.o + p.len >= z.auth - .01); if (!k || !N.edges.get(k.e)?.halte.length) return null;
    for (let w = 0; i < z.path.length; i++) { const p = z.path[i], e = N.edges.get(p.e); if (!e) return null; if (e.halte.length) { for (const u of this.zuege) { if (u === z) continue; const o = this.belegt(u, this.heck(u), u.auth).iv.find(o => o.e === p.e); if (!o) continue; const endet = u.idx >= u.plan.length - 1 && !(u.steht && (u.wartet || this.dep().length)); if (!endet && (o.d === -p.d ? !u.wendet : u.wendet || u.steht && u.gegen === p.d)) return u; } return null; } if ((w += p.len) > 2500) return null; }
    return null;
  }
  dahinter(u, z) { const B = this.belegt(z, this.heck(z), z.auth).iv; return u.path.some(q => q.o + q.len > u.auth + .01 && B.some(i => i.e === q.e && i.d === q.d)); } // steht z dem Zug u im Weg? Dann bringt Warten auf u nichts
  gegenzug(z, c1) { // Fahrrichtungsblock: bis zur nächsten Weiche darf niemand entgegenkommen
    const N = this.netz, zone = [];
    for (const p of z.path) {
      if (p.o + p.len <= c1 + .01) continue; const e = N.edges.get(p.e), n = N.nodes.get(p.d > 0 ? e.a : e.b);
      if (p.o >= c1 - .01 && (n.ends[0].length > 1 || n.ends[1].length > 1)) return this.voll(z, z.path.indexOf(p));
      zone.push(p);
      for (const u of this.zuege) {
        if (u === z) continue;
        if (this.belegt(u, this.heck(u), u.auth).iv.some(i => i.e === p.e && i.d === -p.d)) return u;
        if (u.wendet && u.ziel && u.ziel.e === p.e && u.zielC !== null && !this.dahinter(u, z) && !(z.zielC !== null && z.ziel?.e === p.e && z.zielC - z.h < u.zielC - u.h)) return u;
      }
    }
    return null;
  }
  *signaleAb(z, c, arten) {
    for (const p of z.path) {
      if (p.o + p.len < c) continue; const e = this.netz.edges.get(p.e); if (!e) return;
      const g = p.d > 0 ? e.sig : [...e.sig].reverse();
      for (const s of g) if (s.dir === p.d && arten.includes(s.kind)) { const k = p.o + (p.d > 0 ? s.s : p.len - s.s); if (k > c) yield { g: s, c: k }; }
    }
  }
  haupt(z, c) { return this.signaleAb(z, c, 'HK').next().value || null; }
  pfadEnde(z) { const p = z.path[z.path.length - 1]; return p.o + p.len; }
  anfordern(z) {
    const cur = z.auth, tor = this.haupt(z, cur - .5);
    if (tor && tor.c < cur + .5 && tor.g.hold) { z.grund = 'Signal von Hand auf Halt'; return false; }
    const nx = this.haupt(z, cur + .5), ziel = nx ? nx.c : this.pfadEnde(z);
    if (ziel <= cur + .5) return false;
    let u = this.konflikt(z, cur, ziel);
    if (u) { z.grund = 'Abschnitt belegt durch ' + u.name; z.blk = u.id; return false; }
    if ((u = this.gegenzug(z, ziel))) { z.grund = 'Gegenzug ' + u.name + ' auf der Strecke'; z.blk = u.id; return false; }
    z.auth = ziel; z.grund = ''; z.blk = 0; return true;
  }
  strafe(z) {
    const s = new Map();
    for (const u of this.zuege) if (u !== z) for (const i of this.belegt(u, this.heck(u), u.auth).iv) s.set(i.e, Math.max(s.get(i.e) || 0, u.v < 1 ? 240 : 120));
    return e => s.get(e.id) || 0;
  }
  verlaengern(z) { // Weg ab dem letzten gesicherten Abschnitt neu suchen
    const N = this.netz, i = z.path.findIndex(p => p.o < z.auth - .01 && p.o + p.len >= z.auth - .01), k = i < 0 ? z.path.length - 1 : i, p = z.path[k];
    const H = z.plan[z.idx], Z = N.halteVon(H.st, H.nr).length ? N.halteVon(H.st, H.nr) : N.halteVon(H.st);
    const w = N.weg([{ e: p.e, d: p.d, s: this.sOf(p, Math.max(z.h, p.o)) }], Z, this.strafe(z));
    if (!w) return false;
    z.path.length = k + 1; let o = p.o + p.len;
    for (const q of w.items) { const e = N.edges.get(q.e); z.path.push({ e: q.e, d: q.d, o, len: e.len }); o += e.len; }
    z.ziel = w.halt; this.zielSetzen(z);
    const nx = z.plan[z.idx + 1]; z.wendet = false;
    if (nx) { const l = z.path[z.path.length - 1], Y = N.halteVon(nx.st, nx.nr); z.wendet = !N.weg([{ e: l.e, d: l.d, s: (w.halt.s0 + w.halt.s1) / 2 }], Y); }
    return true;
  }
  zielSetzen(z) {
    z.zielC = null; if (!z.ziel || z.steht) return; const H = this.netz.stops.get(z.ziel.id); if (!H) return; z.ziel = H;
    for (let i = z.path.length - 1; i >= 0; i--) { const p = z.path[i]; if (p.e === H.e) { z.zielC = this.haltPunkt(z.T, p, H); return; } }
  }
  haltPunkt(T, p, H) {
    const a = p.o + (p.d > 0 ? H.s0 : p.len - H.s1), b = p.o + (p.d > 0 ? H.s1 : p.len - H.s0);
    let c = Math.min((a + b) / 2 + T.len / 2, b - 3);
    for (const g of this.netz.edges.get(p.e).sig) if (g.dir === p.d && g.kind !== 'V') { const k = p.o + (p.d > 0 ? g.s : p.len - g.s); if (k > (a + b) / 2) c = Math.min(c, k - 8); }
    return c;
  }
  wenden(z) {
    const t = this.heck(z), alt = z.path.filter(p => p.o < z.h - .01 && p.o + p.len > t + .01).reverse(); let o = 0;
    const l = alt[0], rest = l.o + l.len - z.h;
    z.path = alt.map(p => { const q = { e: p.e, d: -p.d, len: p.len, o }; o += p.len; return q; });
    z.h = rest + z.T.len; z.auth = z.h; if (!z.T.umsetzen) z.flip = !z.flip; z.gesehen.clear();
  }

  /* ---------- Züge ---------- */
  einsetzen(L) {
    const N = this.netz, T = typVon(L.typ), P = L.plan, ab = L.erste * 60 + L.k * L.takt * 60;
    let best = null;
    for (const h of N.halteVon(P[0].st, P[0].nr)) {
      const Z = N.halteVon(P[1].st, P[1].nr), e = N.edges.get(h.e), m = (h.s0 + h.s1) / 2;
      const w = N.weg([{ e: h.e, d: 1, s: m }, { e: h.e, d: -1, s: m }], Z); if (!w) continue;
      const p = { e: h.e, d: w.quelle.d, o: 0, len: e.len }, z = { T, path: [p], h: 0, auth: 0, v: 0 };
      z.h = z.auth = Math.min(e.len - 1, Math.max(this.haltPunkt(T, p, h), Math.min(T.len + 1, e.len - 1)));
      if (this.konflikt(z, Math.max(0, z.h - T.len - 10), z.h)) continue;
      if (!best || w.kosten < best.k) best = { z, h, k: w.kosten };
    }
    if (!best) return null;
    const z = Object.assign(best.z, { id: this.zid++, L: L.id, farbe: L.farbe, name: `${L.name} ${100 + (L.k % 900 + 900) % 900}`, plan: P.map(p => ({ ...p, an: p.an + ab, ab: p.ab + ab })), idx: 0, steht: true, ist: this.t, ziel: best.h, zielC: null, gesehen: new Set(), hs: best.h.id, grund: '', blk: 0, warte: 0, req: 0, flip: false, wendet: false, spaet: 0, last: 0, neuP: 0, km: 0, auf: 0 });
    this.zuege.push(z); this.notiz(z, 0, null); return z;
  }
  notiz(z, i, an) { const p = z.plan[i]; this.log.push({ z: z.id, L: z.L, farbe: z.farbe, name: z.name, st: p.st, pan: p.an, pab: p.ab, an, ab: null, i }); if (this.log.length > 900) this.log.splice(0, 200); }
  entfernen(z) { const i = this.zuege.indexOf(z); if (i >= 0) this.zuege.splice(i, 1); }
  bereinigen() { // nach Umbauten: Züge auf verschwundenen Gleisen auflösen, Wege prüfen
    for (const z of [...this.zuege]) {
      const c = this.heck(z), fehlt = p => !this.netz.edges.has(p.e);
      if (z.path.some(p => fehlt(p) && p.o < z.h && p.o + p.len > c)) { this.entfernen(z); this.melde(z.name + ' wurde aufgelöst (Gleis entfernt)', 'warn'); continue; }
      const i = z.path.findIndex(p => fehlt(p) && p.o >= z.h - .01);
      if (i >= 0) { z.path.length = i; z.auth = Math.min(z.auth, this.pfadEnde(z)); z.zielC = null; z.req = 0; z.neu = true; }
      z.path = z.path.filter(p => !fehlt(p)); const u = z.path.findIndex(p => p.o >= z.auth - .01 && Math.abs(p.len - this.netz.edges.get(p.e).len) > .01); if (u > 0) { z.path.length = u; z.zielC = null; z.req = 0; z.neu = true; }
      if (z.ziel && !this.netz.stops.has(z.ziel.id)) { z.ziel = null; z.zielC = null; z.neu = true; } else this.zielSetzen(z);
    }
    for (const L of this.linien) this.planen(L); this.uh = null;
  }
  belegtGleis(id) { return this.zuege.find(z => this.belegt(z, this.heck(z), z.auth).iv.some(i => i.e === id)); }

  schritt(dt) {
    this.t += dt; if (this.klima) this.klimaTakt(dt); this.laufend(dt); if (this.strom) this.stromTakt(dt);
    for (const L of this.linien) {
      if (!L.aktiv || !L.plan || L.k === null) continue; for (let i = 0; i < 400 && !this.offenUm(L, this.abfahrt(L, L.k)); i++) L.k++; this.dispo(L); const ab = this.abfahrt(L, L.k);
      if (this.t < ab - 60 || (L.vers && this.t < L.vers)) continue;
      if (this.t > ab + 1200) { L.k++; this.stat.ausfall++; this.stat.serie = 0; this.melde(`${L.name}: Fahrt ausgefallen, Startgleis nicht frei`, 'warn'); continue; }
      if (this.story && this.zuege.some(z => z.L === L.id && !z.leer && z.warte > 900)) { L.k++; this.stat.ausfall++; this.stat.serie = 0; this.melde(`${L.name}: Fahrt ausgefallen, die Strecke ist verstopft`, 'warn'); continue; }
      const W = this.zuege.find(z => z.L === L.id && z.fuer === L.k); if (W) { if (W.wartet) { this.weiter(W, L); L.k++; } else L.vers = this.t + 2; continue; }
      if (this.einsetzen(L)) L.k++; else { L.vers = this.t + 5; for (const z of this.zuege) if (z.wartet && !z.park && z.plan[z.plan.length - 1].st === L.plan[0].st) z.druck = this.t; }
    }
    for (const z of [...this.zuege]) z.steht ? this.halten(z, dt) : this.fahren(z, dt);
    if (this.story && (this.kn = (this.kn || 0) + dt) > 20) { this.kn = 0; this.stau(); }
  }
  quote(ok) { const S = this.story; S.pk = ((S.pk || '') + (ok ? '1' : '0')).slice(-100); }
  stau() { // hält das Netz im Storymodus am Leben: gegenseitige Blockaden und hoffnungslos verspätete Züge werden aufgelöst
    const M = new Map(this.zuege.map(z => [z.id, z]));
    const weg = (w, text) => { this.entfernen(w); if (w.leer) return; this.quote(false); this.stat.serie = 0; this.stat.ausfall++; this.buche('malus', -2e5); this.melde(text, 'warn'); };
    for (const s of this.zuege) {
      if (s.leer && s.warte > 900) { this.entfernen(s); return; } if (s.warte > 3000) { weg(s, `${s.name} stand 50 Minuten fest und wurde durch Busse ersetzt (${s.grund || 'kein freies Gleis'}). Die Strecke ist überlastet.`); return; }
      if (s.warte < 600 || !s.blk) continue; const K = []; let z = s;
      while (z && z.warte > 300 && !K.includes(z)) { K.push(z); z = M.get(z.blk); }
      if (!z || !K.includes(z)) continue; const R = K.slice(K.indexOf(z)), w = [...R].sort((a, b) => (b.T.fracht ? 1 : 0) - (a.T.fracht ? 1 : 0) || (a.last || 0) - (b.last || 0))[0];
      weg(w, `${R.slice(0, 3).map(q => q.name).join(' und ')} blockierten sich gegenseitig. ${w.name} wurde aufgelöst. Ein Kreuzungsgleis, eine andere Abfahrtsminute oder ein lockererer Takt hilft.`); return;
    }
  }
  halten(z, dt) {
    const p = z.plan[z.idx]; z.v = 0; if (this.strom && !z.wartet) this.zugStrom(z, dt, 0, 0, 0);
    if (z.idx === z.plan.length - 1) return this.ruhen(z, dt);
    const bereit = Math.max(p.ab, z.ist + (z.idx ? 30 : 0));
    if (this.t < bereit - 15) return;
    if ((z.req -= dt) > 0) return; z.req = 1;
    if (!z.los) { // nächsten Abschnitt vorbereiten
      z.steht = false; z.idx++; const alt = z.ziel;
      if (!z.gew && !this.verlaengern(z)) { this.wenden(z); if (!this.verlaengern(z)) { z.idx--; z.steht = true; z.ziel = alt; this.wenden(z); z.grund = 'Kein Fahrweg zum nächsten Halt'; z.warte += 1; z.req = 5; if (z.leer && z.warte > 60) this.entfernen(z); return; } }
      z.idx--; z.steht = true; z.los = true;
    }
    if (z.auth < z.h + 30 && this.haupt(z, z.h) && this.haupt(z, z.h).c > z.auth + 1) this.anfordern(z);
    const g = this.haupt(z, z.h);
    if (g ? z.auth < g.c + 1 : z.auth < this.pfadEnde(z) - .6) if (!this.anfordern(z)) {
      z.warte += 1; if (z.warte % 6 < 1) { z.steht = false; z.idx++; this.verlaengern(z); z.idx--; z.steht = true; }
      if (z.warte === 600) this.melde(`${z.name} wartet seit 10 Minuten: ${z.grund}`, 'warn', z); return;
    }
    if (this.t < bereit) return;
    const l = this.log.findLast(l => l.z === z.id && l.i === z.idx); if (l) l.ab = this.t;
    z.spaet = Math.max(0, this.t - p.ab); z.steht = false; z.los = false; if (!z.leer) this.einsteigen(z, z.idx); else z.hh = null; z.idx++; z.warte = 0; this.zielSetzen(z);
  }
  fahren(z, dt) {
    const T = z.T, N = this.netz, v0 = z.v, br = T.b * (this.bf ?? 1); // auf nassen Schienen bremst ein Zug etwas länger
    if (z.neu) { z.neu = !this.verlaengern(z); }
    const bremsweg = z.v * z.v / (2 * br);
    if ((z.req -= dt) <= 0) {
      z.req = 1; let n = 0;
      while (n++ < 4 && (z.zielC === null || z.zielC > z.auth) && z.auth - z.h < bremsweg + 1500) {
        if (this.anfordern(z)) { z.warte = 0; continue; }
        if (z.v < 1) z.warte += 1;
        z.um = (z.um || 0) + 1; if (z.um % 5 === 0 || z.auth >= this.pfadEnde(z) - .5) this.verlaengern(z);
        if (z.warte === 600) this.melde(`${z.name} wartet seit 10 Minuten: ${z.grund}`, 'warn', z);
        break;
      }
    }
    // Was weiss das Lokpersonal? Nur vorsignalisierte oder sichtbare Signale gelten als frei
    let ende = z.auth;
    for (const s of this.signaleAb(z, z.h, 'HK')) { if (s.c > z.auth - .5) break; if (s.c - z.h <= SICHT) z.gesehen.add(s.g.id); if (!z.gesehen.has(s.g.id)) { ende = s.c; break; } }
    let vz = Math.min(T.v / 3.6, Math.sqrt(2 * br * Math.max(0, ende - z.h - 6)));
    if (z.zielC !== null) vz = Math.min(vz, Math.sqrt(2 * br * Math.max(0, z.zielC - z.h)) + .25);
    const tc = z.h - T.len;
    for (const p of z.path) {
      if (p.o + p.len < tc) continue; if (p.o - z.h > bremsweg + 300) break;
      const e = N.edges.get(p.e); if (!e) break; const ev = T.neige && !e.weiche && e.vl < 44 ? e.vl * T.neige : e.vl; vz = Math.min(vz, p.o <= z.h ? ev : Math.sqrt(ev ** 2 + 2 * br * (p.o - z.h)));
    }
    if (z.v > vz) z.v = Math.max(vz, z.v - (T.b + .5) * dt); else z.v = Math.max(0, Math.min(vz, z.v + this.kraft(T, z.v, (this.hoehe(z, z.h) - this.hoehe(z, tc)) / T.len, this.strom ? this.saft(z) : 1) * dt));
    const alt = z.h, hh = this.hoehe(z, alt); let dh = 0; if (z.hh !== null && z.hh !== undefined) { dh = hh - z.hh; z.auf += Math.max(0, dh); } z.hh = hh; z.h = Math.min(z.h + z.v * dt, this.pfadEnde(z) - .5); z.km += (z.h - alt) / 1000; if (this.strom) this.zugStrom(z, dt, v0, dh, z.h - alt);
    for (const s of this.signaleAb(z, alt - .01, 'VK')) { if (s.c > z.h) break; const n = this.haupt(z, s.c + .5); if (n && n.c < z.auth - .5) z.gesehen.add(n.g.id); }
    while (z.path.length > 1 && z.path[0].o + z.path[0].len < tc - 40) z.path.shift();
    if (z.zielC !== null && z.h >= z.zielC - 1.5) this.ankunft(z);
  }
  ankunft(z) {
    z.v = 0; z.steht = true; z.ist = this.t; z.los = false; z.warte = 0; z.req = 0; z.grund = ''; z.gesehen.clear();
    const p = z.plan[z.idx], s = this.t - p.an, S = this.stat; if (z.leer) { z.hs = z.ziel?.id; z.spaet = 0; if (z.wendet) { this.wenden(z); z.wendet = false; } return; } z.spaet = Math.max(0, s); this.notiz(z, z.idx, this.t);
    S.an++; S.versp += Math.max(0, s); if (this.story) this.quote(s < 180); if (s < 180) { S.puenkt++; S.serie++; S.best = Math.max(S.best, S.serie); } else S.serie = 0;
    const G = i => this.netz.stations.get(z.plan[i]?.st)?.typ === 'G'; if (z.T.fracht && z.idx && G(z.idx) && G(z.idx - 1)) S.fracht += Math.round(z.last);
    this.abrechnen(z); z.hs = z.ziel?.id;
    if (z.wendet) { this.wenden(z); z.wendet = false; }
  }

  /* ---------- Signalbilder ---------- */
  stufe(z, c) { // Geschwindigkeitsstufe der Fahrstrasse ab Signal bei c
    const n = this.haupt(z, c + .5), e1 = n ? n.c : z.auth; let v = 999;
    for (const p of z.path) if (p.o + p.len > c && p.o < e1) { const e = this.netz.edges.get(p.e); if (e.weiche) v = Math.min(v, e.vl * 3.6); }
    return v < 60 ? 40 : v < 90 ? 60 : v < 125 ? 90 : 1;
  }
  bilder() { // id -> {h: 0 Halt | 1 | 40 | 60 | 90, v: 'W' | 1 | 40 | 60 | 90 | null}
    const m = new Map(); for (const g of this.netz.signals.values()) m.set(g.id, { h: g.kind === 'V' ? null : 0, v: g.kind === 'V' ? 'W' : null });
    for (const z of this.zuege) for (const s of this.signaleAb(z, z.h, 'HKV')) {
      if (s.c > z.auth + .5 || (s.c > z.auth - .5 && s.g.kind !== 'V')) break; const b = m.get(s.g.id);
      if (s.g.kind !== 'V') b.h = this.stufe(z, s.c);
      if (s.g.kind !== 'H') { const n = this.haupt(z, s.c + .5); b.v = n && n.c < z.auth - .5 ? this.stufe(z, n.c) : 'W'; }
    }
    return m;
  }
  toJSON() { return { t: Math.round(this.t), fin: this.fin, story: this.story, ...(this.strom ? { strom: this.strom } : {}), linien: this.linien.map(({ plan, fehler, warn, vers, k, bk, steil, ...L }) => L) }; }
  load(j) { this.t = j.t; if (j.fin) this.fin = structuredClone(j.fin); delete this.strom; if (j.strom) { this.strom = structuredClone(j.strom); this.stromLauf(); } if (j.story) { this.story = structuredClone(j.story); Story.aktivieren(this); } for (const L of j.linien) this.linien.push({ ...L, k: null }); for (const L of this.linien) this.planen(L); return this; }
}

Object.assign(Betrieb.prototype, Kasse, Markt, Stromwirtschaft, Klima, Umlauf, SigBetrieb);

/* ================= Szenarien ================= */
const Bau = {
  // Einspuriger Bahnhofskopf: alle Gleise laufen in einen Punkt. Liefert den Knoten.
  kopf1(N, ends, x, y, a) { let ziel = { x, y, a, z: N.nodes.get(ends[0]).z }; for (const n of ends) { const e = N.gleis({ n }, ziel); if (!e) throw Error('Kopf'); const E = N.edges.get(e); ziel = { n: E.a === n ? E.b : E.a }; } return ziel.n; },
  sig(N, e, c, dir, kind) { const E = N.edges.get(e); return N.signal(e, dir > 0 ? c : E.len - c, dir, kind); },
  // Ausfahrsignale beidseits auf allen Stationsgleisen
  ausfahrt(N, st, ab = true, bb = true) { for (const h of N.halteVon(st)) { const e = N.edges.get(h.e); if (bb) N.signal(h.e, e.len - 4, 1, 'K'); if (ab) N.signal(h.e, 4, -1, 'K'); } },
  // Doppelspurkopf für 4-Gleis-Bahnhof, dir +1 = Ostseite (waagrecht). Liefert [Nord, Süd].
  kopf2(N, ends, x, y, dir, laenge = 620) {
    const X = d => x + dir * d, heben = (n, d, yy) => { const e = N.gleis({ n }, { x: X(d), y: yy, a: 0 }), E = N.edges.get(e); return E.a === n ? E.b : E.a; };
    const J = [ends[1], ends[2]].map((n, i) => { const yy = y + (i ? 4 : -4), r = []; for (const d of [140, 280, 430, laenge]) { n = heben(n, d, yy); r.push(n); } return r; });
    N.gleis({ n: ends[0] }, { n: J[0][1] }); N.gleis({ n: ends[3] }, { n: J[1][1] });
    N.gleis({ n: J[0][2] }, { n: J[1][3] }); N.gleis({ n: J[1][2] }, { n: J[0][3] });
    return [J[0][3], J[1][3]];
  },
};
// Bergland für Sandbox und grosse Szenarien: Haupttal mit See, drei Seitentäler steigen auf 240 bis 470 m. Vorbild Gotthard und Graubünden
const BERGLAND = { s: 7, W: 12000, B: 9000, gr: 3900, nord: [1300, 6500, 1500], sued: [1700, 7000, 1350], see: { x: -5400, y: 1900, rx: 1900, ry: 620 }, taeler: [
  { P: [[1500, -700, 0], [1650, -1150, 0], [2000, -2100, 21], [2230, -2900, 44], [2320, -3400, 58], [2370, -3700, 112], [2410, -4000, 121], [2560, -4700, 140], [2800, -5500, 161], [3330, -6550, 186], [3700, -7400, 236]], b: 340, r: 1000, n: 3 },
  { P: [[1950, -5150, 125], [2620, -4830, 112], [3250, -4500, 104]], b: 25, r: 130, n: 2 }, // Tobel für ein Viadukt
  { P: [[-6200, -700, 4], [-5800, -3200, 165], [-4300, -6000, 400], [-2700, -6900, 455], [-300, -7300, 470]], b: 330, r: 1000 },
  { P: [[5600, 1250, 0], [6150, 1480, 4], [6900, 2350, 34], [6950, 3200, 56], [5900, 5500, 310], [3400, 7000, 365]], b: 340, r: 1100, n: 3 },
  { P: [[-11900, 0, -.6], [8300, 0, -.6], [11900, 0, 26]], b: 700, r: 900, n: 2 }] }; // Haupttal zuletzt: die Talsohle bleibt eben
function netzHaupt(N, w = 7600, o = 7400) { // Doppelspur Aarwil – Moosbrugg – Tannenried
  N.vz = 0; const A = N.station(-w, 0, 0, 4, 260, 'Aarwil'), M = N.station(0, 0, 0, 4, 260, 'Moosbrugg'), T = N.station(o, 0, 0, 4, 260, 'Tannenried');
  const a = Bau.kopf2(N, A.B, 155 - w, 0, 1), mw = Bau.kopf2(N, M.A, -155, 0, -1), mo = Bau.kopf2(N, M.B, 155, 0, 1), t = Bau.kopf2(N, T.A, o - 155, 0, -1);
  for (const [l, r] of [[a, mw], [mo, t]]) {
    const n = N.gleis({ n: l[0] }, { n: r[0] }), s = N.gleis({ n: l[1] }, { n: r[1] }), Ln = N.edges.get(n).len;
    N.signal(n, Ln - 90, 1, 'K'); for (const f of [1, 2, 3]) N.signal(n, Ln * f / 4, 1, 'K'); N.signal(s, 90, -1, 'K'); for (const f of [1, 2, 3]) N.signal(s, Ln * f / 4, -1, 'K');
  }
  for (const s of [A, M, T]) Bau.ausfahrt(N, s.id, s !== A, s !== T);
  N.vz = null; return { A, M, T };
}
function depotAnschluss(N, S, seite, n, len, dv, name) { // Depot in der Verlängerung eines Bahnhofs, seite A oder B
  const s = N.stations.get(S.id), d = seite === 'A' ? -1 : 1, a = s.a + (d > 0 ? Math.PI : 0), c = Math.cos(s.a), k = Math.sin(s.a), W = (u, v) => [s.x + c * u - k * v, s.y + k * u + c * v], u0 = s.len / 2 + 25 + 150, kn = Bau.kopf1(N, S[seite], ...W(d * u0, 0), s.a), E = N.depotKopf(n, len).ende;
  const D = N.depotBauen(...W(d * (u0 + 90 + E.u), d * E.v), a, n, len, dv, name, s.z); if (!D) throw Error('Depot ' + name); const g = N.gleis({ n: kn }, { n: D.n }); if (!g) throw Error('Anschluss ' + name); const e = N.edges.get(g); N.signal(g, e.a === kn ? 12 : e.len - 12, e.a === kn ? -1 : 1, 'K');
  for (const h of N.halteVon(s.id)) { const e = N.edges.get(h.e); N.signal(h.e, d < 0 ? 4 : e.len - 4, d, 'K'); }
}
function bergbahn(N) { // Schaustück: Die Talstufe überwindet ein Kehrtunnel im Berg, unten hinein, eine Etage höher hinaus
  const T = N.station(1650, -1150, -1.25, 2, 160, 'Talboden'), o = { modus: 'auf' }, t = Bau.kopf1(N, T.B, 1650 + Math.cos(1.25) * 215, -1150 - Math.sin(1.25) * 215, -1.25), z = (n, x, y, p = o) => { const e = N.gleis({ n }, { x, y }, p); if (!e) throw Error('Bergbahn ' + x); return N.edges.get(e).b; };
  let n = z(t, 2000, -2100, {}); n = z(n, 2230, -2900, {}); n = z(n, 2400, -4000); n = N.kehre(n, -1, 280, 360, .0265); n = z(n, 2560, -4700, {}); n = z(n, 2800, -5500, {});
  const A = N.station(3330, -6550, -1.12, 2, 160, 'Alp Grindel', 'P', 186), a = Bau.kopf1(N, A.A, 3330 - Math.cos(1.12) * 215, -6550 + Math.sin(1.12) * 215, -1.12); if (!N.gleis({ n }, { n: a })) throw Error('Bergbahn Ende'); Bau.ausfahrt(N, T.id, false, true); Bau.ausfahrt(N, A.id, true, false);
  for (const id of [t, a]) for (const e of N.edges.values()) if (e.len > 500 && (e.a === id || e.b === id)) N.signal(e.id, e.a === id ? 60 : e.len - 60, e.a === id ? -1 : 1, 'K'); return [T, A];
}
function anlagen(N, L) { // Stromanlagen und Leitungen: [Art, x, y] oder [stau, x, y, ux, uy]; Leitung jeweils zur vorherigen Anlage
  let vor = null; for (const [art, x, y, ux, uy] of L) { const p = N.stromPlan(art, x, y, ux === undefined ? null : { x: ux, y: uy }), id = N.stromBauen(p); if (!id) throw Error(art + ': ' + p.grund); if (vor) N.leitungBauen(N.leitungPlan(vor, id)); vor = id; }
}
const SZENEN = {
  demo: { name: 'Bahnlandschaft Moosbrugg', geld: 1.5e8, frei: true, bau() {
    const N = new Netz(); N.setGelaende(BERGLAND); const { A, M, T } = netzHaupt(N);
    // einspurige Nebenbahn ab Moosbrugg nach Südosten
    const R = N.station(4300, 900, .12, 2, 160, 'Rossmatt'), O = N.station(6900, 3400, 1.75, 2, 160, 'Oberrüti', 'P', 57);
    const c = (S, d) => { const s = N.stations.get(S.id), k = d * 215; return Bau.kopf1(N, d < 0 ? S.A : S.B, s.x + Math.cos(s.a) * k, s.y + Math.sin(s.a) * k, s.a); };
    const rw = c(R, -1), ro = c(R, 1), oo = c(O, -1);
    // Abzweig vom südlichen Streckengleis östlich Moosbrugg
    const suedEnde = [...N.edges.values()].find(e => e.len > 2000 && e.p[1] > 0 && e.p[0] > 0);
    const e1 = N.gleis({ e: suedEnde.id, s: 200 }, { x: 1500, y: 225 }), ab = N.edges.get(e1);
    const e2 = N.gleis({ n: ab.b }, { n: rw }), e3 = N.gleis({ n: ro }, { x: 6100, y: 1450 }, {}), e4 = N.gleis({ n: N.edges.get(e3).b }, { x: 6900, y: 2350 }, {}), e5 = N.gleis({ n: N.edges.get(e4).b }, { n: oo });
    const L2 = N.edges.get(e2).len, L5 = N.edges.get(e5).len;
    N.signal(e1, 90, -1, 'K'); if (L2 > 700) N.signal(e2, 500, -1, 'V');
    N.signal(e2, L2 - 60, 1, 'K'); N.signal(e3, 60, -1, 'K'); N.signal(e3, 1000, -1, 'V'); N.signal(e5, L5 - 60, 1, 'K');
    Bau.ausfahrt(N, R.id); Bau.ausfahrt(N, O.id, true, false);
    depotAnschluss(N, A, 'A', 6, 260, 'halle', 'Depot Aarwil'); depotAnschluss(N, T, 'B', 6, 260, 'frei', 'Depot Tannenried');
    bergbahn(N); anlagen(N, [['stau', 500, -3800, 1475, -2796], ['uw', 1250, -1500], ['uw', 700, -330], ['umf', 820, 380]]);
    const B = new Betrieb(N); B.stromNeu();
    B.neueLinie({ name: 'IC 1', typ: 're460', farbe: '#d8232a', takt: 30, erste: 0, halte: [{ st: A.id }, { st: M.id, halt: 1 }, { st: T.id }] });
    B.neueLinie({ name: 'IC 2', typ: 'giruno', farbe: '#e07a00', takt: 30, erste: 14, halte: [{ st: A.id }, { st: T.id }] });
    B.neueLinie({ name: 'RE 3', typ: 'dosto', farbe: '#1f5fbf', takt: 15, erste: 5, halte: [{ st: A.id }, { st: M.id }, { st: T.id }] });
    B.neueLinie({ name: 'S 31', typ: 'flirt', farbe: '#1c8a4c', takt: 30, erste: 8, halte: [{ st: M.id }, { st: R.id }, { st: O.id }] });
    { const s = n => [...N.stations.values()].find(q => q.name === n)?.id; B.neueLinie({ name: 'R 41', typ: 'flirt', farbe: '#7a3f9d', takt: 20, erste: 3, halte: [{ st: s('Talboden') }, { st: s('Alp Grindel') }] }); }
    B.neueLinie({ name: 'G 7', typ: 'gemischt', farbe: '#5a4632', takt: 60, erste: 22, halte: [{ st: A.id }, { st: T.id, halt: 4 }] });
    B.neueLinie({ name: 'G 9', typ: 'container', farbe: '#17356f', takt: 60, erste: 52, halte: [{ st: A.id }, { st: T.id, halt: 4 }] });
    return B;
  } },
  leer: { name: 'Sandbox', geld: 3e8, frei: true, bau() { const N = new Netz(); N.setGelaende(BERGLAND); for (const [art, x, y] of [['uw', 0, -420], ['umf', 130, -470]]) { const id = N.id(); N.strom.set(id, { id, art, x, y, z: r2(N.H(x, y)), mw: STROM[art].mw }); } const [a, b] = [...N.strom.keys()]; N.leitungBauen(N.leitungPlan(a, b)); N.rebuild(); const B = new Betrieb(N); B.stromNeu(); return B; } },
  s1: { name: 'Erste Fahrt', geld: 6e7, stufe: 'Einstieg', kurz: 'Zwei Bahnhöfe, dazwischen Wiese. Lerne Schritt für Schritt Gleise, Fahrplan und Signale kennen.', kamera: [0, 0, 3600],
    hilfe: 'Die Anleitung führt dich durch alle Schritte. Im Signalwerkzeug zeigen grüne Pfeile, wo noch ein Signal fehlt.',
    bau() { const N = new Netz(); N.setGelaende({ s: 21, nord: [900, 4000, 700], sued: [1900, 5000, 500], see: { x: 200, y: 1500, rx: 900, ry: 420 } }); N.station(-1500, 200, 0, 1, 160, 'Birchegg'); N.station(1500, -350, -.2, 1, 160, 'Lochmüli'); return new Betrieb(N); },
    ziele: [
      ['Birchegg und Lochmüli mit einem Gleis verbinden', g => { const [a, b] = [...g.netz.stations.values()]; if (!a || !b) return false; const q = g.netz.halteVon(a.id).flatMap(h => [1, -1].map(d => ({ e: h.e, d, s: h.s0 }))); return !!q.length && !!g.netz.weg(q, g.netz.halteVon(b.id)); }],
      ['Eine Linie zwischen beiden Bahnhöfen einrichten', g => g.linien.some(L => L.plan && L.aktiv)],
      ['Kreuzungsstelle bauen und vollständig mit Signalen sichern', g => { let n = 0; for (const k of g.netz.nodes.values()) for (const s of k.ends) if (s.length > 1) n++; return n >= 2 && !g.netz.signalRat().length; }],
      ['Alle 5 Minuten ein Zug, 8 pünktliche Ankünfte in Folge', g => (g.serie5 || 0) >= 8, g => Math.min(8, g.serie5 || 0) + '/8'],
    ] },
  s2: { name: 'Kreuzen im Einspurtal', geld: 3e7, stufe: 'Mittel', kurz: 'Eine eingleisige Strecke soll alle zehn Minuten in beide Richtungen befahren werden. Ohne Kreuzungsstelle geht das nicht auf.', kamera: [0, 0, 6200],
    hilfe: 'Baue in Hinterwil ein zweites Gleis mit Perron und setze Ein- und Ausfahrsignale in beide Richtungen. Dann kreuzen sich die Züge dort.',
    bau() { const N = new Netz(); N.setGelaende({ s: 12, nord: [380, 2600, 850], sued: [2200, 5000, 700], see: { x: -900, y: 1700, rx: 1300, ry: 480 } }); N.vz = 0;
      const G = N.station(-3400, 0, 0, 2, 160, 'Gürbenbach'), H = N.station(0, 0, 0, 1, 160, 'Hinterwil'), W = N.station(3400, 0, 0, 2, 160, 'Wigglisau');
      const g = Bau.kopf1(N, G.B, -3185, 0, 0), w = Bau.kopf1(N, W.A, 3185, 0, 0), e1 = N.gleis({ n: g }, { n: H.A[0] }), e2 = N.gleis({ n: H.B[0] }, { n: w });
      N.signal(e1, 60, -1, 'K'); N.signal(e1, 1060, -1, 'V'); const l = N.edges.get(e2).len; N.signal(e2, l - 60, 1, 'K'); N.signal(e2, l - 1060, 1, 'V');
      Bau.ausfahrt(N, G.id, false, true); Bau.ausfahrt(N, W.id, true, false); N.vz = null;
      const B = new Betrieb(N); B.neueLinie({ name: 'S 5', typ: 'flirt', farbe: '#1c8a4c', takt: 10, erste: 0, halte: [{ st: G.id }, { st: H.id }, { st: W.id }] }); return B; },
    ziele: [
      ['Hinterwil hat mindestens zwei Perrongleise', g => { const h = [...g.netz.stations.values()].find(s => s.name === 'Hinterwil'); return !!h && g.netz.halteVon(h.id).length >= 2; }],
      ['S 5 fährt weiterhin alle 10 Minuten, hin und zurück', g => g.linien.some(L => L.aktiv && L.plan && L.takt <= 10 && L.zurueck && L.halte.length >= 3)],
      ['15 pünktliche Ankünfte in Folge nach dem Ausbau', g => (g.serie2 || 0) >= 15, g => Math.min(15, g.serie2 || 0) + '/15'],
    ] },
  s3: { name: 'Taktknoten Moosbrugg', geld: 9e7, stufe: 'Schwer', kurz: 'Die Hauptstrecke läuft. Schliesse Föhrenau an und lege die Fahrpläne so, dass sich drei Züge im Knoten treffen.', kamera: [0, 300, 10500],
    hilfe: 'Zweige östlich von Moosbrugg vom südlichen Gleis ab. Denke an Einfahrsignale. Im Fahrplan verschiebst du die erste Abfahrt, bis sich die Linien im Reiter «Grafik» in Moosbrugg treffen.',
    bau() { const N = new Netz(); N.setGelaende(BERGLAND); const { A, M, T } = netzHaupt(N); N.station(3700, 1250, .3, 2, 160, 'Föhrenau');
      const B = new Betrieb(N);
      B.neueLinie({ name: 'IC 2', typ: 'giruno', farbe: '#d8232a', takt: 30, erste: 0, halte: [{ st: A.id }, { st: M.id, halt: 2 }, { st: T.id }] });
      B.neueLinie({ name: 'RE 3', typ: 'dosto', farbe: '#1f5fbf', takt: 30, erste: 12, halte: [{ st: A.id }, { st: M.id }, { st: T.id }] }); return B; },
    ziele: [
      ['Linie zwischen Moosbrugg und Föhrenau einrichten', g => { const f = [...g.netz.stations.values()].find(s => s.name === 'Föhrenau'), m = [...g.netz.stations.values()].find(s => s.name === 'Moosbrugg'); return !!f && !!m && g.linien.some(L => L.aktiv && L.plan && L.halte.some(h => h.st === f.id) && L.halte.some(h => h.st === m.id)); }],
      ['Dreimal stehen drei Linien gleichzeitig in Moosbrugg', g => (g.knoten || 0) >= 3, g => Math.min(3, g.knoten || 0) + '/3'],
      ['20 pünktliche Ankünfte in Folge', g => g.stat.best >= 20, g => Math.min(20, g.stat.best) + '/20'],
    ] },
  s4: { name: 'Rampe nach Hochmatt', geld: 5e8, stufe: 'Schwer', kurz: '250 Höhenmeter und höchstens 27 Promille: Geradeaus reicht die Länge nicht. Baue einen Kehrtunnel.', kamera: [200, 0, 9000],
    hilfe: 'Baue mit Höhe «Steigen» Richtung Osten. Setze dort, wo der Berg beginnt, mit dem Werkzeug «Kehre» eine volle Schlaufe. Sie gewinnt bei 300 m Radius rund 50 m Höhe. Danach mit «Steigen» weiter bis Hochmatt.',
    bau() { const N = new Netz(); N.setGelaende({ s: 33, nord: [420, 2600, 1000], sued: [420, 2800, 900], stufe: [-2000, 2300, 250] }); N.station(-3800, 0, 0, 2, 160, 'Talmatt'); N.station(4200, 0, 0, 2, 160, 'Hochmatt'); return new Betrieb(N); },
    ziele: [
      ['Talmatt und Hochmatt verbinden, höchstens 27 ‰', g => { const [a, b] = ['Talmatt', 'Hochmatt'].map(n => [...g.netz.stations.values()].find(s => s.name === n)); return !!a && !!b && [...g.netz.edges.values()].every(e => Math.abs(e.gr) < .0276) && !!g.netz.weg(g.netz.halteVon(a.id).flatMap(h => [1, -1].map(d => ({ e: h.e, d, s: h.s0 }))), g.netz.halteVon(b.id)); }],
      ['Mindestens 800 m Tunnel', g => tunnelM(g.netz) >= 800, g => Math.min(800, Math.round(tunnelM(g.netz))) + ' m'],
      ['8 pünktliche Ankünfte in Folge', g => g.stat.best >= 8, g => Math.min(8, g.stat.best) + '/8'],
    ] },
  s5: { name: 'Fracht über die Hauptlinie', geld: 1.2e8, stufe: 'Mittel', kurz: 'Zwei Güterterminals liegen beidseits der Hauptstrecke. Führe die Güterzüge mit einer Brücke darüber.', kamera: [0, 0, 9000],
    hilfe: 'Setze die Höhe beim Gleisbau mit + rund 8 m über Gelände, bevor du die Hauptstrecke querst, und danach wieder auf 0. Dann eine Linie mit einem Güterzug zwischen den beiden Terminals einrichten.',
    bau() { const N = new Netz(); N.setGelaende({ s: 7, W: 12000, B: 9000, nord: [1500, 6500, 1100], sued: [1900, 7000, 800] }); const { A, M, T } = netzHaupt(N, 7000, 6800); N.station(-3400, -950, .15, 2, 260, 'Kiesgrube Nord', 'G'); N.station(3500, 1000, .15, 2, 260, 'Hafen Süd', 'G');
      const B = new Betrieb(N); B.neueLinie({ name: 'IC 2', typ: 'giruno', farbe: '#d8232a', takt: 30, erste: 0, halte: [{ st: A.id }, { st: M.id, halt: 1 }, { st: T.id }] }); B.neueLinie({ name: 'RE 3', typ: 'dosto', farbe: '#1f5fbf', takt: 15, erste: 5, halte: [{ st: A.id }, { st: M.id }, { st: T.id }] }); return B; },
    ziele: [
      ['Güterlinie zwischen Kiesgrube Nord und Hafen Süd', g => g.linien.some(L => L.aktiv && L.plan && TYPEN[L.typ].fracht && L.halte.filter(h => g.netz.stations.get(h.st)?.typ === 'G').length >= 2)],
      ['Keine höhengleiche Kreuzung im Netz', g => { const G = [...g.netz.stations.values()].filter(s => s.typ === 'G'); return G.length > 1 && [...g.netz.edges.values()].every(e => !e.kreuz.length || Math.abs(e.p[1]) < 12) && [...g.netz.edges.values()].some(e => g.netz.abschnitte(e).some(a => a.t === 2)); }],
      ['4000 Tonnen liefern', g => g.stat.fracht >= 4000, g => Math.min(4000, g.stat.fracht) + ' t'],
    ] },
  s6: { name: 'Schwarze Zahlen', geld: 1.6e8, stufe: 'Mittel', kurz: '160 Millionen, drei Orte und ein Berg dazwischen. Baue eine Bahn, die sich selber trägt.', kamera: [0, -200, 7000],
    hilfe: 'Tunnel und Brücken sind vier- bis fünfmal so teuer wie offene Strecke. Ein Umweg kostet nur Zeit, denn der Tarif richtet sich nach der Luftlinie. Wähle Züge, die zur Nachfrage passen: Ein halb leerer Giruno fährt Verlust ein.',
    bau() { const N = new Netz(); N.setGelaende({ s: 58, nord: [900, 4200, 900], sued: [1300, 4800, 700], see: { x: 1500, y: 900, rx: 700, ry: 380 } }); N.station(-3300, 250, -.1, 3, 260, 'Emmigen'); N.station(200, -250, .05, 2, 160, 'Juchlishof'); N.station(3300, 150, .1, 3, 260, 'Vordermoos'); return new Betrieb(N); },
    ziele: [
      ['Alle drei Orte mit Linien bedienen', g => { const da = new Set(g.linien.filter(L => L.aktiv && L.plan).flatMap(L => L.halte.map(h => h.st))); return g.netz.stations.size >= 3 && [...g.netz.stations.values()].filter(s => ['Emmigen', 'Juchlishof', 'Vordermoos'].includes(s.name)).every(s => da.has(s.id)); }],
      ['8 Mio. Betriebsgewinn in einer vollen Stunde', g => (g.fin.rekord || 0) >= 8e6, g => mio(Math.max(0, g.fin.rekord || 0))],
      ['Alle Kredite zurückgezahlt und 60 Mio. in der Kasse', g => !g.fin.frei && g.fin.kredit === 0 && g.fin.geld >= 6e7 && (g.fin.rekord || 0) >= 8e6, g => mio(g.fin.geld, 0)],
    ] },
};
for (const k in SZENEN) { const S = SZENEN[k], b = S.bau; S.bau = () => { const B = b(); B.finNeu(S.geld); return B; }; }
const tunnelM = N => { if (N.tmV !== N.nid) { N.tmV = N.nid; N.tm = 0; for (const e of N.edges.values()) for (const a of N.abschnitte(e)) if (a.t === 1) N.tm += a.b - a.a; } return N.tm; };
// Zähler für Szenarioziele, einmal je Simulationssekunde
function zielTick(g) {
  if (g.story) return Story.tick(g);
  { const S = g.fin.std, r = S[S.length - 2]; if (r && r.h !== g.fin.zuletzt) { g.fin.zuletzt = r.h; if (g.fin.volle) g.fin.rekord = Math.max(g.fin.rekord ?? -1e12, g.ergebnis(r)); g.fin.volle = true; } }
  const st = n => [...g.netz.stations.values()].find(s => s.name === n);
  if (g.linien.some(L => L.aktiv && L.plan && L.takt <= 5)) { g.an5 ??= g.stat.an; g.serie5 = Math.min(g.stat.serie, g.stat.an - g.an5); } else g.an5 = undefined;
  const m = st('Moosbrugg'); if (m) { const da = new Set(g.zuege.filter(z => z.steht && !z.wartet && z.plan[z.idx].st === m.id).map(z => z.L)).size >= 3; if (da && !g.warKnoten) g.knoten = (g.knoten || 0) + 1; g.warKnoten = da; }
  const h = st('Hinterwil'); if (h && g.netz.halteVon(h.id).length >= 2) { if (g.anVor === undefined) g.anVor = g.stat.an; if (g.stat.an > g.anVor) { g.serie2 = g.stat.serie === 0 ? 0 : (g.serie2 || 0) + g.stat.an - g.anVor; g.anVor = g.stat.an; } }
}
if (typeof module !== 'undefined') Object.assign(globalThis, { Betrieb, TYPEN }, require('./story.js'));
if (typeof module !== 'undefined') { Object.assign(globalThis, { Betrieb, SZENEN, Bau, BERGLAND, depotAnschluss, bergbahn, anlagen }); Object.assign(globalThis, require('./testland.js')); }
if (typeof module !== 'undefined') module.exports = { Netz, Betrieb, SZENEN, TYPEN, tunnelM, Bau, zielTick, SPUR };
