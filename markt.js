/* Nachfrage im Storymodus: Reisende zwischen Orten, Güter zwischen Betrieben, Wachstum der Orte.
   Ein Ort gehört zu einem Bahnhof, der höchstens EINZUG Meter entfernt liegt. */
'use strict';
const EINZUG = 1100, EINZUG_G = 900, UMSTEIGEN = 4; // Meter, Meter, Minuten
const TARIF = { km: .11, grund: 1.1, betrieb: 1.4, unterhalt: 1.6, fracht: 2.6 }; // Franken je km und je Einstieg, Zuschlag für Personal
const LADEGUT = { c: ['container', 'pakete'], k: ['zement'], h: ['holz', 'pakete'], o: ['kies', 'schotter'], q: ['kies', 'schotter'], u: ['kies', 'schotter'], w: ['holz'], g: ['zement'] };
function ladung(T, ware) { // Tonnen einer Ware, die dieser Zug fasst
  if (!T.fracht) return 0; if (T.folge) return [...T.folge].reduce((s, c) => s + (LADEGUT[c]?.includes(ware) ? WAGEN[c].last : 0), 0); return T.id === 'container' ? (ware === 'container' || ware === 'pakete' || ware === 'holz' ? T.fracht : 0) : T.fracht;
}
const Markt = {
  ortVon(st) { const s = this.netz.stations.get(st); if (s?.typ === 'D') return null; let b = null; for (const o of this.netz.orte || []) { if ((o.art === 'gut') !== (s.typ === 'G')) continue; const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < (s.typ === 'G' ? EINZUG_G : EINZUG) && (!b || d < b.d)) b = { o, d }; } if (!b) return null; b.f = s.typ === 'G' ? 1 : b.d < 350 ? 1 : 1 - .6 * (b.d - 350) / (EINZUG - 350); return b; },
  einwohner(o) { return this.story.ew[o.id] ?? o.ew ?? 0; },
  zugkraft(o) { return this.einwohner(o) * (o.art === 'kur' ? 2.2 : 1) * (this.t < (this.story.fest?.[o.id] || 0) ? 1.7 : 1); },
  ruf() { const S = this.story; return .72 + .38 * (S.ruf ?? .9); }, // S.ruf: Anteil pünktlicher Ankünfte der letzten Zeit
  marktRechnen() {
    const N = this.netz, S = this.story, M = this.markt = { zeit: this.t, buckets: new Map(), paare: new Map(), orte: new Map(), stOrt: new Map(), gut: [] };
    for (const s of N.stations.values()) { const o = this.ortVon(s.id); if (o) M.stOrt.set(s.id, o); }
    const D = new Map(), key = (a, b) => a + '>' + b, P = [...N.stations.values()].filter(s => s.typ === 'P').map(s => s.id);
    for (const L of this.linien) { if (!L.aktiv || !L.plan) continue; const T = typVon(L.typ), n = L.plan.length, h = L.zurueck ? L.halte.length - 1 : n - 1;
      if (T.fracht) { this.marktGut(M, L, T); continue; }
      for (const [a, b] of [[0, h], [h, n - 1]]) for (let i = a; i < b; i++) for (let j = i + 1; j <= b; j++) { const p = L.plan[i].st, q = L.plan[j].st; if (p === q) continue; const k = key(p, q); (D.get(k) || D.set(k, []).get(k)).push({ L, i, j, f: (L.plan[j].an - L.plan[i].ab) / 60 - T.kom * 20, takt: L.takt }); } }
    const C = new Map(); for (const [k, E] of D) { const best = Math.min(...E.map(e => e.f)), G = E.filter(e => e.f < best + 8), fr = G.reduce((s, e) => s + 1 / e.takt, 0), H = 1 / fr, w = Math.min(H / 2, 8) + .15 * Math.max(0, H - 16); let W = 0, r = 0; for (const e of G) { e.w = Math.exp(-(e.f - best) / 5) / e.takt; W += e.w; } for (const e of G) { e.w /= W; r += e.w * e.f; } C.set(k, { c: w + r, G }); }
    const dist = new Map(), via = new Map(); for (const [k, v] of C) dist.set(k, v.c); for (const m of P) for (const a of P) { const x = dist.get(key(a, m)); if (x === undefined || a === m) continue; for (const b of P) { if (b === a || b === m) continue; const y = dist.get(key(m, b)); if (y === undefined) continue; const s = x + y + UMSTEIGEN; if (s < (dist.get(key(a, b)) ?? 1e9)) { dist.set(key(a, b), s); via.set(key(a, b), m); } } }
    const st = new Map(); for (const [id, o] of M.stOrt) if (N.stations.get(id).typ === 'P') (st.get(o.o.id) || st.set(o.o.id, []).get(o.o.id)).push([id, o.f]);
    const O = (N.orte || []).filter(o => o.art !== 'gut'), ruf = this.ruf(), wb = 1 + .06 * (S.bonus?.werbung || 0); for (const o of O) M.orte.set(o.id, { pot: 0, ist: 0 });
    const legen = (a, b, r, tiefe = 0) => { const m = tiefe < 5 && via.get(key(a, b)); if (m) { legen(a, m, r, tiefe + 1); legen(m, b, r, tiefe + 1); return; } const c = C.get(key(a, b)); if (!c) return; for (const e of c.G) { const k = e.L.id + ':' + e.i, B = M.buckets.get(k) || M.buckets.set(k, { L: e.L.id, i: e.i, st: e.L.plan[e.i].st, R: 0, Z: [] }).get(k); B.R += r * e.w; const z = B.Z.find(z => z[0] === e.j); z ? z[1] += r * e.w : B.Z.push([e.j, r * e.w]); } };
    for (const p of O) for (const q of O) { if (p === q) continue; const A = this.zugkraft(p), B = this.zugkraft(q), d = Math.hypot(p.x - q.x, p.y - q.y) / 1000, V = .17 * A * B / (A + B) / (1 + (d / 4 / LANDKARTE.m) ** 1.5); M.orte.get(p.id).pot += V; let b = null;
      for (const [a, fa] of st.get(p.id) || []) for (const [z, fz] of st.get(q.id) || []) { const c = dist.get(key(a, z)); if (c === undefined) continue; const g = c + 4 + (1 - fa) * 12 + (1 - fz) * 12; if (!b || g < b.g) b = { a, z, g }; }
      if (!b) continue; const zf = i => N.zufahrt?.get(i)?.f ?? 1, kom = (N.komfort(b.a) * zf(b.a) + N.komfort(b.z) * zf(b.z)) / 2, auto = 7 + d / .8, an = 1 / (1 + Math.exp((b.g - auto - 2) / 6)), R = V * Math.min(.9, an * kom * ruf * wb); M.orte.get(p.id).ist += R; M.paare.set(p.id + '>' + q.id, { r: R, V, min: b.g - 4, an }); legen(b.a, b.z, R / 60); }
    for (const k of this.wart.keys()) if (typeof k !== 'string' || !M.buckets.has(k) && !k.startsWith('g:')) this.wart.delete(k);
  },
  marktGut(M, L, T) { // was dieser Güterzug wohin bringen kann
    const n = L.plan.length; for (let i = 0; i < n - 1; i++) { const A = M.stOrt.get(L.plan[i].st)?.o; if (!A?.gibt) continue; for (const w in A.gibt) { if (!ladung(T, w)) continue; for (let j = i + 1; j < n; j++) { const B = M.stOrt.get(L.plan[j].st)?.o; if (B === A) break; if (B?.nimmt?.includes(w)) { M.gut.push({ L: L.id, i, j, w, a: A.id, b: B.id }); break; } } } }
  },
  lager(o, w) { const S = this.story, k = o + ':' + w, O = this.netz.orte.find(x => x.id === o), r = O.gibt[w] * (1 + .12 * (S.bonus?.fracht || 0)) * (S.reg.includes(O.reg) ? 1 : 0) * this.gutZufahrt(o), L = S.lager[k] ||= { w: r, t: this.t }; L.w = Math.min(r * 3, L.w + r * (this.t - L.t) / 3600); L.t = this.t; return L; },
  gutZufahrt(o) { const Z = this.netz.zufahrt; if (!Z) return 1; let f = 0; for (const [id, q] of this.markt?.stOrt || []) if (q.o.id === o) f = Math.max(f, Z.get(id)?.f ?? 1); return f || 1; },
  bucket(k) { const B = this.markt.buckets.get(k); if (!B) return null; const L = this.linien.find(l => l.id === B.L), R = B.R * (this.nf ?? 1), w = this.wart.get(k) || { w: R * Math.min(8, L?.takt || 8), t: this.t }; w.w = Math.min(R * Math.max(22, (L?.takt || 0) + 4), w.w + R * (this.t - w.t) / 60); w.t = this.t; this.wart.set(k, w); return w; },
  storyWartend(st, fracht) { if (!this.markt) this.marktRechnen(); let s = 0; if (fracht) { const o = this.markt.stOrt.get(st)?.o; for (const w in o?.gibt || {}) s += this.lager(o.id, w).w; return s; } for (const [k, B] of this.markt.buckets) if (B.st === st) s += this.bucket(k).w; return s; },
  storyEin(z, i) {
    if (!this.markt) this.marktRechnen(); const M = this.markt, N = this.netz, T = z.T, A = N.stations.get(z.plan[i].st); z.gr ||= []; z.km = 0; z.auf = 0; z.hh = null; z.neuP = 0;
    const weg = j => { const B = N.stations.get(z.plan[j].st); return B && A ? Math.hypot(A.x - B.x, A.y - B.y) / 1000 * 1.15 / LANDKARTE.m : 0; };
    if (T.fracht) { for (const q of M.gut) { if (q.L !== z.L || q.i !== i) continue; const l = this.lager(q.a, q.w), hat = z.gr.filter(x => x.w === q.w).reduce((s, x) => s + x.n, 0), n = Math.max(0, Math.min(l.w, ladung(T, q.w) - hat, T.fracht - z.last)); if (n < 1) continue; l.w -= n; z.gr.push({ j: q.j, n, w: q.w, a: q.a, b: q.b, r: n * weg(q.j) * PREIS.fracht * TARIF.fracht }); z.last += n; z.neuP += n; } return; }
    const k = z.L + ':' + i, B = M.buckets.get(k); if (!B) return; const w = this.bucket(k), h = N.stops.get(z.hs), kurz = !h ? 1 : Math.min(1, (h.s1 - h.s0 + 10) / T.len), n = Math.max(0, Math.min(w.w, ZUGKOSTEN[T.id][0] * (kurz < 1 ? kurz : 1) - z.last)); w.w -= n; if (n < .5) return;
    for (const [j, r] of B.Z) { const m = n * r / B.R; z.gr.push({ j, n: m, r: m * (weg(j) * TARIF.km + TARIF.grund) }); } z.last += n; z.neuP = n; const o = M.stOrt.get(A.id)?.o; if (o) this.story.z[o.id] = (this.story.z[o.id] || 0) + n; this.story.pax += n;
  },
  storyAb(z) { // Ankunft: aussteigen, abrechnen
    const i = z.idx, S = this.story, N = this.netz, T = z.T, L = z.L, f = !!T.fracht; let ein = 0, n = 0; z.gr = (z.gr || []).filter(q => { if (q.j !== i) return true; ein += q.r; n += q.n; if (q.w) { const k = q.a + '>' + q.b + ':' + q.w; S.f[k] = (S.f[k] || 0) + q.n; S.t += q.n; } return false; }); z.last = Math.max(0, z.last - n); z.weg = n;
    if (!f) { const o = this.markt?.stOrt.get(z.plan[i].st)?.o; if (o) S.z[o.id] = (S.z[o.id] || 0) + n; } if (n < .5 && !z.gr.length) z.last = 0;
    ein *= JAHR; if (ein) { this.buche(f ? 'fracht' : 'fahr', ein, L); if (z.spaet >= 180) this.buche('malus', -ein * .25, L); } S.ruf = (S.ruf ?? .9) * .97 + (z.spaet < 180 ? .03 : 0);
    const w = 1 - .07 * (S.bonus?.werk || 0); this.buche('betrieb', -ZUGKOSTEN[T.id][1] * (z.km || 0) / LANDKARTE.m * JAHR * w * TARIF.betrieb, L); if (z.auf > 1 && !this.strom) this.buche('strom', -T.t * 9.81 * z.auf / 3600 * 1.15 * PREIS.strom * JAHR, L); S.xp += n / (f ? 400 : 250);
  },
};
if (typeof module !== 'undefined') module.exports = { Markt, ladung, EINZUG, EINZUG_G, LADEGUT, TARIF };
