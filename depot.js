/* Depot: Abstellanlage mit Weichenkopf, dazu der Umlauf der Züge. Ein Zug wendet am Ende der Fahrt und übernimmt die nächste,
   nachts oder wenn er im Weg steht fährt er leer ins Depot und kommt rechtzeitig wieder heraus. Reine Logik, läuft auch in Node. */
'use strict';
const DEPOT = { // Preis: Grundbetrag und je Meter Abstellgleis. spart: Anteil der Fahrzeugkosten
  frei: { name: 'Abstellgleise', preis: 1.2e6, meter: 1500, spart: 0, text: 'Offene Gleise unter freiem Himmel, am günstigsten' },
  dach: { name: 'Schutzdach', preis: 2.2e6, meter: 6500, spart: .04, text: 'Dach auf Stützen, Fahrzeuge kosten 4 % weniger' },
  halle: { name: 'Abstellhalle', preis: 4e6, meter: 13000, spart: .08, text: 'Geschlossene Halle, Fahrzeuge kosten 8 % weniger' },
  werk: { name: 'Betriebswerk', preis: 9e6, meter: 21000, spart: .14, text: 'Halle mit Werkstatt und Waschanlage, Fahrzeuge kosten 14 % weniger' },
};
const ZEITEN = { tag: { name: '5 bis 24.30 Uhr', a: 5, b: 24.5 }, kurz: { name: '6 bis 21 Uhr', a: 6, b: 21 }, immer: { name: 'Rund um die Uhr' } };
const DepotNetz = {
  depots() { return [...this.stations.values()].filter(s => s.typ === 'D'); },
  // Punkte des Weichenkopfs in Bahnhofskoordinaten: je zwei Gleise laufen zusammen, zuletzt das Ausfahrgleis
  depotKopf(n, len) {
    let L = Netz.versatz(n, 'D').map((v, i) => ({ v, u: len / 2 + 25, i })), u = len / 2 + 25; const S = [];
    while (L.length > 1) { let d = 0; for (let i = 0; i + 1 < L.length; i += 2) d = Math.max(d, (L[i + 1].v - L[i].v) / 2); u += Math.max(46, Math.sqrt(930 * d) + 2); const R = []; for (let i = 0; i < L.length; i += 2) { const p = L[i], q = L[i + 1], z = { v: q ? (p.v + q.v) / 2 : p.v, u }; S.push({ von: q ? [p, q] : [p], z }); R.push(z); } L = R; }
    const e = { v: L[0].v, u: u + 60 }; S.push({ von: [L[0]], z: e }); return { S, ende: e };
  },
  depotBauen(x, y, a, n, len, dv, name, z, aus = 1, exit = []) { // exit: vorhandene Knoten der Ausfahrten [B, A]
    const st = this.station(x, y, a, n, len, name || this.depotName(), 'D', z); const s = this.stations.get(st.id); s.dv = DEPOT[dv] ? dv : 'frei'; if (aus === 2) s.aus = 2; const c = Math.cos(a), k = Math.sin(a), K = this.depotKopf(n, len), R = [];
    for (const r of aus === 2 ? [1, -1] : [1]) {
      const kn = new Map(), ab = r > 0 ? st.B : st.A, W = p => ({ x: x + c * p.u * r - k * p.v, y: y + k * p.u * r + c * p.v, a, z: s.z }), fest = exit[r > 0 ? 0 : 1]; if (fest) kn.set(K.ende, fest);
      for (const { von, z: Z } of K.S) for (const p of von) { const e = this.gleis({ n: p.i !== undefined ? ab[p.i] : kn.get(p) }, kn.has(Z) ? { n: kn.get(Z) } : W(Z)); if (!e) return null; if (!kn.has(Z)) kn.set(Z, this.edges.get(e).b); }
      for (const id of st.e) this.signal(id, r > 0 ? this.edges.get(id).len - 4 : 4, r, 'K'); const n1 = kn.get(K.ende), vor = kn.get(K.S[K.S.length - 1].von[0]), e = [...this.edges.values()].find(e => (e.a === n1 || e.b === n1) && (vor === undefined || e.a === vor || e.b === vor)); if (n > 1) this.signal(e.id, e.b === n1 ? e.len - 8 : 8, e.b === n1 ? -1 : 1, 'K'); R.push(n1);
    }
    return { id: st.id, n: R[0], n2: R[1] };
  },
  /* ---------- Zwei Ausgänge: ein Gleis bleibt für durchfahrende Züge frei ---------- */
  depotDurch(s) { if (s.aus !== 2) return 0; const n = this.halteVon(s.id).length, v = this.depotKopf(n, s.len).ende.v; let b = 1; Netz.versatz(n, 'D').forEach((o, i, V) => { if (Math.abs(o - v) < Math.abs(V[b - 1] - v) - .01) b = i + 1; }); return b; },
  depotBeide(s) { // sind beide Ausgänge angeschlossen?
    if (s.aus !== 2) return false; if (s.bdV !== this.ver) { const B = this.depotTeile(s.id); Object.defineProperty(s, 'bdV', { value: this.ver, configurable: true, enumerable: false }); Object.defineProperty(s, 'bd_', { value: !!B && B.exit.every(n => { const k = this.nodes.get(n); return k.ends[0].length && k.ends[1].length; }), configurable: true, enumerable: false }); } return s.bd_;
  },
  depotUmweg(e) { // Zuschlag für die Durchfahrt: Abstellgleise nur, wenn das Durchfahrgleis nicht geht
    const h = e.halte[0], s = this.stations.get(h.st); return s?.typ === 'D' ? h.nr === this.depotDurch(s) ? 5 : 90 : 0;
  },
  /* ---------- Umbau: mehr Gleise, länger, anderer Bau, zweiter Ausgang ---------- */
  depotTeile(id) { // Gleise, Knoten und Ausfahrten des Depots, null falls daran gebaut wurde
    const s = this.stations.get(id), H = this.halteVon(id), n = H.length; if (!n) return null; const K = this.depotKopf(n, s.len), c = Math.cos(s.a), k = Math.sin(s.a), E = new Set(H.map(h => h.e)), Kn = new Set(), exit = []; for (const h of H) { const e = this.edges.get(h.e); Kn.add(e.a).add(e.b); }
    for (const r of s.aus === 2 ? [1, -1] : [1]) { const finde = p => { const x = s.x + c * p.u * r - k * p.v, y = s.y + k * p.u * r + c * p.v; for (const q of this.nodes.values()) if (Math.hypot(q.x - x, q.y - y) < 1.5 && Math.abs(q.z - s.z) < 1) return q.id; return null; }, gl = H.map(h => { const e = this.edges.get(h.e); return r > 0 ? e.b : e.a; });
      for (const { von, z: Z } of K.S) for (const p of von) { const a = p.i !== undefined ? gl[p.i] : finde(p), b = finde(Z), e = a && b && [...this.edges.values()].find(e => e.a === a && e.b === b || e.a === b && e.b === a); if (!e) return null; E.add(e.id); Kn.add(a).add(b); } exit.push(finde(K.ende)); }
    for (const n of exit) Kn.delete(n); return { E, Kn, exit };
  },
  depotPlan(id, o) { // o: {n, len, dv, aus}. Lage, Prüfung und Preis, ohne etwas zu ändern
    const s = this.stations.get(id), n0 = this.halteVon(id).length, nein = grund => ({ ok: false, grund, L: [], preis: 0 }); if (!s) return nein('Kein Depot'); const n = o.n || n0, len = o.len || s.len, dv = o.dv || s.dv || 'frei', aus = o.aus || s.aus || 1, gleich = n === n0 && len === s.len && aus === (s.aus || 1), Kf = (n, l, d, a) => Kosten.depot(n, l, d, a), preis = Math.max(0, Kf(n, len, dv, aus) - Kf(n0, s.len, s.dv || 'frei', s.aus || 1)); if (n < n0 || len < s.len) return nein('Ein Depot lässt sich nur vergrössern');
    const T = this.depotTeile(id); if (gleich) { const E = this.entwurf(s.x, s.y, s.a, n, len, 'D', s.z, this.vorplatz(s).k, dv, aus); return this.depotPruef(s, T || { E: new Set(this.halteVon(id).map(h => h.e)), Kn: new Set() }, { ok: true, grund: '', nur: 1, id, o: { n, len, dv, aus }, preis, s: E, L: [], neu: [], weg: [] }); } if (!T) return nein('An den Depotgleisen wurde gebaut, deshalb geht nur ein anderer Bau');
    for (const k of T.Kn) { const q = this.nodes.get(k); if ([...q.ends[0], ...q.ends[1]].some(([e]) => !T.E.has(e.id))) return nein('Hinten oder im Weichenkopf hängt ein weiteres Gleis. Reisse es zuerst ab'); } const c = Math.cos(s.a), k = Math.sin(s.a), K0 = this.depotKopf(n0, s.len).ende, K = this.depotKopf(n, len).ende, an = n => { if (!n) return []; const q = this.nodes.get(n); return [...q.ends[0], ...q.ends[1]].filter(([e]) => !T.E.has(e.id)); }, anB = an(T.exit[0]), anA = an(T.exit[1]); if (aus < (s.aus || 1) && anA.length) return nein('Am zweiten Ausgang hängt noch ein Gleis. Reisse es zuerst ab');
    let letzter = null; const D = K.u - K0.u, wahl = anA.length && !anB.length ? [-D] : anA.length && anB.length ? [D, -D] : [D]; for (const w of wahl.length > 1 && D < .5 ? [0] : wahl) { // w > 0: Ausgang B bleibt liegen, sonst Ausgang A
      const u = -w, v = K0.v - K.v, x = s.x + c * u - k * v, y = s.y + k * u + c * v, P = { ok: true, grund: '', id, o: { n, len, dv, aus }, preis, x: r2(x), y: r2(y), neu: [], weg: [], L: [], exit: aus === 2 ? w >= 0 ? [T.exit[0], D < .5 ? T.exit[1] : null] : [null, T.exit[1]] : [T.exit[0]], T }; P.s = this.entwurf(P.x, P.y, s.a, n, len, 'D', s.z, this.vorplatz(s).k, dv, aus);
      const W = (u, v) => [x + c * u - k * v, y + k * u + c * v, s.z]; for (const o of Netz.versatz(n, 'D')) P.L.push([W(-len / 2 - 25, o), W(len / 2 + 25, o)]); for (const r of aus === 2 ? [1, -1] : [1]) for (const { von, z: Z } of this.depotKopf(n, len).S) for (const q of von) P.L.push(Array.from({ length: 13 }, (_, i) => { const f = i / 12, g = f * f * (3 - 2 * f); return W((q.u + (Z.u - q.u) * f) * r, q.v + (Z.v - q.v) * g); }));
      const lose = w >= 0 ? anA : anB, r = w >= 0 ? -1 : 1; if (aus === 2 && D > .5 && lose.length) { const [q0, neuK] = [T.exit[w >= 0 ? 1 : 0], W(K.u * r, K.v)]; if (lose.length > 1) { letzter = { ...P, ok: false, grund: 'Direkt vor dem Ausgang liegt eine Weiche, dort fehlt der Platz' }; continue; }
        const [e, d] = lose[0], nk = { x: neuK[0], y: neuK[1], z: s.z, a: s.a }, fern = d > 0 ? e.b : e.a, zu = 2 * D; let gut = null, grund = 'Das Gleis an diesem Ausgang ist zu kurz, nötig wären rund ' + Math.ceil((2 * D + 30) / 10) * 10 + ' m ohne Weiche'; for (const x of [zu + 90, zu + 160, zu + 260, zu + 400, e.len]) { if (x > e.len - 20 && x !== e.len) continue; const sp = x === e.len ? { n: fern } : { e: e.id, s: d > 0 ? x : e.len - x }; if (x === e.len && e.len < zu + 30) break; if (e.halte.some(h => d > 0 ? h.s0 < x + 5 : h.s1 > e.len - x - 5)) { grund = 'Am Anschlussgleis liegt ein Perron im Weg'; break; } const A = this.anker(sp), h = norm(A.a - s.a), l = this.loese(nk, sp, { g: Math.max(.0275, Math.abs(e.gr) + .004) }); if (!l.ok) { grund = 'Anschluss: ' + l.grund; continue; } gut = { e: e.id, d, x, voll: x === e.len, fern, l: l.e, von: q0 }; break; }
        if (!gut) { letzter = { ...P, ok: false, grund }; continue; } P.anschluss = gut; P.L.push(gut.l.xs.map((X, i) => [X, gut.l.ys[i], gut.l.za + gut.l.gr * gut.l.cum[i]])); P.preis += Kosten.gleis(this, gut.l).bau * .5; }
      this.depotPruef(s, T, P); if (P.ok) return P; letzter = P; }
    return letzter;
  },
  depotPruef(s, T, P) { // Platz, Gelände, Gebäude
    const st = this.stations, ed = this.edges, z = s.z; this.stations = new Map(st); this.stations.delete(s.id); this.edges = new Map(ed); for (const e of T.E) this.edges.delete(e); if (P.anschluss) this.edges.delete(P.anschluss.e); let g = '';
    try { for (const L of P.L) for (let i = 1; i < L.length && !g; i++) { const a = L[i - 1], b = L[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12); for (let j = 0; j <= n && !g; j++) { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n, rand = P.exit?.some(n => n && Math.hypot(this.nodes.get(n).x - x, this.nodes.get(n).y - y) < 45) || P.anschluss && L === P.L[P.L.length - 1]; if (this.imSee(x, y)) g = 'Hier liegt ein See'; else if (Math.abs(this.H(x, y) - z) > 22 && !rand) g = 'Das Gelände ist hier zu steil'; else if (!rand && this.nahe(x, y, 8, z)) g = 'Daneben liegt schon ein Gleis'; else for (const b of this.alleBoxen_ ||= this.alleBoxen()) if (Math.abs(b.z - z) < 9 && this.inBox(b, x, y, 3.4)) { g = `Hier steht ${b.name}`; break; } } }
      if (!g) g = this.boxFrei(this.bauBoxen(P.s, P.o.n, P.s.V)); } finally { this.stations = st; this.edges = ed; delete this.alleBoxen_; }
    if (g) { P.ok = false; P.grund = g; } return P;
  },
  depotUmbauen(P) { // Plan ausführen: gleiche Nummer, gleicher Name, Ausfahrten bleiben wo möglich liegen
    const s = this.stations.get(P.id); if (P.nur) { s.dv = P.o.dv; this.ver++; return { neu: null }; } const T = P.T, alt = this.halteVon(P.id).map(h => h.e), sig = [];
    for (const g of [...this.signals.values()]) if (T.E.has(g.e)) this.signals.delete(g.id); for (const h of [...this.stops.values()]) if (h.st === P.id) this.stops.delete(h.id); for (const e of T.E) this.edges.delete(e); for (const n of T.Kn) this.nodes.delete(n); this.stations.delete(P.id);
    let an = null; if (P.anschluss) { const A = P.anschluss; let e = this.edges.get(A.e); if (!A.voll) { this.rebuild(); an = { n: this.split(A.e, A.d > 0 ? A.x : e.len - A.x).n }; e = [...this.edges.values()].find(e => e.a === A.von && e.b === an.n || e.b === A.von && e.a === an.n); } else an = { n: A.fern }; for (const g of [...this.signals.values()]) if (g.e === e.id) { sig.push({ v: e.b === an.n ? e.len - g.s : g.s, hin: (e.b === an.n ? 1 : -1) * g.dir, kind: g.kind }); this.signals.delete(g.id); } this.edges.delete(e.id); this.nodes.delete(A.von); }
    for (const n of P.T.exit) if (!P.exit.includes(n) && this.nodes.has(n) && ![...this.edges.values()].some(e => e.a === n || e.b === n)) this.nodes.delete(n); const r = this.depotBauen(P.x, P.y, s.a, P.o.n, P.o.len, P.o.dv, s.name, s.z, P.o.aus, P.exit); if (!r) return null;
    if (an) { const k = P.exit[0] ? r.n2 : r.n, id = this.gleis({ n: k }, an, { g: .04 }); if (!id) return null; const e = this.edges.get(id); for (const g of sig) if (g.v < e.len - 10) this.signal(id, e.b === an.n ? e.len - g.v : g.v, (e.b === an.n ? 1 : -1) * g.hin, g.kind); }
    const n = this.stations.get(r.id); this.stations.delete(r.id); for (const h of this.stops.values()) if (h.st === r.id) h.st = P.id; Object.assign(s, { x: n.x, y: n.y, len: n.len, dv: P.o.dv, aus: P.o.aus === 2 ? 2 : undefined }); delete s.aus; if (P.o.aus === 2) s.aus = 2; this.stations.set(P.id, s); this.unterfuehrung(P.id); this.rebuild(); return { neu: r, alt };
  },
  depotName() { const D = this.depots().length; return D ? 'Depot ' + (D + 1) : 'Depot'; },
  depotAn(id) { // ist das Depot mit einem Bahnhof verbunden?
    const Z = [...this.stops.values()].filter(h => this.stations.get(h.st)?.typ !== 'D'); if (!Z.length) return false; const h = this.halteVon(id)[0]; return !!h && !!this.weg([1, -1].map(d => ({ e: h.e, d, s: (h.s0 + h.s1) / 2 })), Z);
  },
};
const Umlauf = {
  /* ---------- Depot im Betrieb umbauen: abgestellte Züge ziehen auf die neuen Gleise um ---------- */
  depotSperre(P) { // Grund, weshalb gerade nicht umgebaut werden kann
    if (P.nur) return ''; const E = new Set(P.T.E); if (P.anschluss) E.add(P.anschluss.e); for (const z of this.zuege) if (z.park !== P.id && (this.netz.stops.get(z.zielH)?.st === P.id && z.leer === 'heim' || this.belegt(z, this.heck(z), Math.max(z.h, z.auth)).iv.some(i => E.has(i.e)))) return `${z.name} fährt gerade durchs Depot, gleich nochmals versuchen`; return '';
  },
  depotUmbau(P) {
    const N = this.netz, da = this.zuege.filter(z => z.park === P.id), nr = new Map(da.map(z => [z, N.stops.get(z.hs)?.nr || 1])), w = P.nur ? 0 : (P.o.n - N.halteVon(P.id).length) >> 1, r = N.depotUmbauen(P); if (!r) return 0; if (P.nur) { for (const z of da) z.pfl = DEPOT[P.o.dv]?.spart || 0; return 1; }
    const s = N.stations.get(P.id), H = N.halteVon(P.id), durch = N.depotDurch(s), frei = new Set(H); da.sort((a, b) => b.T.len - a.T.len); for (const z of da) { const q = [...frei].sort((a, b) => (a.nr === durch) - (b.nr === durch) || Math.abs(a.nr - nr.get(z) - w) - Math.abs(b.nr - nr.get(z) - w))[0]; if (!q) { this.entfernen(z); continue; } frei.delete(q); const e = N.edges.get(q.e), d = (z.path.find(p => p.o <= z.h && p.o + p.len >= z.h - .01) || z.path[0]).d; z.path = [{ e: q.e, d, o: 0, len: e.len }]; z.h = z.auth = Math.min(e.len - 5, Math.max(d > 0 ? this.haltPunkt(z.T, z.path[0], q) : e.len / 2 + z.T.len / 2, z.T.len + 1)); z.v = 0; z.hs = q.id; z.ziel = q; z.zielH = q.id; z.zielC = null; z.pfl = DEPOT[P.o.dv]?.spart || 0; }
    this.dpV = null; return 1;
  },
  /* ---------- Betriebszeit ---------- */
  abfahrt: (L, k) => L.erste * 60 + k * L.takt * 60,
  zeitVon(L) { return L.zeit && ZEITEN[L.zeit] ? L.zeit : typVon(L.typ)?.fracht || !this.dep().length ? 'immer' : 'tag'; },
  offenUm(L, t) { const Z = ZEITEN[this.zeitVon(L)]; if (Z.a === undefined) return true; const h = ((t / 3600 % 24) + 24) % 24; return h >= Z.a - .001 && h < Z.b || h + 24 < Z.b; },
  dep() { if (this.dpV !== this.netz.ver) { this.dpV = this.netz.ver; this.dp = this.netz.depots(); this.vlM = new Map(); } return this.dp; },
  // Fahrzeit vom nächsten Depot zum Startbahnhof, null ohne brauchbaren Weg
  vorlauf(L) {
    const D = this.dep(); if (!D.length || !L.plan) return null; const T = typVon(L.typ), P = L.plan[0], key = [P.st, P.nr || 0, T.id].join(); if (this.vlM.has(key)) return this.vlM.get(key); const N = this.netz, Z = N.halteVon(P.st, P.nr); let b = null;
    for (const s of D) { const q = N.halteVon(s.id).filter(h => N.edges.get(h.e).len > T.len + 6).flatMap(h => [1, -1].map(d => ({ e: h.e, d, s: (h.s0 + h.s1) / 2, h }))), w = q.length && Z.length ? N.weg(q, Z) : null; if (!w) continue; const f = this.fahrzeit(T, w); if (w.steil > T.steig + .6) continue; if (!b || f < b.f) b = { d: s.id, f }; }
    if (b) b.vl = Math.ceil(b.f * 1.15 + (T.umsetzen ? 300 : 210)); this.vlM.set(key, b); return b;
  },
  /* ---------- Welcher Zug fährt welche Abfahrt? ---------- */
  taugt(z, L) { return z.L === L.id && z.T === typVon(L.typ) && !z.park && z.leer !== 'heim'; },
  dispo(L) {
    const V = this.vorlauf(L), vl = Math.max(60, V?.vl || 0); if (L.bk === undefined || L.bk === null || L.bk < L.k) L.bk = L.k;
    for (let i = 0; i < 40; i++) {
      const k = L.bk, ab = this.abfahrt(L, k); if (this.t < ab - vl) return; L.bk++; if (!this.offenUm(L, ab)) continue; const start = L.plan[0].st, dreh = typVon(L.typ).umsetzen ? 240 : 180; let b = null;
      for (const z of this.zuege) { if (!this.taugt(z, L) || z.fuer !== undefined && z.fuer !== null) continue; const e = z.plan[z.plan.length - 1]; if (e.st !== start) continue; const fertig = z.wartet ? z.ist : e.an + (z.spaet || 0); if (!z.wartet && !V || fertig + (z.wartet && z.neuB ? 0 : dreh) > ab) continue; if (!b || fertig < b.f) b = { z, f: fertig }; }
      if (b) b.z.fuer = k; else if (V && this.t < ab + 600) this.ausDepot(L, k, V);
    }
  },
  ausDepot(L, k, V) { // Zug aus dem Depot schicken, notfalls einen neuen dort bereitstellen
    const N = this.netz, T = typVon(L.typ), P = L.plan[0], ab = this.abfahrt(L, k); let z = this.zuege.find(z => z.park && z.T === T && z.L === L.id) || this.zuege.find(z => z.park && z.T === T); const frei = () => N.halteVon(V.d).find(h => this.platzFrei(h, T));
    if (z) { const w = this.wegAus(z, N.halteVon(P.st, P.nr)); if (!w) z = null; }
    if (!z) { let h = frei(); if (!h) { const lebt = new Set(this.linien.filter(L => L.aktiv && L.plan).map(L => typVon(L.typ))), u = this.zuege.find(u => u.park === V.d && !lebt.has(u.T)); if (u) { this.entfernen(u); h = frei(); } } if (!h) { if (!this.dpW) { this.dpW = 1; this.melde('Das Depot ist zu klein, einige Züge finden keinen Platz', 'warn'); } return false; } z = this.stellen(L, h, V.d); }
    Object.assign(z, { L: L.id, farbe: L.farbe, name: `${L.name} ${100 + (k % 900 + 900) % 900}`, fuer: k, leer: 'hin', park: 0, wartet: false, plan: [{ st: V.d, an: this.t, ab: this.t }, { st: P.st, nr: P.nr, an: this.t + V.f * 1.1, ab }] }); const von = this.netz.stops.get(z.hs)?.st; if (von) z.plan[0].st = von; this.los(z); return true;
  },
  stellen(L, h, d) { // neuer Zug auf einem Depotgleis
    const N = this.netz, T = typVon(L.typ), e = N.edges.get(h.e), p = { e: h.e, d: 1, o: 0, len: e.len }, z = { T, path: [p], h: 0, auth: 0, v: 0 }; z.h = z.auth = Math.min(e.len - 5, Math.max(this.haltPunkt(T, p, h), T.len + 1)); Object.assign(z, this.leerZug(L), { ziel: h, hs: h.id, park: d, wartet: true, plan: [{ st: h.st, nr: h.nr, an: this.t, ab: this.t }], neuB: 1 }); this.zuege.push(z); return z;
  },
  leerZug(L) { return { id: this.zid++, L: L.id, farbe: L.farbe, name: L.name, idx: 0, steht: true, ist: this.t, zielC: null, gesehen: new Set(), grund: '', blk: 0, warte: 0, req: 0, flip: false, wendet: false, spaet: 0, last: 0, neuP: 0, km: 0, auf: 0, fuer: null, leer: 0 }; },
  platzFrei(h, T) { const e = this.netz.edges.get(h.e), D = this.netz.stations.get(h.st); if (D?.aus === 2 && h.nr === this.netz.depotDurch(D) && this.netz.depotBeide(D)) return false; return e && e.len > T.len + 6 && !this.zuege.some(u => u.leer === 'heim' && u.zielH === h.id || this.belegt(u, this.heck(u), Math.max(u.h, u.auth)).iv.some(i => i.e === h.e)); },
  quellen(z) { const f = z.path.find(p => p.o <= z.h && p.o + p.len >= z.h - .01) || z.path[z.path.length - 1], t = this.heck(z), r = z.path.find(p => p.o + p.len > t + .01) || z.path[0]; return [[{ e: f.e, d: f.d, s: this.sOf(f, z.h) }], [{ e: r.e, d: -r.d, s: this.sOf(r, Math.max(t, r.o)) }]]; },
  wegAus(z, Z) { if (!Z.length) return null; const [a, b] = this.quellen(z).map(q => this.netz.weg(q, Z, this.strafe(z))); return a && (!b || a.kosten <= b.kosten + 1) ? { w: a, d: 1 } : b ? { w: b, d: -1 } : null; },
  los(z) { // Fahrt antreten, falls nötig in Gegenrichtung
    z.idx = 0; z.steht = true; z.los = false; z.req = 0; z.warte = 0; z.blk = 0; z.grund = ''; z.wartet = false; z.neuB = 0; z.wendet = false; const H = z.plan[1], w = this.wegAus(z, this.netz.halteVon(H.st, H.nr)); if (w?.d < 0) this.wenden(z); return !!w;
  },
  weiter(z, L) { // wartender Zug übernimmt die nächste fahrplanmässige Fahrt
    const ab = this.abfahrt(L, L.k); Object.assign(z, { L: L.id, farbe: L.farbe, name: `${L.name} ${100 + (L.k % 900 + 900) % 900}`, plan: L.plan.map(p => ({ ...p, an: p.an + ab, ab: p.ab + ab })), leer: 0, fuer: null, last: 0, neuP: 0, km: 0, auf: 0, hh: null, spaet: 0, gr: [] }); this.los(z); z.ist = Math.min(z.ist, this.t); this.notiz(z, 0, null);
  },
  abstellen(z) { // leer ins Depot, true wenn ein Platz frei ist
    const N = this.netz; let b = null; for (const s of this.dep()) for (const h of N.halteVon(s.id)) { if (!this.platzFrei(h, z.T)) continue; const w = this.wegAus(z, [h]); if (w && (!b || w.w.kosten < b.k)) b = { k: w.w.kosten, h, s }; if (w) break; }
    if (!b) return false; const st = N.stops.get(z.hs)?.st ?? z.plan[z.idx].st; Object.assign(z, { leer: 'heim', fuer: null, zielH: b.h.id, last: 0, spaet: 0, plan: [{ st, an: z.ist, ab: this.t }, { st: b.s.id, nr: b.h.nr, an: this.t + b.k * 1.3 + 60, ab: this.t + b.k * 1.3 + 60 }] }); this.los(z); return true;
  },
  ruhen(z, dt) { // Zug steht am Ende seiner Fahrt
    if (z.park) return; if (!z.wartet) { if (this.t < z.ist + 45) return; z.wartet = true; z.last = 0; z.warte = 0; z.rq = 0; if (z.leer === 'heim') { const h = this.netz.stops.get(z.hs), s = this.netz.stations.get(h?.st); if (s?.typ === 'D') { z.park = s.id; z.pfl = DEPOT[s.dv]?.spart || 0; } } z.leer = 0; if (z.park) return; }
    if ((z.rq = (z.rq || 0) - dt) > 0) return; z.rq = 3; const L = this.linien.find(l => l.id === z.L && l.aktiv && l.plan), D = this.dep().length > 0, blockt = z.druck > this.t - 20 || this.zuege.some(u => u !== z && u.blk === z.id && u.warte > 12); let ab = null;
    if (z.fuer !== null && z.fuer !== undefined) { if (!L || !this.taugt(z, L) || L.k > z.fuer) z.fuer = null; else { ab = this.abfahrt(L, z.fuer); if (!blockt || ab - this.t < 240) return; } }
    let frei = blockt || !L || !this.taugt(z, L) || z.plan[z.plan.length - 1].st !== L.plan[0].st; if (!frei && D && ab === null) { let k = Math.max(L.k, L.bk ?? L.k), n = 0; while (n++ < 300 && !this.offenUm(L, this.abfahrt(L, k))) k++; frei = this.abfahrt(L, k) - this.t > Math.max(2400, L.takt * 60) || this.zuege.some(u => u !== z && u.L === z.L && u.wartet && !u.park && u.ist < z.ist && (u.fuer === null || u.fuer === undefined)); }
    if (!frei) return; if (D && !(z.abT > this.t)) { z.abT = this.t + 20; const k = z.fuer; if (this.abstellen(z)) { if (k !== null && k !== undefined && L) { const V = this.vorlauf(L); if (V) this.ausDepot(L, k, V); } return; } }
    if (blockt || !D && !L) this.entfernen(z); // ohne Platz im Depot verschwindet er wie früher, aber nur wenn er stört
  },
  /* ---------- Spielstand: Züge bleiben, wo sie sind ---------- */
  zuegeJSON() { return { z: this.zuege.map(z => { const { T, ziel, gesehen, path, plan, v, ...r } = z; return { ...r, v: r2(v), T: T.id, ziel: ziel?.id || 0, gesehen: [...gesehen], path: path.map(p => [p.e, p.d, r2(p.o)]), plan: plan.map(({ weg, ...p }) => p) }; }), k: this.linien.map(L => [L.id, L.k, L.bk ?? null]), zid: this.zid }; },
  zuegeLaden(j) {
    const N = this.netz; for (const o of j.z) { const T = typVon(o.T); if (!T || o.path.some(p => !N.edges.has(p[0]))) continue; const z = { ...o, T, gesehen: new Set(o.gesehen), ziel: N.stops.get(o.ziel) || null, path: o.path.map(([e, d, off]) => ({ e, d, o: off, len: N.edges.get(e).len })) }; this.zuege.push(z); }
    this.zid = Math.max(this.zid, j.zid || 1); for (const [id, k, bk] of j.k) { const L = this.linien.find(L => L.id === id); if (L && L.plan) { L.k = k; L.bk = bk; } } for (const z of this.zuege) this.zielSetzen(z);
  },
  /* ---------- Uhr verstellen (Sandbox) ---------- */
  zeitSprung(t) {
    const d = t - this.t; if (Math.abs(d) < 1) return; this.t = t; for (const z of this.zuege) { for (const p of z.plan) { p.an += d; p.ab += d; } z.ist += d; z.fuer = null; z.abT = 0; z.druck = 0; }
    for (const l of this.log) { l.pan += d; l.pab += d; if (l.an !== null) l.an += d; if (l.ab !== null) l.ab += d; } for (const w of this.wart.values()) w.t += d; for (const m of this.meld) m.t += d; for (const L of this.linien) { L.vers = 0; if (L.plan) this.taktReset(L); else L.k = null; } this.kt = 0; this.kv = undefined; if (this.markt) this.markt.zeit += d;
  },
};
if (typeof module !== 'undefined') module.exports = { DEPOT, ZEITEN, DepotNetz, Umlauf };
