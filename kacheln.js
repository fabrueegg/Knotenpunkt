'use strict';
/* Knotenpunkt – Netzbild in Kacheln: gezeichnet wird nur, was im Bild liegt und grösser als ein Bildpunkt ist.
   Das ursprüngliche Objekt bleibt als Halter stehen (Sichtbarkeit wie bisher), zeichnet selbst aber nichts mehr. */
const LEER = new Float32Array(0);
const abdruck = (a, h, n = a.length) => { const q = new Uint32Array(a.buffer, a.byteOffset, n); for (let i = 0; i < n; i++) h = Math.imul(h ^ q[i], 16777619); return h ^ h >>> 15; };
const inhalt = c => { // Kennung nach Inhalt: nach einem Umbau bleibt, was gleich aussieht, auf der Grafikkarte liegen
  const u = c.userData; if (u.inh) return u.inh; let h = 2166136261, n; if (c.isInstancedMesh) { n = c.count; h = abdruck(c.instanceMatrix.array, h, n * 16); if (c.instanceColor) h = abdruck(c.instanceColor.array, h, n * 3); } else { const A = c.geometry.attributes; n = A.position.count + '/' + (c.geometry.index?.count || 0); for (const k in A) if (k !== 'normal') h = abdruck(A[k].array, h); } return u.inh = h + ':' + n; };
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
  fleckGleis(zelle, name) { this.fleckMenge(name, new Map([...zelle].map(k => [k, 1])), k => this.fleckAuf(zi(k) * 14, zj(k) * 14)); },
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
  abWeg(c) { if (this.wegL) return void this.wegL.push(c); for (const o of c.netze) { o.removeFromParent(); this.teilenWeg(o); if (!o.userData.fest) o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); } },
  gleisFrage(zelle, K) { // Abfragen ans Gleisnetz
    this.nahGleis = (x, y) => { if (this.frageZ) this.frage(x, y); return zelle.has(zk(Math.round(x / K), Math.round(y / K))); }; const S = new Map(); for (const [k, L] of this.glZ) { let h = 0; for (const p of L) h = (Math.imul(h, 31) + (p.x * 50 | 0) * 7 + (p.y * 50 | 0) * 13 + (p.z * 50 | 0)) | 0; S.set(k, h); }
    this.fleckMenge('flS', S, k => { const X = Math.floor((k + 2048) / 4096); this.fleckAuf(X * 24 + 12, (k - X * 4096) * 24 + 12); }); this.fleckGleis(zelle, 'flG');
  },
  teilenWeg(o) { for (const c of o.userData.teile || []) { if (c.isInstancedMesh) c.dispose(); else c.geometry.dispose(); } o.userData.teile = null; },
  *teilen() { // nach jedem Neubau des Netzes
    const pause = takter(), T = [], je = new Map(), leer = this.gLeer ||= new THREE.BufferGeometry(), da = o => o.userData.teile || o.userData.ganz, spaet = [];
    for (const o of [...this.netzG.children]) { if (da(o)) continue; if (o.userData.ab === 'gleis') { spaet.push(o); continue; } if (pause()) yield; this.zerlege(o, je, leer); }
    for (const o of this.netzG.children) for (const c of o.userData.teile || (o.userData.ganz ? [o] : [])) { if (pause()) yield; inhalt(c); }
    yield; for (const o of spaet) this.zerlege(o, je, leer); // neue Gleise sind schon zu sehen, darum erst jetzt, ohne Unterbruch bis zum Schluss
    for (const o of this.netzG.children) if (da(o)) T.push(o);
    this.buendeln(T);
    this.S.matrixAutoUpdate = false; for (const G of [this.netzG, this.landG, this.sigG, this.bundG]) { G.matrixWorldAutoUpdate = false; G.updateMatrixWorld(true); } // Festes nicht in jedem Bild neu berechnen
  },
  zerlege(o, je, leer) { // ein Objekt in Kacheln teilen
      if (!o.geometry?.attributes?.position || o.frustumCulled && o.material !== this.mMark || o === this.arme || o === this.blink || o === this.segel || o === this.schiff || Array.isArray(o.material)) return;
      const g = o.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3, halter = L => { for (const c of L) { c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.renderOrder = o.renderOrder; c.matrixAutoUpdate = false; c.layers.mask = 0; c.visible = false; o.add(c); } o.userData.teile = L; o.layers.mask = 0; };
      if (o.isLineSegments) {
        const K = TEIL.G, P = g.attributes.position.array, Z = new Map(); if (g.index || P.length < 6000) return; for (let i = 0; i < P.length; i += 6) { const k = Math.floor(P[i] / K) * 4096 + Math.floor(P[i + 2] / K); (Z.get(k) || Z.set(k, []).get(k)).push(P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4], P[i + 5]); }
        halter([...Z.values()].map(l => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); h.computeBoundingSphere(); const c = new THREE.LineSegments(h, o.material); c.userData = { S: h.boundingSphere, gr: 0 }; return c; })); g.dispose(); o.geometry = leer;
      } else if (o.isInstancedMesh) {
        if (!o.count) return; const L = [], fern = this.fernForm(g); let gr = 0; g.boundingSphere || g.computeBoundingSphere(); g.boundingBox || g.computeBoundingBox(); const mass = g.boundingBox.getSize(new THREE.Vector3()).toArray(), M = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) for (let c = 0; c < 3; c++) gr = Math.max(gr, mass[c] * Math.hypot(M[i * 16 + c * 4], M[i * 16 + c * 4 + 1], M[i * 16 + c * 4 + 2]));
        for (const [A, B, n] of this.teilInst(o, tri * o.count < 1500 ? TEIL.I * 4 : TEIL.I)) { let S = null; for (const f of fern ? [g, fern] : [g]) { const c = new THREE.InstancedMesh(f, o.material, 0); c.count = n; c.instanceMatrix = A; if (B) c.instanceColor = B; if (!S) { c.computeBoundingSphere(); S = c.boundingSphere; } else c.boundingSphere = S; c.userData = { S, gr, ab: f === g ? 0 : 1, bis: f === g && fern ? 1 : 0 }; L.push(c); } }
        halter(L);
      } else if (o.isMesh) {
        if (!g.attributes.position.count) return; let G = je.get(g); if (G === undefined) je.set(g, G = tri > 1200 ? this.teilGeo(g, TEIL.G) : null);
        if (!G) { if (!g.boundingSphere) { g.computeBoundingSphere(); g.boundingSphere.radius += TEIL.rand; } o.frustumCulled = true; o.userData.ganz = 1; o.layers.mask = 0; return; }
        halter(G.map(h => { const c = new THREE.Mesh(h, o.material); c.userData = { S: h.boundingSphere, gr: o.material === this.mSch ? 1.5 : 0 }; return c; })); g.dispose(); o.geometry = leer;
      }
  },
  /* Kacheln verschiedener Stücke mit gleichem Material zu einem Zeichenaufruf zusammenlegen. Neu gemischt wird nur, was sich geändert hat. */
  buendeln(Q) {
    const alt = this.bund || new Map(), neu = this.bund = new Map(), G = new Map(), nah = new Set(this.nahG), str = new Set(this.strNah), Z = 3200, W = new Map([[this.mMark, 1.2], [this.mSch, 1.5], [this.mDraht, 4], [this.mLtg, 6]]); if (!this.bundG) this.S.add(this.bundG = new THREE.Group());
    for (const o of Q) for (const c of o.userData.teile || [o]) {
      const g = c.geometry, u = c.userData, S = u.S || g.boundingSphere, gr = u.gr || W.get(o.material) || 0, k = [nah.has(o) ? 'n' : str.has(o) ? 's' : '', c.isInstancedMesh ? 'i' + g.id + (c.instanceColor ? 'f' : '') : (c.isMesh ? 'm' : 'l') + Object.keys(g.attributes), o.material.id, o.castShadow, o.receiveShadow, o.renderOrder, u.teile ? '' : u.ab === 1, u.bis || 0, gr ? Math.ceil(Math.log2(gr)) : '', Math.floor(S.center.x / Z), Math.floor(S.center.z / Z)].join('|');
      (G.get(k) || G.set(k, { L: [], S: [], o, gr: 0 }).get(k)).L.push(c); const E = G.get(k); E.S.push(S); E.gr = Math.max(E.gr, gr);
    }
    const T = this.teile = [], F = []; for (const [k, E] of G) { const sig = E.L.map(inhalt).join(), a = alt.get(k); if (a?.sig === sig) { neu.set(k, a); alt.delete(k); T.push(a.m); continue; } const m = this.mischen(E, k); neu.set(k, { sig, m }); this.bundG.add(m); T.push(m); F.push(m); }
    for (const a of alt.values()) { this.bundG.remove(a.m); if (a.m.isInstancedMesh) a.m.dispose(); else a.m.geometry.dispose(); }
    if (!this.behalten) for (const m of F) for (const a of m.isInstancedMesh ? [m.instanceMatrix, m.instanceColor] : Object.values(m.geometry.attributes)) a?.onUpload(function () { this.array = LEER; }); // liegt jetzt auf der Grafikkarte, die Stücke selbst bleiben für den nächsten Umbau
    this.warm = [...(this.warm || []).filter(m => m.parent), ...F];
  },
  mischen({ L, S, o, gr }, k) {
    if (o.material.transparent) o.material.forceSinglePass = true; // flache Flächen: ein Durchgang reicht
    const c0 = L[0]; let m, B = S[0]; if (L.length > 1) { const x = new THREE.Box3(); for (const s of S) for (const v of [-s.radius, s.radius]) x.expandByPoint(new THREE.Vector3(s.center.x + v, s.center.y + v, s.center.z + v)); B = new THREE.Sphere(x.getCenter(new THREE.Vector3()), 0); for (const s of S) B.radius = Math.max(B.radius, B.center.distanceTo(s.center) + s.radius); }
    const zus = (A, n) => { if (A.length < 2) return A[0]; const R = new A[0].constructor(n); let i = 0; for (const a of A) { R.set(a, i); i += a.length; } return R; };
    if (c0.isInstancedMesh) {
      let n = 0; for (const c of L) n += c.count; m = new THREE.InstancedMesh(c0.geometry, o.material, 0); m.count = n; m.boundingSphere = B;
      m.instanceMatrix = new THREE.InstancedBufferAttribute(zus(L.map(c => c.instanceMatrix.array.subarray(0, c.count * 16)), n * 16), 16); if (c0.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(zus(L.map(c => c.instanceColor.array.subarray(0, c.count * 3)), n * 3), 3);
    } else {
      const g = new THREE.BufferGeometry(); {
        let nv = 0, ni = 0; for (const c of L) { const q = c.geometry; nv += q.attributes.position.count; ni += q.index ? q.index.count : 0; }
        for (const [name, a] of Object.entries(c0.geometry.attributes)) g.setAttribute(name, new THREE.BufferAttribute(zus(L.map(c => c.geometry.attributes[name].array), nv * a.itemSize), a.itemSize, a.normalized));
        if (ni) { const I = new (nv < 65536 ? Uint16Array : Uint32Array)(ni); let i = 0, v = 0; for (const c of L) { const q = c.geometry, x = q.index.array; for (let j = 0; j < x.length; j++) I[i++] = x[j] + v; v += q.attributes.position.count; } g.setIndex(new THREE.BufferAttribute(I, 1)); }
        g.boundingSphere = B;
      } m = c0.isMesh ? new THREE.Mesh(g, o.material) : new THREE.LineSegments(g, o.material);
    }
    m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.matrixAutoUpdate = false; const u = c0.userData; m.userData = { S: B, gr, ab: u.S ? u.ab : 0, bis: u.S ? u.bis : 0, kl: k[0] === 'n' ? 1 : k[0] === 's' ? 2 : 0 }; return m;
  },
  vorwaermen(N, bewegt) { // hinter der Ladeanzeige einmal alles zeichnen, damit Programme, Formen und Texturen schon auf der Grafikkarte liegen
    const k = { ...this.k }, voll = [...this.teile || [], ...this.bMesh || []]; let S = null, b = 1e9; for (const s of N.stations.values()) { const d = Math.hypot(s.x - k.x, s.y - k.y); if (s.typ === 'P' && d < b) { b = d; S = s; } }
    this.alles = true; for (const m of voll) m.frustumCulled = false;
    for (let i = 0; i < 6; i++) { Object.assign(this.k, { x: S ? S.x : k.x, y: S ? S.y : k.y, d: 60, p: .2, yaw: 1.2, f: null }); bewegt(); if (!i) { for (const o of [this.regen, this.flocken, this.sterne, this.keil]) if (o) o.visible = true; if (this.keil) this.keil.count ||= 1; } this.bild(N); if (!i) { this.alles = false; for (const m of voll) m.frustumCulled = true; this.warm = []; for (const Z of this.wK || []) Z.st = -1; } this.teilK = this.bK = null; }
    Object.assign(this.k, k); bewegt(); this.bild(N);
  },
  bundNeu() { for (const a of this.bund?.values() || []) { this.bundG.remove(a.m); if (a.m.isInstancedMesh) a.m.dispose(); else a.m.geometry.dispose(); } this.bund = new Map(); this.warm = []; if (!this.lauf) for (const _ of this.teilen()); }, // nach verlorener Grafikkarte
  fernForm(g) { // einfachere Form für die Ferne, falls vorhanden
    if (g === this.gStap) return this.gStapF ||= (() => { const f = new Geo(), Q = (...a) => Welt.quader(f, ...a); Q(0, 1.3, 0, 11.9, 2.52, 2.38, '#f4f4f4'); for (const x of [-5.95, 5.95]) for (const z of [-1.12, 1.12]) Q(x, 1.3, z, .16, 2.6, .2, '#c4c4c4'); return f.bau(); })();
    const i = (this.wagP || []).indexOf(g); return i < 0 ? null : (this.wagF ||= [])[i] ||= wagenForm(PKW[i], i, 2);
  },
  teilSicht(C) { // je Bild, vor dem Zeichnen
    const a = 2 * Math.tan(C.fov * Math.PI / 360) / (this.h * this.prMax), p = C.position, nah = this.nahD = 5 / a / 16, s = this.uS.value, L = this.teilK, na = this.px < .9, sn = this.px < .6, neu = !L || L[5] !== na || L[6] !== sn || this.teilN !== this.teile || Math.abs(L[3] - s) > .02 || L[4] !== a || Math.hypot(L[0] - p.x, L[1] - p.y, L[2] - p.z) > 4;
    if (neu) { this.teilK = [p.x, p.y, p.z, s, a, na, sn]; this.teilN = this.teile; }
    if (this.dreZ) this.dreZ.visible = this.px < 1.8;
    if (neu) for (const c of this.teile || []) { const u = c.userData, S = u.S, m = S.center, d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) - S.radius; c.visible = !(u.kl === 1 && !na || u.kl === 2 && !sn) && !(u.gr && d > 0 && u.gr * (c.isInstancedMesh ? 1 : s) < d * a * .9) && (u.ab ? d >= nah : !u.bis || d < nah); }
    if (this.alles) for (const c of this.teile || []) c.visible = true;
    if (neu && this.tafG) for (const m of this.tafG.children) m.visible = Math.hypot(m.position.x - p.x, m.position.y - p.y, m.position.z - p.z) < 1200;
    for (const c of this.warmL || []) c.frustumCulled = true; this.warmL = this.warm?.length ? this.warm.splice(0, 3) : null; if (this.warmL) for (const c of this.warmL) { c.frustumCulled = false; c.visible = true; this.teilK = null; } // Vorrat: laufend ein paar Kacheln auf die Grafikkarte legen, damit das Schwenken nicht stockt
    (this.fru ||= new THREE.Frustum()).setFromProjectionMatrix((this.fruM ||= new THREE.Matrix4()).multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse));
    for (const Z of this.wK || []) if (this.alles) { Z.G.visible = true; for (const m of Z.L) m.visible = m.count > 0; } else if (Z.an) Z.G.visible = this.imBild(Z.x, Z.z, Z.y, Z.r); // Wald: ganze Kacheln ausserhalb des Bildes überspringen
  },
  imBild(x, y, z, r) { const P = this.fru?.planes; if (!P) return true; for (const e of P) if (e.normal.x * x + e.normal.y * y + e.normal.z * z + e.constant < -r) return false; return true; },
};
Object.assign(Welt.prototype, Kacheln);
