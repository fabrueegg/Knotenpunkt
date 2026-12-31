/* Darstellung: Landschaft, Gleise, Signale, Züge. Liest den Zustand aus sim.js, ändert ihn nie. */
'use strict';
const F = { dunst: '#dbe6ea', perron: '#c6c2ba', stein: '#b5ab98', beton: '#bcbbb5', rot: '#d8232a', gruen: '#2fd06a', orange: '#ffa51f' };
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- Signalbilder (Typ L und N, vereinfacht) ---------- */
let SYS = 'L';
function malSignal(kind, b) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 256; const x = c.getContext('2d');
  const platte = (X, Y, w, h, r, rand) => { x.beginPath(); x.roundRect(X, Y, w, h, r); x.fillStyle = '#14161a'; x.fill(); x.lineWidth = rand; x.strokeStyle = '#fff'; x.stroke(); };
  const L = (X, Y, f, r = 13) => { x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = f || '#33373e'; x.fill(); };
  const R = '#ff2b2b', G = F.gruen, O = F.orange;
  if (SYS === 'N') {
    const v = kind === 'V'; let col, z = '';
    if (!v && b.h === 0) col = R; else if (b.v === 'W') col = O; else if (b.v && b.v !== 1) { col = O; z = b.v / 10; } else { col = G; if (b.h && b.h !== 1) z = b.h / 10; }
    if (v) platte(6, 150, 84, 100, 3, 5); else platte(6, 100, 84, 150, 40, 5);
    const y = v ? 180 : 150; L(48, y, col, 20);
    if (z !== '') { x.fillStyle = col === O ? O : G; x.font = 'bold 48px Arial'; x.textAlign = 'center'; x.fillText(z, 48, y + 64); }
    return c;
  }
  if (kind !== 'V') {
    const y0 = kind === 'K' ? 4 : 92; platte(18, y0, 60, 158, 26, 4); const y = i => y0 + 22 + i * 28.5, h = b.h;
    L(48, y(0), h && G); L(48, y(1), h === 0 && R); L(48, y(2), h === 40 && O); L(48, y(3), (h === 60 || h === 90) && G); L(48, y(4), h === 90 && G);
  }
  if (kind !== 'H') {
    const v = b.v; platte(6, 168, 84, 84, 5, 5);
    L(28, 190, (v === 'W' || (v && v !== 1)) && O, 12); L(68, 190, v && v !== 'W' && G, 12); L(28, 230, v && (v === 1 || v === 60 || v === 90) && G, 12); L(68, 230, v === 'W' ? O : v === 90 && G, 12);
  }
  return c;
}


