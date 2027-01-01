/* Darstellung Teil 2: Weichen, Strassen, Bahnübergänge, Verkehr, Dörfer, Perronmodule */
'use strict';
/* Belag: der Asphalt liegt in Weltkoordinaten und ist überall derselbe, auch auf Einmündungen und Kreiseln.
   Die Textur der Strasse enthält nur, was darauf liegt: Markierung, Fahrspuren, Flicken, Randsteine */
function texStrasse(art) { // quer eine Fahrbahn, längs 12 m
  if (art === 2) return tex(leinwand(256, 512, (x, w, h) => { const r = rnd(43); x.fillStyle = '#9c9070'; x.fillRect(0, 0, w, h); korn(x, w, h, 5200, ['#b5a988', '#857a5e', '#c3b897', '#a99d7c', '#776d55'], r, 5); for (const u of [.24, .76]) { const g = x.createLinearGradient(w * (u - .14), 0, w * (u + .14), 0); g.addColorStop(0, '#c9bd9a00'); g.addColorStop(.5, '#c9bd9ab0'); g.addColorStop(1, '#c9bd9a00'); x.fillStyle = g; x.fillRect(w * (u - .14), 0, w * .28, h); } for (let i = 0; i < 2600; i++) { const m = r(), u = m < .62 ? .5 + (r() + r() - 1) * .15 : m < .81 ? r() * r() * .12 : 1 - r() * r() * .12; x.fillStyle = ['#7f9a4ec0', '#8fa95ac0', '#6c8743c0', '#9db26ac0'][r() * 4 | 0]; x.fillRect(u * w - 2, r() * h, 2 + r() * 5, 5 + r() * 9); } for (let i = 0; i < 7; i++) { x.fillStyle = '#6f674f40'; x.beginPath(); x.ellipse(w * (r() < .5 ? .24 : .76), r() * h, 9 + r() * 9, 16 + r() * 26, 0, 0, 7); x.fill(); } }), true);
  const t = tex(leinwand(512, 1024, (x, w, h) => {
    const r = rnd(41 + art), m = w / (art === 4 ? 3.2 : art === 0 ? 6.8 : art === 3 ? 6.4 : 5.4), Y = h / 12; x.clearRect(0, 0, w, h);
    for (const u of art === 1 || art === 4 ? [.3, .7] : [.135, .365, .635, .865]) { const b = .42 * m, g = x.createLinearGradient(u * w - b, 0, u * w + b, 0); g.addColorStop(0, '#0a0b0c00'); g.addColorStop(.5, '#0a0b0c2c'); g.addColorStop(1, '#0a0b0c00'); x.fillStyle = g; x.fillRect(u * w - b, 0, 2 * b, h); } // Fahrspuren
    for (let i = 0; i < 40; i++) { const u = r(), y = r() * h, g = x.createRadialGradient(u * w, y, 0, u * w, y, 40 + r() * 60); g.addColorStop(0, r() < .5 ? '#0000001a' : '#ffffff12'); g.addColorStop(1, '#00000000'); x.fillStyle = g; x.fillRect(0, y - 100, w, 200); }
    for (let i = 0; i < (art ? 4 : 2); i++) { const fw = (.7 + r() * 1.2) * m, fh = (.8 + r() * 2.2) * Y, X = .5 * m + r() * (w - fw - m), y = r() * (h - fh); x.fillStyle = r() < .6 ? '#1719204a' : '#d5d5d01c'; x.fillRect(X, y, fw, fh); x.strokeStyle = '#0c0d0f8c'; x.lineWidth = 3; x.strokeRect(X, y, fw, fh); } // Flicken mit Bitumenfuge
    x.lineCap = 'round'; for (let i = 0; i < 7; i++) { let X = r() * w, y = r() * h; x.strokeStyle = i % 2 ? '#0c0d0f90' : '#0c0d0f60'; x.lineWidth = i % 2 ? 3.4 : 1.6; x.beginPath(); x.moveTo(X, y); for (let j = 0; j < 9; j++) { X += (r() - .5) * 34; y += 10 + r() * 22; x.lineTo(X, y); } x.stroke(); } // Risse, teils vergossen
    x.fillStyle = '#0c0d0f55'; x.fillRect(w / 2 - 1.5, 0, 3, h); if (art && art < 4) for (let i = 0; i < 2; i++) { const X = w * (.28 + r() * .1), y = h * (.2 + i * .5); x.fillStyle = '#2a2c2ed0'; x.beginPath(); x.ellipse(X, y, .32 * m, .32 * Y, 0, 0, 7); x.fill(); x.strokeStyle = '#8b8d8ec0'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#7b7d7e80'; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (a * a + b * b < 6) x.fillRect(X + a * .1 * m - 3, y + b * .1 * Y - 3, 6, 6); }
    const linie = (X, y, b, l) => { x.fillStyle = '#eeeee8e8'; x.fillRect(X - b / 2, y, b, l); for (let i = 0; i < l / 5; i++) { x.fillStyle = '#5a5c5e' + (r() < .5 ? '70' : '40'); x.fillRect(X - b / 2 + r() * b, y + r() * l, 2 + r() * 3, 2 + r() * 6); } };
    if (art === 0) { linie(.42 * m, 0, .13 * m, h); linie(w - .42 * m, 0, .13 * m, h); linie(w / 2, .6 * Y, .13 * m, 6 * Y); } if (art === 3) linie(w / 2, .8 * Y, .13 * m, 5 * Y);
    if (art && art < 4) for (const [X, k] of [[0, 1], [w - .34 * m, -1]]) for (let i = 0; i < 12; i++) { const v = 156 + r() * 26 | 0; x.fillStyle = `rgb(${v},${v - 2},${v - 8})`; x.fillRect(X, i * Y + 2, .34 * m, Y - 3); x.fillStyle = '#00000038'; x.fillRect(k > 0 ? .3 * m : X, i * Y, .05 * m, Y); } // Wassersteine
    else for (const k of [0, 1]) for (let i = 0; i < 300; i++) { x.fillStyle = ['#8d8a72', '#7f8a5a', '#a39c86'][r() * 3 | 0] + 'c0'; const b = r() * r() * .3 * m; x.fillRect(k ? w - b : 0, r() * h, b, 3 + r() * 9); } // ausgefranster Rand
  }), true); t.premultiplyAlpha = true; return t;
}
function texBelag() { // Splitt im Asphalt, 4 m
  return tex(leinwand(512, 512, (x, w, h) => { const r = rnd(44); x.fillStyle = '#7a7c7c'; x.fillRect(0, 0, w, h); korn(x, w, h, 26000, ['#ffffff16', '#0000001e', '#ffffff0c', '#0000002a', '#c9c2b41c', '#8f9aa41c'], r, 3.2); korn(x, w, h, 900, ['#d8d4c838', '#1a1b1d50'], r, 3.6); }), true);
}
function texWolke() { return tex(leinwand(256, 256, (x, w, h) => { const r = rnd(77); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const X = r() * w, Y = r() * h, R = 14 + r() * 44, f = r() < .5 ? '#ffffff' : '#000000'; for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) { const g = x.createRadialGradient(X + a, Y + b, 0, X + a, Y + b, R); g.addColorStop(0, f + '2e'); g.addColorStop(1, f + '00'); x.fillStyle = g; x.fillRect(X + a - R, Y + b - R, 2 * R, 2 * R); } } }), true, false); }
function texKies() { return tex(leinwand(256, 256, (x, w, h) => { const r = rnd(5); x.fillStyle = '#77706a'; x.fillRect(0, 0, w, h); korn(x, w, h, 5200, ['#8d867e', '#5f5954', '#9c958c', '#6d655f', '#4d4844', '#857b70'], r, 6); }), true); }

