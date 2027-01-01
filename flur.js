/* Flurplan: Parzellen, Feldwege, Hecken, Höfe und Rebberge aus einem Guss. Die Bodentextur malt denselben Plan, den Strassen und Bäume benutzen. Reine Logik ohne Grafik */
'use strict';
if (typeof Gelaende === "undefined" && typeof require !== "undefined") { globalThis.Gelaende = require("./gelaende.js").Gelaende; globalThis.glatt = require("./gelaende.js").glatt; }
const FLUR = { m: 2300, px: 2048 }; // eine Kachel in Metern und in Bildpunkten
const Flur = {
  plan() { // Kachel schräg geteilter Vielecke, immer dieselbe
    if (Flur.p_) return Flur.p_; let sd = 77; const W = FLUR.px, r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, felder = [], wege = [], hecken = [], flaeche = P => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); }; for (let i = 0; i < 5; i++) r();
    const teil = (P, z) => {
      const A = flaeche(P); if (z && A > 5200 && (A > 30000 || r() < .74)) {
        let m = 0, k = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > m) { m = l; k = i; } }); const p = P[k], q = P[(k + 1) % P.length], t = .34 + r() * .32, w = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2 + (r() - .5) * (A > 200000 ? .5 : .16), X = p[0] + (q[0] - p[0]) * t, Y = p[1] + (q[1] - p[1]) * t, nx = -Math.sin(w), ny = Math.cos(w), L = [], R = [], S = [];
        P.forEach((a, i) => { const b = P[(i + 1) % P.length], da = (a[0] - X) * nx + (a[1] - Y) * ny, db = (b[0] - X) * nx + (b[1] - Y) * ny; (da > 0 ? L : R).push(a); if (da > 0 !== db > 0) { const s = da / (da - db), c = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; L.push(c); R.push(c); S.push(c); } });
        if (L.length > 2 && R.length > 2) { const q = r(); if (S.length === 2 && A > 60000 && (A > 260000 || q < .55)) wege.push({ a: S[0], b: S[1], rang: A > 620000 ? 0 : A > 260000 ? 1 : 2 }); teil(L, z - 1); teil(R, z - 1); return; }
      }
      felder.push({ P, A, q: [r(), r(), r(), r()] });
      if (r() < .13) { const i = r() * P.length | 0, a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = [0, 1].map(j => P.reduce((s, p) => s + p[j], 0) / P.length); let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if ((c[0] - a[0]) * nx + (c[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; } const e = Math.min(7 / l, .2), at = t => [a[0] + (b[0] - a[0]) * t + nx * 4.2, a[1] + (b[1] - a[1]) * t + ny * 4.2]; if (l > 50) hecken.push({ a: at(e), b: at(1 - e), q: r() }); } // Hecke am Rand der Parzelle, nie quer darüber
    };
    teil([[0, 0], [W, 0], [W, W], [0, W]], 16); wege.push({ a: [0, 0], b: [W, 0], rang: 0, rand: 1 }, { a: [0, 0], b: [0, W], rang: 0, rand: 1 });
    return Flur.p_ = { felder, wege, hecken };
  },
  nach(x, y) { const a = Math.sin(y / 1130 + 1.1 * Math.sin(x / 1700)) * 70 + Math.sin(y / 236 + 1.7 * Math.sin(x / 610)) * 27, b = Math.sin(x / 1270 + Math.sin(y / 1900)) * 70 + Math.sin(x / 262 + 1.7 * Math.sin(y / 540)) * 27; return [.94 * x - .34 * y + a, .34 * x + .94 * y + b]; }, // Welt zu Plan, gleich wie im Bodenshader
  welt(u, v) { const D = .9992; let x = (.94 * u + .34 * v) / D, y = (.94 * v - .34 * u) / D; for (let i = 0; i < 12; i++) { const [p, q] = Flur.nach(x, y), a = u - p, b = v - q; if (a * a + b * b < 1e-8) break; x += (.94 * a + .34 * b) / D; y += (.94 * b - .34 * a) / D; } return [x, y]; },
  punkt(p, i, j) { return Flur.welt((p[0] / FLUR.px + i) * FLUR.m, (1 - p[1] / FLUR.px + j) * FLUR.m); },
  wegNah(x, y, d) { // verläuft hier ein Strässchen des Plans?
    const k = FLUR.px / FLUR.m, [p, q] = Flur.nach(x, y), m = v => ((v % 1) + 1) % 1 * FLUR.px, u = m(p / FLUR.m), v = m(1 - q / FLUR.m); d *= k; if (Math.min(u, v, FLUR.px - u, FLUR.px - v) < d) return true;
    return Flur.plan().wege.some(({ a, b }) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * X + (v - a[1]) * Y) / (X * X + Y * Y))); return Math.hypot(a[0] + X * t - u, a[1] + Y * t - v) < d; });
  },
  reihe(w, nr, n, i, j) { // Punkte entlang eines Strässchens, einmal gerechnet
    const M = Flur.r_ ||= new Map(), s = i + ',' + j + ',' + nr + ',' + n; let Q = M.get(s); if (!Q) { Q = new Float64Array(2 * n + 2); for (let k = 0; k <= n; k++) { const [x, y] = Flur.punkt([w.a[0] + (w.b[0] - w.a[0]) * k / n, w.a[1] + (w.b[1] - w.a[1]) * k / n], i, j); Q[2 * k] = x; Q[2 * k + 1] = y; } M.set(s, Q); } return Q;
  },
  *kacheln(R) { const M = [[R.x0, R.y0], [-R.x0, R.y0], [-R.x0, -R.y0], [R.x0, -R.y0]].map(p => Flur.nach(...p)), g = (k, f) => Math.floor(f(...M.map(p => p[k])) / FLUR.m); for (let i = g(0, Math.min); i <= g(0, Math.max); i++) for (let j = g(1, Math.min); j <= g(1, Math.max); j++) yield [i, j]; },
  wuerfel(x, y) { const s = Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233) * 43758.5453; return s - Math.floor(s); },
};
const FlurBau = {
  waldigB(x, y) { const G = this, h = G.h(x, y, G.b), st = Math.hypot(G.h(x + 25, y, G.b) - G.h(x - 25, y, G.b), G.h(x, y + 25, G.b) - G.h(x, y - 25, G.b)) / 50, n = G.fbm(x / 520 + 11, y / 520 + 4), t = .56 - Math.min(.2, st * .55) - glatt((Math.abs(y) - 500) / 1500) * .04; return { h, st, w: h < 0 && G.p?.see && h < -.8 ? 0 : glatt((n - t) / .06) * (st < 1.05 ? 1 : 0) }; },
  rebberge(orte) { // Südhänge in Ortsnähe: mehrere Parzellen nebeneinander, Zeilen in der Falllinie, Zufahrt am unteren Rand
    const M = this.c || this; if (M.rb_) return M.rb_; const G = this, R = M.rb_ = [], p = G.p; if (!p) return R; let sd = ((p.s || 1) * 911 + 37) | 0; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, h = (x, y) => G.h(x, y, G.b), W = -G.R.x0 - 1200, B = p.W ? 7000 : 3200, max = p.W ? 22 : 10; for (let i = 0; i < 5; i++) r();
    for (let v = 0; v < 30000 && R.length < max; v++) {
      let x, y; if (orte.length && v < 24000) { const o = orte[r() * orte.length | 0]; x = o.x + (r() - .5) * 3000; y = o.y + (r() - .5) * 3000; } else { x = (r() - .5) * 2 * W; y = (r() - .5) * 2 * B; } if (Math.abs(x) > W || Math.abs(y) > B) continue;
      const gx = (h(x + 35, y) - h(x - 35, y)) / 70, gy = (h(x, y + 35) - h(x, y - 35)) / 70, st = Math.hypot(gx, gy); if (st < .15 || st > .48 || gy > -st * .35 || R.some(q => Math.hypot(q.x - x, q.y - y) < 300)) continue; // gy negativ: fällt nach Süden
      const a = Math.atan2(-gy, -gx), c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v], n = 2 + (r() * 2.6 | 0), U = 30 + r() * 16, V = 17 + r() * 7, br = n * (V + 2.5); // u talwärts
      let gut = true; for (let i = -1; i <= 1 && gut; i++) for (let j = -2; j <= 2 && gut; j++) { const [X, Y] = at(i * (U + 8), j * br / 2), q = G.waldigB(X, Y), f = [(h(X + 25, Y) - h(X - 25, Y)) / 50, (h(X, Y + 25) - h(X, Y - 25)) / 50]; if (q.h < 1 || q.h > 300 || q.w > .2 || q.st < .09 || q.st > .56 || -(f[0] * c + f[1] * s) < q.st * .72 || G.bachNah(X, Y, 24) || Flur.wegNah(X, Y, j % 2 ? 22 : 14) || orte.some(o => Math.hypot(o.x - X, o.y - Y) < 150 + Math.sqrt(o.ew || 0) * 1.9)) gut = false; }
      if (!gut) continue; R.push({ x, y, a, U, V, br, feld: Array.from({ length: n }, (_, i) => [...at(0, (i - (n - 1) / 2) * (2 * V + 5)), a]), weg: [at(U + 5, -br), at(U + 5.6, 0), at(U + 5, br)] });
    } return R;
  },
  strassennetz(N, V, kost) { // Strässchen auf den Parzellengrenzen, dazu Höfe; V: bestehende Strassen mit Punkten
    const G = this, Z = new Map(), zk = (x, y) => Math.floor(x / 24) * 8192 + Math.floor(y / 24), weit = new Set(), eng = new Set(), F = [], rein = (w, M) => w.P.forEach((p, i) => { const k = zk(p.x, p.y); (M.get(k) || M.set(k, []).get(k)).push([w, p]); });
    const nah = (x, y, d, M = Z) => { let b = null; const n = Math.ceil(d / 24); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const [w, p] of M.get(zk(x + i * 24, y + j * 24)) || []) { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; b = { w, p, d: q }; } } return b; };
    for (const w of V) { rein(w, Z); w.P.forEach((p, i) => { if (i % 12) return; const X = Math.round(p.x / 200), Y = Math.round(p.y / 200), m = w.ort ? 4 : 2; for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) if (a * a + b * b <= m * m) weit.add((X + a) * 8192 + Y + b); if (w.ort) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) eng.add((X + a) * 8192 + Y + b); }); }
    const um = (M, x, y) => M.has(Math.round(x / 200) * 8192 + Math.round(y / 200)), ok = (x, y, M = weit) => um(M, x, y) && Math.abs(x) < -G.R.x0 - 300 && Math.abs(y) < -G.R.y0 - 300 && !N.imSee(x, y) && kost(x, y) <= 5 && G.h(x, y) < 430 && G.neigung(x, y) < .2;
    const S = []; for (const [i, j] of Flur.kacheln(G.R)) Flur.plan().wege.forEach((w, nr) => { if (w.rang > 1) return; const M = w.rang ? eng : weit, grob = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) / 130 + 1 | 0, W = Flur.reihe(w, nr, grob, i, j); let da = false; for (let k = 0; k <= grob && !da; k++) da = um(M, W[2 * k], W[2 * k + 1]); if (!da) return; const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) * FLUR.m / FLUR.px, n = Math.max(2, Math.ceil(l / 9)); let L = []; const zu = an => { if (an) L.push([an.p.x, an.p.y]); if (L.length > 9) S.push({ L, id: `${i}.${j}.${nr}.${S.length}`, rang: w.rang, an: [L.an0, an].filter(Boolean) }); L = []; if (an) { L.push([an.p.x, an.p.y]); L.an0 = an; } };
      const Q = Flur.reihe(w, nr, n, i, j); let frei = 0; for (let k = 0; k <= n; k++) { const x = Q[2 * k], y = Q[2 * k + 1]; if (!ok(x, y, M)) { zu(); frei = 0; continue; } const q = nah(x, y, 46), t = q && (q.w.ort || q.d < 11) ? q : null; if (t && frei <= 0) { zu(t); frei = 3; continue; } if (t) { if (q.w.ort) { L = []; frei = 3; } else frei--; continue; } frei = Math.min(frei, 0); L.push([x, y]); } zu(); });
    // nur was am Netz hängt
    const M = new Map(), P = S.map(s => ({ ...s, P: s.L.map(p => ({ x: p[0], y: p[1] })) })); for (const s of P) rein(s, M); const gut = new Set(P.filter(s => s.an.length)), auf = [...gut], nb = new Map(P.map(s => [s, new Set()])); for (const s of P) for (const e of [s.P[0], s.P[s.P.length - 1]]) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const [t, p] of M.get(zk(e.x + a * 24, e.y + b * 24)) || []) if (t !== s && Math.hypot(p.x - e.x, p.y - e.y) < 13) { nb.get(s).add(t); nb.get(t).add(s); } while (auf.length) for (const t of nb.get(auf.pop())) if (!gut.has(t)) { gut.add(t); auf.push(t); }
    const T = Strassen_; for (const s of P) if (gut.has(s)) F.push({ art: 2, teer: s.rang === 0, P: T.teilen(s.L), key: 'f' + s.id }); const FM = new Map(); for (const w of F) rein(w, FM);
    // Höfe: kurze Zufahrt ab einem Strässchen, abseits von Wald, Ort und anderen Höfen
    const H = [], netz = [...F]; for (const w of netz) for (let i = 8, n = w.P.length - 6; i < n; i += 5) { const p = w.P[i], q = w.P[i + 1], z = Flur.wuerfel(p.x, p.y); if (z > .2 || H.length >= 120 || H.some(h => Math.hypot(h[0] - p.x, h[1] - p.y) < 300)) continue; const k = z < .1 ? 1 : -1, a = Math.atan2(q.y - p.y, q.x - p.x) + k * Math.PI / 2, l = 26 + z * 60, e = [p.x + Math.cos(a) * l, p.y + Math.sin(a) * l], m = [p.x + Math.cos(a) * (l + 34), p.y + Math.sin(a) * (l + 34)]; if (!ok(...m) || G.neigung(...m) > .13 || nah(...m, 64) || nah(...m, 40, FM) || G.waldigB(...m).w > .2 || G.bachNah(...m, 45)) continue; H.push(m); F.push({ art: 2, hof: 1, P: T.teilen([[p.x, p.y], e]), key: `h${w.key}.${i}` }); }
    // Rebberge: nur mit Zufahrt
    G.rbAn = []; for (const [i, b] of G.rebberge(N.orte?.filter(o => o.art !== 'gut') || this.rbO || []).entries()) { let best = null; for (const e of [0, 2]) { const s = b.weg[e]; for (const X of [Z, FM]) { const q = nah(s[0], s[1], 850, X); if (!q || best && best.q.d < q.d) continue; const n = Math.ceil(q.d / 20); if (Array.from({ length: n + 1 }, (_, i) => { const x = s[0] + (q.p.x - s[0]) * i / n, y = s[1] + (q.p.y - s[1]) * i / n; return N.imSee(x, y) || kost(x, y) > 5 || G.neigung(x, y) > .42; }).some(Boolean)) continue; best = { q, e }; } } if (!best) continue; const w = best.e ? b.weg : [...b.weg].reverse(), d = [w[2][0] - w[1][0], w[2][1] - w[1][1]], l = Math.hypot(...d), t = Math.min(40, best.q.d * .4); G.rbAn.push(b); F.push({ art: 2, P: T.glaetten([...w, [w[2][0] + d[0] / l * t, w[2][1] + d[1] / l * t], [best.q.p.x, best.q.p.y]], 3), key: 'w' + i }); }
    return F;
  },
};
let Strassen_ = null; // trägt strassen.js ein
Object.assign(Gelaende.prototype, FlurBau);
if (typeof module !== 'undefined') module.exports = { Flur, FLUR, flurMit: S => { Strassen_ = S; } };