const MOBIL = matchMedia('(pointer:coarse)').matches;
/* ---------- Texturen, alle zur Laufzeit gezeichnet ---------- */
function halbiert(t) { // Handy: das Bild ist nie so gross, dass die volle Feinheit zu sehen wäre, und der Speicher ist knapp
  const c = t?.image; if (!MOBIL || !c?.getContext || c.width < 512 || t.userData.klein) return t; t.userData.klein = 1; t.image = leinwand(c.width / 2, c.height / 2, (x, w, h) => { x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); }); c.width = c.height = 1; t.needsUpdate = true; return t;
}
function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
function tex(c, rep, srgb = true) { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const korn = (x, w, h, n, farben, r, g) => { for (let i = 0; i < n; i++) { x.fillStyle = farben[r() * farben.length | 0]; const s = g * (.5 + r()); x.fillRect(r() * w, r() * h, s, s * (.7 + r() * .6)); } };
function texSchotter() { // quer 5.8 m, längs 2.4 m = 4 Schwellen
  return tex(leinwand(512, 256, (x, w, h) => {
    const r = rnd(5); x.fillStyle = '#77706a'; x.fillRect(0, 0, w, h); korn(x, w, h, 9000, ['#8d867e', '#5f5954', '#9c958c', '#6d655f', '#4d4844', '#857b70'], r, 6);
    for (let i = 0; i < 4; i++) { const y = i * 64 + 18, a = w * .275, b = w * .45; x.fillStyle = '#0004'; x.fillRect(a - 3, y + 24, b + 6, 7); x.fillStyle = '#aba69c'; x.fillRect(a, y, b, 25); x.fillStyle = '#c0bbb1'; x.fillRect(a, y, b, 6); for (const k of [.37, .63]) { x.fillStyle = '#4c4540'; x.fillRect(w * k - 13, y + 3, 26, 18); } }
    const g = x.createLinearGradient(w * .3, 0, w * .7, 0); for (const [p, c] of [[0, '#5a402800'], [.17, '#5a402866'], [.34, '#5a402822'], [.66, '#5a402822'], [.83, '#5a402866'], [1, '#5a402800']]) g.addColorStop(p, c); x.fillStyle = g; x.fillRect(w * .3, 0, w * .4, h);
  }), true);
}
function texKorn() { return tex(leinwand(256, 256, (x, w, h) => { const r = rnd(9); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let k = 40; k > 2; k /= 2) for (let i = 0; i < 9000 / k; i++) { const a = r() * w, b = r() * h, v = r() < .5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},.09)`; for (const u of [0, w]) for (const q of [0, h]) { x.beginPath(); x.ellipse(a - u + (a < w / 2 ? w : 0) * (u ? 1 : 0), b - q + (b < h / 2 ? h : 0) * (q ? 1 : 0), k * .5, k * .35, r() * 3, 0, 7); x.fill(); } } }), true, false); }
function texFassade() { return tex(leinwand(256, 128, (x, w, h) => { const r = rnd(3); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); korn(x, w, h, 500, ['#0000000a', '#00000006'], r, 9); x.fillStyle = '#c9c2b6'; x.fillRect(0, h - 9, w, 9); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const a = 16 + i * 48, b = 16 + j * 54; if (i === 2 && j) { x.fillStyle = '#6b4a34'; x.fillRect(a, b + 4, 24, 48); continue; } x.fillStyle = ['#7d4b3a', '#4e6b55'][j]; x.fillRect(a - 8, b, 8, 32); x.fillRect(a + 24, b, 8, 32); x.fillStyle = '#efece5'; x.fillRect(a - 1, b - 2, 26, 36); x.fillStyle = '#3b4650'; x.fillRect(a + 1, b, 22, 32); x.fillStyle = '#efece5'; x.fillRect(a + 11, b, 2, 32); } })); }
function texStein() { return tex(leinwand(256, 256, (x, w, h) => { const r = rnd(11); x.fillStyle = '#8d8678'; x.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const v = 150 + r() * 70 | 0; x.fillStyle = `rgb(${v},${v - 6},${v - 20})`; x.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); } }), true); }
function texHimmel() { return tex(leinwand(1024, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h * .53); g.addColorStop(0, '#3f7fbf'); g.addColorStop(.55, '#86b4d8'); g.addColorStop(.9, '#cfe0e9'); g.addColorStop(1, F.dunst); x.fillStyle = g; x.fillRect(0, 0, w, h); const r = rnd(31); for (let i = 0; i < 26; i++) { const a = r() * w, b = h * (.2 + r() * .24), s = 14 + r() * 34; for (let j = 0; j < 16; j++) { const X = a + (r() - .5) * s * 4, Y = b + (r() - .6) * s * .5, R = s * (.3 + r() * .5), q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } } })); }

/* ---------- Sammler für Streifen-Geometrie ---------- */
class Geo {
  constructor() { this.p = []; this.o = []; this.u = []; this.c = []; this.i = []; this.C = new THREE.Color(); this.fc = new Map(); }
  farbe(f) { let c = this.fc.get(f); if (!c) { this.C.set(f); c = [this.C.r, this.C.g, this.C.b]; this.fc.set(f, c); } return c; }
  v(x, y, z, u = 0, w = 0, f = '#fff', ox = 0, oz = 0) { this.p.push(x, y, z); this.o.push(ox, oz); this.u.push(u, w); const c = this.farbe(f); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  viereck(P, f, uv) { const n = P.map((q, i) => this.v(q[0], q[1], q[2], uv?.[i][0] || 0, uv?.[i][1] || 0, f)); this.quad(...n); }
  streifen(reihen, zu) { for (let k = 1; k < reihen.length; k++) for (let j = 1; j < reihen[k].length; j++) this.quad(reihen[k - 1][j - 1], reihen[k - 1][j], reihen[k][j], reihen[k][j - 1]); }
  bau() { const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); A('position', this.p, 3); A('off', this.o, 2); A('uv', this.u, 2); A('color', this.c, 3); g.setIndex(this.i); g.setAttribute('normal', new THREE.BufferAttribute(Geo.normalen(g.attributes.position.array, g.index.array), 3)); return g; }
  static normalen(p, ix) { // wie computeVertexNormals, aber direkt auf den Zahlenfeldern
    const n = new Float32Array(p.length); for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = p[c] - p[b], y = p[c + 1] - p[b + 1], z = p[c + 2] - p[b + 2], u = p[a] - p[b], v = p[a + 1] - p[b + 1], w = p[a + 2] - p[b + 2], X = y * w - z * v, Y = z * u - x * w, Z = x * v - y * u; n[a] += X; n[a + 1] += Y; n[a + 2] += Z; n[b] += X; n[b + 1] += Y; n[b + 2] += Z; n[c] += X; n[c + 1] += Y; n[c + 2] += Z; }
    for (let i = 0; i < n.length; i += 3) { const l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n;
  }
}

/* Böschungen tragen denselben Stoff wie das Gelände: Gras, Fels, Blumen und Schnee laufen ohne Naht weiter */
class Hang extends Geo {
  constructor() { super(); this.a = []; const l = f => new THREE.Color(f).toArray(); this.tal = l('#8fae5d'); this.alp = l('#93a25f'); }
  pkt(x, y, z, st = .16) { const t = Math.max(0, Math.min(1, (y - 250) / 250)); this.p.push(x, y, z); for (let k = 0; k < 3; k++) this.c.push(this.tal[k] + (this.alp[k] - this.tal[k]) * t); this.c.push(1); this.a.push(0, st, 0, 0); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { const P = this.p, y = (a, b, c) => (P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3] - P[a * 3]) - (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]); for (const [q, r, s] of [[a, b, c], [a, c, d]]) if (y(q, r, s) >= 0) this.i.push(q, r, s); else this.i.push(q, s, r); } // immer nach oben gewandt
  bau() { const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); A('position', this.p, 3); A('color', this.c, 4); A('aN', this.a, 4); g.setIndex(this.i); g.setAttribute('normal', new THREE.BufferAttribute(Geo.normalen(g.attributes.position.array, g.index.array), 3)); return g; }
}
const EINSCHNITT = d => d < 5 ? d * 1.3 : 6.5 + (d - 5) * .7; // Breite einer Einschnittböschung: flach und begrünt, tiefer unten steiler Fels

// Schatten auf beidseitigen Flächen: der Versatz geht immer zur Sonne hin, sonst beschatten sie sich selbst
THREE.ShaderChunk.shadowmap_vertex = THREE.ShaderChunk.shadowmap_vertex.replace('shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );', '$&\n\t#if NUM_DIR_LIGHT_SHADOWS > 0\n\tif ( dot( shadowWorldNormal, vec3( directionalShadowMatrix[ 0 ][ 0 ].z, directionalShadowMatrix[ 0 ][ 1 ].z, directionalShadowMatrix[ 0 ][ 2 ].z ) ) > 0. ) shadowWorldNormal = - shadowWorldNormal;\n\t#endif');

class Welt {
  constructor(canvas) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    { const V = new WeakMap(), alt = R.renderBufferDirect; R.renderBufferDirect = function (c, s, g, m, o, x) { // Einzel- und Serienobjekte mit gleichem Material: je eine Spielart, sonst sucht three bei jedem Wechsel das Programm neu
      const k = o.isInstancedMesh ? o.instanceColor ? 2 : 1 : 0; let v = V.get(m); if (!v) V.set(m, v = [null, null, null]); if (!v[k]) v[k] = v.some(q => q === m) ? Object.create(m) : m; return alt.call(this, c, s, g, v[k], o, x); }; }
    canvas.addEventListener('webglcontextrestored', () => this.bundNeu());
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; this.pr = this.prMax = Math.min(devicePixelRatio, MOBIL ? 1.75 : 2); R.setPixelRatio(this.pr);
    const S = this.S = new THREE.Scene(); S.fog = new THREE.Fog(F.dunst, 4000, 20000); S.background = new THREE.Color(F.dunst);
    this.cam = new THREE.PerspectiveCamera(38, 1, 1, 60000); this.k = { x: 0, y: 0, z: 0, d: 2600, yaw: -.35, p: .75 };
    S.add(new THREE.HemisphereLight('#dcebf5', '#8a8f68', 1.5));
    const sun = this.sun = new THREE.DirectionalLight('#ffeccb', 2.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(MOBIL ? 1024 : 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .3; S.add(sun, sun.target);
    this.dom = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ map: texHimmel(), side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false })); this.dom.renderOrder = -30; this.dom.frustumCulled = false; S.add(this.dom);
    this.uB = { value: 1 }; this.uH = { value: 1 }; this.uS = { value: 1 }; this.str = new Strassen(); this.kreuzB = []; this.px = 1;
    this.netzG = new THREE.Group(); this.zugG = new THREE.Group(); this.sigG = new THREE.Group(); this.vor = new THREE.Group(); this.landG = new THREE.Group(); S.add(this.landG, this.netzG, this.zugG, this.sigG, this.vor);
    this.tex = new Map(); this.zm = new Map(); this.sm = new Map(); this.wm = new Map(); this.tun = new Map();
    const breit = this.breit = (m, u, hub) => { m.onBeforeCompile = s => { s.uniforms.uW = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 off;uniform float uW;').replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.x+=off.x*(uW-1.);transformed.z+=off.y*(uW-1.);transformed.y+=(uW-1.)*${hub};`); }; m.customProgramCacheKey = () => 'breit' + hub; return m; };
    const po = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, D = THREE.DoubleSide;
    this.mBett = breit(new THREE.MeshLambertMaterial({ map: texSchotter(), ...po }), this.uB, '1.6'); this.mBett.side = D;
    this.mSch = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#8a8a8a', side: D });
    this.mBau = new THREE.MeshLambertMaterial({ vertexColors: true, side: D }); this.mStein = new THREE.MeshLambertMaterial({ vertexColors: true, map: texStein(), side: D });
    this.mFahr = breit(new THREE.MeshBasicMaterial({ vertexColors: true, side: D, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), this.uH, '1.8');
    this.mUnter = breit(new THREE.MeshBasicMaterial({ vertexColors: true, side: D, transparent: true, opacity: .75, depthTest: false, depthWrite: false }), this.uH, '0.');
    this.mVor = breit(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthTest: false, depthWrite: false, side: D }), this.uB, '0.');
    const dyn = (m, o) => { const x = new THREE.Mesh(new THREE.BufferGeometry(), m); x.renderOrder = o; x.frustumCulled = false; S.add(x); return x; }; this.fahr = dyn(this.mFahr, 1); this.fahrU = dyn(this.mUnter, 6);
    const ueber = { depthTest: false, depthWrite: false, transparent: true };
    this.disc = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(ueber), 700); this.disc.renderOrder = 7; this.disc.frustumCulled = false; this.disc.count = 0; S.add(this.disc);
    this.knot = new THREE.InstancedMesh(new THREE.RingGeometry(.5, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd21f', ...ueber }), 400); this.knot.frustumCulled = false; this.knot.count = 0; this.knot.renderOrder = 8; S.add(this.knot);
    // Einschnitte: Deckel markiert die Öffnung im Gelände, zweiter Durchgang räumt dort die Tiefe
    this.mD1 = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: D, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    this.mD2 = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);gl_FragDepth=1.;}', colorWrite: false, depthFunc: THREE.AlwaysDepth, side: D, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp });
    this.mHaus = new THREE.MeshLambertMaterial({ map: texFassade() }); this.mDach = new THREE.MeshLambertMaterial({ color: '#8f4a38', flatShading: true });
    this.fTex = { felder: { value: texFelder() }, korn: { value: texKorn() }, gras: { value: texGras() }, fels: { value: texFels() }, laub: { value: texLaub() } }; this.baumBau(); this.gB = new THREE.BoxGeometry(1, 1, 1); this.mKies = breit(new THREE.MeshLambertMaterial({ map: texKies(), side: D }), this.uB, '1.6'); this.autoBau();
  }

  /* ---------- Netz neu aufbauen ---------- */
  /* Das Netzbild entsteht in Schritten. Beim Laden laufen sie am Stück, beim Bauen verteilt auf die nächsten Bilder:
     Das neue Gleis ist sofort zu sehen, das bisherige Bild bleibt stehen, bis alles Übrige fertig ist. */
  bauNetz(N) { this.bauFertig(); for (const _ of this.bauFolge(N)); }
  bauStart(N) { this.bauFertig(); this.lauf = this.bauFolge(N); this.lauf.next(); this.verstecke(); }
  bauTakt(ms) { const t = performance.now(); do { if (this.lauf.next().done) { this.lauf = null; return true; } } while (performance.now() - t < ms); this.verstecke(); return false; }
  bauFertig() { if (!this.lauf) return false; while (!this.lauf.next().done); this.lauf = null; return true; }
  verstecke() { for (const o of this.netzG.children) if (!o.userData.da) { o.userData.da = 1; if (o.userData.ab !== 'gleis') o.traverse(m => { this.neuV.push([m, m.layers.mask]); m.layers.mask = 0; }); } } // Halbfertiges noch nicht zeigen
  *bauFolge(N) {
    this.netzV = (this.netzV || 0) + 1; const bisher = this.netzG; for (const o of bisher.children) o.userData.da = 1; this.neuV = []; this.wegL = []; // Abgelöstes bleibt bis zum Schluss stehen
    this.gelaende(N);
    this.fleckStart(N); this.S.add(this.netzG = new THREE.Group());
    const E = [...N.edges.values()], add = (m, o) => { if (o) m.renderOrder = o; m.frustumCulled = false; this.netzG.add(m); return m; };
    // Stützpunkte je Gleis
    const Z = 8, hash = new Map(), hk = (i, j) => (i + 4096) * 8192 + j + 4096, P = new Map(), Zo = this.zonen(N); this.tun.clear();
    for (const e of E) {
      const n = Math.max(2, Math.ceil(e.len / 9)), L = [], O = Zo.ohne.get(e.id) || []; let S = Array.from({ length: n + 1 }, (_, i) => e.len * i / n); if (O.length) { for (const z of O) for (let k = 0, m = Math.max(1, Math.ceil((z.b - z.a) / 3)); k <= m; k++) S.push(z.a + (z.b - z.a) * k / m); S.sort((a, b) => a - b); S = S.filter((s, i) => !i || s - S[i - 1] > .02); }
      for (const s of S) { const q = Netz.at(e, s), p = { x: q.x, y: q.y, z: q.z, a: q.a, s, e: e.id, nx: -Math.sin(q.a), ny: Math.cos(q.a), H: N.H(q.x, q.y), t: N.bauart(q.z, q.x, q.y) }; p.oh = O.filter(z => s > z.a - .03 && s < z.b + .03); L.push(p); const k = hk(Math.floor(p.x / Z), Math.floor(p.y / Z)); (hash.get(k) || hash.set(k, []).get(k)).push(p); }
      P.set(e.id, L); this.tun.set(e.id, N.abschnitte(e).filter(a => a.t === 1));
    }
    const nachbarn = p => { const l = [0, 0], i = Math.floor(p.x / Z), j = Math.floor(p.y / Z); for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) for (const q of hash.get(hk(i + a, j + b)) || []) { if (q.e === p.e || Math.abs(q.z - p.z) > 5) continue; const dx = q.x - p.x, dy = q.y - p.y, o = dx * p.nx + dy * p.ny; if (Math.abs(dx * p.ny - dy * p.nx) > 5.5 || Math.abs(o) < .25 || Math.abs(o) > 15.5) continue; const k = o < 0 ? 0 : 1, w = Math.abs(o); if (!l[k] || w < l[k]) l[k] = w; } return l; };
    let bett, kies, sch, bau, stein, hang, deck, unter = []; const box = [], put = (x, y, z, a, sx, sy, sz, f) => box.push([x, y, z, a, sx, sy, sz, f]);
    const zelle = new Set(), K = 14, tief = (x, y, z) => { for (const q of this.tiefer(hash, Z, x, y)) if (q.z < z - 4) return true; return false; };
    const frei = this.endN = new Map(this.gleisenden(N).map(q => [q.n, q]));
    for (const L of P.values()) { let v = ''; for (const p of L) if (p.t !== 1) { const X = Math.round(p.x / K), Y = Math.round(p.y / K), k = zk(X, Y); if (k === v) continue; v = k; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) zelle.add(zk(X + a, Y + b)); } }
    // Gleise in Gruppen nach Gegend: neu gebaut wird nur, wo sich ein Gleis oder ein Nachbar geändert hat
    const alles = unter = [], alt = this.glC || new Map(), glC = this.glC = new Map(), fp = new Map(), GR = new Map(); for (const e of E) { const L = P.get(e.id); let h = 7; const m = v => { h = (Math.imul(h, 31) + (v * 100 | 0)) | 0; }, F = [1e9, 1e9, -1e9, -1e9]; for (const p of L) { m(p.x); m(p.y); m(p.z); m(p.H); m(p.t); m(p.s); for (const z of p.oh) { m(z.a); m(z.b); m((z.w ? 1 : 0) + (z.i ? 2 + (z.i[0] ? 4 : 0) + (z.i[1] ? 8 : 0) : 0)); } if (p.x < F[0]) F[0] = p.x; if (p.y < F[1]) F[1] = p.y; if (p.x > F[2]) F[2] = p.x; if (p.y > F[3]) F[3] = p.y; } for (const q of e.halte) { m(q.s0); m(q.s1); m(q.side); } m(frei.has(e.a) ? 1 : 0); m(frei.has(e.b) ? 1 : 0); fp.set(e.id, { h, F }); const q = L[L.length >> 1], k = Math.floor(q.x / 3000) + ',' + Math.floor(q.y / 3000); (GR.get(k) || GR.set(k, []).get(k)).push(e); }
    for (const [gk, EE] of GR) {
      const F = [1e9, 1e9, -1e9, -1e9]; for (const e of EE) { const f = fp.get(e.id).F; F[0] = Math.min(F[0], f[0] - 25); F[1] = Math.min(F[1], f[1] - 25); F[2] = Math.max(F[2], f[2] + 25); F[3] = Math.max(F[3], f[3] + 25); } let sig = EE.map(e => e.id).join() + '|'; for (const e of E) { const q = fp.get(e.id), f = q.F; if (f[0] < F[2] && f[2] > F[0] && f[1] < F[3] && f[3] > F[1]) sig += e.id + ':' + q.h + ','; }
      const c = alt.get(gk); if (c?.sig === sig && !this.fleckAlles && !this.trifft(c.z, this.fleckB)) { alt.delete(gk); glC.set(gk, c); for (const [id, L] of c.P) P.set(id, L); for (const o of c.netze) this.netzG.add(o); alles.push(...c.unter); box.push(...c.box); continue; }
      bett = new Geo(); kies = new Geo(); sch = new Geo(); bau = new Geo(); stein = new Geo(); hang = new Hang(); deck = []; unter = []; const b0 = box.length;
    for (const e of EE) {
      const L = P.get(e.id);
      for (const p of L) {
        const nb = nachbarn(p), gr = p.z - KOFFER; p.s2 = [-1, 1].map((k, i) => {
          if (p.oh.some(z => z.i?.[i])) return { w: 2.2, h: gr, eben: true, fix: true };
          if (nb[i]) return { w: Math.max(2.2, nb[i] / 2 + .3), h: gr, eben: true }; const halt = e.halte.some(h => h.side === k && p.s > h.s0 - 3 && p.s < h.s1 + 3), w0 = halt ? 7.4 : 3.5; let w = w0 + .5, h = gr;
          for (let q = 0; q < 3; q++) { h = N.H(p.x + p.nx * k * w, p.y + p.ny * k * w); w = Math.min(26, w0 + (h > gr ? EINSCHNITT(h - gr) : (gr - h) * 1.45)); } return { w, h, w0 };
        }); p.auf = p.t === 0 && p.s2.some(q => !q.eben && q.h > gr - .55) || p.t === 0 && p.H > gr - .5;
      }
      { const M = L.map((p, i) => [0, 1].map(k => { const l = L.slice(Math.max(0, i - 3), i + 4).filter(q => q.t === p.t).map(q => ({ ...q.s2[k], h: q.s2[k].h + p.z - q.z })).sort((a, b) => a.w - b.w); return p.s2[k].fix ? p.s2[k] : p.oh.length || l.some(q => q.eben) ? l[l.length >> 1] : p.s2[k]; })); L.forEach((p, i) => p.s2 = M[i]); }
      const R = (geo, p, o, dy, u, v, f, wx = 0) => geo.v(p.x + p.nx * o, p.z + dy, p.y + p.ny * o, u, v, f, p.nx * wx, p.ny * wx);
      let hl = [], hr = [], rb = [], rk = [], rs = [[], []], rl = [], rr = [], rd = []; const ab = () => { bett.streifen(rb); kies.streifen(rk); rk = []; rs.forEach(r => sch.streifen(r)); bau.streifen(rl); bau.streifen(rr); hang.streifen(hl); hang.streifen(hr); hl = []; hr = []; rb = []; rs = [[], []]; rl = []; rr = []; };
      L.forEach((p, i) => {
        const vor = L[i - 1], tunnelMitte = p.t === 1 && (!vor || vor.t === 1) && (!L[i + 1] || L[i + 1].t === 1); if (tunnelMitte) { ab(); if (rd.length) { deck.push(rd); rd = []; } return; }
        const v = p.s / 2.4, profil = [[-2.9, -KOFFER, 0], [-1.75, 0, .2], [1.75, 0, .8], [2.9, -KOFFER, 1]], in1 = p.oh.length > 0, nach = L[i + 1], mv = vor && vor.oh.some(z => p.oh.includes(z)), mn = nach && nach.oh.some(z => p.oh.includes(z));
        if (!in1 || !mv || !mn) { if (in1 && mv && !mn) { kies.streifen([...rk, profil.map(([o, y]) => R(kies, p, o, y, (p.x + p.nx * o) / 2.6, (p.y + p.ny * o) / 2.6, '#fff', o))]); rk = []; } if (!(in1 && mn && !vor)) rb.push(profil.map(([o, y, u]) => R(bett, p, o, y, u, v, '#fff', o))); if (in1 && mn && !mv) { bett.streifen(rb); rb = []; } }
        if (in1 && mn) rk.push(profil.map(([o, y]) => R(kies, p, o, y, (p.x + p.nx * o) / 2.6, (p.y + p.ny * o) / 2.6, '#fff', o)));
        { const w = z => z.w, iw = p.oh.some(w), wv = vor && vor.oh.some(z => z.w && p.oh.includes(z)), wn = nach && nach.oh.some(z => z.w && p.oh.includes(z)); if (!iw || !wv || !wn) { [-.76, .76].forEach((o, k) => rs[k].push([[-.11, 0, '#5b3d2c'], [-.05, .17, '#d6dade'], [.05, .17, '#d6dade'], [.11, 0, '#5b3d2c']].map(([d, y, f]) => R(sch, p, o + d, y, 0, 0, f)))); if (wn) { rs.forEach(q => sch.streifen(q)); rs = [[], []]; } } if (wv && !wn) { rs = rs.map(q => q.slice(-1)); } }
        if (p.t === 0) { const boesch = (q, k) => { const g = -KOFFER, w = Math.min(q.w, q.w0 || q.w); return [R(bau, p, k * 2.7, g, 0, 0, '#7f766b'), R(bau, p, k * w, g, 0, 0, q.eben ? '#857c6e' : '#8c8871'), R(bau, p, k * (q.eben ? q.w : w + .02), q.eben ? q.h - p.z : g - .02, 0, 0, '#857c6e')]; }; rl.push(boesch(p.s2[0], -1)); rr.push(boesch(p.s2[1], 1));
          const flanke = (i, k) => { const q = p.s2[i], g = -KOFFER, w = Math.min(q.w, q.w0 || q.w), H = q.h - p.z, tief = H > g, X = (o, y, st) => hang.pkt(p.x + p.nx * k * o, p.z + y, p.y + p.ny * k * o, st); if (q.eben) return vor?.t === 0 && vor.s2[i].eben && nach?.t === 0 && nach.s2[i].eben ? null : [0, .1, .3, .6, .9, 1, 1.01].map(t => X(w + (q.w - w) * t, g - .06, .16));
            const fels = tief && H - g > 7 ? .78 : .16, ende = q.w + (p.auf ? .02 : .9), un = p.auf ? H + .25 : Math.min(H, N.H(p.x + p.nx * k * ende, p.y + p.ny * k * ende) - p.z) - .4; return [[0, 0], [.1, .055], [.3, .28], [.6, .62], [.9, .945], [1, 1]].map(([t, s], j) => X(w + (q.w - w) * t, g + (H + (p.auf ? .25 : .04) - g) * s, j > 1 && j < 5 ? fels : .16)).concat(X(ende, un, .16)); };
          for (const [i, k, L] of [[0, -1, hl], [1, 1, hr]]) { const r = flanke(i, k); if (r) L.push(r); else { hang.streifen(L); L.length = 0; } }
        } else { bau.streifen(rl); bau.streifen(rr); hang.streifen(hl); hang.streifen(hr); rl = []; rr = []; hl = []; hr = []; }
        if (p.auf) rd.push(p); else if (rd.length) { rd.push(p); deck.push(rd); rd = []; }
        if (vor && vor.t !== p.t) { // Portal oder Widerlager
          const o = p.t === 0 ? p : vor, t = p.t === 0 ? vor : p, sg = p.t === 0 ? 1 : -1, tun = t.t === 1; const [l, r] = o.s2 || [], w1 = tun ? Math.min(12, l.w + 1) : l.w, w2 = tun ? Math.min(12, r.w + 1) : r.w, top = tun ? Math.max(o.H, t.H) - o.z + 1.2 : -KOFFER, un = tun ? -KOFFER : Math.min(l.h, r.h, o.H) - o.z - 1.5;
          const q = (a, b, vv = 0) => [o.x + o.nx * a - Math.cos(o.a) * sg * vv * -1, o.z + b, o.y + o.ny * a - Math.sin(o.a) * sg * vv * -1], T = Math.max(top, tun ? 9 : un + .5);
          if (o.t === 0) { const wi = s => Math.min(s.w, s.w0 || s.w), O = tun ? [[-w1, T], [w2, T]] : [[-w1 - .3, l.eben ? T : Math.min(T, l.h - o.z) + .12], [-wi(l), T + .12], [wi(r), T + .12], [w2 + .3, r.eben ? T : Math.min(T, r.h - o.z) + .12]]; // die Mauer folgt der Böschung
            for (let j = 1; j < O.length; j++) { const [a, A] = O[j - 1], [b, B] = O[j]; stein.viereck([q(a, Math.min(un, A - .3)), q(b, Math.min(un, B - .3)), q(b, B), q(a, A)], '#ddd6c8', [[a / 5, un / 5], [b / 5, un / 5], [b / 5, B / 5], [a / 5, A / 5]]); if (!tun && j !== 2) { const c = [[a / 5, 0], [b / 5, 0], [b / 5, .11], [a / 5, .11]]; stein.viereck([q(a, A, -.12), q(b, B, -.12), q(b, B, .5), q(a, A, .5)], '#efe8da', c); stein.viereck([q(a, A - .3, -.12), q(b, B - .3, -.12), q(b, B, -.12), q(a, A, -.12)], '#e4dccd', c); stein.viereck([q(a, A - .6, .5), q(b, B - .6, .5), q(b, B, .5), q(a, A, .5)], '#e4dccd', c); } }
            if (tun) { const B = [[-2.9, -.6], [-2.9, 4]]; for (let g = 0; g <= 8; g++) { const a = Math.PI * (1 - g / 8); B.push([Math.cos(a) * 2.9, 4 + Math.sin(a) * 2.7]); } B.push([2.9, 4], [2.9, -.6]); const f = (k, d, c) => { const m = bau.v(...q(0, 2, d), 0, 0, c), id = B.map(b => bau.v(...q(b[0] * k, (b[1] + .6) * k - .6, d), 0, 0, c)); for (let g = 1; g < id.length; g++) bau.i.push(m, id[g - 1], id[g]); bau.i.push(m, id[id.length - 1], id[0]); }; const P2 = (b, k, d) => { const z = q(b[0] * k, (b[1] + .6) * k - .6, d); return z; }; let n = 0; // Gewölbesteine, Schlussstein und Abdeckplatte
              const ring = []; for (let g = 1; g < B.length; g++) for (let h = 0, m = g === 1 || g === B.length - 1 ? 5 : 2; h < m; h++) { const l = t => [B[g - 1][0] + (B[g][0] - B[g - 1][0]) * t, B[g - 1][1] + (B[g][1] - B[g - 1][1]) * t]; ring.push([l(h / m), l((h + 1) / m)]); }
              for (const [b, c] of ring) { const s = n === ring.length >> 1 ? 1.34 : n % 2 ? 1.22 : 1.17, F = ['#d8d0be', '#b9b09d'][n++ % 2], K = [P2(b, .99, .3), P2(c, .99, .3), P2(c, s, .3), P2(b, s, .3)]; bau.viereck(K, F); bau.viereck([K[3], K[2], P2(c, s, 0), P2(b, s, 0)], '#a39b89'); }
              f(1, .24, '#0c0d0f'); { const m = q((w2 - w1) / 2, 0); put(m[0], o.z + T + .2, m[2], o.a, 1.3, .55, w1 + w2 + .6, '#c4bcab'); put(m[0], o.z + T - .75, m[2], o.a, .5, .28, w1 + w2, '#b5ad9b'); } } }
        }
      }); ab(); if (rd.length) deck.push(rd);
      for (const [p, d] of [[L[0], -1], [L[L.length - 1], 1]]) { // freies Gleisende: Schotter und Planum laufen schräg aus
        if (!frei.has(d < 0 ? e.a : e.b) || p.t !== 0) continue; const c = Math.cos(p.a) * d, s = Math.sin(p.a) * d, g = -KOFFER, [l, r] = p.s2, il = Math.min(l.w, l.w0 || l.w), ir = Math.min(r.w, r.w0 || r.w), O = [-l.w, -il, 0, ir, r.w], ort = (o, v) => [p.x + p.nx * o + c * v, p.y + p.ny * o + s * v];
        const pr = [[-2.9, g], [-1.75, 0], [1.75, 0], [2.9, g]], bv = (o, y, v, u) => { const [x, z] = ort(o, v); return bett.v(x, p.z + y, z, u, p.s / 2.4 + v / 2.4, '#fff', p.nx * o, p.ny * o); }, B = [pr.map(([o, y], i) => bv(o, y, 0, [0, .2, .8, 1][i])), pr.map(([o], i) => bv(o * 1.04, g - .02, .95, [0, .2, .8, 1][i]))]; if (d < 0) B.reverse(); bett.streifen(B);
        const h = N.H(...ort(0, 3.2)) - p.z - g, V = 1.3 + Math.max(.9, Math.abs(h) * (h > 0 ? .8 : 1.4)), H = o => N.H(...ort(o, V)) - p.z + .1, q = (o, y, v, f) => { const [x, z] = ort(o, v); return bau.v(x, p.z + y, z, 0, 0, f); }, rand = [l.eben ? g : l.h - p.z + .25, g, g, g, r.eben ? g : r.h - p.z + .25], F = [O.map((o, i) => q(o, rand[i], 0, '#8c8871')), O.map((o, i) => q(o, rand[i], 1.3, '#8c8871')), O.map(o => q(o, H(o), V, '#8a9a5b'))]; if (d < 0) F.reverse(); bau.streifen(F); if (!p.auf) { const S = [0, .1, .5, .9, 1, 1.12].map((t, j) => O.map((o, i) => { const v = 1.3 + (V - 1.3) * t, [x, z] = ort(o, v); return hang.pkt(x, j === 5 ? N.H(x, z) - .4 : p.z + rand[i] + (H(o) - rand[i]) * t + .05, z); })); hang.streifen(S); }
        if (p.auf || h > -.35) deck.push([0, 1.3, V - .2].map(v => ({ ...p, x: p.x + c * v, y: p.y + s * v })));
      }
      // Tunnelröhre als gestrichelte Linie
      for (const a of this.tun.get(e.id)) for (let s = a.a; s < a.b; s += 36) unter.push({ pts: Welt.teil(e, s, Math.min(a.b, s + 22)), w: 1.1, f: '#2b2f3a' });
    }
      const netze = [], dazu = (g, t, o) => { if (g.p.length) { const m = add(new THREE.Mesh(g.bau(), t), o); m.userData.ab = 'gleis'; netze.push(m); return m; } return {}; }; dazu(bett, this.mBett).receiveShadow = true; dazu(kies, this.mKies).receiveShadow = true; dazu(sch, this.mSch); dazu(bau, this.mBau).receiveShadow = true; dazu(hang, this.bodenStoff()).receiveShadow = true; { const q = dazu(stein, this.mStein); q.receiveShadow = q.castShadow = true; }
      const d = new Geo(); for (const l of deck) { if (l.length < 2) continue; const re = l.map(p => { const w = p.s2 ? [p.s2[0].w, p.s2[1].w] : [4, 4], o = [-w[0], -w[0] * .5, 0, w[1] * .5, w[1]]; return o.map(k => { const x = p.x + p.nx * k, y = p.y + p.ny * k; return d.v(x, N.H(x, y) + .28, y); }); }); d.streifen(re); } if (d.p.length) { const dg = d.bau(); for (const [t, o] of [[this.mD1, -9], [this.mD2, -8]]) { const m = add(new THREE.Mesh(dg, t), o); m.userData.ab = 'gleis'; netze.push(m); } }
      alles.push(...unter); const z = new Set(); for (const e of EE) for (const p of P.get(e.id)) this.fleckAuf(p.x, p.y, 30, z); glC.set(gk, { sig, z, netze, unter, box: box.slice(b0), P: EE.map(e => [e.id, P.get(e.id)]) });
    }
    for (const c of alt.values()) this.abWeg(c); unter = alles; yield;
    if (E.length) {
      sch = new Geo(); yield* this.weichenBau(N, Zo, sch, add, put); if (sch.p.length) add(new THREE.Mesh(sch.bau(), this.mSch));
      const u = add(new THREE.Mesh(this.bandGeo(unter), this.mUnter), 5); u.userData.unter = 1;
    }
    this.prellBau(N, add); yield;
    { const G = this.glZ = new Map(); for (const l of hash.values()) for (const p of l) { if (p.t === 1) continue; const k = Math.floor(p.x / 24) * 4096 + Math.floor(p.y / 24); (G.get(k) || G.set(k, []).get(k)).push(p); } this.gleisFrage(zelle, K); }
    yield* this.strassenBau(N, add, put); if (!E.length) this.wei = []; yield* this.brueckenBau(N, P, add, tief); yield; this.drehBau(N, add, (x, y) => zelle.add(zk(Math.round(x / K), Math.round(y / K)))); this.stromBau(N, add, put, (x, y) => zelle.add(zk(Math.round(x / K), Math.round(y / K))));
    yield; this.fahrleitung(N, E, P, add); this.fleckGleis(zelle, 'flG2'); yield;
    yield* this.orte(N, put, box, add); yield* this.baeume(N); this.fleckEnde(); yield;
    yield* this.teilen(); // ab hier ohne Unterbruch: Altes weg, Neues zeigen
    for (const [m, l] of this.neuV) if (!m.userData.teile && !m.userData.ganz) m.layers.mask = l; this.neuV = []; { const L = this.wegL; this.wegL = null; for (const c of L) this.abWeg(c); }
    this.S.remove(bisher); for (const o of [...bisher.children]) { bisher.remove(o); if (o.userData.ab) continue; this.teilenWeg(o); if (!o.userData.fest) o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }
    this.stoffV = -1; this.sm.clear(); this.sigK = null;
    for (const g of N.signals.values()) { const o = new THREE.Object3D(); this.sm.set(g.id, o); this.stelle(o, N.edges.get(g.e), g.s, g.dir); }
  }
  *tiefer(hash, Z, x, y) { const i = Math.floor(x / Z), j = Math.floor(y / Z); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* hash.get((i + a + 4096) * 8192 + j + b + 4096) || []; }
  abschnitte(L) { // eingefärbte Blockabschnitte im Signalwerkzeug
    if (this.blk) { this.S.remove(this.blk); this.blk.geometry.dispose(); this.blk = null; } if (!L?.length) return; const m = this.blk = new THREE.Mesh(this.bandGeo(L), this.mBlk ||= this.breit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .72, depthTest: false, depthWrite: false }), this.uB, '0.')); m.frustumCulled = false; m.renderOrder = 6; this.S.add(m);
  }
  static teil(e, a = 0, b = e.len) { const n = Math.max(1, Math.ceil((b - a) / 14)), r = []; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n, q = Netz.at(e, s); r.push([q.x, q.y, q.z]); } return r; }
  bandGeo(liste) { // [{pts:[[x,y,z]], w, f, o}]
    const g = new Geo(); for (const L of liste) { const P = L.pts; if (P.length < 2) continue; const re = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, o = L.o || 0; return [-1, 1].map(k => g.v(p[0] + nx * (o + L.w * k), (p[2] || 0) + .22, p[1] + ny * (o + L.w * k), 0, 0, L.f || '#fff', nx * L.w * k, ny * L.w * k)); }); g.streifen(re); } return g.bau();
  }

  /* ---------- Signale ---------- */
  signalObj() {
    const o = new THREE.Group(), mast = new THREE.Mesh(this.gM ||= new THREE.BoxGeometry(.16, 4.2, .16).translate(0, 2.1, 0), this.mM ||= new THREE.MeshLambertMaterial({ color: '#8a9199' }));
    const p = new THREE.Mesh(this.gP ||= new THREE.PlaneGeometry(1.5, 4).translate(0, 5, .12), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .4 }));
    const r = new THREE.Mesh(this.gR ||= new THREE.BoxGeometry(.8, 2.2, .1).translate(0, 5, 0), this.mM); mast.castShadow = true; o.add(mast, r, p); o.userData.p = p; return o;
  }

  stelle(o, e, s, dir) {
    const q = Netz.at(e, s), a = dir > 0 ? q.a : q.a + Math.PI, lx = Math.sin(a), ly = -Math.cos(a);
    Object.assign(o.userData, { x: q.x, y: q.y, z: q.z, lx, ly }); o.rotation.y = -a - Math.PI / 2; o.position.set(q.x + lx * 3.7, q.z, q.y + ly * 3.7);
  }
  textur(kind, b) { const k = SYS + kind + b.h + '/' + b.v; let t = this.tex.get(k); if (!t) { t = tex(malSignal(kind, b)); this.tex.set(k, t); } return t; }
  signale(N, B) {
    { let k = SYS + (this.px < 3) + (this.px > .14) + Math.min(5, Math.max(1.25, this.px * 4)).toFixed(2) + Math.min(15, Math.max(1, this.px * 2.7)).toFixed(1); for (const [i, b] of B) k += i + ':' + b.h + b.v; if (this.sigK === k && this.sigS === this.sm.size) return; this.sigK = k; this.sigS = this.sm.size; }
    const O = new THREE.Object3D(), C = new THREE.Color(); let n = 0; const A = [], T = new Map(), k = Math.min(5, Math.max(1.25, this.px * 4)), r = Math.min(15, Math.max(1, this.px * 2.7));
    for (const g of N.signals.values()) {
      const o = this.sm.get(g.id), b = B.get(g.id); if (!o || !b) continue; const u = o.userData;
      o.scale.setScalar(k); const d = 2 + 1.1 * k; o.position.set(u.x + u.lx * d, u.z - .4, u.y + u.ly * d); if (this.px < 3) { o.updateMatrix(); const t = this.textur(g.kind, b); (T.get(t) || T.set(t, []).get(t)).push(o.matrix); A.push(o.matrix); }
      if (n < 700 && this.px > .14) { O.position.set(u.x + u.lx * r * 1.4, u.z, u.y + u.ly * r * 1.4); O.scale.setScalar(g.kind === 'V' ? r * .65 : r); O.updateMatrix(); this.disc.setMatrixAt(n, O.matrix); this.disc.setColorAt(n++, C.set(g.kind === 'V' ? (b.v === 'W' ? '#f09000' : '#12a04e') : b.h ? '#12a04e' : '#d8121a')); }
    }
    if (!this.gM) this.signalObj(); this.sigI ||= new Map(); for (const [k, g, m, L] of [['m', this.gM, this.mM, A], ['r', this.gR, this.mM, A], ...[...T].map(([t, L]) => [t, this.gP, null, L])]) this.reihe(this.sigI, this.sigG, k, g, () => m || new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .4, map: k }), L).castShadow = k === 'm'; for (const [k, I] of this.sigI) if (k !== 'm' && k !== 'r' && !T.has(k)) I.count = 0;
    this.disc.count = n; this.disc.instanceMatrix.needsUpdate = true; if (this.disc.instanceColor) this.disc.instanceColor.needsUpdate = true;
  }
  vorrat(M, G, L) { // Wagen aller Züge in einem einzigen Puffer, je Bauform ein fester Abschnitt
    let n = 0, neu = !this.zugP; for (const [g, E] of L) { const I = M.get(g); if (!I || I.userData.platz < E.L.length) neu = true; }
    if (neu) { for (const [g, E] of L) { const I = M.get(g), p = Math.max(I?.userData.platz || 0, E.L.length + 2); if (!I) { const q = new THREE.InstancedMesh(g, E.m, 0); q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = q.receiveShadow = E.m !== this.mLa; G.add(q); M.set(g, q); q.userData.platz = p; } else I.userData.platz = p; } for (const I of M.values()) n += I.userData.platz;
      const P = this.zugP = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 16), 16, 1); P.setUsage(THREE.DynamicDrawUsage); n = 0; for (const I of M.values()) { I.userData.ab = n; I.instanceMatrix = new THREE.InterleavedBufferAttribute(P, 16, n * 16); n += I.userData.platz; } }
    const F = this.zugP.array; for (const [g, I] of M) { const E = L.get(g), z = E ? E.L.length : 0; I.count = z; I.visible = z > 0; for (let i = 0, p = I.userData.ab * 16; i < z; i++) { const e = E.L[i].elements; for (let j = 0; j < 16; j++) F[p++] = e[j]; } } this.zugP.needsUpdate = true;
  }
  reihe(M, G, k, g, mat, L) { // gleiche Formen in einem Aufruf; wächst bei Bedarf
    let I = M.get(k); if (!I || I.instanceMatrix.count < L.length) { const m = I ? I.material : mat(); if (I) { G.remove(I); I.dispose(); } I = new THREE.InstancedMesh(g, m, Math.ceil(L.length * 1.4) + 4); I.frustumCulled = false; I.matrixAutoUpdate = false; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.set(k, I); G.add(I); }
    const F = I.instanceMatrix.array; for (let i = 0, p = 0; i < L.length; i++) { const e = L[i].elements; for (let j = 0; j < 16; j++) F[p++] = e[j]; } I.count = L.length; I.visible = L.length > 0; if (L.length) { I.instanceMatrix.updateRange.count = L.length * 16; I.instanceMatrix.needsUpdate = true; } return I;
  }
  kanteImBild(e) { const c = e.kugel ||= (() => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < e.xs.length; i++) { a = Math.min(a, e.xs[i]); b = Math.max(b, e.xs[i]); c = Math.min(c, e.ys[i]); d = Math.max(d, e.ys[i]); } return [(a + b) / 2, (c + d) / 2, Math.hypot(b - a, d - c) / 2 + 60]; })(); return this.imBild(c[0], Netz.at(e, e.len / 2).z, c[1], c[2] + this.k.d * .4); }
  fahrstrassen(g, an) {
    const L = [], U = []; if (an) for (const z of g.zuege) for (const [a, b, f] of [[z.h, z.auth, '#ffd93b'], [g.heck(z), z.h, '#e8262d']]) { if (b < a + 1) continue; for (const i of g.belegt(z, a, b).iv) { const e = g.netz.edges.get(i.e); if (!e || !this.kanteImBild(e)) continue; let s = i.a; for (const t of [...(this.tun.get(e.id) || []), { a: 1e9, b: 1e9 }]) { const x = Math.min(i.b, Math.max(s, t.a)); if (x > s + .5) L.push({ pts: Welt.teil(e, s, x), w: .5, f }); const y = Math.min(i.b, t.b); if (y > x + .5) U.push({ pts: Welt.teil(e, x, y), w: .9, f }); s = Math.max(s, y); if (s >= i.b) break; } } }
    for (const [m, l] of [[this.fahr, L], [this.fahrU, U]]) { m.visible = l.length > 0; if (l.length) { m.geometry.dispose(); m.geometry = this.bandGeo(l); } }
  }

  /* ---------- Züge ---------- */
  fahrwerk(g, L, n = 2, f = '#2a2d31') { // Drehgestelle und Räder; x in Bruchteilen der Länge
    const box = (x, y, z, sx, sy, sz, c, uv) => Welt.quader(g, x, y, z, sx, sy, sz, c, uv); for (const x of n === 3 ? [-.33, 0, .33] : [-.35, .35]) { for (const z of [-.98, .98]) { box(x, .62, z, 3.1 / L, .3, .14, f); for (const d of [-1.1, 1.1]) { const c = g.v(x + d / L, .46, z * .82, .001, .001, '#8b8177'), R = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283; R.push(g.v(x + (d + Math.cos(a) * .46) / L, .46 + Math.sin(a) * .46, z * .82, .001, .001, '#6a625a')); if (i) g.i.push(c, R[i - 1], R[i]); } } } box(x, .7, 0, 2.6 / L, .35, 1.9, f); }
  }
  static quader(g, x, y, z, sx, sy, sz, f) { const X = [x - sx / 2, x + sx / 2], Y = [y - sy / 2, y + sy / 2], Z = [z - sz / 2, z + sz / 2], q = (...P) => g.viereck(P.map(([a, b, c]) => [X[a], Y[b], Z[c]]), f, [[.001, .001], [.001, .001], [.001, .001], [.001, .001]]); q([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]); q([0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]); q([0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]); q([0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]); q([0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]); q([1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]); }
  anstrich(typ, art, L, nase, hoch, karte) { // Seitenansicht mit Dach: unten Schürze, oben Dachmitte. karte: Glanz statt Farbe
    const lok = art === 2, S = { flirt: '#f1f1ee', dosto: '#f1f1ee', domino: '#e9ecee', icn: '#f1f1ee', giruno: '#f1f1ee', re460: '#edefee', gemischt: '#c4242b', container: '#d2222a' }[typ], blau = '#2a4590';
    return tex(leinwand(karte ? 1024 : 2048, karte ? 256 : 512, (x, w, h) => {
      const m = w / L, Y = q => h * (1 - q), px = 1 / m, R = (a, q0, q1, b, f, g) => { x.fillStyle = karte ? (g || '#2c2c2c') : f; x.fillRect(a * m, Y(q1), b * m, Y(q0) - Y(q1)); }, rot = '#cf2129', glas = '#1d242b', Gl = '#ffffff', matt = '#0a0a0a';
      const fenster = (a, q0, q1, b, rund = .12) => { x.beginPath(); x.roundRect(a * m, Y(q1), b * m, Y(q0) - Y(q1), rund * m); x.fillStyle = karte ? Gl : glas; x.fill(); if (karte) return; x.save(); x.clip(); const g = x.createLinearGradient(0, Y(q1), 0, Y(q0)); g.addColorStop(0, '#6f8798'); g.addColorStop(.35, '#39474f'); g.addColorStop(1, '#141a1f'); x.fillStyle = g; x.fillRect(a * m, Y(q1), b * m, Y(q0) - Y(q1)); x.fillStyle = '#c9b48a30'; x.fillRect(a * m, Y(q0 + (q1 - q0) * .28), b * m, h); x.restore(); };
      const tuer = (a, q0, q1, b, f) => { R(a - .06, q0, q1 + .01, b + .12, '#3a3f45', matt); R(a, q0, q1, b / 2 - .02, f); R(a + b / 2 + .02, q0, q1, b / 2 - .02, f); for (const k of [0, b / 2]) fenster(a + k + .12, q0 + (q1 - q0) * .38, q1 - .035, b / 2 - .24, .06); R(a + b + .13, q0 + (q1 - q0) * .42, q0 + (q1 - q0) * .5, .1, '#35c46a'); R(a - .1, q0 - .012, q0, b + .2, '#d9b43a', matt); };
      R(0, 0, 1, L, lok ? S : S); R(0, 0, .105, L, '#34383c', matt); R(0, .76, 1, L, '#7f868c', '#161616'); R(0, .742, .765, L, lok ? '#8d1a1f' : '#b9bdbc'); 
      for (let a = 1.2; a < L - 1; a += 1.05) R(a, .775, 1, .05, '#737a80', matt); for (let a = L * .12; a < L * .9; a += L * .19) { R(a, .84, .975, L * .11, '#666d73', matt); for (let k = 0; k < 7; k++) R(a + .12 + k * L * .015, .86, .96, .07, '#50565b', matt); }
      if (lok) {
        R(0, .1, .165, L, '#3b3f44', matt); if (typ !== 'gemischt') for (let q = .2; q < .7; q += .032) R(3.2, q, q + .006, L - 6.4, '#a81a21'); // Sicken
        for (let i = 0; i < 8; i++) { R(4.1 + i * 1.32, .575, .705, 1, '#7c181d', matt); for (let k = 0; k < 6; k++) R(4.1 + i * 1.32, .585 + k * .02, .592 + k * .02, 1, '#b9484d', matt); }
        R(L * .4, .3, .47, L * .2, '#f2f2ef'); R(L * .415, .335, .435, L * .17, '#d2222a'); for (const a of [2.1, L - 2.85]) { R(a - .04, .17, .72, .83, '#84151a', matt); R(a, .175, .715, .75, S); fenster(a + .12, .47, .68, .5, .08); R(a - .12, .2, .62, .05, '#d9dcdd'); } for (const s of [0, L - 1.55]) fenster(s, .47, .73, 1.55, .05); for (const s of [0, L - .5]) R(s, .28, .36, .5, '#fff6d8'); R(0, .165, .175, L, '#e9e9e6');
      } else {
        const band = (q0, q1) => { R(.35, q0 - .022, q1 + .022, L - .7, typ === 'domino' ? blau : '#2a3138', '#8a8a8a'); for (let a = .9; a < L - 1.8; a += 1.95) { fenster(a, q0, q1, 1.62); if (!karte) { x.fillStyle = '#ffffff22'; x.beginPath(); x.moveTo((a + .3) * m, Y(q1)); x.lineTo((a + .75) * m, Y(q1)); x.lineTo((a + .35) * m, Y(q0)); x.lineTo((a + .02) * m, Y(q0)); x.fill(); } } };
        if (typ === 'dosto') { band(.2, .355); band(.52, .675); R(0, .42, .432, L, '#c9cbc8'); } else band(.43, .645);
        if (typ === 'icn' || typ === 'giruno') R(0, .125, .185, L, rot); if (typ === 'domino') { R(0, .105, .2, L, blau); R(0, .2, .212, L, '#f4d13a'); } if (typ === 'flirt' || typ === 'dosto') R(0, .105, .13, L, '#8f9599');
        if (art === 0 && typ !== 'flirt') R(L * .1, .7, .722, L * .3, '#f0c419'); // Kennstreifen 1. Klasse
        for (const a of typ === 'icn' ? [1.5, L - 3.1] : typ === 're460' ? [.9, L - 2.4] : [L * .25, L * .66]) { tuer(a, .115, .735, typ === 'icn' || typ === 're460' ? 1.05 : 1.5, typ === 'domino' ? '#f0c419' : rot); R(a + 1.9, .685, .72, 1.3, '#101316', Gl); R(a + 2, .692, .713, .9, '#ff9a2e', Gl); }
        for (let a = L / 4; a < L; a += L / 4) R(a, .11, .74, .025, '#0000002e', matt);
        if (art === 1) { const n = nase, fr = typ === 'icn' ? S : rot; R(L - n - 1.4, .105, .77, n + 1.4, fr); R(L - n * .95, .105, 1, n, rot); fenster(L - n - 1.05, .46, .69, .8, .1); x.fillStyle = karte ? Gl : '#171c21'; x.beginPath(); x.moveTo((L - n * .9) * m, Y(1)); x.lineTo((L - n * .8) * m, Y(.57)); x.lineTo(w, Y(.47)); x.lineTo(w, Y(1)); x.fill(); if (!karte) { x.strokeStyle = '#3a4046'; x.lineWidth = 3; x.stroke(); } R(L - .7, .27, .35, .7, '#fff6d8', Gl); R(L - .7, .215, .245, .7, '#7a1014'); if (typ === 'icn') R(L - n - 1.4, .125, .185, n, rot); }
      }
      if (!karte) { const g = x.createLinearGradient(0, Y(0), 0, Y(.34)); g.addColorStop(0, '#4a382870'); g.addColorStop(1, '#4a382800'); x.fillStyle = g; x.fillRect(0, Y(.34), w, h); korn(x, w, h, 900, ['#00000008', '#ffffff08'], rnd(typ.length * 31 + art), 5); }
    }), false, !karte);
  }
  static stab(g, a, b, d, f) { // dünner Stab zwischen zwei Punkten (x in Bruchteilen, L zur Umrechnung im Aufrufer)
    const n = [[-d, 0], [d, 0], [0, -d], [0, d]]; for (const [u, v] of [[0, 1], [2, 3]]) { const [p, q] = [n[u], n[v]]; g.viereck([[a[0], a[1] + p[0], a[2] + p[1]], [b[0], b[1] + p[0], b[2] + p[1]], [b[0], b[1] + q[0], b[2] + q[1]], [a[0], a[1] + q[0], a[2] + q[1]]], f, [[.001, .001], [.001, .001], [.001, .001], [.001, .001]]); }
  }
  kasten(typ, art) { // art: 0 Mitte, 1 Steuerwagen vorn, 2 Lok
    const lok = art === 2, T = TYPEN[typ], L = lok ? T.wagen[0] : typ === 're460' ? 26 : typ === 'giruno' || typ === 'flirt' ? 18.5 : T.wagen[1], hoch = typ === 'dosto' ? 4.55 : 3.95, W = 1.46, nase = { icn: 5.2, giruno: 4.6, flirt: 2.6, dosto: 2, domino: 1.4 }[typ] || 1.7, g = new Geo(), Q = (...a) => Welt.quader(g, ...a);
    const H = [[.88, .6, 0], [.95, .82, .05], [1, 1.15, .13], [1, 1.3, .2], [1, hoch * .6, .55], [.985, hoch * .74, .72], [.94, hoch * .83, .765], [.82, hoch * .905, .83], [.6, hoch * .96, .89], [.3, hoch * .99, .95], [0, hoch, 1]], prof = [...H.map(p => [-p[0], p[1], p[2]]), ...H.slice(0, -1).reverse()];
    const st = [], s = (x, b, h) => st.push([x, b, h]), n = nase / L, e = .4925, spitz = { icn: [.52, .36], giruno: [.55, .4], flirt: [.68, .6], dosto: [.78, .72], domino: [.9, .8] }[typ] || [.86, .8], bug = (d, k) => { for (let i = 1; i <= 9; i++) { const t = i / 9, r = Math.pow(t, typ === 'icn' || typ === 'giruno' ? 1.9 : 2.6); s(d > 0 ? e - n + n * t : -e + n - n * t, 1 - (1 - spitz[0]) * r, 1 - (1 - spitz[1]) * r); } };
    if (lok) { bug(-1); st.reverse(); s(-e + n, 1, 1); } else s(-e, 1, 1); s(-.25, 1, 1); s(0, 1, 1); s(.25, 1, 1); if (art) { s(e - n, 1, 1); bug(1); } else s(e, 1, 1);
    const re = st.map(([x, b, h]) => prof.map(([o, y, q]) => g.v(x, y < 1.4 ? y : 1.3 + (y - 1.3) * h, o * W * b, x + .5, q))); g.streifen(re);
    for (const [k, c] of [[0, lok ? '#c9202a' : '#4b5258'], [re.length - 1, art ? '#c9202a' : '#4b5258']]) { const R = st[k], stumpf = art && (k || lok), P = prof.map(([o, y]) => [R[0], y < 1.4 ? y : 1.3 + (y - 1.3) * R[2], o * W * R[1]]), top = Math.max(...P.map(p => p[1])), m = g.v(R[0], 1.6, 0, .001, .001, c), id = P.map(p => g.v(...p, .001, .001, c)); for (let i = 1; i < id.length; i++) g.i.push(m, id[i - 1], id[i]); g.i.push(m, id[id.length - 1], id[0]);
      if (stumpf) { const d = k ? 1 : -1, X = R[0] + d * .02 / L, b = W * R[1]; if (top > 2.35) { Q(X, 1.3 + (top - 1.3) * .62, 0, .05 / L, (top - 1.3) * .5, b * 1.62, '#171c21'); Q(X + d * .03 / L, top - .22, 0, .05 / L, .16, b * .8, '#ff9a2e'); } Q(X + d * .1 / L, .72, 0, .3 / L, .34, b * 1.7, '#2f3338'); for (const z of [-.62, .62]) { Q(X, 1.42, z * b, .06 / L, .24, .4, '#24282c'); } Q(X + d * .18 / L, 1, 0, .5 / L, .26, .34, '#1b1d20'); if (lok || typ === 'domino' || typ === 're460') for (const z of [-.88, .88]) { Q(X + d * .2 / L, 1.05, z, .45 / L, .16, .16, '#26292d'); Q(X + d * .42 / L, 1.05, z, .05 / L, .38, .46, '#26292d'); } }
      else if (!lok) { const d = k ? 1 : -1; Q(R[0] + d * .0045, 2.05, 0, .009, hoch * .62, 2.05, '#26292c'); for (let i = 0; i < 3; i++) Q(R[0] + d * (.0015 + i * .0025), 2.05, 0, .0008, hoch * .66, 2.2, '#3a3e42'); } }
    this.fahrwerk(g, L, typ === 'gemischt' && lok ? 3 : 2);
    if (lok) Q(0, .8, 0, 5 / L, .5, 2.2, '#34383c'); else for (const [x, b, f] of [[-.13, 2.6, '#3a3e43'], [.02, 1.8, '#43484d'], [.14, 2.2, '#33373b']]) Q(x, .72, 0, b / L, .52, 2.45, f);
    const dach = hoch + .02; if (!lok && typ !== 're460') { for (const x of art ? [.08, -.36] : [-.3, .25]) { Q(x, dach + .06, 0, 3.4 / L, .3, 1.7, '#8b9298'); for (const z of [-.4, .4]) Q(x, dach + .22, z, 1.1 / L, .04, .55, '#4c5257'); } } else if (!lok) for (const x of [-.3, -.1, .1, .3]) Q(x, dach + .02, 0, .7 / L, .16, .7, '#7a8187'); else { Q(.06, dach + .05, 0, 6 / L, .16, 1.3, '#6d747a'); for (const x of [-.1, 0, .1]) Q(x, dach + .28, .3, .12 / L, .3, .12, '#8a4a34'); Welt.stab(g, [-.12, dach + .45, .3], [.2, dach + .45, .3], .03, '#6b4a3a'); }
    if (lok || art === 1 && typ !== 're460') { const x0 = lok ? -.26 : -.14, y = dach, P = (a, b) => [x0 + a / L, y + b]; Q(x0, y + .16, 0, 2 / L, .08, 1.35, '#565c62'); for (const a of [-.8, .8]) for (const z of [-.5, .5]) Q(x0 + a / L, y + .08, z, .16 / L, .2, .16, '#8a4a34'); for (const z of [-.28, .28]) { Welt.stab(g, [...P(.7, .22), z], [...P(-1.05, .85), z * .6], .035, '#3d4247'); Welt.stab(g, [...P(-1.05, .85), z * .6], [...P(.35, 1.5), z * 1.6], .028, '#3d4247'); } Q(x0 + .35 / L, y + 1.53, 0, .32 / L, .06, 1.25, '#23262a'); for (const z of [-.75, .75]) Q(x0 + .35 / L, y + 1.46, z, .1 / L, .06, .35, '#a4482f'); }
    const geo = g.bau(), t = this.anstrich(typ, art, L, nase, hoch), k = this.anstrich(typ, art, L, nase, hoch, true); if (!this.spieg) { this.spieg = texHimmel(); this.spieg.mapping = THREE.EquirectangularReflectionMapping; }
    const m = new THREE.MeshPhongMaterial({ map: t, specularMap: k, envMap: this.spieg, combine: THREE.MixOperation, reflectivity: .2, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .16, vertexColors: true, shininess: 80, specular: '#6a6f74', side: THREE.DoubleSide });
    m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', 'if(!(vMapUv.x>.9985&&vMapUv.y>.9985)&&!(vMapUv.x<.0015&&vMapUv.y<.0015)){\n#include <map_fragment>\n}'); }; m.customProgramCacheKey = () => 'zug';
    const spitze = Math.max(...st.map(q => q[0])); return { g: geo, m, bug: art ? { x: spitze + (.02 + .05) / L, b: W * st[st.length - 1][1], hoch: 1.3 + (hoch - 1.3) * st[st.length - 1][2] } : null };
  }
  lampen(rot, oben) { const g = new Geo(); for (const [y, z] of rot ? [[1.42, -.62], [1.42, .62]] : [[1.42, -.62], [1.42, .62], ...(oben ? [[2.95, 0]] : [])]) { const c = g.v(0, y, z, 0, 0, rot ? '#ff2a1e' : '#fffbe6'), R = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 6.283; R.push(g.v(0, y + Math.cos(a) * .12, z + Math.sin(a) * .12, 0, 0, rot ? '#ff2a1e' : '#fff3c4')); if (i) g.i.push(c, R[i - 1], R[i]); } } return g.bau(); }
  zuege(g) {
    const da = new Set(), k = Math.min(4.5, Math.max(1, this.px * 1.4)), R = new Map(), rein = (g, m, x) => { let E = R.get(g); if (!E) R.set(g, E = { m, L: [] }); E.L.push(x); };
    for (const z of g.zuege) {
      da.add(z.id); let G = this.zm.get(z.id);
      if (!G) {
        G = new THREE.Group(); this.mLa ||= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
        for (const { m: M, art, l, r } of VORBILD.reihe(z.T)) { const w = this.wagen(M, art, l), m = new THREE.Mesh(w.g, w.m); m.castShadow = m.receiveShadow = true; m.rotation.order = 'YZX'; m.userData = { l, r, end: art === 1, lok: art === 2, last: w.last };
          if (w.fein) { const q = new THREE.Mesh(w.fein, w.m); m.add(q); m.userData.fein = q; }
          if (w.la) m.userData.la = w.la.map(G => { const q = new THREE.Mesh(G, this.mLa); m.add(q); return q; });
          else if (w.bug) { this.gLa ||= [this.lampen(0), this.lampen(1), this.lampen(0, 1)]; m.userData.la = [0, 1].map(k => { const q = new THREE.Mesh(this.gLa[k ? 1 : w.bug.hoch > 3.15 ? 2 : 0], this.mLa); q.position.x = w.bug.x + .06 / l; q.scale.set(1, 1, w.bug.b); m.add(q); return q; }); } G.add(m); }
        this.zm.set(z.id, G);
      }
      let c = z.flip ? g.heck(z) : z.h; const s = z.flip ? 1 : -1;
      for (const m of G.children) {
        const l = m.userData.l, a = this.ort(g, z, c + s * l * .16), b = this.ort(g, z, c + s * l * .84), r = m.userData.r; c += s * l; if (!a || !b) continue;
        m.position.set((a.x + b.x) / 2, (a.z + b.z) / 2 + .17, (a.y + b.y) / 2); m.rotation.y = -Math.atan2(a.y - b.y, a.x - b.x) + (r ? Math.PI : 0); m.rotation.z = Math.atan2(a.z - b.z, l * .68) * (r ? -1 : 1); m.scale.set(l, k, k); if (m.userData.fein) m.userData.fein.visible = this.cam.position.distanceTo(m.position) < (MOBIL ? 260 : 480); m.updateMatrix(); if (this.alles) { if (m.userData.fein) m.userData.fein.visible = true; } else if (!this.imBild(m.position.x, m.position.y, m.position.z, 120)) continue; rein(m.geometry, m.material, m.matrix); if (m.userData.fein?.visible) rein(m.userData.fein.geometry, m.material, m.matrix); const La = m.userData.la; for (const q of m.children) if (q.visible && q !== m.userData.fein && !La?.includes(q)) { q.updateMatrix(); rein(q.geometry, q.material, q.matrixWorld.multiplyMatrices(m.matrix, q.matrix)); } // Ladung
        if (La) { const A = G.children[0], B = G.children[G.children.length - 1]; La[0].visible = m === (z.flip ? B : A); La[1].visible = m === (z.flip ? A : B); for (const q of La) if (q.visible) { q.updateMatrix(); rein(q.geometry, q.material, q.matrixWorld.multiplyMatrices(m.matrix, q.matrix)); } }
      }
    }
    for (const [i, G] of this.zm) if (!da.has(i)) this.zm.delete(i);
    this.vorrat(this.zugI ||= new Map(), this.zugG, R);
  }
  ort(g, z, c) { let p = z.path[0]; for (const q of z.path) if (q.o <= c) p = q; const e = g.netz.edges.get(p.e); return e ? Netz.at(e, Math.max(0, Math.min(e.len, g.sOf(p, c)))) : null; }

  /* ---------- Vorschau ---------- */
  vorschau(liste, signal) {
    for (const o of [...this.vor.children]) { this.vor.remove(o); if (o.isMesh) o.geometry.dispose(); }
    if (liste?.length) { const m = new THREE.Mesh(this.bandGeo(liste), this.mVor); m.renderOrder = 9; m.frustumCulled = false; this.vor.add(m); }
    if (signal) { const o = this.signalObj(); this.stelle(o, signal.e, signal.s, signal.dir); o.userData.p.material.map = this.textur(signal.kind, { h: signal.kind === 'V' ? null : 0, v: signal.kind === 'V' ? 'W' : null }); const k = Math.min(5, Math.max(1.25, this.px * 4)), u = o.userData, d = 2 + 1.1 * k; o.scale.setScalar(k); o.position.set(u.x + u.lx * d, u.z, u.y + u.ly * d); this.vor.add(o); }
  }
  /* Durchscheinender Bahnhof beim Platzieren: Gebäude, Perrons, Gleise und Vorplatz */
  geist(N, s, gl, ok) {
    const key = s && [s.x, s.y, s.a, s.z, s.len, s.typ, s.dv, s.aus, gl, s.V.k, ok].join(); if (key === this.geistK) return; this.geistK = key; this.geistG ||= (() => { const G = new THREE.Group(); G.renderOrder = 8; this.S.add(G); return G; })(); for (const o of [...this.geistG.children]) { this.geistG.remove(o); o.dispose(); } if (!s) return;
    const box = [], haus = [], dach = [], klein = [], put = (x, y, z, a, sx, sy, sz, f) => box.push([x, y, z, a, sx, sy, sz, f]), c = Math.cos(s.a), k = Math.sin(s.a), P = (u, h, v, sx, sy, sz, f) => put(s.x + c * u - k * v, s.z + h, s.y + k * u + c * v, s.a, sx, sy, sz, f);
    this.empfang(N, s, s.V, gl, [], { put, haus, dach, klein }); for (const p of s.plan) { P(0, -.3, p.v, s.len + 50, .6, 4.6, '#8d857c'); for (const o of [-.76, .76]) P(0, .12, p.v + o, s.len + 50, .18, .12, '#d6dade'); for (let u = -s.len / 2 - 20; u < s.len / 2 + 20; u += 6) P(u, .03, p.v, .3, .1, 2.5, '#5f544a'); if (s.typ === 'D') continue; for (const u of [-1, 1]) P(u * (s.len / 2 + 22.4), 1.08, p.v, .3, .46, 2.62, '#a3a49f'), P(u * (s.len / 2 + 22.1), 1.08, p.v, .1, .5, .5, '#cf231c'); const o = p.v + p.seite * (s.typ === 'G' ? 5.4 : 4.5); P(0, .1, o, s.len, .8, 5, F.perron); if (s.typ !== 'G') { P(0, .52, p.v + p.seite * 3.05, s.len, .06, .14, '#f6f4ee'); for (let u = -s.len * .2; u <= s.len * .2; u += 10) P(u, 2.4, o + p.seite, .2, 3.8, .2, '#4a545d'); P(0, 4.35, o, s.len * .44, .18, 4.6, '#6f7a82'); } }
    const M = this.mGeist ||= [new THREE.MeshLambertMaterial({ transparent: true, opacity: .72 }), [], new THREE.MeshLambertMaterial({ transparent: true, opacity: .8, side: THREE.DoubleSide })], O = new THREE.Object3D(), C = new THREE.Color(), rot = new THREE.Color('#ff2a2a'), blau = new THREE.Color('#7fb4ff');
    for (const [g, m, L] of [[this.gB, M[0], [...box, ...klein]], ...this.mHs.map((m, a) => [this.gHs, m && (M[1][a] ||= Object.assign(m.clone(), { transparent: true, opacity: .8 })), haus.filter(b => (b[8] || 0) === a)]), [this.gSat, M[2], dach.map(b => [...b.slice(0, 7), '#a5523c'])]]) { if (!L.length) continue; const I = new THREE.InstancedMesh(g, m, L.length); L.forEach((b, i) => { O.position.set(b[0], b[1], b[2]); O.rotation.set(0, -b[3], 0); O.scale.set(b[4], b[5], b[6]); O.updateMatrix(); I.setMatrixAt(i, O.matrix); C.set(b[7]); C.lerp(ok ? blau : rot, ok ? .28 : .65); I.setColorAt(i, C); }); I.frustumCulled = false; I.renderOrder = 8; this.geistG.add(I); }
  }
  enden(L) { const O = new THREE.Object3D(), r = Math.max(3, this.px * 8); L = L.slice(0, 400); L.forEach((n, i) => { O.position.set(n.x, n.z + .5, n.y); O.scale.setScalar(r); O.updateMatrix(); this.knot.setMatrixAt(i, O.matrix); }); this.knot.count = L.length; this.knot.instanceMatrix.needsUpdate = true; }

  /* ---------- Kamera ---------- */
  bild(N, dt = 0) {
    const c = this.R.domElement, w = c.clientWidth, h = c.clientHeight; if (this.w !== w || this.h !== h || this.prJ !== this.pr) { this.w = w; this.h = h; this.prJ = this.pr; this.R.setPixelRatio(this.pr); this.R.setSize(w, h, false); this.cam.aspect = w / h; }
    const k = this.k; const gR = N.gel.R; k.d = Math.max(35, Math.min(-gR.x0 * 1.625, k.d)); k.p = Math.max(.12, Math.min(1.5, k.p)); k.x = Math.max(gR.x0 + 500, Math.min(-gR.x0 - 500, k.x)); k.y = Math.max(gR.y0 + 500, Math.min(-gR.y0 - 500, k.y)); const hz = k.f ?? Math.max(0, N.H(k.x, k.y)); k.z = dt ? k.z + (hz - k.z) * Math.min(1, dt * 7) : hz;
    this.px = 2 * k.d * Math.tan(this.cam.fov * Math.PI / 360) / h;
    this.uB.value = Math.min(3.4, Math.max(1, this.px * 1.6 / 2.9)); this.uH.value = Math.min(9, Math.max(1, this.px * 2)); this.uS.value = Math.min(4, Math.max(1, this.px * 1.1 / 3.4)); this.mSch.visible = this.px < 1.1; if (this.prellI) this.prellI.visible = this.px < 1.1; if (this.tafG) this.tafG.visible = this.px < .3; if (this.nahG) this.nahG.forEach(o => o.visible = this.px < .9); if (this.strNah) this.strNah.forEach(o => o.visible = this.px < .6);
    const r = Math.cos(k.p) * k.d, X = k.x + Math.sin(k.yaw) * r, Y = k.y + Math.cos(k.yaw) * r, C = this.cam; C.position.set(X, Math.max(k.z + Math.sin(k.p) * k.d, N.H(X, Y) + 6 + k.d * .02), Y); C.lookAt(k.x, k.z, k.y);
    C.near = Math.max(.8, Math.min(k.d * .2, (C.position.y - N.H(X, Y)) * .7)); C.far = k.d * 3 + 34000; C.updateProjectionMatrix(); C.updateMatrixWorld(); this.dom.position.copy(C.position); this.dom.scale.setScalar(C.far * .5);
    const si = this.sicht || { nah: 1, fern: 1 }; this.S.fog.near = k.d * 1.5 * Math.max(.75, si.nah) + 2500 * si.nah; this.S.fog.far = k.d * 3 + 24000 * si.fern;  if (this.uC) this.uC.value.copy(C.position); if (this.sterne) { this.sterne.position.copy(C.position); this.sterne.scale.setScalar(C.far * .45); }
    const s = this.sun, q = Math.min(1000, Math.max(60, k.d * .75)); const fs = k.d >= (MOBIL ? 900 : 2200); s.target.position.set(k.x, k.z, k.y); const sv = this.sonnV; sv ? s.position.set(k.x + sv.x * q * 1.93, k.z + sv.y * q * 1.93, k.y + sv.z * q * 1.93) : s.position.set(k.x - q * 1.1, k.z + q * 1.5, k.y - q * .5); const sc = s.shadow.camera; if (sc.right !== q) { sc.left = sc.bottom = -q; sc.right = sc.top = q; sc.near = 1; sc.far = q * 5; sc.updateProjectionMatrix(); }
    { const V = this.v7 ||= [0, 1, 2].map(() => new THREE.Vector3()), [L, A, B] = V, t = 2 * q / s.shadow.mapSize.x; L.copy(s.position).sub(s.target.position).normalize(); A.set(0, 1, 0).cross(L).normalize(); B.crossVectors(L, A); for (const a of [A, B]) { const w = a.dot(s.target.position), d = Math.round(w / t) * t - w; s.position.addScaledVector(a, d); s.target.position.addScaledVector(a, d); } } // Schattenkarte rastet auf ihre Bildpunkte ein, sonst flimmern die Ränder beim Schieben
    if (fs) { s.position.x += 1e6; s.target.position.x += 1e6; } if (fs !== this.schFern) { this.schFern = fs; s.shadow.needsUpdate = true; } s.shadow.autoUpdate = !fs; // Von weit oben ohne Schatten, aber ohne Umschalten: sonst übersetzt der Treiber alle Programme neu
    this.naturBild(N, C, dt); this.teilSicht(C);
    this.R.render(this.S, C);
  }
  strahl(cx, cy) { const v = new THREE.Vector3(cx / this.w * 2 - 1, 1 - cy / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(); return v; }
  boden(cx, cy, N) { // Bildschirm -> Geländepunkt
    const v = this.strahl(cx, cy), o = this.cam.position; let t = 0, dt = Math.max(2, this.k.d * .01); const f = t => o.y + v.y * t - N.H(o.x + v.x * t, o.z + v.z * t); if (f(0) < 0) return null;
    for (let i = 0; i < 400; i++) { const n = t + dt; if (f(n) < 0) { let a = t, b = n; for (let j = 0; j < 14; j++) { const m = (a + b) / 2; f(m) < 0 ? b = m : a = m; } return { x: o.x + v.x * b, y: o.z + v.z * b, z: o.y + v.y * b, sx: cx, sy: cy }; } t = n; dt *= 1.025; if (t > 40000) break; } return null;
  }
  ebene(cx, cy, z) { const v = this.strahl(cx, cy), o = this.cam.position; if (v.y > -1e-4) return null; const t = (z - o.y) / v.y; return t > 0 ? { x: o.x + v.x * t, y: o.z + v.z * t } : null; }
  schirm(x, y, z = 0) { const v = (this.v3 ||= new THREE.Vector3()).set(x, z, y).project(this.cam); return v.z < 1 && v.z > -1 ? [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h] : null; }
}
