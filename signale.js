/* Signalplanung: Vorschläge nach Zweck, Blocksignale nach Fahrplan, Prüfung bestehender Signale. Reine Logik, läuft auch in Node. */
'use strict';
const SigNetz = {
  signalPos(e, s, dir) { const q = Netz.at(e, s), a = dir > 0 ? q.a : q.a + Math.PI; return { x: q.x + Math.sin(a) * 3.7, y: q.y - Math.cos(a) * 3.7, z: q.z, a }; },
  // Steht am selben Fleck schon ein Signal? M: zusätzliche geplante Signale
  signalEng(e, s, dir, M = [], ohne = 0, weit = 28) {
    const p = this.signalPos(e, s, dir), c = Math.cos(p.a), k = Math.sin(p.a);
    for (const g of [...this.signals.values(), ...M]) { if (g.id && g.id === ohne) continue; const f = this.edges.get(g.e); if (!f) continue; const q = this.signalPos(f, g.s, g.dir), dx = q.x - p.x, dy = q.y - p.y; if (Math.abs(q.z - p.z) < 5 && Math.abs(dx * c + dy * k) < weit && Math.abs(dy * c - dx * k) < 4) return g; } return null;
  },
  // Abstand von der Weiche, ab dem sich zwei Züge auf zusammenlaufenden Gleisen nicht mehr streifen
  grenze(A, e, r) {
    let f = 20; for (const [b, t] of A) if (b !== e) { let u = 10; const m = Math.min(e.len, b.len); for (; u < m; u += 4) { const p = Netz.at(e, r > 0 ? u : e.len - u), q = Netz.at(b, t > 0 ? u : b.len - u); if (Math.hypot(p.x - q.x, p.y - q.y) > 4.4) break; } f = Math.max(f, u); } return f;
  },
  signalRat(nurWeichen) {
    const R = [], dazu = (Z, u, art, kind, max = 60) => { // weicht zurück, bis kein anderes Signal am selben Fleck steht
      const lim = Math.max(u, Z.frei - 2); let o = null; for (const v of [0, 30, 45, 60, -30, 90, 120, -60, 150, -90, 180, -120, 210, 240]) { const w = u + v; if (v && (w > lim || w < 2 || v > max || art !== 'vor' && v < 0)) continue; const q = this.zulaufOrt(Z, w), e = this.edges.get(q.e); if (!this.signalEng(e, q.s, q.dir, R)) { o = q; break; } o ||= q; }
      const q = Netz.at(this.edges.get(o.e), o.s); if (!R.some(r => r.e === o.e && r.dir === o.dir && Math.abs(r.s - o.s) < 28)) R.push({ ...o, art, kind, x: q.x, y: q.y, z: q.z }); };
    const noetig = Z => { if (Z.sig || Z.weiche && Z.frei < 260 || Z.ende && Z.frei < 60) return false; const k = this.doppelspur(Z); if (!k) return true; const e = Z.T[0].e, f = e.falsch; return f ? f !== Z.T[0].d : k > 0; };
    for (const n of this.nodes.values()) for (const s of [0, 1]) { if (n.ends[s].length < 2) continue;
      for (const [e, r] of n.ends[1 - s]) { const Z = this.zulauf(e, -r); if (noetig(Z)) { const nah = Z.perron && Z.frei < 400; dazu(Z, nah ? Math.max(2, Math.min(20, Z.frei * .4)) : Z.frei < 150 ? Z.frei * .4 : 60, nah ? 'aus' : 'ein', 'K'); } } // vor der Weichenspitze
      for (const [e, r] of n.ends[s]) { const Z = this.zulauf(e, -r); if (!noetig(Z)) continue; const f = this.grenze(n.ends[s], e, r), kurz = Z.frei < (Z.perron ? 400 : 1200); dazu(Z, Math.max(2, Math.min(kurz ? f + 3 : Math.max(60, f + 3), Z.frei - 2)), kurz ? 'aus' : 'ein', 'K'); } }
    if (!nurWeichen) for (const g of this.signals.values()) { if (g.kind === 'V') continue; const e = this.edges.get(g.e), Z = this.zulauf(e, g.dir, g.dir > 0 ? e.len - g.s : g.s, 'VKH');
      if (Z.sig) { if (Z.sig.kind !== 'H' || Z.frei < 500) continue; if (Z.frei < 1400) { const q = Z.sig, p = Netz.at(this.edges.get(q.e), q.s); if (!R.some(r => r.id === q.id)) R.push({ e: q.e, s: q.s, dir: q.dir, id: q.id, art: 'mast', kind: 'K', x: p.x, y: p.y, z: p.z }); continue; } } else if (Z.frei < 520) continue;
      dazu(Z, Math.min(1000, Z.frei - 40), 'vor', 'V', 240); }
    return R;
  },
  // Vorschlag ausführen: neues Signal, oder Vorsignal an einen bestehenden Mast
  signalSetze(r) { if (!r.id) return this.signal(r.e, r.s, r.dir, r.kind); const g = this.signals.get(r.id); if (g) { g.kind = r.kind; this.rebuild(); } return r.id; },
  signalStelle(id, o) { const g = this.signals.get(id); if (!g) return null; Object.assign(g, { e: o.e, s: r2(o.s), dir: o.dir, kind: o.kind }); this.rebuild(); return id; },
  /* ---------- Einrasten: sinnvolle Stellen in der Nähe ---------- */
  signalRast(e, s, dir, kind, tol = 45, ohne = 0) {
    const C = [], N = this.nodes, vorn = dir > 0 ? e.len - s : s, n = N.get(dir > 0 ? e.b : e.a), k = dir > 0 ? e.sb : e.sa, ort = u => dir > 0 ? e.len - u : u;
    if (n.ends[k].length > 1) C.push([ort(this.grenze(n.ends[k], e, dir > 0 ? -1 : 1) + 3), 'vor der Weiche, frei vom Nachbargleis']); if (n.ends[1 - k].length > 1) C.push([ort(60), '60 m vor der Weiche']);
    for (const h of e.halte) C.push([dir > 0 ? h.s1 + 8 : h.s0 - 8, 'am Ende des Perrons']);
    if (kind === 'V') { let o = 0, c = e, d = dir, a = s; for (let i = 0; i < 30 && o < 2500; i++) { const g = c.sig.filter(g => g.kind !== 'V' && g.dir === d && g.id !== ohne && (d > 0 ? g.s > a : g.s < a)).sort((x, y) => (x.s - y.s) * d)[0]; if (g) { C.push([s + dir * (o + Math.abs(g.s - a) - 1000), '1 km vor dem Hauptsignal']); break; } o += d > 0 ? c.len - a : a; const x = this.weiter(c, d); if (x.length !== 1) break; [c, d] = x[0]; a = d > 0 ? 0 : c.len; } }
    let b = null; for (const [q, t] of C) { const w = Math.abs(q - s); if (q > 1 && q < e.len - 1 && w < tol && (!b || w < b.w) && !this.signalEng(e, q, dir, [], ohne)) b = { s: q, w, t }; } return b;
  },
  /* ---------- Prüfung: nur melden, nichts ändern ---------- */
  signalPruef(laenge) { // laenge(e): längster Zug auf diesem Gleis, 0 wenn keiner fährt
    const F = [], S = [...this.signals.values()], rat = this.signalRat(true), f = (g, txt) => { if (!F.some(x => x.id === g.id)) F.push({ id: g.id, txt }); };
    for (const g of S) {
      const e = this.edges.get(g.e); if (!e) continue; const ab = g.dir > 0 ? e.len - g.s : g.s, n = this.nodes.get(g.dir > 0 ? e.b : e.a), k = g.dir > 0 ? e.sb : e.sa, haupt = g.kind !== 'V';
      if (haupt && n.ends[k].length > 1) { const G = this.grenze(n.ends[k], e, g.dir > 0 ? -1 : 1); if (ab < G - 8) f(g, `Steht zu nah an der Weiche. Ein wartender Zug ragt ins Nachbargleis. Verschiebe es um ${Math.ceil((G - ab + 3) / 5) * 5} m zurück.`); }
      const hint = this.weiter(e, -g.dir), pg = Netz.at(e, g.s), nah = this.nahWeiche(e, g.dir, ab), gegen = haupt && !nah && rat.find(r => { if (r.e === g.e) return r.dir === -g.dir && Math.abs(r.s - g.s) < 60; const x = hint.find(x => x[0].id === r.e); return x && r.dir === x[1] && Math.hypot(r.x - pg.x, r.y - pg.y) < 200; });
      if (haupt && !nah && !e.falsch && e.len > 1200 && e.sig.some(o => o.kind !== 'V' && o.dir === -g.dir) && this.doppelspur(this.zulauf(e, g.dir, 0, '')) < 0) f(g, 'Steht gegen die Fahrtrichtung dieses Gleises. Auf Doppelspur wird links gefahren. Drehe es um oder entferne es.');
      if (gegen) f(g, 'Schaut vermutlich in die falsche Richtung. An dieser Stelle braucht es ein Hauptsignal für die Gegenrichtung. Drehe es um.');
      if (haupt) { const Z = this.zulauf(e, g.dir, ab), T = laenge?.(e) || 0, u = Z.frei;
        if (Z.sig && u < 120) f(g, `Nur ${Math.round(u)} m nach dem letzten Hauptsignal. Eines von beiden ist überflüssig.`);
        else if (Z.weiche && !(n.ends[k].length > 1 || n.ends[1 - k].length > 1) && u < Math.max(60, T) && u < 900 && !this.nahWeiche(e, g.dir, ab)) f(g, `Steht nur ${Math.round(u)} m nach einer Weiche. Ein Zug, der hier hält, blockiert sie. Verschiebe es weiter weg oder entferne es.`);
        else if (Z.weiche && T > u + 5 && u > 60 && (n.ends[k].length > 1)) f(g, `Bis zur Weiche dahinter sind es nur ${Math.round(u)} m, hier fährt aber ein Zug mit ${Math.round(T)} m. Wartet er hier, blockiert er die Weiche. Verlängere das Gleis oder nimm einen kürzeren Zug.`);
        const h = e.halte.find(h => g.s > h.s0 + 2 && g.s < h.s1 - 2); if (h) { const l = Math.round((g.dir > 0 ? g.s - h.s0 : h.s1 - g.s) - 8); if (l < (T || (h.s1 - h.s0) * .8)) f(g, `Steht mitten am Perron, davor bleiben nur ${Math.max(0, l)} m für den Zug. Verschiebe es ans Ende des Perrons.`); } }
      else { const w = this.naechstes(e, g.s, g.dir); if (w.ende) f(g, 'Kündigt kein Hauptsignal an, bis zum Gleisende folgt keines. Entferne es oder setze ein Hauptsignal.'); else if (w.g && w.u < 400) { const m = this.edges.get(w.g.e), Z = this.zulauf(m, w.g.dir, w.g.dir > 0 ? m.len - w.g.s : w.g.s); if (Z.frei > 700) f(g, `Nur ${Math.round(w.u)} m vor dem Hauptsignal, schnelle Züge brauchen rund 1 km zum Bremsen. Verschiebe es zurück.`); } }
      if (g.hold) f(g, 'Von Hand auf Halt gesperrt. Hier fährt kein Zug vorbei.');
      const x = this.signalEng(e, g.s, g.dir, [], g.id, 9); if (x && x.id > g.id) f(x, 'Steht am selben Fleck wie ein anderes Signal. Verschiebe eines um 30 m.');
    } return F;
  },
  nahWeiche(e, d, ab) { const n = this.nodes.get(d > 0 ? e.b : e.a); return ab < 200 && (n.ends[0].length > 1 || n.ends[1].length > 1); },
  naechstes(e, s, d) { let o = 0, a = s; for (let i = 0; i < 60; i++) { const g = e.sig.filter(g => g.kind !== 'V' && g.dir === d && (d > 0 ? g.s > a : g.s < a)).sort((x, y) => (x.s - y.s) * d)[0]; if (g) return { g, u: o + Math.abs(g.s - a) }; o += d > 0 ? e.len - a : a; const x = this.weiter(e, d); if (!x.length) return { ende: true }; if (x.length > 1) return {}; [e, d] = x[0]; a = d > 0 ? 0 : e.len; } return {}; },
};
const minT = s => (Math.round(s / 6) / 10).toLocaleString('de-CH') + ' min';
const SigBetrieb = {
  signalLaenge() { const M = new Map(); for (const L of this.linien) if (L.aktiv && L.plan) { const l = typVon(L.typ).len; for (const p of L.plan) for (const id of p.weg || []) M.set(id, Math.max(M.get(id) || 0, l)); } return e => M.get(e.id) || 0; },
  signalFehler() { return this.netz.signalPruef(this.signalLaenge()); },
  // Fahrten einer Linie als gerichtete Läufe mit Zeiten; ein neuer Lauf beginnt nach jedem Wenden
  laeufe(L) {
    const N = this.netz, R = []; let r = null, d = 0, letzt = null; const P = L.plan;
    for (let i = 1; i < P.length; i++) { const W = (P[i].weg || []).map(id => N.edges.get(id)); if (!W.length || W.some(e => !e)) { r = letzt = null; continue; }
      let I = []; const an = (e, f) => [1, -1].map(q => [q, N.weiter(e, q).find(x => x[0] === f)]).find(x => x[1]);
      const src = letzt && an(letzt, W[0]) ? letzt : N.halteVon(P[i - 1].st).map(h => N.edges.get(h.e)).find(e => an(e, W[0])); if (!src) { r = letzt = null; continue; } d = an(src, W[0])[0]; I.push([src, d]); let gut = true; for (const f of W) { const x = N.weiter(I[I.length - 1][0], I[I.length - 1][1]).find(x => x[0] === f); if (!x) { gut = false; break; } I.push(x); } if (!gut) { r = letzt = null; continue; }
      const mitte = (e, q, st) => { const h = e.halte.find(h => h.st === st); if (!h) return e.len / 2; const m = (h.s0 + h.s1) / 2; return q > 0 ? m : e.len - m; }, t0 = P[i - 1].ab, t1 = P[i].an;
      const weiterF = r && r.T.at(-1)[0].e === src && r.T.at(-1)[0].d === d; if (!weiterF) { r = { L, T: [[{ e: src, d, o: 0 }]].map(x => [x[0]]), K: [] }; R.push(r); } const T = r.T, vor = T.at(-1)[0], c0 = vor.o + mitte(src, d, P[i - 1].st); if (!r.K.length) r.K.push([c0, t0]); else r.K.push([c0 + .1, t0]);
      let o = vor.o + src.len; for (const [e, q] of I.slice(1)) { T.push([{ e, d: q, o }]); o += e.len; } const z = T.at(-1)[0]; r.K.push([z.o + mitte(z.e, z.d, P[i].st), t1]); letzt = z.e; }
    for (const r of R) { r.I = r.T.map(x => x[0]); r.t = c => { const K = r.K; if (c <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (c <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return x + (y - x) * (c - a) / (b - a || 1); } return K.at(-1)[1]; }; r.c1 = r.K.at(-1)[0]; } return R;
  },
  blockRat(schon = []) { // Blocksignale, wo sich Züge im Fahrplan dichter folgen, als die Abschnitte erlauben
    const N = this.netz, A = []; for (const L of this.linien) if (L.aktiv && L.plan) A.push(...this.laeufe(L)); if (!A.length) return []; const offenK = new Set((schon.length ? schon : N.signalRat(true)).filter(r => r.kind !== 'V' && r.art !== 'mast').map(r => r.e)); // erst die Weichen sichern, das kann den Fahrweg noch ändern
    const M = new Map(), PER = 7200; for (const r of A) for (const p of r.I) { const k = p.e.id * p.d, t = r.t(Math.max(r.K[0][0], p.o)); if (!M.has(k)) M.set(k, []); const T = r.L.takt * 60; for (let x = 0; x < PER; x += T) M.get(k).push([((r.L.erste * 60 + t + x) % PER + PER) % PER, r.L]); }
    const F = new Map(); for (const [k, V] of M) { V.sort((a, b) => a[0] - b[0]); let b = null; for (let i = 0; i < V.length; i++) { const n = V[(i + 1) % V.length], g = V.length > 1 ? (n[0] - V[i][0] + PER) % PER : PER; if (g > 45 && (!b || g < b.g)) b = { g, a: V[i][1], b: n[1] }; } if (b) F.set(k, b); }
    const R = [], neu = [...schon]; const sig = p => { const S = [...p.e.sig, ...neu.filter(q => q.e === p.e.id && !q.id)].filter(g => g.kind !== 'V' && g.dir === p.d).map(g => p.o + (p.d > 0 ? g.s : p.e.len - g.s)); return S; };
    for (const r of A) { if (r.I.some(p => offenK.has(p.e.id))) continue; const l = typVon(r.L.typ).len, I = r.I, a0 = r.K[0][0], S = [...new Set([a0, ...I.flatMap(sig).filter(c => c > a0 && c < r.c1), r.c1])].sort((a, b) => a - b);
      const W = []; for (let i = 1; i < I.length; i++) { const p = I[i], n = N.nodes.get(p.d > 0 ? p.e.a : p.e.b); if (n.ends[0].length > 1 || n.ends[1].length > 1) W.push(p.o); } const H = I.flatMap(p => p.e.halte.map(h => p.d > 0 ? [p.o + h.s0, p.o + h.s1] : [p.o + p.e.len - h.s1, p.o + p.e.len - h.s0]));
      const lang = Math.max(...A.map(q => typVon(q.L.typ).len)), frei = c => !W.some(w => c > w - 60 && c < w + lang + 40) && !H.some(h => c > h[0] - 60 && c < h[1] + 6), verkehrt = p => { if (p.e.falsch) return p.e.falsch === p.d; const Z = N.zulauf(p.e, p.d, 0, ''); return N.doppelspur(Z) < 0; }, ort = c => { const p = I.findLast(p => p.o <= c), s = p.d > 0 ? c - p.o : p.e.len - (c - p.o); return { e: p.e.id, s, dir: p.d, p }; };
      for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], E = I.filter(p => p.o < b - 1 && p.o + p.e.len > a + 1), f = E.map(p => F.get(p.e.id * p.d)).filter(Boolean).sort((x, y) => x.g - y.g)[0]; if (!f) continue;
        const occ = (x, y) => r.t(y) - r.t(x) + 45 + l / Math.max(8, (y - x) / Math.max(1, r.t(y) - r.t(x))); if (occ(a, b) < f.g * 1.2) continue; const C = [], setz = c => { const o = ort(c); if (o.s < 3 || o.s > o.p.e.len - 3 || verkehrt(o.p)) return false; if (N.signalEng(o.p.e, o.s, o.dir, neu)) return false; C.push(c); neu.push({ e: o.e, s: o.s, dir: o.dir, kind: 'K' }); const q = Netz.at(o.p.e, o.s); R.push({ e: o.e, s: o.s, dir: o.dir, kind: 'K', art: 'block', x: q.x, y: q.y, z: q.z, grund: `${f.a === f.b ? f.a.name + ' fährt alle ' + Math.round(f.g / 60) + ' min' : f.a.name + ' und ' + f.b.name + ' folgen sich nach ' + minT(f.g)}, dieser Abschnitt ist aber ${minT(occ(a, b))} besetzt` }); return true; };
        for (const h of H) if (h[0] > a && h[1] < b || h[0] < a && h[1] > a - 1) { const x = h[1] + 8; if (x > a + 1 && b - x > 300 && !W.some(w => Math.abs(w - x) < 25)) setz(x); const y = h[0] - 80; if (y - a > 500 && !W.some(w => y > w - 20 && y < w + lang + 40)) setz(y); }
        const G = [a, ...C.sort((x, y) => x - y), b]; for (let j = 1; j < G.length; j++) { const x = G[j - 1], y = G[j], min = Math.max(600, lang + 200), max = Math.floor((y - x) / min); let n = 1; while (n < max && (occ(x, y) - 45) / n + 45 > f.g * .8) n++; for (let q = 1; q < n; q++) { const z = x + (y - x) * q / n; for (const v of [0, 40, -40, 80, -80, 140, -140, 220, -220]) if (z + v > x + 400 && z + v < y - 400 && frei(z + v) && setz(z + v)) break; } } }
    } return R;
  },
  /* ---------- Ganze Anlage planen: ein Bahnhof mit seinen Weichen oder die Strecke bis zu den nächsten Bahnhöfen ---------- */
  signalGebiet(eid, st) {
    const N = this.netz, Q = [], da = new Map(), nimm = (e, w) => { if (!da.has(e.id) || da.get(e.id) > w) { da.set(e.id, w); Q.push([e, w]); } }; if (st) for (const h of N.halteVon(st)) nimm(N.edges.get(h.e), 0); else nimm(N.edges.get(eid), 0);
    while (Q.length) { const [e, w] = Q.shift(); if (st ? w > 700 : e.halte.length && e.id !== eid) continue; for (const d of [1, -1]) for (const [f] of N.weiter(e, d)) if (!(f.halte.length && st && f.halte[0].st !== st)) nimm(f, w + (e.halte.length ? 0 : e.len)); } return new Set(da.keys());
  },
  signalAlle(E) { // führt alle Vorschläge im Gebiet E (leer: überall) aus, bis nichts mehr fehlt
    const N = this.netz, P = []; for (let i = 0; i < 8; i++) { let R = N.signalRat().filter(r => !E || E.has(r.e)); if (!R.length) { for (const L of this.linien) this.planen(L); R = this.blockRat().filter(r => !E || E.has(r.e)); } let n = 0;
      for (const r of R) { if (r.id && P.some(p => p.nr === r.id && p.kind === 'K')) continue; if (!r.id && P.some(p => p.e === r.e && p.dir === r.dir && Math.abs(p.s - r.s) < 28)) continue; const id = N.signalSetze(r); P.push({ ...r, nr: id }); n++; } if (!n) break; } return P;
  },
  signalAnlage(E) { // dasselbe nur als Plan: probiert es aus und nimmt alles wieder zurück
    const N = this.netz, nid = N.nid, S0 = [...N.signals.values()].map(g => [g, g.kind]), L0 = this.linien.map(L => ({ ...L })), P = this.signalAlle(E);
    N.signals.clear(); for (const [g, k] of S0) { g.kind = k; N.signals.set(g.id, g); } N.nid = nid; N.rebuild(); this.linien.forEach((L, i) => Object.assign(L, L0[i])); return P;
  },
};
if (typeof module !== 'undefined') module.exports = { SigNetz, SigBetrieb };
