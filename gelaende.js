/* Gelände: deterministische Höhen aus wenigen Parametern, auf einem 50-m-Raster. Stationen erhalten eine Planie. */
'use strict';
const LICHT = 6;          // nötiger Höhenabstand beim Überqueren
const KOFFER = .6;        // Schotterbett über dem Boden
const TUNNEL_AB = 9, BRUECKE_AB = 7;
const RAST = { d: 50, x0: -8000, y0: -6000, nx: 321, ny: 241 };
const rasterVon = p => p?.W ? { d: 50, x0: -p.W, y0: -p.B, nx: p.W / 25 + 1, ny: p.B / 25 + 1 } : RAST; // grosse Karten: W und B sind die halbe Breite und Höhe
const glatt = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const takter = (ms = 7) => { let t = performance.now(); return () => { const n = performance.now(); if (n - t < ms) return false; t = n; return true; }; }; // meldet, wann ein Bauschritt lang genug war
const UMFELD = new WeakMap();
const zk = (i, j) => (i + 8192) * 16384 + j + 8192, zi = k => Math.floor(k / 16384) - 8192, zj = k => k % 16384 - 8192; // Rasterfeld als Zahl: viel schneller zu suchen als ein Text
class Gelaende {
  constructor(p, nurAnfang) {
    this.p = p; this.v = 0; this.R = rasterVon(p); this.fl = []; const k = JSON.stringify(p);
    let c = Gelaende.cache.get(k); if (!c) { c = { b: new Float32Array(this.R.nx * this.R.ny), j: p ? 0 : this.R.ny }; if (p) { while (Gelaende.cache.size > 1) Gelaende.cache.delete(Gelaende.cache.keys().next().value); Gelaende.cache.set(k, c); } }
    this.b = this.g = c.b; this.c = c; if (!nurAnfang) this.reihen(1e9);
  }
  reihen(n) { const { c, R } = this, b = c.b; for (; c.j < R.ny && n-- > 0; c.j++) for (let q = 0, i = c.j * R.nx; q < R.nx; q++) b[i++] = this.basis(R.x0 + q * R.d, R.y0 + c.j * R.d); return c.j < R.ny; } // auch in Häppchen, solange das Menü offen ist
  hash(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(this.p?.s || 1, 144269); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  rausch(x, y) { const i = Math.floor(x), j = Math.floor(y), u = glatt(x - i), v = glatt(y - j), a = this.hash(i, j), b = this.hash(i + 1, j), c = this.hash(i, j + 1), d = this.hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  grat(x, y) { let s = 0, a = .5, w = 1; for (let o = 0; o < 5; o++) { const n = 1 - Math.abs(2 * this.rausch(x, y) - 1); s += n * n * a * w; w = Math.min(1, n * 1.5); x = x * 2.07 + 17; y = y * 2.07 + 5; a *= .5; } return s; }
  fbm(x, y) { return this.rausch(x, y) * .55 + this.rausch(x * 2.1 + 9, y * 2.1) * .3 + this.rausch(x * 4.3, y * 4.3 + 7) * .15; }
  basis(x, y) {
    const p = this.p, G = p?.gr || 3100; if (!p) return 0; const u = y - 160 * Math.sin(x / 2300 + p.s);
    let h = p.stufe ? p.stufe[2] * glatt((x - p.stufe[0]) / (p.stufe[1] - p.stufe[0])) : 0;
    h += (this.fbm(x / 700, y / 700) - .5) * 14 * glatt((Math.abs(y) - 80) / 500);
    for (const [k, v] of [[p.nord, -u], [p.sued, u]]) if (k) { const t = glatt((v - k[0]) / (k[1] - k[0])); if (t) h += t * k[2] * (.18 + 1.15 * this.grat(x / G + 40, y / G + 40)) + t * t * k[2] * .12; }
    const r = glatt((Math.abs(x) - (p.W ? p.W - 700 : 7300)) / 4500); if (r) h += r * 650 * (.25 + this.grat(x / G + 40, y / G + 40)) * glatt((Math.abs(u) - 300) / 2500);
    if (p.taeler) for (const T of p.taeler) { // Seitentäler: Linienzug [x, y, Talbodenhöhe] mit halber Breite b
      let F = UMFELD.get(T); if (!F) UMFELD.set(T, F = Gelaende.umfeld(T)); if (x < F[0] || y < F[1] || x > F[2] || y > F[3]) continue; let d = 1e18, f = 0; for (let i = 1; i < T.P.length; i++) { const [ax, ay, ah] = T.P[i - 1], [bx, by, bh] = T.P[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), X = ax + dx * t - x, Y = ay + dy * t - y, q = X * X + Y * Y; if (q < d) { d = q; f = ah + (bh - ah) * t; } }
      const w = 1 - glatt((Math.sqrt(d) - T.b) / (T.r || T.b * 2.6)); if (w > 0) h += (f + (this.fbm(x / 500 + 3, y / 500) - .5) * (T.n ?? 9) - h) * w;
    }
    const S = p.see; if (S) { const e = Math.hypot((x - S.x) / S.rx, (y - S.y) / S.ry), t = 1 - glatt((e - .84) / .3); h = Math.max(h, -.3); h += (-8 - h) * t; }
    return h;
  }
  static umfeld(T) { const w = T.b + (T.r || T.b * 2.6), X = T.P.map(p => p[0]), Y = T.P.map(p => p[1]); return [Math.min(...X) - w, Math.min(...Y) - w, Math.max(...X) + w, Math.max(...Y) + w]; } // ausserhalb wirkt das Tal nicht
  planie(stationen, seen = [], plaetze = []) { // Stationen einebnen, Stauseen ausheben
    this.v++; this.fl = seen; if (!seen.length && !plaetze.length && !stationen.some(s => s.pl)) { this.g = this.b; return; } const g = this.g = this.b.slice(), R = this.R;
    const um = (x, y, r, f) => { for (let j = Math.max(0, Math.ceil((y - r - R.y0) / R.d)); j < Math.min(R.ny, (y + r - R.y0) / R.d); j++) for (let i = Math.max(0, Math.ceil((x - r - R.x0) / R.d)); i < Math.min(R.nx, (x + r - R.x0) / R.d); i++) f(j * R.nx + i, R.x0 + i * R.d, R.y0 + j * R.d); };
    for (const s of stationen) {
      if (!s.pl) continue; const c = Math.cos(s.a), k = Math.sin(s.a), L = s.len / 2 + (s.typ === 'D' ? 190 : 75);
      um(s.x, s.y, L + 260, (q, X, Y) => { const dx = X - s.x, dy = Y - s.y, u = Math.max(0, Math.abs(dx * c + dy * k) - L), v = Math.max(0, Math.abs(dy * c - dx * k) - 85), w = 1 - glatt(Math.hypot(u, v) / 170); g[q] += (s.z - KOFFER - g[q]) * w; });
    }
    for (const s of seen) um(s.x, s.y, s.rx * 2.35, (q, X, Y) => { const e = Gelaende.ell(s, X, Y); if (e < 1) g[q] = s.z - 3 - 16 * (1 - e * e); else if (e < 1.75 && g[q] > s.z + 1.5) g[q] = s.z + 1.5 + (g[q] - s.z - 1.5) * glatt((e - 1) / .75);
      else if (e < 2.3 && g[q] < s.z + 5) { const c = Math.cos(s.a), k = Math.sin(s.a), u = Math.abs((X - s.x) * c + (Y - s.y) * k) / s.rx / e, v = (Y - s.y) * c - (X - s.x) * k, w = v < 0 ? 1 : glatt((u - .42) / .3); g[q] += (s.z + 5 - g[q]) * w * (1 - glatt((e - 1.3) / 1)); } }); // Schultern neben der Mauer, talwärts bleibt die Lücke
    for (const s of plaetze) um(s.x, s.y, 160 + (s.r || 0), (q, X, Y) => { g[q] += (s.z - g[q]) * (1 - glatt((Math.hypot(X - s.x, Y - s.y) - 72 - (s.r || 0)) / 85)); });
  }
  static ell(s, x, y) { const c = Math.cos(s.a), k = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return Math.hypot((dx * c + dy * k) / s.rx, (dy * c - dx * k) / s.ry); } // 1 am Ufer
  seeBei(x, y, r = 1) { for (const s of this.fl) { const m = Math.max(s.rx, s.ry) * r; if (Math.abs(x - s.x) < m && Math.abs(y - s.y) < m && Gelaende.ell(s, x, y) < r) return s; } return null; }
  hb(x, y) { const R = this.R, i = Math.max(0, Math.min(R.nx - 1, Math.round((x - R.x0) / R.d))), j = Math.max(0, Math.min(R.ny - 1, Math.round((y - R.y0) / R.d))); return this.b[j * R.nx + i]; } // gewachsener Boden, grob
  h(x, y, g = this.g) { // exakt wie die Dreiecke im Geländenetz
    const R = this.R; let u = (x - R.x0) / R.d, v = (y - R.y0) / R.d; u = Math.max(0, Math.min(R.nx - 1.001, u)); v = Math.max(0, Math.min(R.ny - 1.001, v));
    const i = u | 0, j = v | 0, q = j * R.nx + i; u -= i; v -= j; const b = g[q + 1], c = g[q + R.nx];
    if (u + v < 1) { const a = g[q]; return a + u * (b - a) + v * (c - a); } const d = g[q + R.nx + 1]; return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  neigung(x, y) { return Math.hypot(this.h(x + 25, y) - this.h(x - 25, y), this.h(x, y + 25) - this.h(x, y - 25)) / 50; }
  /* ---------- Bäche und Weiher: folgen dem Gefälle des gewachsenen Bodens ---------- */
  gewaesser(orte = []) {
    if (this.gw) return this.gw; const G = this, p = G.p, bach = [], weiher = []; this.gw = { bach, weiher }; if (!p) return this.gw; let sd = ((p.s || 1) * 733 + 91) | 0; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, h0 = (x, y) => G.h(x, y, G.b), see = p.see, nass = (x, y) => see && ((x - see.x) / see.rx) ** 2 + ((y - see.y) / see.ry) ** 2 < 1, W = p.W || 8000, B = p.B || 6000, max = p.W ? 34 : 13;
    for (let v = 0; v < (p.W ? 420 : 160) && bach.length < max; v++) {
      let x = (r() - .5) * (2 * W - 3000), y = (r() < .5 ? -1 : 1) * (900 + r() * (p.W ? B - 2600 : 3000)), h = h0(x, y); if (h < 60 || h > (p.W ? 760 : 420) || bach.some(b => Math.hypot(b[0][0] - x, b[0][1] - y) < 1100)) continue;
      const P = [[x, y]]; let a = null, tief = h, still = 0, ende = '';
      for (let i = 0; i < (p.W ? 700 : 420); i++) { const gx = h0(x + 45, y) - h0(x - 45, y), gy = h0(x, y + 45) - h0(x, y - 45), l = Math.hypot(gx, gy), z = Math.atan2(-gy, -gx); if (a === null) a = z; let d = Math.atan2(Math.sin(z - a), Math.cos(z - a)); a += Math.max(-.5, Math.min(.5, d * Math.min(1, .25 + l / 12))) + Math.sin(i * .55 + v) * .13 + Math.sin(i * .24 + v * 2) * .17 * (1 - Math.min(1, l / 16)); x += Math.cos(a) * 13; y += Math.sin(a) * 13; h = h0(x, y); P.push([x, y]); if (nass(x, y)) { ende = 'see'; break; } if (Math.abs(x) > W - 400 || Math.abs(y) > B - 300) break; if (h < tief - .15) { tief = h; still = 0; } else if (++still > 16) { ende = 'pfuhl'; P.length -= 16; break; } if (bach.some(b => b.some(q => Math.abs(q[0] - x) < 9 && Math.abs(q[1] - y) < 9))) { ende = 'bach'; break; } }
      if (P.length < 45) continue; bach.push(P); if (ende === 'pfuhl' && !orte.some(o => Math.hypot(o.x - x, o.y - y) < 700)) { const [X, Y] = P[P.length - 1], z = h0(X, Y) + 1.1, K = []; for (let i = 0; i < 30; i++) { const w = i / 30 * 6.2832; let q = 5; const m = 27 + 9 * Math.sin(w * 2 + X) + 6 * Math.sin(w * 3 + Y) + 3 * Math.sin(w * 5 + X); while (q < m && h0(X + Math.cos(w) * q, Y + Math.sin(w) * q) < z) q += 2.5; K.push(q); } weiher.push({ x: X, y: Y, z, K: K.map((q, i) => (K[(i + 29) % 30] + q * 2 + K[(i + 1) % 30]) / 4) }); }
    }
    return this.gw;
  }
  bachBreite(P) { // halbe Breite: nach unten hin wächst der Bach zum Fluss, soweit das Tal es zulässt
    const M = this.bB ||= new Map(); if (M.has(P)) return M.get(P); const h = (x, y) => this.h(x, y, this.b), B = new Float32Array(P.length); P.forEach((p, i) => { const v = P[Math.max(0, i - 1)], n = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(n[0] - v[0], n[1] - v[1]) || 1, nx = -(n[1] - v[1]) / l, ny = (n[0] - v[0]) / l, z = h(p[0], p[1]), soll = .9 + Math.min(6.4, i * .017) + Math.sin(i * .23) * Math.min(.9, i * .004); let b = Math.min(soll, .9 + Math.min(1.5, i * .007)); while (b < soll && [-1, 1].every(k => Math.abs(h(p[0] + nx * k * (b + .8), p[1] + ny * k * (b + .8)) - z) < .75)) b += .4; B[i] = b; }); for (let i = 1; i < B.length; i++) B[i] = Math.min(B[i], B[i - 1] + .4); for (let i = B.length - 1; i--;) B[i] = Math.min(B[i], B[i + 1] + .4); M.set(P, B); return B;
  }
  bachNetz(orte) { // Bachstücke nach 40-m-Zellen, für Strassenquerungen
    if (this.bN) return this.bN; const M = this.bN = new Map(); for (const P of this.gewaesser(orte).bach) { const B = this.bachBreite(P); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], g = { a, b, w: Math.max(B[i - 1], B[i]) }; for (const k of new Set([a, b].map(p => Math.floor(p[0] / 40) + ',' + Math.floor(p[1] / 40)))) (M.get(k) || M.set(k, []).get(k)).push(g); } } return M;
  }
  bachNah(x, y, r) { let b = null; this.gewaesser().bach.forEach((P, i) => { for (let j = 1; j < P.length; j++) { const d = Math.hypot(P[j][0] - x, P[j][1] - y); if (d < r && (!b || d < b.d)) b = { d, i, x: P[j][0], y: P[j][1], a: Math.atan2(P[j][1] - P[j - 1][1], P[j][0] - P[j - 1][0]), t: Math.min(1, j / 260) }; } }); return b; }
}
Gelaende.cache = new Map();
if (typeof module !== 'undefined') module.exports = { Gelaende, LICHT, KOFFER, TUNNEL_AB, BRUECKE_AB, RAST, rasterVon, glatt };