const Welt2 = {
  /* ---------- Weichen und Gleiskreuzungen: Zonen mit langen Schwellen ---------- */
  zonen(N) {
    const Z = [], ohne = new Map(), rein = (e, a, b, w) => (ohne.get(e.id) || ohne.set(e.id, []).get(e.id)).push({ a: Math.max(0, a), b: Math.min(e.len, b), w }), pk = (e, r, u) => { const q = Netz.at(e, r > 0 ? u : e.len - u); if (r < 0) q.a += Math.PI; return q; }, ab = (A, B, u) => { const p = pk(A.e, A.r, u), q = pk(B.e, B.r, u); return Math.hypot(p.x - q.x, p.y - q.y); };
    const suche = (A, B, d, m) => { for (let u = 2; u < m; u += 1.5) if (ab(A, B, u) > d) { let a = u - 1.5, b = u; for (let i = 0; i < 8; i++) { const c = (a + b) / 2; ab(A, B, c) > d ? b = c : a = c; } return b; } return m; };
    for (const n of N.nodes.values()) for (const s of [0, 1]) { if (n.ends[s].length < 2) continue; if (N.bauart(n.z, n.x, n.y) === 1) continue; const h = winkelVon(n, s), T = n.ends[s].map(([e, r]) => { const u = Math.min(40, e.len / 2), q = pk(e, r, u); return { e, r, o: (q.y - n.y) * Math.cos(h) - (q.x - n.x) * Math.sin(h), z: 0 }; }).sort((a, b) => a.o - b.o);
      const P = []; for (let i = 1; i < T.length; i++) { const A = T[i - 1], B = T[i], m = Math.min(A.e.len, B.e.len) * .5, z = suche(A, B, 2.72, m), f = suche(A, B, 1.52, m); A.z = Math.max(A.z, z); B.z = Math.max(B.z, z); P.push({ A, B, z, f: f < z ? f : 0, m: suche(A, B, 3.9, m) }); }
      T.forEach((t, i) => { const L = ohne.get(t.e.id) || ohne.set(t.e.id, []).get(t.e.id), l = i > 0, r = i < T.length - 1; L.push({ a: t.r > 0 ? 0 : t.e.len - t.z, b: t.r > 0 ? t.z : t.e.len, w: true, i: t.r > 0 ? [l, r] : [r, l] }); }); Z.push({ n, s, T, P, pk }); }
    const K = []; for (const e of N.edges.values()) for (const [s, fid, t] of e.kreuz) { if (fid < e.id) continue; const f = N.edges.get(fid), p = Netz.at(e, s), q = Netz.at(f, t), w = Math.abs(Math.sin(p.a - q.a)) || .05, l = Math.min(45, 2.72 / w), r = Math.cos(p.a - q.a) >= 0 ? 1 : -1; rein(e, s - l, s + l, false); rein(f, t - l, t + l, false); K.push({ e, s, f, t, r, l }); }
    return { Z, K, ohne };
  },
  *weichenBau(N, Zo, sch, add, put) {
    const pause = takter(), wei = [];
    const holz = [], H = '#d6dade', R = '#5b3d2c', schiene = (g, t, o, a, b, vers, pk) => { if (b - a < .1) return; const n = Math.max(1, Math.ceil((b - a) / 1.6)), re = []; for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n, p = pk(t.e, t.r, u), O = o + (vers ? vers(u) : 0), nx = -Math.sin(p.a), ny = Math.cos(p.a); re.push([[-.11, 0, R], [-.05, .17, H], [.05, .17, H], [.11, 0, R]].map(([d, y, f]) => g.v(p.x + nx * (O + d), p.z + y, p.y + ny * (O + d), 0, 0, f))); } g.streifen(re); };
    const schwelle = (p, q) => { const x = (p.x + q.x) / 2, y = (p.y + q.y) / 2, a = p.a + norm(q.a - p.a) / 2; holz.push([x, (p.z + q.z) / 2 + .005, y, a, .27, .16, Math.hypot(p.x - q.x, p.y - q.y) + 2.6]); };
    for (const { n, T, P, pk } of Zo.Z) {
      if (pause()) yield;
      const mz = Math.max(...T.map(t => t.z)); for (let u = .3; u < mz; u += .62) { const L = T.filter(t => t.z > u); if (L.length) schwelle(pk(L[0].e, L[0].r, u), pk(L[L.length - 1].e, L[L.length - 1].r, u)); }
      T.forEach((t, i) => { if (!i) schiene(sch, t, -.76, 0, t.z, null, pk); if (i === T.length - 1) schiene(sch, t, .76, 0, t.z, null, pk); });
      for (const w of P) {
        const { A, B, f, z } = w, bl = Math.min(18, (f || z) * .5), M = [];
        for (const [t, o, i] of [[A, .76, 0], [B, -.76, 1]]) { if (f) { schiene(sch, t, o, bl, f - .55, null, pk); schiene(sch, t, o, f + .35, t.z, null, pk); schiene(sch, t, -o + Math.sign(o) * .13, Math.max(bl, f - 2.6), f + 2.6, null, pk); } else schiene(sch, t, o, bl, t.z, null, pk); }
        if (f) { const re = []; for (let k = 0; k <= 4; k++) { const u = f + k * .75, p = pk(A.e, A.r, u), q = pk(B.e, B.r, u); re.push([sch.v(p.x - Math.sin(p.a) * .78, p.z + .15, p.y + Math.cos(p.a) * .78, 0, 0, '#9ba1a6'), sch.v(q.x + Math.sin(q.a) * .78, q.z + .15, q.y - Math.cos(q.a) * .78, 0, 0, '#9ba1a6')]); } sch.streifen(re); const p = pk(A.e, A.r, f); put(p.x - Math.sin(p.a) * .76, p.z + .02, p.y + Math.cos(p.a) * .76, p.a, 2.2, .1, .5, '#5d6166'); }
        for (const lage of [0, 1]) { const g = new Geo(); for (const [t, o, i] of [[A, .76, 0], [B, -.76, 1]]) { const zu = i === lage, k = -Math.sign(o); schiene(g, t, o, .3, bl, u => k * (zu ? .07 : .22) * (1 - u / bl), pk); } const m = new THREE.Mesh(g.bau(), this.mSch); m.visible = lage === 0; add(m); M.push(m); }
        const p = pk(T[0].e, T[0].r, 1.2), a = p.a; put(p.x - Math.sin(a) * 2.1 * -1 * -1, p.z + .12, p.y + Math.cos(a) * 2.1, a, 1.1, .45, .55, '#c9a227'); put(p.x - Math.sin(a) * 1, p.z + .08, p.y + Math.cos(a) * 1, a, .12, .08, 2.2, '#3c4045');
        const c = pk(A.e, A.r, w.m), d = pk(B.e, B.r, w.m); if (w.m < Math.min(A.e.len, B.e.len) * .49) for (const [y, f2] of [[.12, '#f4f4f0'], [.36, '#d8232a']]) put((c.x + d.x) / 2, c.z - .1 + y, (c.y + d.y) / 2, a, .22, .24, .22, f2); // Grenzzeichen
        wei.push({ n: n.id, a: A.e.id, b: B.e.id, M, z: 0 });
      }
    }
    yield; this.wei = wei;
    for (const { e, s, f, t, r, l } of Zo.K) for (let u = -l; u <= l; u += .62) { const x = s + u, y = t + r * u; if (x < 0 || x > e.len || y < 0 || y > f.len) continue; const p = Netz.at(e, x), q = Netz.at(f, y); if (r < 0) q.a += Math.PI; schwelle(p, q); }
    const O = new THREE.Object3D(), I = new THREE.InstancedMesh(this.gB, this.mHolz ||= new THREE.MeshLambertMaterial({ color: '#84705c' }), Math.max(1, holz.length)); holz.forEach((h, i) => { O.position.set(h[0], h[1], h[2]); O.rotation.set(0, -h[3], 0); O.scale.set(h[4], h[5], h[6]); O.updateMatrix(); I.setMatrixAt(i, O.matrix); }); I.count = holz.length; I.receiveShadow = true; I.userData.fest = 1; this.holz = add(I);
  },
  weichen(g) { // Zungen folgen der eingestellten Fahrstrasse
    if (!this.wei?.length) return; const M = new Map(); for (const w of this.wei) (M.get(w.n) || M.set(w.n, []).get(w.n)).push(w);
    for (const z of g.zuege) for (let i = 1; i < z.path.length; i++) { const p = z.path[i - 1], q = z.path[i]; if (q.o < g.heck(z) - 5 || q.o > z.auth + .1) continue; const e = g.netz.edges.get(p.e), n = e && (p.d > 0 ? e.b : e.a); for (const w of M.get(n) || []) { const l = p.e === w.a || q.e === w.a ? 0 : p.e === w.b || q.e === w.b ? 1 : w.z; w.z = l; } }
    const nah = this.px < .5; for (const w of this.wei) { w.M[0].visible = nah && !w.z; w.M[1].visible = nah && !!w.z; } this.holz.visible = this.px < .9;
  },

  /* ---------- Strassen ---------- */
  asphalt(m) { // gemeinsamer Belag in Weltkoordinaten, die eigene Textur liegt als Auflage darüber
    this.uAs ||= { value: texBelag() }; this.uWo ||= { value: texWolke() }; const alt = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.onBeforeCompile = (s, r) => { alt.call(m, s, r); s.uniforms.uAs = this.uAs; s.uniforms.uWo = this.uWo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAs=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAs;uniform sampler2D uWo;varying vec2 vAs;').replace('#include <map_fragment>', `{vec3 b=texture2D(uAs,vAs/4.).rgb*mix(vec3(1.),texture2D(uAs,vAs.yx/11.3+.37).rgb*7.5,.35);float f=texture2D(uWo,vAs/57.).r*.62+texture2D(uWo,vAs.yx/13.).r*.38;b*=.86+.56*f;\n#ifdef USE_MAP\nvec4 q=texture2D(map,vMapUv);b=b*(1.-q.a)+q.rgb;\n#endif\ndiffuseColor.rgb*=b;}`); }; m.customProgramCacheKey = () => key + '|as'; return m;
  },
  unterStrasse(x, y) { // Bach verschwindet nur dort unter der Strasse, wo keine Brücke steht
    if (!this.nahStrasse(x, y) || this.strasseNeben(x, y) > .6) return false; const i = Math.floor(x / 20), j = Math.floor(y / 20); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of this.sP.get((i + a + 8192) * 16384 + j + b + 8192) || []) if (q[3]?.bb?.some(k => k.q.some(q => Math.hypot(q.x - x, q.y - y) < (k.s1 - k.s0) / 2 + 3))) return false; return true;
  },
  *strassenBau(N, add, put) {
    const S = this.str; if (S.max === undefined) S.max = MOBIL ? 55 : 130; yield* S.neuFolge(N); yield; yield* this.strassenNetz(N, add, put); if (S.ue.length !== this.sch.length / 2) console.warn('Bahnübergänge', S.ue.length, this.sch.length);
  },
  *strassenNetz(N, add, put) {
    const S = this.str, sk = (i, j) => (i + 8192) * 16384 + j + 8192; this.fleckStrasse();
    this.mStr ||= [0, 1, 2, 3, 4].map(a => { const m = this.breit(new THREE.MeshLambertMaterial({ map: texStrasse(a), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -2 }), this.uS, '1.1'); return a === 2 ? m : this.asphalt(m); }); this.mRand ||= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    if (this.sPv !== S.v || !this.sP) { this.sPv = S.v; const zelle = this.sZ = new Set(), pz = this.sP = new Map(), rein = (x, y, q) => { const k = sk(Math.floor(x / 20), Math.floor(y / 20)); (pz.get(k) || pz.set(k, []).get(k)).push(q); }, voll = (x, y) => { const X = Math.round(x / 10), Y = Math.round(y / 10); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) zelle.add(sk(X + a, Y + c)); };
      for (const w of S.wege) { w.P.forEach((p, i) => { rein(p.x, p.y, [p.x, p.y, w.b, w, i]); voll(p.x, p.y); }); w.eckR = null; }
      for (const K of S.kreisel) for (let i = 0; i < 9; i++) { const r = i ? 11 : 0, x = K.x + Math.cos(i) * r, y = K.y + Math.sin(i) * r; rein(x, y, [x, y, 8, null]); voll(x, y); }
      for (const { platz: q } of S.orte) if (q) for (let u = -q.l / 2 + 4; u < q.l / 2; u += 7) for (let v = -q.b / 2 + 4; v < q.b / 2; v += 7) { const x = q.x + Math.cos(q.a) * u - Math.sin(q.a) * v, y = q.y + Math.sin(q.a) * u + Math.cos(q.a) * v; rein(x, y, [x, y, 4.5, null]); zelle.add(sk(Math.round(x / 10), Math.round(y / 10))); } }
    this.strNah = []; for (const [k, W] of this.wegGr) { yield; this.stueck('str' + k, W.map(w => w.siegel).join() + '|' + S.kn.filter(q => q.o.gr === k || q.w.gr === k).map(q => q.w.key + Math.round(q.s) + (q.o.ort ? this.ortName(N, S.orte.find(o => o.k === q.o.ort) || { k: 0 }) : '')).join(), [this.strNah], put, put => { for (const w of W) for (const p of w.P) this.frage(p.x, p.y); this.wegeBau(N, W, S.kn.filter(q => q.w.gr === k), S.kreisel.filter(q => q.arme[0].w.gr === k), add, put); }); } yield;
    this.stueck('platz', JSON.stringify(S.orte.map(o => [o.k, o.name || N.stations.get(o.k)?.name, o.platz, o.tore?.map(t => [t.x, t.y, t.a])])), [this.strNah], put, () => this.platzBild(N, add));
    this.uebergaenge(N, add, put);
  },
  wegeBau(N, W, kn, kreisel, add, put) { // eine Gruppe von Strassen
    const F = [new Geo(), new Geo(), new Geo(), new Geo(), new Geo()], rand = new Geo(), deckel = new Geo(), hang = new Hang();
    for (const w of W) {
      const g = F[w.haupt ? 3 : w.teer ? 4 : w.art], b = w.b, P = this.zuschnitt(w); let re = [], l = [], r = [], gl = [], wa = []; const grabenZu = () => { if (wa.length > 1) this.unterfuehrung(N, wa, b, rand, deckel); wa = []; }; const fertig = () => { g.streifen(re); hang.streifen(l); hang.streifen(r); re = []; l = []; r = []; }, gFertig = () => { this.strassenBruecke(gl, b, rand, N); gl = []; };
      P.forEach((p, i) => {
        if (p.weg) { fertig(); gFertig(); grabenZu(); return; }
        const v = p.s / 12, q = (o, y, u, W) => g.v(p.x + p.nx * o, p.z + y, p.y + p.ny * o, u, v, '#fff', p.nx * W, p.ny * W); re.push([q(-b, 0, 0, -b), q(0, .05, .5, 0), q(b, 0, 1, b)]);
        const R = (o, y, f) => rand.v(p.x + p.nx * o, y, p.y + p.ny * o, 0, 0, f); if (p.br) gl.push(p); else gFertig(); const hohl = p => p.br || p.bb;
        const damm = (p, kappe) => { for (const [k, G] of [[-1, l], [1, r]]) { const R = (o, y) => hang.pkt(p.x + p.nx * o, y, p.y + p.ny * o); let o = b + .7, H = N.H(p.x + p.nx * k * o, p.y + p.ny * k * o); for (let j = 0; j < 2; j++) { o = Math.min(b + 13, b + .7 + Math.max(0, p.z - H) * 1.45); H = N.H(p.x + p.nx * k * o, p.y + p.ny * k * o); } const y = Math.min(H - .25, p.z - .1); G.push([R(k * b, p.z - .02), R(k * (b + .5), p.z - .08), R(k * o, y)]); if (kappe) { const h = N.H(p.x + p.nx * k * b, p.y + p.ny * k * b) - .5, K = (o, y, f) => rand.v(p.x + p.nx * o, y, p.y + p.ny * o, 0, 0, f); rand.quad(K(k * b, p.z - .05, '#86955a'), K(k * b, h, '#7b9155'), K(k * o, y, '#82985a'), K(k * b, p.z - .05, '#86955a')); } } }, vor = P[i - 1];
        if (p.tief) { if (!wa.length && vor && !vor.weg) wa.push(vor); wa.push(p); hang.streifen(l); hang.streifen(r); l = []; r = []; return; } if (wa.length) { wa.push(p); grabenZu(); }
        if (!hohl(p)) { if (vor && hohl(vor)) damm(vor, true); damm(p); } else { if (vor && !hohl(vor)) damm(p, true); hang.streifen(l); hang.streifen(r); l = []; r = []; }
      }); fertig(); gFertig(); grabenZu();
      for (const k of w.L) if (k.art === 'u') for (const t of k.T) { const l = (2 * b + 1.4) / t.w + .8, c = Math.cos(t.ra), q = Math.sin(t.ra); put(t.x, t.z - 1.12, t.y, t.ra, l, 1.04, 7.6, '#bdbcb5'); for (const o of [-3.7, 3.7]) { put(t.x - q * o, t.z - .35, t.y + c * o, t.ra, l, .7, .35, '#d8d7d0'); put(t.x - q * o, t.z + .55, t.y + c * o, t.ra, l, .06, .06, '#4f5a61'); for (let u = -l / 2; u <= l / 2 + .1; u += l / 4) put(t.x - q * o + c * u, t.z + .25, t.y + c * o + q * u, t.ra, .07, .7, .07, '#4f5a61'); } }
    }
    this.strassenBild(N, add, rand, W, kn, kreisel);
    if (deckel.p.length) { const d = deckel.bau(); add(new THREE.Mesh(d, this.mD1), -9); add(new THREE.Mesh(d, this.mD2), -8); }
    F.forEach((g, i) => { if (g.p.length) { const m = add(new THREE.Mesh(g.bau(), this.mStr[i]), -4); m.receiveShadow = true; } }); if (rand.p.length) { const m = add(new THREE.Mesh(rand.bau(), this.mRand)); m.receiveShadow = true; } if (hang.p.length) add(new THREE.Mesh(hang.bau(), this.bodenStoff())).receiveShadow = true;
  },
  uebergaenge(N, add, put) {
    const S = this.str; // Bahnübergänge: Gummiplatten, Pfosten, Andreaskreuze; Bäume und Blinklichter beweglich
    this.sch = []; for (const u of S.ue) {
      const b = u.weg.b; for (const t of u.T) for (const o of [0, -1.35, 1.35]) put(t.x - Math.sin(t.ra) * o, t.z + .085, t.y + Math.cos(t.ra) * o, t.ra, 2 * b / t.w + .4, .1, o ? .95 : 1.22, '#3f4246');
      for (const d of [1, -1]) { const s = d > 0 ? u.s0 - u.ab : u.s1 + u.ab, q = Strassen.at(u.weg, Math.max(1, Math.min(u.weg.len - 1, s))), a = d > 0 ? q.a : q.a + Math.PI, rx = -Math.sin(a), ry = Math.cos(a), x = q.x + rx * (b + .8), y = q.y + ry * (b + .8), z = q.z; put(x, z + .55, y, a, .5, 1.3, .5, '#c9ccce'); put(x - Math.cos(a) * .7, z + 1.6, y - Math.sin(a) * .7, a, .1, 3.4, .1, '#8a9199'); put(x - Math.cos(a) * .82, z + 2.35, y - Math.sin(a) * .82, a, .08, .5, 1, '#17191c'); this.kreuzB.push([x - Math.cos(a) * .8, z + 3.1, y - Math.sin(a) * .8, a]); this.sch.push({ u, x, y, z, a, l: b + .5 }); }
    }
    const O = new THREE.Object3D(), k = this.kreuzB; if (k.length) { const I = new THREE.InstancedMesh(this.gKr ||= (() => { const g = new Geo(), q = w => { const c = Math.cos(w), s = Math.sin(w); for (const [a, b, f] of [[-.75, -.45, '#d8232a'], [-.45, .45, '#f6f6f2'], [.45, .75, '#d8232a']]) for (const x of [-.04, .04]) g.viereck([[a, -.09], [b, -.09], [b, .09], [a, .09]].map(([u, v]) => [x, u * s + v * c, u * c - v * s]), f); }; q(.6); q(-.6); return g.bau(); })(), this.mRand, k.length); k.forEach((p, i) => { O.position.set(p[0], p[1], p[2]); O.rotation.set(0, -p[3], 0); O.scale.setScalar(1.25); O.updateMatrix(); I.setMatrixAt(i, O.matrix); }); I.userData.fest = 1; add(I); }
    this.kreuzB = []; const n = Math.max(1, this.sch.length); this.arme = new THREE.InstancedMesh(this.gArm ||= (() => { const g = new Geo(); for (let i = 0; i < 6; i++) Welt.quader(g, (i + .5) / 6, 0, 0, 1 / 6, .11, .07, i % 2 ? '#f6f6f2' : '#d8232a'); return g.bau(); })(), this.mRand, n); this.arme.userData.fest = 1; this.arme.count = this.sch.length; add(this.arme); this.blink = new THREE.InstancedMesh(this.gBl ||= new THREE.SphereGeometry(.17, 10, 8), this.mBl ||= new THREE.MeshBasicMaterial({ color: '#ff3524' }), n * 2); this.blink.userData.fest = 1; this.blink.count = 0; add(this.blink);
  },
  unterfuehrung(N, L, b, rand, deckel) { // Rampe im Einschnitt mit Stützmauern, der Deckel öffnet das Gelände
    const B = b + .35, H = (p, o) => N.H(p.x + p.nx * o, p.y + p.ny * o), v = (p, o, y, f) => rand.v(p.x + p.nx * o, y, p.y + p.ny * o, 0, 0, f);
    for (const k of [-1, 1]) rand.streifen(L.map(p => { const y = Math.max(p.z + .3, H(p, k * (B + .4)) + .4); return [v(p, k * b, p.z - .1, '#77756e'), v(p, k * B, p.z + .16, '#a5a39b'), v(p, k * B, y, '#c4c2ba'), v(p, k * (B + .42), y, '#dcdbd6'), v(p, k * (B + .42), y - 1.4, '#b9b7ae')]; }));
    let vor = null; for (const p of L) { if (vor && p.s - vor.s < 3) continue; for (const k of [-1, 1]) { const y = Math.max(p.z + .3, H(p, k * (B + .4)) + .4), q = [p.x + p.nx * k * (B + .2), y, p.y + p.ny * k * (B + .2)]; if (y - p.z > 1.2) { rand.stab(q, [q[0], y + 1, q[2]], .07, '#4f5a61'); if (vor?.[k]) for (const h of [.5, 1]) rand.stab([vor[k][0], vor[k][1] + h, vor[k][2]], [q[0], y + h, q[2]], .06, '#4f5a61'); (p.g_ ||= {})[k] = q; } } vor = { s: p.s, ...(p.g_ || {}) }; delete p.g_; }
    deckel.streifen(L.map(p => [-1, -.5, 0, .5, 1].map(f => { const o = f * (B + .3), x = p.x + p.nx * o, y = p.y + p.ny * o; return deckel.v(x, N.H(x, y) + .26, y); })));
  },
  nahStrasse(x, y) { if (this.frageZ) this.frage(x, y); return this.sZ?.has((Math.round(x / 10) + 8192) * 16384 + Math.round(y / 10) + 8192); },
  strasseAb(x, y, d) { return this.strasseNeben(x, y) < d; },
  autoBau() {
    this.lkwBau(); this.wagenBau(); this.autoM = [...this.wagG.map(g => [g, this.mWag, 40]), ...this.lkwG.map(g => [g, this.mLkw, 16]), [this.postG, this.mPost, 24], ...(this.wagP ||= PKW.map((w, i) => wagenForm(w, i, 1))).map(g => [g, this.mWag, 40])].map(([g, m, n]) => { const I = new THREE.InstancedMesh(g, m, n); I.castShadow = true; I.frustumCulled = false; I.count = 0; this.S.add(I); return I; });
  },
  verkehr(g, dt, tempo) {
    const S = this.str, r = dt * tempo; S.schranken(g, r); let t = Math.min(r, dt * 8); const nah = this.px < 1; while (t > 1e-4) { const s = Math.min(.12, t); S.schritt(s); t -= s; }
    for (const m of this.autoM) m.visible = nah; if (!nah) { this.arme.visible = this.blink.visible = false; return; } const O = this.o3 ||= new THREE.Object3D(), C = this.c3 ||= new THREE.Color(), n = this.autoM.map(() => 0), k = Math.max(1, Math.min(2.6, this.px * 3.2)); O.rotation.order = 'YZX';
    for (const a of S.autos) { const R = a.kr, q = R ? { x: R.K.x + Math.cos(R.w) * R.K.m, y: R.K.y + Math.sin(R.w) * R.K.m, z: R.K.z, a: R.w - Math.PI / 2, st: 0 } : Strassen.at(a.w, a.s), p = this.cam.position, fern = Math.hypot(q.x - p.x, q.y - p.z, q.z - p.y) > this.nahD, i = a.typ === 2 ? 14 : a.typ ? 10 + (a.f * 4 | 0) : (a.f * 10 | 0) + (fern ? 15 : 0), m = this.autoM[i]; if (q.weg || n[i] >= m.instanceMatrix.count || !this.imBild(q.x, q.z, q.y, 32 * k)) continue; const o = R ? 0 : (a.w.b > 3 ? 1.65 : 1.25) * a.d, w = R || a.d > 0 ? q.a : q.a + Math.PI; O.position.set(q.x - Math.sin(q.a) * o, q.z + .04, q.y + Math.cos(q.a) * o); O.rotation.set(0, -w, q.st * a.d); O.scale.setScalar(k); O.updateMatrix(); m.setMatrixAt(n[i], O.matrix); m.setColorAt(n[i]++, C.set(i > 9 && i < 15 ? '#fff' : LACK[(a.f * 977 % 1) * LACK.length | 0])); }
    this.autoM.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    let b = 0; const an = (S.zeit * 1.1 % 1) < .5; this.arme.visible = this.blink.visible = true; this.sch.forEach((s, i) => { O.position.set(s.x, s.z + 1.05, s.y); O.rotation.set(0, -(s.a - Math.PI / 2), (1 - glatt(s.u.w)) * 1.42); O.scale.set(s.l, 1, 1); O.updateMatrix(); this.arme.setMatrixAt(i, O.matrix); if (s.u.soll || s.u.w > .02) { const v = an ? .3 : -.3; O.position.set(s.x - Math.cos(s.a) * .9 - Math.sin(s.a) * v, s.z + 2.35, s.y - Math.sin(s.a) * .9 + Math.cos(s.a) * v); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); this.blink.setMatrixAt(b++, O.matrix); } }); this.arme.instanceMatrix.needsUpdate = true; this.blink.count = b; this.blink.instanceMatrix.needsUpdate = true;
  },

  /* ---------- Perrons aus Modulen ---------- */

};
Object.assign(Welt.prototype, Welt2);
