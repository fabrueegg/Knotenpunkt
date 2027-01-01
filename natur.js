/* Natur: Boden, Wälder, Bäche, Weiher, Wiesen, Tiere. Nur Darstellung, die Geländehöhen bleiben unberührt. */
'use strict';
const lin = f => { const c = new THREE.Color(f); return [c.r, c.g, c.b]; }, gl3 = f => `vec3(${lin(f).map(v => v.toFixed(4)).join()})`;

function texFelder() { // Parzellen mit geraden Grenzen aus schräg geteilten Vielecken, dazwischen Feldwege; kachelbar
  return tex(leinwand(2048, 2048, (x, W) => {
    const r = rnd(78), wiese = ['#6f9a3f', '#7ba546', '#5f8c38', '#87ae4f', '#54803a', '#4c7636', '#93b45a', '#6c9440', '#a3b566'], acker = [['#cdb877', '#b39c5c'], ['#d9c98d', '#c0ad6c'], ['#567f35', '#426a2b'], ['#658f3c', '#4f772f'], ['#84694c', '#6b5139'], ['#967a59', '#7d6245'], ['#74593f', '#5d4531'], ['#d9c64e', '#bfab3e'], ['#a99d5e', '#8f834a']], { felder, wege, hecken } = Flur.plan();
    for (const { P, q: Z } of felder) {
      const weg = () => { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); }, gras = Z[0] < .67, F = gras ? null : acker[Z[1] * acker.length | 0]; weg(); x.save(); x.clip(); x.fillStyle = gras ? wiese[Z[1] * wiese.length | 0] : F[0]; x.fillRect(0, 0, W, W);
      let m = 0, w = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > m) { m = l; w = Math.atan2(q[1] - p[1], q[0] - p[0]); } }); const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cy = P.reduce((a, p) => a + p[1], 0) / P.length; x.translate(cx, cy); x.rotate(w);
      if (!gras) { x.fillStyle = F[1]; x.globalAlpha = .5; for (let v = -500; v < 500; v += 4) x.fillRect(-600, v, 1200, 1.6); x.globalAlpha = .4; for (let v = -500 + r() * 20; v < 500; v += 18) { x.fillRect(-600, v, 1200, 1.1); x.fillRect(-600, v + 2.4, 1200, 1.1); } } // Saatreihen und Fahrgassen
      else { const q = Z[2]; if (q < .5) { const b = 3.5 + r() * 3; x.globalAlpha = .06 + r() * .09; for (let v = -500, i = 0; v < 500; v += b, i++) { x.fillStyle = i % 2 ? '#dbe8a0' : '#2c4a1a'; x.fillRect(-600, v, 1200, b); } } else if (q < .62) { x.globalAlpha = .55; x.fillStyle = '#b9bd78'; for (let v = -500; v < 500; v += 8) x.fillRect(-600, v, 1200, 2.2); } } x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; // Mähstreifen, Heuschwaden
      for (let i = 0; i < 5; i++) { const a = cx + (r() - .5) * 200, b = cy + (r() - .5) * 200, s = 25 + r() * 60, g = x.createRadialGradient(a, b, 0, a, b, s), h = r() < .5 ? '40,60,20' : '235,235,170'; g.addColorStop(0, `rgba(${h},.09)`); g.addColorStop(1, `rgba(${h},0)`); x.fillStyle = g; x.fillRect(a - s, b - s, 2 * s, 2 * s); } x.restore();
      weg(); x.strokeStyle = gras ? '#6d8c41' : '#87994f'; x.lineWidth = 1.6; x.stroke();
    }
    for (const { a, b } of hecken) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < l; s += 2 + r() * 2.5) { x.fillStyle = ['#3f5d2b', '#4b6a32', '#385427'][r() * 3 | 0]; x.beginPath(); x.arc(a[0] + (b[0] - a[0]) * s / l + r() * 1.4, a[1] + (b[1] - a[1]) * s / l + r() * 1.4, 1.3 + r() * 1.5, 0, 7); x.fill(); } }
    x.lineCap = 'round'; for (const rang of [2, 1, 0]) for (const w of wege) if (w.rang === rang) for (const o of w.rand ? [0, W] : [0]) for (const [f, l] of [['#7f9250', rang ? 4 : 5], [rang ? '#b9b099' : '#aeada6', rang ? 2.3 : 3.1], ...(rang === 2 ? [['#9aa06f', .7]] : [])]) { const u = w.a[0] === w.b[0] ? [o, 0] : [0, o]; x.strokeStyle = f; x.lineWidth = l; x.beginPath(); x.moveTo(w.a[0] + (w.rand ? u[0] : 0), w.a[1] + (w.rand ? u[1] : 0)); x.lineTo(w.b[0] + (w.rand ? u[0] : 0), w.b[1] + (w.rand ? u[1] : 0)); x.stroke(); }
    korn(x, W, W, 20000, ['#ffffff10', '#2d3a1014'], r, 4);
  }), true);
}
function texWellen() { const n = 128, H = new Float32Array(n * n), r = rnd(21), W = Array.from({ length: 26 }, () => [Math.round((r() - .5) * 22), Math.round((r() - .5) * 22), r() * 6.3]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [a, b, p] of W) H[j * n + i] += Math.sin((i * a + j * b) / n * 6.2832 + p) / (3 + Math.hypot(a, b)); return tex(leinwand(n, n, x => { const D = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, dx = H[j * n + (i + 1) % n] - H[j * n + (i + n - 1) % n], dy = H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]; D.data.set([128 + dx * 150, 128 + dy * 150, 255, 255], k); } x.putImageData(D, 0, 0); }), true, false); }

