/* Drehscheibe mit Rundschuppen: Bauplatz, Zufahrtsgleis, Preis und der Ablauf auf der Scheibe. Reine Logik, läuft auch in Node.
   Alles bezieht sich auf die Mitte der Grube: u in Richtung der Zufahrt, der Schuppen liegt gegenüber. */
'use strict';
const DREH = {
  name: 'Drehscheibe', preis: 6e6, tor: 9e5, unterhalt: 3e5, jeTor: 2.5e4, spart: .06, tore: [5, 7, 9, 12],
  r: 13.2, rf: 31, rb: 56, w: .1806, zu: 74, frei: 72, tief: 1.6, // Grube, Torfront, Rückwand, Winkel je Tor, Ende der Zufahrt, Planum, Tiefe des Bodens
  stand: 43, halt: 40, // Mitte der Lok im Schuppen und auf der Zufahrt
  drehV: .11, fahrV: 2.6,
  winkel: (o, i) => o.a + Math.PI + (i - (o.n - 1) / 2) * DREH.w, // Gleis i des Schuppens, -1 ist die Zufahrt
  gleis: (o, i) => i < 0 ? o.a : DREH.winkel(o, i),
  lok: T => /^(k-|re460$|gemischt$|container$)/.test(T.id), // Zug mit Lokomotive
  bau: o => DREH.preis + o.n * DREH.tor, jahr: o => DREH.unterhalt + o.n * DREH.jeTor,
};
const DrehNetz = {
  drehBei(x, y, r = 60) { for (const o of this.dreh.values()) if (Math.hypot(o.x - x, o.y - y) < r) return o; return null; },
  drehPlaetze() { return [...this.dreh.values()].map(o => ({ x: o.x, y: o.y, z: o.z - DREH.tief, r: 45 })); },
  drehLade(L) { // aus einem Spielstand: nur Zahlen, nur bekannte Grössen
    this.dreh = new Map(); for (const o of L || []) { const q = {}; for (const k of ['id', 'x', 'y', 'z', 'a', 'n', 'n0']) q[k] = +o[k] || 0; q.n = Math.max(3, Math.min(12, Math.round(q.n))); if (q.id && [q.x, q.y, q.z, q.a].every(Number.isFinite)) this.dreh.set(q.id, q); }
  },
  drehPlan(x, y, a, n) {
    const o = { x: r2(x), y: r2(y), z: r2(this.H(x, y)), a, n }, R = this.gel.R, c = Math.cos(a), k = Math.sin(a), P = (r, w) => [x + Math.cos(w) * r, y + Math.sin(w) * r]; let grund = '', hoch = 0, tief = 0;
    if (Math.abs(x) > -R.x0 - 350 || Math.abs(y) > -R.y0 - 350) grund = 'Zu nah am Kartenrand'; else if (this.drehBei(x, y, 170)) grund = 'Hier steht schon eine Drehscheibe';
    if (!grund) for (const r of [0, 25, 50, 75, 95]) for (let i = 0; i < 16; i++) { const [X, Y] = P(r, i / 16 * 6.2832); if (this.imSee(X, Y) || this.gel.seeBei?.(X, Y, 1.3)) grund = 'Nicht im See'; const h = this.H(X, Y) - o.z; if (r < 76) { hoch = Math.max(hoch, h); tief = Math.min(tief, h); } }
    if (!grund && (hoch > 13 || tief < -13)) grund = 'Gelände zu steil für eine Drehscheibe';
    if (!grund && this.gleisNah(x, y, 80)) grund = 'Zu nah an einem Gleis';
    if (!grund) for (const b of this.alleBoxen()) { const dx = b.x - x, dy = b.y - y; if (Math.hypot(dx, dy) < 74 + Math.max(b.l, b.b) * .6) { grund = `Hier steht schon ${b.name}`; break; } }
    if (!grund) for (const s of this.stations.values()) if (Math.hypot(s.x - x, s.y - y) < 110) { grund = 'Zu nah am Bahnhof'; break; }
    return { o, grund, ok: !grund, ende: [x + c * DREH.zu, y + k * DREH.zu, o.z + KOFFER], preis: DREH.bau(o) + (DREH.zu - DREH.r) * PREIS.gleis };
  },
  drehBauen(p) { // Grube, Schuppen und ein gerades Zufahrtsgleis, an dessen Ende weitergebaut wird
    if (!p.ok) return null; const o = { id: this.id(), ...p.o, n0: 0 }, c = Math.cos(o.a), k = Math.sin(o.a), z = r2(o.z + KOFFER), W = r => ({ x: o.x + c * r, y: o.y + k * r, a: o.a, z }); this.dreh.set(o.id, o); this.rebuild();
    const e = this.edges.get(this.gleis(W(DREH.r + .3), W(DREH.zu))); if (!e) { this.dreh.delete(o.id); this.rebuild(); return null; } o.n0 = e.a; this.rebuild(); return { id: o.id, n: e.b };
  },
  drehWeg(id) { // Anlage abreissen, die Zufahrt nur, wenn daran nichts hängt
    const o = this.dreh.get(id); if (!o) return 0; this.dreh.delete(id); const n = this.nodes.get(o.n0), e = n && [...n.ends[0], ...n.ends[1]][0]?.[0]; if (e && !e.halte.length) this.loescheGleis(e.id); this.rebuild(); return 1;
  },
  drehAn(o) { // führt die Zufahrt zu einem Bahnhof?
    if (o.anV === this.ver) return o.an_; const n = this.nodes.get(o.n0), da = new Set(); let an = false; const L = n ? [...n.ends[0], ...n.ends[1]].map(([e]) => e) : []; while (L.length && !an) { const e = L.pop(); if (da.has(e.id)) continue; da.add(e.id); if (e.halte.some(h => this.stations.get(h.st)?.typ !== 'D')) an = true; for (const q of [e.a, e.b]) { const k = this.nodes.get(q); for (const [f] of [...k.ends[0], ...k.ends[1]]) if (!da.has(f.id)) L.push(f); } }
    for (const [k, v] of [['anV', this.ver], ['an_', an]]) Object.defineProperty(o, k, { value: v, configurable: true, enumerable: false }); return an;
  },
  drehRabatt() { if (!this.dreh.size) return 0; if (this.drV !== this.ver) { this.drV = this.ver; this.dr = [...this.dreh.values()].some(o => this.drehAn(o)) ? DREH.spart : 0; } return this.dr; },
};
/* ---------- Ablauf: eine Lok nach der andern. Zustand nur im Bild, nichts davon steht im Spielstand ---------- */
class Scheibe {
  constructor(o, loks, zufall = Math.random) { // loks: Arten der Lokomotiven
    this.o = o; this.r = zufall; this.w = o.a; this.v = 0; this.ziel = null; this.auto = true; this.pause = 4; this.L = []; this.plan = null;
    const T = [...Array(o.n).keys()], m = Math.max(2, Math.min(o.n - 2, Math.round(o.n * .6))); while (T.length > m) T.splice(zufall() * T.length | 0, 1); T.forEach((t, i) => this.L.push({ art: loks[i % loks.length], t, r: DREH.stand, k: zufall() < .7 ? 0 : 1 })); // t Gleis, r Abstand von der Mitte, k 1: Front gegen die Scheibe
  }
  get drauf() { return this.L.find(l => l.b); }
  auf(t) { return this.L.find(l => !l.b && l.t === t); }
  soll(t) { const g = DREH.gleis(this.o, t); let b = g; for (let i = -6; i < 7; i++) { const x = g + i * Math.PI; if (Math.abs(x - this.w) < Math.abs(b - this.w)) b = x; } return b; }
  richtung(t) { return Math.cos(this.w - DREH.gleis(this.o, t)) >= 0 ? 1 : -1; } // liegt das Gleis am vorderen oder hinteren Ende der Brücke
  get vorn() { const L = []; for (let t = -1; t < this.o.n; t++) if (Math.abs(Math.sin(this.w - DREH.gleis(this.o, t))) < .004) L.push(t); return L; } // Gleise, vor denen die Brücke steht, an beiden Enden
  get frei() { return this.ziel === null && !this.L.some(l => l.f); }
  drehe(t) { if (!this.frei) return false; this.ziel = this.soll(t); return true; }
  weiter(d) { // Brücke zum nächsten Gleis links oder rechts drehen
    if (!this.frei) return false; let b = null; for (let t = -1; t < this.o.n; t++) for (let i = -4; i < 5; i++) { const x = DREH.gleis(this.o, t) + i * Math.PI, q = (x - this.w) * d; if (q > .01 && (!b || q < b.q)) b = { q, x }; } if (!b) return false; this.ziel = b.x; return true;
  }
  fahre(z) { // Lok von der Brücke auf das Gleis davor, oder vom Gleis auf die Brücke
    const V = this.vorn, l = this.drauf; if (!this.frei || !V.length) return 'Die Brücke steht nicht vor einem Gleis'; const F = l && V.filter(t => !this.auf(t)), t = z ?? (l ? F.find(t => Math.cos(l.h) * this.richtung(t) > 0) ?? F[0] : V.find(t => this.auf(t))) ?? V[0], q = this.auf(t); if (l) { if (q) return 'Dieses Gleis ist besetzt'; const s = this.richtung(t); l.k = Math.cos(l.h) * s > 0 ? 0 : 1; l.t = t; l.r = 0; l.b = false; l.f = 1; return ''; } if (!q) return 'Auf diesem Gleis steht keine Lok'; q.f = -1; q.s = this.richtung(t); return '';
  }
  schritt(dt) {
    if (this.ziel !== null) { const d = this.ziel - this.w, s = Math.sign(d), a = Math.abs(d); this.v = Math.min(DREH.drehV, this.v + dt * .05, Math.sqrt(2 * .05 * a) + .004); if (a <= this.v * dt) { this.w = this.ziel; this.ziel = null; this.v = 0; this.pause = Math.max(this.pause, 1.2); } else this.w += s * this.v * dt; }
    for (const l of this.L) if (l.f) { const e = l.f > 0 ? l.t < 0 ? DREH.halt : DREH.stand : 0, d = Math.abs(e - l.r), v = Math.min(DREH.fahrV, .35 + Math.sqrt(d) * .8, .35 + Math.sqrt(Math.abs((l.f > 0 ? 0 : l.t < 0 ? DREH.halt : DREH.stand) - l.r)) * .9) * dt; if (d <= v) { l.r = e; if (l.f < 0) { l.b = true; l.h = (l.s > 0 ? 0 : Math.PI) + (l.k ? Math.PI : 0); } l.f = 0; this.pause = Math.max(this.pause, 1.6); } else l.r += Math.sign(e - l.r) * v; }
    if (!this.auto || !this.frei) return; if ((this.pause -= dt) > 0) return; const l = this.drauf, V = this.vorn;
    if (l) { if (this.plan === null || this.auf(this.plan)) { const F = []; for (let i = -1; i < this.o.n; i++) if (!this.auf(i) && i !== l.von) F.push(i); if (!F.length) F.push(l.von); this.plan = F.includes(-1) && this.r() < .45 ? -1 : F[this.r() * F.length | 0]; } if (V.includes(this.plan)) { this.fahre(this.plan); this.plan = null; this.pause = 5 + this.r() * 9; } else this.drehe(this.plan); return; }
    if (this.plan === null || !this.auf(this.plan)) { const q = this.auf(-1), A = this.L.filter(x => !x.b); this.plan = q ? -1 : A[this.r() * A.length | 0].t; } if (V.includes(this.plan)) { this.auf(this.plan).von = this.plan; this.fahre(this.plan); this.plan = null; } else this.drehe(this.plan);
  }
  ort(l) { // Lage der Lok: Winkel der Achse, Abstand, Blickrichtung
    if (l.b) return { w: this.w, r: 0, h: this.w + l.h }; const w = DREH.gleis(this.o, l.t); return { w, r: l.r, h: w + (l.k ? Math.PI : 0) };
  }
}
if (typeof module !== 'undefined') module.exports = { DREH, DrehNetz, Scheibe };
