'use strict';
/* Knotenpunkt – Netzbild in Kacheln: gezeichnet wird nur, was im Bild liegt und grösser als ein Bildpunkt ist.
   Das ursprüngliche Objekt bleibt als Halter stehen (Sichtbarkeit wie bisher), zeichnet selbst aber nichts mehr. */
const TEIL = { G: 2000, I: 1200, rand: 16 };
const Kacheln = {
  teilGeo(g, K) { // Dreiecke nach Lage auf Kacheln verteilen
    const P = g.attributes.position.array, ix = g.index ? g.index.array : null, n = (ix ? ix.length : P.length / 3) / 3 | 0, Z = new Uint32Array(n), nr = new Map(), zahl = []; let letzt = -1, lk = NaN;
    for (let t = 0; t < n; t++) { const a = (ix ? ix[t * 3] : t * 3) * 3, k = Math.floor(P[a] / K) * 4096 + Math.floor(P[a + 2] / K); if (k !== lk) { lk = k; letzt = nr.get(k); if (letzt === undefined) { nr.set(k, letzt = zahl.length); zahl.push(0); } } Z[t] = letzt; zahl[letzt]++; }
    if (zahl.length < 2) return null;
    const an = [0]; for (const z of zahl) an.push(an[an.length - 1] + z); const wo = an.slice(0, -1), R = new Uint32Array(n); for (let t = 0; t < n; t++) R[wo[Z[t]]++] = t;
    const neu = new Int32Array(P.length / 3).fill(-1), A = Object.entries(g.attributes), out = [];
    for (let q = 0; q < zahl.length; q++) {
      const I = new Uint32Array(zahl[q] * 3), alt = []; for (let j = an[q], i = 0; j < an[q + 1]; j++) for (let e = 0; e < 3; e++) { const v = ix ? ix[R[j] * 3 + e] : R[j] * 3 + e; if (neu[v] < 0) { neu[v] = alt.length; alt.push(v); } I[i++] = neu[v]; }
      const h = new THREE.BufferGeometry(), m = alt.length; for (const [name, a] of A) { const s = a.itemSize, B = new a.array.constructor(m * s), F = a.array; for (let i = 0; i < m; i++) { const v = alt[i] * s, w = i * s; for (let c = 0; c < s; c++) B[w + c] = F[v + c]; } h.setAttribute(name, new THREE.BufferAttribute(B, s, a.normalized)); }
      for (const v of alt) neu[v] = -1; h.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(I) : I, 1)); h.computeBoundingSphere(); h.boundingSphere.radius += TEIL.rand; out.push(h);
    }
    return out;
  },
  teilInst(m, K) { // Exemplare nach Lage auf Kacheln verteilen
    const M = m.instanceMatrix.array, C = m.instanceColor?.array, Z = new Map(); for (let i = 0; i < m.count; i++) { const k = Math.floor(M[i * 16 + 12] / K) * 4096 + Math.floor(M[i * 16 + 14] / K); (Z.get(k) || Z.set(k, []).get(k)).push(i); }
    return [...Z.values()].map(L => { const A = new Float32Array(L.length * 16), B = C && new Float32Array(L.length * 3); L.forEach((i, j) => { for (let c = 0; c < 16; c++) A[j * 16 + c] = M[i * 16 + c]; if (B) for (let c = 0; c < 3; c++) B[j * 3 + c] = C[i * 3 + c]; }); return [new THREE.InstancedBufferAttribute(A, 16), B && new THREE.InstancedBufferAttribute(B, 3), L.length]; });
  },
  /* ---------- Nur die Gegend neu bauen ----------
     Flecken sind Felder von 100 m, in denen sich seit dem letzten Bau etwas geändert hat: Boden, Bahnhof, Gleis, Strasse, Haus.
     Ein Stück (Strassengruppe, Dorf, Rebberg) merkt sich die Felder, die es angeschaut hat, und wird nur neu gebaut, wenn eines davon ein Fleck ist. */
  fleckAuf(x, y, r = 45, S = this.fleck) { for (let i = Math.floor((x - r) / 100); i <= Math.floor((x + r) / 100); i++) for (let j = Math.floor((y - r) / 100); j <= Math.floor((y + r) / 100); j++) S.add((i + 2048) * 4096 + j + 2048); },
  frage(x, y) { this.frageZ.add((Math.floor(x / 100) + 2048) * 4096 + Math.floor(y / 100) + 2048); },
  trifft(Z, F = this.fleck) { if (F.size > Z.size) { for (const k of Z) if (F.has(k)) return true; } else for (const k of F) if (Z.has(k)) return true; return false; },
  fleckStart(N) { // Boden, Stauseen und Bahnhöfe mit dem letzten Bau vergleichen
    const G = N.gel, R = G.R, v = this.flA, p = JSON.stringify(G.p), F = this.fleckB = new Set(), st = new Map([...N.stations.values()].map(s => [s.id, { s: { x: s.x, y: s.y, r: s.len / 2 + 130 }, k: JSON.stringify([s.x, s.y, s.z, s.a, s.len, s.typ, s.name, s.ks, s.zf, N.vorplatz(s)]) }])), see = G.fl.map(s => ({ x: s.x, y: s.y, r: Math.max(s.rx, s.ry) * 1.2 + 60, k: JSON.stringify(s) }));
    this.fleckAlles = !this.fleckOk || v.p !== p || v.bZ !== this.bZ; this.fleckOk = false; this.fleck = new Set(); this.flA = { p, g: G.g, st, see, bZ: this.bZ }; if (this.fleckAlles) return;
    if (v.g !== G.g) for (let i = 0, a = v.g, b = G.g; i < b.length; i++) if (a[i] !== b[i]) this.fleckAuf(R.x0 + i % R.nx * R.d, R.y0 + (i / R.nx | 0) * R.d, 60, F);
    for (const [A, B] of [[see, v.see], [v.see, see]]) for (const s of A) if (!B.some(q => q.k === s.k)) this.fleckAuf(s.x, s.y, s.r, F); for (const k of F) this.fleck.add(k);
    for (const [A, B] of [[st, v.st], [v.st, st]]) for (const [id, q] of A) if (B.get(id)?.k !== q.k) this.fleckAuf(q.s.x, q.s.y, q.s.r);
  },
  fleckMenge(name, neu, wo) { const alt = this[name]; this[name] = new Map(neu); if (this.fleckAlles || !alt) return; for (const [k, h] of neu) if (alt.get(k) !== h) wo(k); for (const k of alt.keys()) if (!neu.has(k)) wo(k); },
  fleckGleis(zelle, name) { this.fleckMenge(name, new Map([...zelle].map(k => [k, 1])), k => { const q = k.indexOf(','); this.fleckAuf(+k.slice(0, q) * 14, +k.slice(q + 1) * 14); }); },
  wegSiegel(w) {
    let h = 7; const m = v => { h = (Math.imul(h, 31) + (v * 100 | 0)) | 0; }, t = v => { for (const c of String(v)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; }; for (const p of w.P) { m(p.x); m(p.y); m(p.z); m((p.weg ? 1 : 0) + (p.br ? 2 : 0) + (p.tief ? 4 : 0) + (p.unter ? 8 : 0) + (p.bb ? 16 : 0)); }
    m(w.b); t([w.art, w.haupt, w.kern, w.ort, w.hof, w.eigen]); for (const k of w.bb || []) { m(k.s0); m(k.s1); } for (const k of w.L) { t(k.art); m(k.s0); m(k.s1); m(k.ab || 0); for (const q of k.T) { m(q.x); m(q.y); m(q.z); m(q.ra); m(q.w); } } for (const k of w.kr) { m(k.s); m(k.K.x); m(k.K.z); m(k.K.arme.length); } for (const k of w.ka) { t(k ? k.o.key : 0); if (k) { m(k.s); m(k.mitte ? 1 : 0); m(k.o.b); } } for (const s of w.halte) m(s); return h;
  },
  fleckStrasse() { // Siegel je Strasse, geänderte Linien werden Flecken
    const S = this.str; if (this.flSv !== S.v || this.fleckAlles) { this.flSv = S.v; const alt = this.fleckAlles ? null : this.flW, neu = this.flW = new Map(), GR = this.wegGr = new Map(); for (const w of S.wege) { let k = w.key; while (neu.has(k)) k += '+'; neu.set(k, { w, h: this.wegSiegel(w) }); w.siegel = k + ':' + neu.get(k).h; const m = w.P[w.P.length >> 1], g = Math.floor(m.x / 3000) + ',' + Math.floor(m.y / 3000); w.gr = g; (GR.get(g) || GR.set(g, []).get(g)).push(w); } if (alt) for (const [A, B] of [[neu, alt], [alt, neu]]) for (const [k, q] of A) if (B.get(k)?.h !== q.h) for (const p of q.w.P) this.fleckAuf(p.x, p.y); }
  },
  /* Baut ein Stück oder holt das letzte Ergebnis hervor. listen: Sammellisten, in die das Stück schreibt */
  stueck(name, sig, listen, put, fn) {
    const C = this.stC ||= new Map(), c = C.get(name), L = listen.map(l => l.length), rein = Array.prototype.push;
    if (c && !this.fleckAlles && c.sig === sig && !this.trifft(c.z)) { c.gen = this.netzV; for (const o of c.netze) this.netzG.add(o); for (const q of c.box) put(...q); c.listen.forEach((l, i) => { for (const q of l) rein.call(listen[i], q); }); return { alt: c, neu: c, gleich: true }; }
    if (c) this.abWeg(c); const n0 = this.netzG.children.length, box = [], vor = this.frageZ, z = this.frageZ = new Set(); fn((...q) => { box.push(q); put(...q); }); this.frageZ = vor;
    const netze = this.netzG.children.slice(n0), neu = { sig, z, gen: this.netzV, netze, box, listen: listen.map((l, i) => Array.prototype.slice.call(l, L[i])) }; for (const o of netze) o.userData.ab = name; C.set(name, neu); return { alt: c, neu, gleich: false };
  },
  fleckEnde() { for (const [k, c] of this.stC || []) if (c.gen !== this.netzV) { this.abWeg(c); this.stC.delete(k); } this.fleckOk = true; },
  abWeg(c) { for (const o of c.netze) { this.netzG.remove(o); this.teilenWeg(o); if (!o.userData.fest) o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); } },
  gleisFrage(zelle, K) { // Abfragen ans Gleisnetz
    this.nahGleis = (x, y) => { if (this.frageZ) this.frage(x, y); return zelle.has(Math.round(x / K) + ',' + Math.round(y / K)); }; const S = new Map(); for (const [k, L] of this.glZ) { let h = 0; for (const p of L) h = (Math.imul(h, 31) + (p.x * 50 | 0) * 7 + (p.y * 50 | 0) * 13 + (p.z * 50 | 0)) | 0; S.set(k, h); }
    this.fleckMenge('flS', S, k => { const X = Math.floor((k + 2048) / 4096); this.fleckAuf(X * 24 + 12, (k - X * 4096) * 24 + 12); }); this.fleckGleis(zelle, 'flG');
  },
  teilenWeg(o) { for (const c of o.userData.teile || []) { if (c.isInstancedMesh) c.dispose(); else c.geometry.dispose(); } o.userData.teile = null; },
  teilen() { // nach jedem Neubau des Netzes
    const T = this.teile = [], je = new Map(), leer = this.gLeer ||= new THREE.BufferGeometry(); this.warm = [];
    for (const o of [...this.netzG.children]) {
      if (o.userData.teile) { T.push(...o.userData.teile); continue; }
      if (!o.geometry?.attributes?.position || o.frustumCulled || o === this.arme || o === this.blink || o === this.segel || o === this.schiff || Array.isArray(o.material)) continue;
      const g = o.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3, halter = L => { for (const c of L) { c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.renderOrder = o.renderOrder; c.matrixAutoUpdate = false; o.add(c); T.push(c); this.warm.push(c); } o.userData.teile = L; o.layers.mask = 0; };
      if (o.isLineSegments) {
        const K = TEIL.G, P = g.attributes.position.array, Z = new Map(); if (g.index || P.length < 6000) continue; for (let i = 0; i < P.length; i += 6) { const k = Math.floor(P[i] / K) * 4096 + Math.floor(P[i + 2] / K); (Z.get(k) || Z.set(k, []).get(k)).push(P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4], P[i + 5]); }
        halter([...Z.values()].map(l => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); h.computeBoundingSphere(); const c = new THREE.LineSegments(h, o.material); c.userData = { S: h.boundingSphere, gr: 0 }; return c; })); g.dispose(); o.geometry = leer;
      } else if (o.isInstancedMesh) {
        if (!o.count) continue; const L = [], fern = this.fernForm(g); let gr = 0; g.boundingSphere || g.computeBoundingSphere(); const M = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) for (let c = 0; c < 3; c++) gr = Math.max(gr, Math.hypot(M[i * 16 + c * 4], M[i * 16 + c * 4 + 1], M[i * 16 + c * 4 + 2]));
        for (const [A, B, n] of this.teilInst(o, tri * o.count < 1500 ? TEIL.I * 4 : TEIL.I)) { let S = null; for (const f of fern ? [g, fern] : [g]) { const c = new THREE.InstancedMesh(f, o.material, 0); c.count = n; c.instanceMatrix = A; if (B) c.instanceColor = B; if (!S) { c.computeBoundingSphere(); S = c.boundingSphere; } else c.boundingSphere = S; c.userData = { S, gr: g.boundingSphere.radius * gr * 2, ab: f === g ? 0 : 1, bis: f === g && fern ? 1 : 0 }; L.push(c); } }
        halter(L);
      } else if (o.isMesh) {
        if (!g.attributes.position.count) continue; let G = je.get(g); if (G === undefined) je.set(g, G = tri > 1200 ? this.teilGeo(g, TEIL.G) : null);
        if (!G) { if (!g.boundingSphere) { g.computeBoundingSphere(); g.boundingSphere.radius += TEIL.rand; } o.frustumCulled = true; continue; }
        halter(G.map(h => { const c = new THREE.Mesh(h, o.material); c.userData = { S: h.boundingSphere, gr: o.material === this.mSch ? 1.5 : 0 }; return c; })); g.dispose(); o.geometry = leer;
      }
    }
    this.S.matrixAutoUpdate = false; for (const G of [this.netzG, this.landG, this.sigG]) { G.matrixWorldAutoUpdate = false; G.updateMatrixWorld(true); } // Festes nicht in jedem Bild neu berechnen
  },
  fernForm(g) { // einfachere Form für die Ferne, falls vorhanden
    if (g === this.gStap) return this.gStapF ||= (() => { const f = new Geo(), Q = (...a) => Welt.quader(f, ...a); Q(0, 1.3, 0, 11.9, 2.52, 2.38, '#f4f4f4'); for (const x of [-5.95, 5.95]) for (const z of [-1.12, 1.12]) Q(x, 1.3, z, .16, 2.6, .2, '#c4c4c4'); return f.bau(); })();
    const i = (this.wagP || []).indexOf(g); return i < 0 ? null : (this.wagF ||= [])[i] ||= wagenForm(PKW[i], i, 2);
  },
  teilSicht(C) { // je Bild, vor dem Zeichnen
    const a = 2 * Math.tan(C.fov * Math.PI / 360) / (this.h * this.prMax), p = C.position, nah = this.nahD = 5 / a / 16, s = this.uS.value, L = this.teilK, neu = !L || this.teilN !== this.teile || Math.abs(L[3] - s) > .02 || L[4] !== a || Math.hypot(L[0] - p.x, L[1] - p.y, L[2] - p.z) > 4;
    if (neu) { this.teilK = [p.x, p.y, p.z, s, a]; this.teilN = this.teile; }
    if (this.dreZ) this.dreZ.visible = this.px < 1.8;
    if (neu) for (const c of this.teile || []) { const u = c.userData, S = u.S, m = S.center, d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) - S.radius; c.visible = !(u.gr && d > 0 && u.gr * (c.isInstancedMesh ? 1 : s) < d * a * .9) && (u.ab ? d >= nah : !u.bis || d < nah); }
    for (const c of this.warmL || []) c.frustumCulled = true; this.warmL = this.warm?.length ? this.warm.splice(0, 3) : null; if (this.warmL) for (const c of this.warmL) { c.frustumCulled = false; c.visible = true; this.teilK = null; } // Vorrat: laufend ein paar Kacheln auf die Grafikkarte legen, damit das Schwenken nicht stockt
    (this.fru ||= new THREE.Frustum()).setFromProjectionMatrix((this.fruM ||= new THREE.Matrix4()).multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse));
  },
  imBild(x, y, z, r) { const P = this.fru?.planes; if (!P) return true; for (const e of P) if (e.normal.x * x + e.normal.y * y + e.normal.z * z + e.constant < -r) return false; return true; },
};
Object.assign(Welt.prototype, Kacheln);