const Natur = {
  /* ---------- Bodenfarbe: Wiese, Feld, Wald, Fels, Schnee und Siedlung gehen im Pixel ineinander über ---------- */
  bodenStoff() {
    if (!this.uN) this.himmelBau();
    if (this.mBoden) return this.mBoden; this.uT = { value: 0 }; this.fTex.korn.value.anisotropy = MOBIL ? 1 : 2; this.fTex.felder.value.anisotropy = MOBIL ? 4 : 8; const m = this.mBoden = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => {
      s.uniforms.tF = this.fTex.felder; s.uniforms.tK = this.fTex.korn; s.uniforms.tG = this.fTex.gras; s.uniforms.tR = this.fTex.fels; s.uniforms.uT = this.uT; Object.assign(s.uniforms, this.flurUni()); s.uniforms.uSee = this.uSee ||= { value: new THREE.Vector4(0, 0, .001, .001) }; s.uniforms.uSn = this.uSn; s.uniforms.uNass = this.uNass;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aN;varying vec4 vN4;varying vec3 vP3;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN4=aN;vP3=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tF;uniform sampler2D tK;uniform sampler2D tG;uniform sampler2D tR;uniform highp sampler2D tI;uniform highp sampler2D tS;uniform vec4 uF;uniform float uT;uniform vec4 uSee;uniform float uSn;uniform float uNass;varying vec4 vN4;varying vec3 vP3;').replace('#include <color_fragment>', `#include <color_fragment>
        vec2 vP=vP3.xz,p2=mat2(.94,.34,-.34,.94)*vP;
        float k1=texture2D(tK,vP/23.).r,k2=texture2D(tK,p2/310.).r,k3=texture2D(tK,vP/2900.).r,k5=texture2D(tK,p2/67.).r;
        float nah=1.-smoothstep(120.,800.,vFogDepth),mit=1.-smoothstep(900.,4200.,vFogDepth),k0=texture2D(tG,p2/4.6).r,k4=${MOBIL ? 'k0' : 'texture2D(tG,vP/11.).r'};
        vec2 w=vec2(sin(vP.y/1130.+1.1*sin(vP.x/1700.)),sin(vP.x/1270.+sin(vP.y/1900.)))*70.+vec2(sin(vP.y/236.+1.7*sin(vP.x/610.)),sin(vP.x/262.+1.7*sin(vP.y/540.)))*27.; // gleich wie Flur.nach
        float feld=smoothstep(.1,.16,vN4.x+(k2-.5)*.1);vec2 fq=(p2+w)/2300.;vec3 fl3=texture2D(tF,fq).rgb;
        vec2 fj=fq+(vec2(k0,k1)-.5)*nah*.0011,fk=floor(fj)-uF.xy;float zs=0.; // zs: 0 Feld, 1 Wiese am Dorf, 2 Garten, immer ganze Parzellen
        if(fk.x>=0.&&fk.y>=0.&&fk.x<uF.z&&fk.y<uF.w){vec2 id=texelFetch(tI,ivec2(fract(fj)*2048.),0).rg*255.;zs=floor(texelFetch(tS,ivec2(id.x+id.y*256.+.5,fk.y*uF.z+fk.x+.5),0).r*255.+.5);}
        float ak=smoothstep(.9,1.05,fl3.r/fl3.g)*(1.-smoothstep(.5,.62,fl3.b/fl3.r))*max(1.-smoothstep(.34,.4,vN4.x),step(.5,zs));
        float gart=step(1.5,vN4.w),wN=mix(vN4.w,.3,gart);zs=max(zs,gart*2.);
        fl3=mix(fl3,vec3(.62,1.,.3)*(.11+.5*dot(fl3,vec3(.3,.6,.1))),ak);fl3=mix(fl3,${gl3('#7c9f4c')}*mix(1.,.3+.35*vN4.w,gart),zs>1.5?1.:max(zs>.5?.4:0.,smoothstep(.45,.6,fl3.b/fl3.r)*max(step(.5,zs),smoothstep(.01,.04,wN)))); // am Hang nur Wiesen und Weiden
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(1.08,1.02,.86),smoothstep(.45,.62,k2)),fl3,feld*.94);
        float ort=wN+(k5-.5)*.2+(k2-.5)*.3;
        diffuseColor.rgb=mix(diffuseColor.rgb,${gl3('#a5a294')},smoothstep(.66,.92,ort)*.7*step(.5,zs));
        float wald=smoothstep(.46,.58,vN4.z+(k2-.5)*.3+(k5-.5)*.3)*(1.-smoothstep(.02,.2,vN4.w));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(${gl3('#3f5f2e')},mix(${gl3('#54683a')},${gl3('#6f6846')},nah*.6),smoothstep(.42,.62,k5+(k1-.5)*.5)),wald);
        float st=vN4.y+(k2-.5)*.75+(k5-.5)*.5+(k1-.5)*.25,fels=smoothstep(.52,.74,st+max(0.,(vP3.y-560.)/520.));
        float kR=.52;vec2 ur=vec2((vP.x+vP.y)*.7+vP3.y*.25,vP3.y*1.25+(vP.x-vP.y)*.2)/50.,rx=dFdx(ur),ry=dFdy(ur);if(fels>.01&&vFogDepth<7000.)kR=textureGrad(tR,ur,rx,ry).r${MOBIL ? '' : '*.6+.4*textureGrad(tR,ur*.24,rx*.24,ry*.24).r'};
        float band=sin(vP3.y*.42+k2*16.+vP.x*.012)*.5+.5;
        vec3 stein=mix(${gl3('#8b867b')},${gl3('#b4ada0')},clamp(band*.45+(k5-.5)*1.+.3,0.,1.))*(.36+1.24*mix(.52,kR,1.-smoothstep(2500.,7000.,vFogDepth)));
        diffuseColor.rgb=mix(diffuseColor.rgb,stein,fels);
        float schutt=smoothstep(.36,.5,st)*(1.-fels)*smoothstep(330.,520.,vP3.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,${gl3('#a19a86')},schutt*.6);
        float blu=sin(vP.x/97.+1.3*sin(vP.y/141.))*sin(vP.y/83.+1.1*sin(vP.x/119.));blu=smoothstep(.4,.62,blu)*(1.-wald)*(1.-fels)*(1.-step(.5,zs))*(1.-smoothstep(330.,480.,vP3.y))*step(0.,vP3.y);
        if(blu>.01){vec3 bf=k1>.52?${gl3('#e2c93f')}:k5>.5?${gl3('#e9e3da')}:${gl3('#c98fc6')};diffuseColor.rgb=mix(diffuseColor.rgb,mix(${gl3('#9db35c')},bf,mix(.24,smoothstep(.5,.62,k0)*.75,mit)),blu*mix(.5,.05,smoothstep(120.,520.,vFogDepth)));}
        if(vP3.y<1.2&&length((vP-uSee.xy)/uSee.zw)<1.4){float strand=smoothstep(.25,-.28,vP3.y+(k5-.5)*1.6+(k2-.5)*1.3)*(1.-smoothstep(1.13,1.21,length((vP-uSee.xy)/uSee.zw)+(k5-.5)*.08)),nassS=smoothstep(-.75,-1.,vP3.y);diffuseColor.rgb=mix(diffuseColor.rgb,mix(${gl3('#d9cba0')},${gl3('#a89a76')},nassS)*(.86+k1*.3),strand);}
        float schnee=smoothstep(1060.,1210.,vP3.y+(k2-.5)*330.+(k5-.5)*160.-vN4.y*130.);schnee=max(schnee,smoothstep(.18,.62,uSn*1.15+(k5-.5)*.5+(k1-.5)*.35-.05-fels*.45-wald*.2)*step(.01,uSn)*.93);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.92,.96),schnee);
        diffuseColor.rgb*=1.+nah*((k0-.49)*1.+(k4-.49)*.35)*(1.-schnee*.8)*(1.-fels*.75);
        diffuseColor.rgb*=mix(1.,mix(1.,(.62+.76*k1)*(.66+.68*k2)*(.76+.48*k3),max(max(fels,wald*.7),.3)),1.-schnee*.75);
        float wo=textureLod(tK,(vP+uT*vec2(9.,3.5))/11000.,2.).r;diffuseColor.rgb*=(1.-.26*smoothstep(.5,.58,wo))*(1.-.2*uNass);
        vec2 dN=${MOBIL ? 'vec2(k5-k1,k5-k2)*.5' : 'vec2(k5-texture2D(tK,(p2+vec2(2.2,0.))/67.).r,k5-texture2D(tK,(p2+vec2(0.,2.2))/67.).r)'};`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(dN.x,0.,dN.y,0.)).xyz*mit*mix(.55,2.4,max(fels,wald*.6)));');
    }; return m;
  },
  gelaende(N) { // Kacheln teilen sich die Eckpunkte. Weit weg und ohne Gleise genügt ein gröberes Netz
    const G = N.gel, R = G.R; if (this.gelK === G && this.gelV === G.v) return; const neu = this.gelP !== JSON.stringify(G.p); this.gelK = G; this.gelV = G.v; this.gelP = JSON.stringify(G.p);
    const E = [600, 1500, 3000, 5200, 8200, 12500, 20000], q = E.length, nx = R.nx + 2 * q, ny = R.ny + 2 * q, wiese = lin('#789c47'), alp = lin('#86985a'), sand = lin('#c9bf95');
    if (neu || !this.gelT) {
      for (const o of [...this.landG.children]) { this.landG.remove(o); o.geometry.dispose(); } const ach = (a, n) => [...E.slice().reverse().map(e => a - e), ...Array.from({ length: n }, (_, i) => a + i * R.d), ...E.map(e => a + (n - 1) * R.d + e)], X = ach(R.x0, R.nx), Y = ach(R.y0, R.ny), T = this.gelT = { X, Y, pos: new Float32Array(nx * ny * 3), nor: new Int16Array(nx * ny * 4), col: new Uint16Array(nx * ny * 4), an: new Float32Array(nx * ny * 4), alt: null };
      const P = T.pos; for (let j = 0, n = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) { const inn = i >= q && i < q + R.nx && j >= q && j < q + R.ny; P[n * 3] = X[i]; P[n * 3 + 2] = Y[j]; P[n * 3 + 1] = inn ? G.g[(j - q) * R.nx + i - q] : G.basis(X[i], Y[j]); }
      T.A = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(T.nor, 4, true), color: new THREE.BufferAttribute(T.col, 4, true), aN: this.aN = new THREE.BufferAttribute(T.an, 4) }; this.aNx = nx; this.aNq = q;
    }
    const T = this.gelT, { X, Y, pos, nor, col, an } = T; let i0 = 0, i1 = nx - 1, j0 = 0, j1 = ny - 1;
    if (T.alt) { i0 = nx; i1 = 0; j0 = ny; j1 = 0; for (let j = 0, k = 0; j < R.ny; j++) for (let i = 0; i < R.nx; i++, k++) if (T.alt[k] !== G.g[k]) { pos[((j + q) * nx + i + q) * 3 + 1] = G.g[k]; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; } i0 += q - 1; i1 += q + 1; j0 += q - 1; j1 += q + 1; }
    T.alt = G.g;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const n = j * nx + i, l = i ? n - 1 : n, r = i < nx - 1 ? n + 1 : n, o = j ? n - nx : n, u = j < ny - 1 ? n + nx : n, h = pos[n * 3 + 1], gx = (pos[r * 3 + 1] - pos[l * 3 + 1]) / (pos[r * 3] - pos[l * 3]), gy = (pos[u * 3 + 1] - pos[o * 3 + 1]) / (pos[u * 3 + 2] - pos[o * 3 + 2]), st = Math.hypot(gx, gy), t = Math.max(0, Math.min(1, (h - 250) / 250)), s = h < -.9 && G.p?.see || G.fl.length && G.seeBei(X[i], Y[j], .98), L = 32767 / Math.sqrt(1 + gx * gx + gy * gy);
      nor[n * 4] = -gx * L; nor[n * 4 + 1] = L; nor[n * 4 + 2] = -gy * L; for (let k = 0; k < 3; k++) col[n * 4 + k] = 65535 * (s ? sand[k] : wiese[k] + (alp[k] - wiese[k]) * t); col[n * 4 + 3] = 65535; an[n * 4] = Math.max(0, 1 - st * 3.4) * Math.max(0, 1 - h / 620) * (h > -.7 && !s ? 1 : 0); an[n * 4 + 1] = s ? 0 : st; an[n * 4 + 2] = h < 620 && !s ? this.waldig(G, X[i], Y[j], h, st) * (1 - glatt((h - 520) / 100)) : 0;
    }
    for (const k in T.A) T.A[k].needsUpdate = true;
    if (neu || !this.kacheln) {
      this.kacheln = []; const K = 40, V = nx * ny, netz = (ix, fest) => { const g = new THREE.BufferGeometry(); for (const k in T.A) g.setAttribute(k, T.A[k]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); const m = new THREE.Mesh(g, this.bodenStoff()); m.receiveShadow = true; m.renderOrder = -10; m.frustumCulled = !fest; if (fest) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); this.landG.add(m); return m; };
      const vier = (ix, a) => ix.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1), aus = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) if (i < q || j < q || i >= q + R.nx - 1 || j >= q + R.ny - 1) vier(aus, j * nx + i); netz(aus, true);
      for (let tj = 0; tj < R.ny - 1; tj += K) for (let ti = 0; ti < R.nx - 1; ti += K) {
        const w = Math.min(K, R.nx - 1 - ti), h = Math.min(K, R.ny - 1 - tj), F = [], C = [], at = (i, j) => (j + tj + q) * nx + i + ti + q; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) vier(F, at(i, j));
        for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { const e = Math.min(4, w - i), f = Math.min(4, h - j); if (e < 4 || f < 4) { for (let b = 0; b < f; b++) for (let a = 0; a < e; a++) vier(C, at(i + a, j + b)); continue; } const m = at(i + 2, j + 2), U = [], kante = (x, y, dx, dy, rand) => { for (let s = 0; s < 4; s += rand ? 1 : 4) U.push(at(x + dx * s, y + dy * s)); }; kante(i, j, 0, 1, i === 0); kante(i, j + 4, 1, 0, j + 4 === h); kante(i + 4, j + 4, 0, -1, i + 4 === w); kante(i + 4, j, -1, 0, j === 0); for (let k = 0; k < U.length; k++) C.push(m, U[k], U[(k + 1) % U.length]); }
        const x = X[ti + q] + w * R.d / 2, y = Y[tj + q] + h * R.d / 2; this.kacheln.push({ x, y, ti, tj, w, h, f: netz(F), c: netz(C) });
      }
    }
    for (const k of this.kacheln) { if (T.kug && (k.ti + q > i1 || k.ti + k.w + q < i0 || k.tj + q > j1 || k.tj + k.h + q < j0)) continue; let a = 1e9, b = -1e9; for (let j = 0; j <= k.h; j++) for (let i = 0; i <= k.w; i++) { const z = pos[((j + k.tj + q) * nx + i + k.ti + q) * 3 + 1]; if (z < a) a = z; if (z > b) b = z; } k.z = (a + b) / 2; const S = new THREE.Sphere(new THREE.Vector3(k.x, k.z, k.y), Math.hypot(k.w * R.d / 2, k.h * R.d / 2, (b - a) / 2)); k.f.geometry.boundingSphere = k.c.geometry.boundingSphere = S; } T.kug = true;
    for (const o of this.wasG || []) { this.landG.remove(o); o.geometry.dispose(); } this.wasG = []; const see = (x, y, z, rx, ry, a) => { const w = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), this.wasserStoff()); w.scale.set(rx, 1, ry); w.position.set(x, z, y); w.rotation.y = -a; w.renderOrder = -7; w.receiveShadow = true; this.landG.add(w); this.wasG.push(w); };
    if (G.p?.see) { const s = G.p.see; see(s.x, s.y, -1.1, s.rx * 1.2, s.ry * 1.2, 0); } for (const s of G.fl) see(s.x, s.y, s.z, s.rx * 1.015, s.ry * 1.015, s.a);
    if (neu) { this.ortL = N.orte?.filter(o => o.art !== 'gut') || [...N.stations.values()]; this.bachOrte(G, N.orte || []); this.baumOrte(G); }
  },
  kachelWahl(N, C) { // je Bild: nah oder mit Bauten fein, sonst grob
    if (!this.kacheln) return; const R = N.gel.R; if (this.kaV !== N.ver || this.kaS !== this.str?.v) { this.kaV = N.ver; this.kaS = this.str?.v; const nx = Math.ceil((R.nx - 1) / 40), B = new Set(), rein = (x, y) => B.add(Math.floor((y - R.y0) / 2000) * nx + Math.floor((x - R.x0) / 2000)); for (const e of N.edges.values()) for (let i = 0; i < e.xs.length; i += 3) rein(e.xs[i], e.ys[i]); for (const w of this.str?.wege || []) if (w.art < 2) for (let i = 0; i < w.P.length; i += 4) rein(w.P[i].x, w.P[i].y); for (const s of N.gel.fl) for (const a of [-1, 1]) for (const b of [-1, 1]) rein(s.x + a * 260, s.y + b * 260); for (const k of this.kacheln) k.bau = B.has(k.tj / 40 * nx + k.ti / 40); }
    for (const k of this.kacheln) { const d = Math.hypot(k.x - C.position.x, k.y - C.position.z, C.position.y - k.z) - 1400, fein = d < (k.bau ? 9000 : MOBIL ? 2600 : 4500); k.f.visible = fein; k.c.visible = !fein; }
  },
  wasserStoff(o) { // bewegte Wellen, zum Horizont hin heller
    if (this.mSee && !o) return this.mSee; const m = new THREE.MeshPhongMaterial({ color: '#2f6f80', specular: '#f3f7f8', shininess: 110, transparent: true, opacity: .93, ...o }), t = this.tWell ||= texWellen(); if (!o) this.mSee = m; this.uSee ||= { value: new THREE.Vector4(0, 0, .001, .001) };
    m.customProgramCacheKey = () => 'was' + (o ? 1 : 0); m.onBeforeCompile = s => { s.uniforms.tW = { value: t }; s.uniforms.uT = this.uT; s.uniforms.uSee = this.uSee; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tW;uniform float uT;uniform vec4 uSee;varying vec2 vQ;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${o ? '' : `float se=length((vQ-uSee.xy)/uSee.zw),fl=smoothstep(.93,1.1,se)*step(se,1.3);diffuseColor.rgb=mix(diffuseColor.rgb,${gl3('#6fb3ab')},fl*.75);diffuseColor.a=mix(diffuseColor.a,.66,fl);`}
        vec2 a=texture2D(tW,vQ/38.+uT*vec2(.012,.007)).xy+texture2D(tW,vQ.yx/91.-uT*vec2(.006,.009)).xy-1.004;normal=normalize(normal+(viewMatrix*vec4(a.x,0.,a.y,0.)).xyz*.5*(1.-smoothstep(500.,5000.,vFogDepth)));
        float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);diffuseColor.rgb=mix(diffuseColor.rgb,${gl3('#b9d3df')},fr*.8);`); }; return m;
  },
  flurUni() { // Nummer der Parzelle je Bildpunkt des Plans und Zustand je Parzelle und Kachel
    if (this.uFl) return this.uFl; const n = FLUR.px, D = new Uint8Array(n * n * 2), F = Flur.plan().felder, I = this.flId = new Uint16Array(n * n);
    F.forEach(({ P }, f) => { let y0 = n, y1 = 0; for (const p of P) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let y = Math.max(0, Math.ceil(y0 - .5)); y < n && y + .5 <= y1 + .01; y++) { let a = n, b = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], t = (y + .5 - p[1]) / (q[1] - p[1]); if (!(t >= 0 && t <= 1)) return; const x = p[0] + (q[0] - p[0]) * t; a = Math.min(a, x); b = Math.max(b, x); }); for (let x = Math.max(0, Math.round(a)); x < Math.min(n, Math.round(b)); x++) I[(n - 1 - y) * n + x] = f; } });
    for (let i = 0; i < I.length; i++) { D[2 * i] = I[i] & 255; D[2 * i + 1] = I[i] >> 8; } const t = new THREE.DataTexture(D, n, n, THREE.RGFormat); t.needsUpdate = true;
    return this.uFl = { tI: { value: t }, tS: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RedFormat) }, uF: { value: new THREE.Vector4(0, 0, 0, 0) } };
  },
  flurStand(N) { // welche Parzellen zum Dorf gehören: ganz oder gar nicht, nie ein halbes Feld
    const U = this.flurUni(), F = Flur.plan().felder, R = N.gel.R, n = FLUR.px, k = n / FLUR.m, K = [...Flur.kacheln(R)], i0 = K[0][0], j0 = K[0][1], ni = K.at(-1)[0] - i0 + 1, nj = K.at(-1)[1] - j0 + 1, A = new Float32Array(F.length * ni * nj), E = new Uint8Array(F.length * ni * nj), Z = new Uint8Array(A.length);
    const auf = (x, y, m, e) => { const [u, v] = Flur.nach(x, y), a = u / FLUR.m, b = v / FLUR.m, i = Math.floor(a), j = Math.floor(b); if (i < i0 || j < j0 || i >= i0 + ni || j >= j0 + nj) return; const q = ((j - j0) * ni + i - i0) * F.length + this.flId[Math.min(n - 1, (b - j) * n | 0) * n + Math.min(n - 1, (a - i) * n | 0)]; A[q] += m; if (e) E[q] = 1; };
    for (const o of this.bauL || []) { const c = Math.cos(o.a), s = Math.sin(o.a), l = o.l / 2 + 2, b = o.b / 2 + 2, q = (o.l + 16) * (o.b + 16) / 5; for (const [u, v] of [[0, 0], [-l, -b], [l, -b], [l, b], [-l, b]]) auf(o.x + c * u - s * v, o.y + s * u + c * v, q); }
    for (const w of this.str.wege) if (w.ort) for (let i = 2; i < w.P.length - 2; i += 2) auf(w.P[i].x, w.P[i].y, 340); else if (w.hof) { const p = w.P.at(-1), q = w.P.at(-2), l = Math.hypot(p.x - q.x, p.y - q.y) || 1; auf(p.x + (p.x - q.x) / l * 17, p.y + (p.y - q.y) / l * 17, 0, 1); }
    for (const s of N.stations.values()) { const c = Math.cos(s.a), q = Math.sin(s.a); for (let u = -s.len / 2; u <= s.len / 2; u += 20) for (const v of [-40, -20, 0, 20, 40]) auf(s.x + c * u - q * v, s.y + q * u + c * v, 400); }
    { const a = this.aN.array, q = this.aNq, W = this.aNx; for (let j = 0; j < R.ny; j++) for (let i = 0; i < R.nx; i++) { const m = ((j + q) * W + i + q) * 4; if (a[m + 3] > .02 && a[m + 2] > .25) auf(R.x0 + i * R.d, R.y0 + j * R.d, 0, 1); } } // gerodeter Waldrand am Dorf
    for (let i = 0; i < A.length; i++) if (A[i] || E[i]) { const q = A[i] * k * k / F[i % F.length].A; Z[i] = q > .42 ? 2 : q > .2 || E[i] ? 1 : 0; }
    const t = U.tS.value; if (t.image.data.length === Z.length && t.image.width === F.length) { if (Z.every((z, i) => z === t.image.data[i])) return; t.image.data.set(Z); t.needsUpdate = true; } else { t.dispose(); const q = U.tS.value = new THREE.DataTexture(Z, F.length, ni * nj, THREE.RedFormat); q.unpackAlignment = 1; q.needsUpdate = true; } U.uF.value.set(i0, j0, ni, nj);
  },
  gartenBau(N, L, zu) { // Parzelle um jedes Haus, mit geraden Kanten in Feld und Wiese gelegt
    const g = new Hang(); for (const o of L) { if (o.l * o.b < 45) continue; const c = Math.cos(o.a), s = Math.sin(o.a), l = o.l / 2 + 7, b = o.b / 2 + 8.5, t = Flur.wuerfel(o.x, o.y), at = (u, v) => [o.x + c * u * l - s * v * b, o.y + s * u * l + c * v * b]; if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].some(q => zu(...at(...q)))) continue;
      const h = (u, v) => N.H(...at(u, v)), eck = [h(-1, -1), h(1, -1), h(1, 1), h(-1, 1)], mitte = (a, b) => (eck[a] + eck[b]) / 2, krumm = Math.max(Math.abs(h(0, 0) - mitte(0, 2)), Math.abs(h(0, 0) - mitte(1, 3)), Math.abs(h(0, -1) - mitte(0, 1)), Math.abs(h(1, 0) - mitte(1, 2)), Math.abs(h(0, 1) - mitte(2, 3)), Math.abs(h(-1, 0) - mitte(3, 0))); // so fein unterteilt, wie der Boden gewellt ist
      const nu = krumm < .07 ? 1 : Math.ceil(l / (krumm < .3 ? 10 : 6)), nv = krumm < .07 ? 1 : Math.ceil(b / (krumm < .3 ? 10 : 6)), re = []; for (let j = 0; j <= nv; j++) re.push(Array.from({ length: nu + 1 }, (_, i) => { const [x, y] = at(i / nu * 2 - 1, j / nv * 2 - 1); const n = g.pkt(x, N.H(x, y) + .05, y); g.a.splice(-4, 4, 1, 0, 0, 2 + t * .5); return n; })); g.streifen(re); }
    if (!g.p.length) return; if (!this.mGart) { const a = this.bodenStoff(), m = this.mGart = a.clone(); m.onBeforeCompile = a.onBeforeCompile; m.customProgramCacheKey = a.customProgramCacheKey; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -1; m.depthWrite = false; }
    const m = new THREE.Mesh(g.bau(), this.mGart); m.renderOrder = -9.5; m.receiveShadow = true; this.netzG.add(m);
  },
  ortBoden(N) { // Gärten und Plätze unter den Siedlungen
    const A = this.aN, a = A.array, R = N.gel.R; for (let i = 3; i < a.length; i += 4) a[i] = 0;
    const fleck = (x, y, r, w) => { for (let j = Math.max(0, Math.ceil((y - r - R.y0) / R.d)); j < Math.min(R.ny, (y + r - R.y0) / R.d); j++) for (let i = Math.max(0, Math.ceil((x - r - R.x0) / R.d)); i < Math.min(R.nx, (x + r - R.x0) / R.d); i++) { const d = Math.hypot(R.x0 + i * R.d - x, R.y0 + j * R.d - y), n = ((j + this.aNq) * this.aNx + i + this.aNq) * 4 + 3; a[n] = Math.max(a[n], w(d)); } };
    for (const w of this.str.wege) if (w.ort) for (let i = 0; i < w.P.length; i += 4) fleck(w.P[i].x, w.P[i].y, 95, d => .46 * (1 - glatt((d - 45) / 50))); else if (w.hof) { const p = w.P[w.P.length - 1]; fleck(p.x, p.y, 70, d => .4 * (1 - glatt((d - 25) / 45))); }
    for (const o of this.str.orte) { const e = Math.sqrt(o.ew || 0), k = o.typ === 'O' ? Math.min(330, 60 + e * 1.15) * (o.art === 'stadt' ? .8 : .45) : o.typ === 'I' || o.typ === 'G' ? 110 : 0; if (k) fleck(o.x, o.y, k, d => .45 + .5 * (1 - glatt((d - k * .4) / (k * .5)))); }
    for (const s of N.stations.values()) { const L = s.len / 2 + 130, c = Math.cos(s.a), k = Math.sin(s.a), r = L + 110; for (let j = Math.max(0, Math.floor((s.y - r - R.y0) / R.d)); j < Math.min(R.ny, (s.y + r - R.y0) / R.d); j++) for (let i = Math.max(0, Math.floor((s.x - r - R.x0) / R.d)); i < Math.min(R.nx, (s.x + r - R.x0) / R.d); i++) { const dx = R.x0 + i * R.d - s.x, dy = R.y0 + j * R.d - s.y, d = Math.hypot(Math.max(0, Math.abs(dx * c + dy * k) - L + 60), Math.max(0, Math.abs(dy * c - dx * k) - 70)), n = ((j + this.aNq) * this.aNx + i + this.aNq) * 4 + 3; a[n] = Math.max(a[n], .24 * (1 - glatt((d - 30) / 70))); } }
    A.needsUpdate = true;
  },

  /* ---------- Bäche und Weiher: folgen dem Gefälle ---------- */
  nahBach(x, y) { return !!this.bZ?.has(zk(Math.round(x / 8), Math.round(y / 8))); },
  nahRohr(p) { const X = Math.floor(p[0] / 24), Y = Math.floor(p[1] / 24); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.glZ?.has((X + a) * 4096 + Y + b)) return true; return false; },
  /* ---------- Bäume: weiche Kronen, nah fein und fern einfach ---------- */
  waldig(G, x, y, h, st) { const n = G.fbm(x / 520 + 11, y / 520 + 4), t = .56 - Math.min(.2, st * .55) - glatt((Math.abs(y) - 500) / 1500) * .04; return h < 0 && G.p?.see && h < -.8 ? 0 : glatt((n - t) / .06) * (st < 1.05 ? 1 : 0); },
  baumBau() {
    const bau = f => { const p = [], n = [], c = [], P = (v, no, f) => { const l = Math.hypot(...no) || 1; p.push(...v); n.push(no[0] / l, no[1] / l, no[2] / l); c.push(...f); }; f(P); const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; };
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
    const stamm = (P, r, h, f) => { const c = lin(f), n = 5; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.cos(a), 0, Math.sin(a)], B = [Math.cos(b), 0, Math.sin(b)], q = (d, y, k) => [d[0] * r * k, y, d[2] * r * k]; for (const [d, y, k] of [[A, 0, 1.3], [A, h, .7], [B, 0, 1.3], [B, 0, 1.3], [A, h, .7], [B, h, .7]]) P(q(d, y, k), d, c); } };
    const kugel = (P, r, x, y, z, u, o, d, sd) => { const g = new THREE.IcosahedronGeometry(1, d), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i), e = q.getZ(i), k = r * (1 + .17 * Math.sin(a * 5 + sd) * Math.cos(b * 6 + e * 5 + sd) + .07 * Math.sin(a * 11 - e * 9 + sd * 3)); P([x + a * k, y + b * k * .92, z + e * k], [a, b + .35, e], mix(u, o, b * .55 + .5)); } };
    const kegel = (P, r, h, y, u, o, n, sd) => { const R = Array.from({ length: n }, (_, i) => { const a = (i + sd) / n * 6.2832, k = r * (i % 2 ? .74 : 1.04) * (1 + .09 * Math.sin(i * 7 + sd * 5)); return [Math.cos(a) * k, y - (i % 2 ? -.02 : .015), Math.sin(a) * k]; }); for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n]; P([0, y + h, 0], [a[0] + b[0], r * 1.4, a[2] + b[2]], o); P(b, [b[0], r * .55, b[2]], u); P(a, [a[0], r * .55, a[2]], u); } };
    // Laubkrone aus vielen kleinen Büscheln um einen dunklen Kern, die Normalen zeigen von der Kronenmitte weg
    const krone = (P, my, ry, rx, n, r0, sd, d = 0) => { kugel((v, q, f) => P(v, q, f.map(c => c * .42)), Math.min(rx, ry) * .82, 0, my, 0, ld, lh, 0, sd); for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 1 - 1.72 * t, w = i * 2.4 + sd, k = Math.sqrt(Math.max(0, 1 - y * y)), z = 1 + .16 * Math.sin(i * 5.3 + sd), cx = Math.cos(w) * k * rx * z * .74, cz = Math.sin(w) * k * rx * z * .74, cy = my + y * ry * .74 * z, r = r0 * (.85 + .35 * Math.sin(i * 3.7 + sd * 2)), hell = .5 + y * .42; kugel((v, q, f) => P(v, [q[0] * .6 + cx / rx * .9, q[1] * .6 + y * .55 + .2, q[2] * .6 + cz / rx * .9], f), r, cx, cy, cz, mix(ld, lh, hell - .1), mix(ld, lh, hell + .5), d, i + sd); } };
    const fd = lin('#2b4a30'), fh = lin('#547c4a'), ld = lin('#46692f'), lh = lin('#94b45c');
    this.bG = [ // Fichte und Laubbaum je nah und fern, Gartenbaum, Strauch
      bau(P => { stamm(P, .022, .16, '#5b4433'); [[.215, .3, .08], [.185, .29, .24], [.15, .27, .41], [.11, .24, .58], [.065, .24, .76]].forEach(([r, h, y], i) => kegel(P, r, h, y, mix(fd, fh, i * .08), mix(fd, fh, .45 + i * .13), 10, i * .6)); }),
      bau(P => { kegel(P, .2, .55, .07, fd, mix(fd, fh, .6), 6, 0); kegel(P, .13, .55, .45, mix(fd, fh, .3), fh, 6, .5); }),
      bau(P => { stamm(P, .03, .34, '#6a5544'); krone(P, .6, .37, .36, MOBIL ? 14 : 26, MOBIL ? .158 : .13, 1); }),
      bau(P => { stamm(P, .03, .3, '#6a5544'); kugel(P, .36, 0, .52, 0, ld, lh, 0, 1); }),
      bau(P => { stamm(P, .033, .34, '#6a5544'); krone(P, .58, .33, .34, MOBIL ? 10 : 16, MOBIL ? .17 : .145, 2.6); }),
      bau(P => { kugel(P, .5, 0, .3, 0, ld, lh, 0, 1); kugel(P, .34, .4, .22, .2, ld, lh, 0, 3); })];
    this.bM = new THREE.MeshLambertMaterial({ vertexColors: true }); this.bM.onBeforeCompile = s => { s.uniforms.tL = this.fTex.laub; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=(instanceMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;uniform sampler2D tL;').replace('#include <color_fragment>', `#include <color_fragment>
      if(vFogDepth<900.){vec3 gx=dFdx(vB),gy=dFdy(vB),bn=abs(cross(gx,gy));bool o1=bn.y>max(bn.x,bn.z),o2=bn.x>bn.z;vec2 bu=o1?vB.xz:o2?vB.zy:vB.xy,dx=o1?gx.xz:o2?gx.zy:gx.xy,dy=o1?gy.xz:o2?gy.zy:gy.xy;float l2=textureGrad(tL,bu.yx/9.,dx.yx/9.,dy.yx/9.).r;
      if(vFogDepth<420.){float lb=textureGrad(tL,bu/2.6,dx/2.6,dy/2.6).r,bf=1.-smoothstep(110.,420.,vFogDepth);if(abs(dot(normalize(vNormal),normalize(vViewPosition)))<(l2*.75+lb*.35-.18)*.62*bf||lb<.4*bf&&vColor.g>vColor.r)discard;diffuseColor.rgb*=1.+(lb-.56)*1.5*bf;}
      diffuseColor.rgb*=1.+(l2-.56)*1.3*(1.-smoothstep(300.,900.,vFogDepth));}
      vec3 b1=vB*1.7+sin(vB.yzx*1.3+vB.zxy*.7)*1.4,b2=vB*4.6+sin(vB.zxy*3.1)*1.5;float na=1.-smoothstep(150.,900.,vFogDepth);diffuseColor.rgb*=1.+na*(sin(b1.x)*sin(b1.y)*sin(b1.z)*.34+sin(b2.x)*sin(b2.y)*sin(b2.z)*.3*(1.-smoothstep(60.,260.,vFogDepth)));`); };
  },
  *baeume(N) {
    const st = [...N.stations.values()], zu = (x, y) => this.nahGleis(x, y) || this.nahStrasse(x, y) || this.hausZ?.has(zk(Math.floor(x / 16), Math.floor(y / 16))) || st.some(s => Math.abs(s.x - x) < s.len / 2 + 90 && Math.hypot(s.x - x, s.y - y) < s.len / 2 + 90);
    yield* this.naturBau(N, zu); yield; this.baumSetzen(N, zu); this.wieseK = null;
  },
  *naturBau(N, zu) {
    if (this.fleckAlles || this.fleck.size || this.obA !== this.aN) { this.obA = this.aN; this.ortBoden(N); this.flurStand(N); } this.rebM = []; const O = new THREE.Object3D(), C = new THREE.Color(); yield* this.bachBau(N);
    const inst = (g, m, L, f) => { const I = new THREE.InstancedMesh(g, m, Math.max(1, L.length)); L.forEach((b, i) => { f(b); O.updateMatrix(); I.setMatrixAt(i, O.matrix); I.setColorAt(i, C); }); I.count = L.length; I.castShadow = true; I.userData.fest = 1; I.frustumCulled = false; this.netzG.add(I); this.nahG.push(I); };
    const frei = L => (L || []).filter(b => !zu(b[0], b[1]) && !this.nahBach(b[0], b[1]));
    this.gKuh ||= (() => { const g = new Geo(), q = Welt.quader; q(g, 0, 1.05, 0, 1.75, .72, .62, '#fff'); q(g, .1, .98, .02, .5, .6, .66, '#e8ddcc'); q(g, 1.12, 1.32, 0, .55, .36, .34, '#fff'); q(g, 1.42, 1.24, 0, .16, .22, .28, '#d9b7a4'); for (const x of [-.68, .68]) for (const z of [-.2, .2]) q(g, x, .36, z, .15, .74, .15, '#cfc2b0'); q(g, -.92, 1, 0, .07, .7, .07, '#cfc2b0'); return g.bau(); })();
    this.gBal ||= new THREE.CylinderGeometry(.75, .75, 1.3, 12).rotateX(Math.PI / 2).translate(0, .72, 0); this.mBal ||= new THREE.MeshLambertMaterial();
    inst(this.gKuh, this.mBau, frei(this.tier), ([x, y, a, q]) => { O.position.set(x, N.H(x, y), y); O.rotation.set(0, a, 0); O.scale.setScalar(.95 + q * .2); C.set(['#8a5a3a', '#a5714a', '#efe9de', '#6f4a35', '#c39a72'][q * 5 | 0]); }); inst(this.gBal, this.mBal, frei(this.ballen), ([x, y, a, w]) => { O.position.set(x, N.H(x, y) - .05, y); O.rotation.set(0, a, 0); O.scale.setScalar(1); C.set(w ? '#cdb36c' : '#dfe6df'); });
    this.o7 = O; this.c7 = C; this.staedel(N, inst, frei); this.wieseK = null;
  },

  /* ---------- Gras und Blumen rund um den Blickpunkt ---------- */
  wiese(N) {
    const an = this.px < .19; if (!this.gras) { const halm = (f0, f1, n, b, h) => { const g = new Geo(); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + i, r = .12 + (i % 3) * .1, x = Math.cos(a) * r, z = Math.sin(a) * r, k = h * (.7 + (i * 7 % 5) * .11), dx = Math.cos(a) * .16, dz = Math.sin(a) * .16; g.i.push(g.v(x - dz * b, 0, z + dx * b, 0, 0, f0), g.v(x + dz * b, 0, z - dx * b, 0, 0, f0), g.v(x + dx, k, z + dz, 0, 0, f1)); } const q = g.bau(), m = q.attributes.normal; for (let i = 0; i < m.count; i++) m.setXYZ(i, 0, 1, 0); return q; }, blume = new Geo(); for (let i = 0; i < 5; i++) { const a = i * 2.4, x = Math.cos(a) * (.1 + i * .09), z = Math.sin(a) * (.1 + i * .09), h = .38 + i % 3 * .07; blume.viereck([[x - .06, h, z - .06], [x + .06, h, z - .06], [x + .06, h + .03, z + .06], [x - .06, h + .03, z + .06]], '#fff'); }
      const bg = blume.bau(), m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), n = (m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }, 1) && MOBIL ? 6000 : 15000; this.gras = [new THREE.InstancedMesh(halm('#7a984a', '#9cb966', 7, .5, .46), m, n), new THREE.InstancedMesh((() => { const q = bg.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, 0, 1, 0); return bg; })(), m, n / 3 | 0)]; for (const I of this.gras) { I.frustumCulled = false; I.receiveShadow = true; I.count = 0; this.S.add(I); } }
    for (const I of this.gras) I.visible = an; if (!an) return; const k = this.k, W = this.wieseK; if (W && Math.hypot(W[0] - k.x, W[1] - k.y) < 9 && Math.abs(W[2] - k.d) < 25) return; this.wieseK = [k.x, k.y, k.d];
    const [A, B] = this.gras, n = A.instanceMatrix.count, r0 = Math.min(95, 30 + k.d * .55), d = Math.sqrt(Math.PI * r0 * r0 / n), O = this.o5 ||= new THREE.Object3D(), C = this.c5 ||= new THREE.Color(), st = [...N.stations.values()].filter(s => Math.hypot(s.x - k.x, s.y - k.y) < s.len + 200), G = N.gel; let a = 0, b = 0;
    for (let i = Math.ceil((k.x - r0) / d); i * d < k.x + r0; i++) for (let j = Math.ceil((k.y - r0) / d); j * d < k.y + r0 && a < n; j++) { const q = G.hash(i, j), w = G.hash(i + 991, j - 77), x = (i + q) * d, y = (j + w) * d; if (Math.hypot(x - k.x, y - k.y) > r0 || this.nahGleis(x, y) || this.nahStrasse(x, y) || this.nahBach(x, y) || this.hausZ?.has(zk(Math.floor(x / 16), Math.floor(y / 16))) || N.imSee(x, y)) continue;
      if (st.some(s => { const X = x - s.x, Y = y - s.y; return Math.abs(X * Math.cos(s.a) + Y * Math.sin(s.a)) < s.len / 2 + 50 && Math.abs(Y * Math.cos(s.a) - X * Math.sin(s.a)) < 48; })) continue; O.position.set(x, N.H(x, y) - .04, y); O.rotation.set(0, q * 6.3, 0); O.scale.setScalar(.7 + w * .8); O.updateMatrix(); const f = .82 + (q * 17 % 1) * .3; A.setMatrixAt(a, O.matrix); A.setColorAt(a++, C.setRGB(f * (.9 + w * .25), f, f * .9)); const bl = BLUME(x, y); if (w < (bl > .45 ? .62 : .1) && b < B.instanceMatrix.count) { B.setMatrixAt(b, O.matrix); B.setColorAt(b++, C.set((bl > .45 ? ['#fff8ee', '#ffd83a', '#e2543f', '#d8a3dc', '#ffd83a', '#fff8ee', '#7f8fe0', '#e2543f'] : ['#fff8ee', '#ffd83a', '#ffd83a', '#d8a3dc', '#fff8ee', '#ffd83a', '#ffd83a', '#e2543f'])[q * 8 | 0])); } }
    A.count = a; B.count = b; for (const I of this.gras) { I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; }
  },
  gruen(L, arten, fern) { // Gärten und Alleen in Kacheln, damit nur Sichtbares gezeichnet wird
    const K = 700, M = new Map(), O = new THREE.Object3D(), C = new THREE.Color(); for (const b of L) { const k = Math.floor(b[0] / K) + ',' + Math.floor(b[2] / K); (M.get(k) || M.set(k, []).get(k)).push(b); }
    for (const [k, l] of M) { const m = k.split(',').map(q => (+q + .5) * K); let A = null; arten.forEach((g, i) => { const I = new THREE.InstancedMesh(this.bG[g], this.bM, l.length); if (!i) { A = I; l.forEach((b, j) => { O.position.set(b[0], b[1], b[2]); O.rotation.set(0, -b[3], 0); O.scale.set(b[4], b[5], b[6]); O.updateMatrix(); I.setMatrixAt(j, O.matrix); I.setColorAt(j, C.set(b[7])); }); I.computeBoundingSphere(); } else { I.instanceMatrix = A.instanceMatrix; I.instanceColor = A.instanceColor; I.boundingSphere = A.boundingSphere; } I.castShadow = I.receiveShadow = true; I.userData = { fest: 1, k: m, ab: i ? (MOBIL ? 600 : 1300) : 0, bis: i === arten.length - 1 ? fern : MOBIL ? 600 : 1300 }; this.netzG.add(I); this.oMesh.push(I); }); }
  },
  naturBild(N, C, dt) { // je Bild: Sichtweiten der Bäume, Wolkenschatten, Gras
    this.kachelWahl(N, C); if (this.uT) this.uT.value += Math.min(dt, .1); const d0 = MOBIL ? 150 : 1000, weit = (MOBIL ? 4200 : 8000) + this.k.d * .4; const bk = this.bK, still = bk && bk[4] === this.bMesh && bk[5] === this.oMesh && Math.abs(bk[3] - weit) < 9 && Math.hypot(bk[0] - C.position.x, bk[1] - C.position.y, bk[2] - C.position.z) < 4; if (!still) this.bK = [C.position.x, C.position.y, C.position.z, weit, this.bMesh, this.oMesh]; if (!still) for (const Z of this.wK) { const d = Math.hypot(Z.x - C.position.x, Z.y - C.position.z, C.position.y - this.k.z), st = (d < d0 + 450 ? 1 : d < weit ? 2 : 0) + (d < (MOBIL ? 1500 : 2800) ? 4 : 0); if (st === Z.st && bk) continue; Z.st = st; Z.an = st > 0; if (!st) Z.G.visible = false; else for (const m of Z.L) { const u = m.userData; m.visible = m.count > 0 && (u.t === 2 ? st > 3 : u.fern ? (st & 3) === 2 : (st & 3) === 1); } } if (!still) for (const m of this.oMesh || []) { const u = m.userData, d = Math.hypot(u.k[0] - C.position.x, u.k[1] - C.position.z, C.position.y - this.k.z); m.visible = d >= u.ab && d < u.bis; } for (const m of this.rebM || []) m.visible = Math.hypot(m.userData.k[0] - C.position.x, m.userData.k[1] - C.position.z) < m.userData.bis; this.seeBild(dt); if (this.lauf) return; this.wiese(N); this.nahDetail(N);
  },
};
Object.assign(Welt.prototype, Natur);
