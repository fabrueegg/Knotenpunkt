/* Testkarte der Sandbox «fertiges Netz»: jede Bauart, jeder Zug und jedes Gebäude kommt mindestens einmal vor. Reine Logik, läuft auch in Node */
'use strict';
const TESTLAND = { ...BERGLAND, W: 16000, B: 12000, ort: 'test', taeler: [
  ...BERGLAND.taeler.slice(0, 4),
  { P: [[-11100, -600, 0], [-11020, -1500, 8], [-10700, -3000, 38], [-10100, -4600, 74], [-9200, -6200, 108], [-8500, -7300, 124]], b: 330, r: 1000, n: 3 }, // Nordtal der Brückenbahn
  { P: [[-11900, -2300, -14], [-11200, -2230, 0], [-10500, -2160, -6], [-9900, -1900, -14]], b: 22, r: 120, n: 1 }, // drei Tobel für drei Brücken
  { P: [[-11600, -3700, 30], [-10480, -3560, 24], [-9600, -3400, 30]], b: 22, r: 130, n: 1 },
  { P: [[-10900, -5200, 60], [-9840, -5020, 56], [-9100, -4800, 60]], b: 22, r: 130, n: 1 },
  { P: [[-10300, -6000, 190], [-9560, -5600, 160], [-8700, -5100, 190]], b: 60, r: 190, n: 2 }, // Bergsporn für den Tunnel
  { P: [[-15900, 0, -.6], [15900, 0, -.6]], b: 700, r: 900, n: 2 }] };
/* Orte und Betriebe der Testkarte. Sie stehen hier und nicht im Spielstand, dort steht nur der Schlüssel */
const ORTSKARTEN = { test: [
  { id: 'grenz', name: 'Grenzau', x: -12600, y: -340, a: .03, ew: 21000, reg: 'grenze', art: 'stadt' },
  { id: 'aar', name: 'Aarwil', x: -6600, y: -340, a: .05, ew: 15000, reg: 'seeland', art: 'stadt' },
  { id: 'moos', name: 'Moosbrugg', x: 0, y: -330, a: .02, ew: 9000, reg: 'unterland', art: 'stadt' },
  { id: 'tann', name: 'Tannenried', x: 7400, y: -340, a: .03, ew: 42000, reg: 'stadt', art: 'stadt' },
  { id: 'zelg', name: 'Zelgli', x: 13200, y: 340, a: -.05, ew: 7800, reg: 'stadt', art: 'dorf' },
  { id: 'birch', name: 'Birchegg', x: -3050, y: 430, a: .04, ew: 4200, reg: 'unterland', art: 'dorf' },
  { id: 'ross', name: 'Rossmatt', x: 4250, y: 1230, a: .12, ew: 3400, reg: 'unterland', art: 'dorf' },
  { id: 'ober', name: 'Oberrüti', x: 6620, y: 3450, a: 1.7, ew: 2300, reg: 'oberland', art: 'kur' },
  { id: 'tal', name: 'Talboden', x: 1980, y: -1280, a: -1.3, ew: 1900, reg: 'nordtal', art: 'dorf' },
  { id: 'chruez', name: 'Alp Grindel', x: 3620, y: -6420, a: -1.1, ew: 1500, reg: 'nordtal', art: 'kur' },
  { id: 'kaen', name: 'Känerboden', x: -10980, y: -2850, a: -1.2, ew: 1700, reg: 'westtal', art: 'dorf' },
  { id: 'ifen', name: 'Ifenthal', x: -9010, y: -7010, a: -1, ew: 4200, reg: 'westtal', art: 'kur' },
  { id: 'term', name: 'Containerterminal Aarwil', x: -4350, y: -470, a: Math.PI, reg: 'seeland', art: 'gut' },
  { id: 'zem', name: 'Zementwerk Grenzau', x: -10350, y: 470, a: 0, reg: 'grenze', art: 'gut' },
  { id: 'saeg', name: 'Sägerei Aarwil', x: -8850, y: -470, a: Math.PI, reg: 'seeland', art: 'gut' },
  { id: 'stein', name: 'Steinbruch Birchegg', x: -2250, y: -470, a: Math.PI, reg: 'unterland', art: 'gut' },
  { id: 'vertt', name: 'Verteilzentrum Tannenried', x: 5150, y: -470, a: Math.PI, reg: 'stadt', art: 'gut' },
  { id: 'bau', name: 'Baustofflager Tannenried', x: 9650, y: 470, a: 0, reg: 'stadt', art: 'gut' },
  { id: 'kies', name: 'Kieswerk Zelgli', x: 10400, y: 470, a: 0, reg: 'stadt', art: 'gut' },
] };
const Testland = {
  ziele: [ // Sprungliste in der Übersichtskarte: Name, x, y, Abstand
    ['Drehkreuz Moosbrugg', 0, 0, 600], ['Stadt mit Hochhäusern', 7400, -340, 700], ['Altstadt aus Stein', -12600, -340, 600], ['Bergdorf', 3400, -6450, 500], ['Schloss und Fabrik', -12743, -240, 350], ['Betriebswerk', -13485, 0, 450], ['Abstellhalle', 14069, 0, 450], ['Schutzdach mit zwei Ausfahrten', 9380, -230, 450], ['Offene Abstellgleise', -4350, 230, 400], ['Drehscheibe', -1560, 235, 190],
    ['Steinviadukt', -10861, -2207, 380], ['Betonviadukt', -10546, -3592, 380], ['Stahlfachwerk', -9840, -5040, 420], ['Tunnel im Bergsporn', -9640, -5400, 420], ['Kehrtunnel', 2398, -3987, 900], ['Gleis über Gleis', 11520, 0, 380],
    ['Bahnübergang', 2350, 0, 260], ['Strassenbrücke', 2950, 0, 300], ['Strassenunterführung', 3550, 0, 260], ['Containerterminal', -4350, -330, 400], ['Zementwerk', -10350, 330, 400], ['Kieswerk', 10400, 330, 400], ['Steinbruch', -2250, -330, 400], ['Sägerei', -8850, -330, 400], ['Verteilzentrum', 5150, -330, 400], ['Baustofflager', 9650, 330, 400],
    ['Speicherkraftwerk', 500, -3800, 900], ['Laufkraftwerk', 1372, -1364, 260], ['Unterwerk', 700, 330, 260], ['Netzanschluss', 820, 480, 260]],
  haupt(N, L) { // Doppelspur durch alle Bahnhöfe, L: [Name, x, Perronlänge]
    N.vz = 0; const S = L.map(([name, x, len]) => ({ ...N.station(x, 0, 0, 4, len, name), x, u: len / 2 + 25 })), R = [];
    S.forEach((s, i) => { if (i) s.W = Bau.kopf2(N, s.A, s.x - s.u, 0, -1); if (i < S.length - 1) s.O = Bau.kopf2(N, s.B, s.x + s.u, 0, 1); });
    for (let i = 1; i < S.length; i++) { const l = S[i - 1].O, r = S[i].W, n = N.gleis({ n: l[0] }, { n: r[0] }), s = N.gleis({ n: l[1] }, { n: r[1] }), Ln = N.edges.get(n).len, k = Math.max(3, Math.round(Ln / 1150));
      N.signal(n, Ln - 90, 1, 'K'); N.signal(s, 90, -1, 'K'); for (let f = 1; f < k; f++) { N.signal(n, Ln * f / k, 1, 'K'); N.signal(s, Ln * f / k, -1, 'K'); } R.push([n, s]); }
    S.forEach((s, i) => Bau.ausfahrt(N, s.id, i > 0, i < S.length - 1)); N.vz = null; return S;
  },
  strecke(N, x, spur) { let b = null; for (const e of N.edges.values()) if (Math.abs(e.p[1] - spur * 4) < .1 && Math.abs(e.p[7] - spur * 4) < .1) { const l = Math.min(e.p[0], e.p[6]), r = Math.max(e.p[0], e.p[6]); if (x > l + 5 && x < r - 5) b = { e: e.id, s: e.p[0] < e.p[6] ? x - l : r - x }; } if (!b) throw Error('Strecke ' + x); return b; },
  // Abzweig 200 m hinter dem Bahnhofskopf. ost: +1 oder −1, sued: +1 oder −1. Schützt die Einfahrt mit Vor- und Hauptsignal
  abzweig(N, S, ost, sued, ziel, art = 'H') { const e = N.gleis(this.strecke(N, S.x + ost * (S.u + 820), sued), ziel); if (!e) throw Error('Abzweig ' + S.x + ' ' + ost + ' ' + sued); N.signal(e, 90, -1, art); return N.edges.get(e).b; },
  zug(N, n, ...P) { for (const [x, y, z, o, a] of P) { const p = { x, y, ...(z == null ? {} : { z }), ...(a === undefined ? {} : { a }) }, e = N.gleis({ n }, p, o); if (!e) throw Error('Gleis nach ' + x + ',' + y + ': ' + N.loese({ n }, p, o).grund); n = N.edges.get(e).b; } return n; },
  an(N, a, b, o) { const e = N.gleis({ n: a }, { n: b }, o); if (!e) throw Error('Anschluss: ' + N.loese({ n: a }, { n: b }, o).grund); return N.edges.get(e); },
  gueter(N, S, ost, sued, name, x, n = 2, durch = 0) { // Güterbahnhof neben der Hauptstrecke, durch: auch am anderen Ende angeschlossen
    const y = sued * 300, G = N.station(x, y, 0, n, 260, name, 'G', 0, sued), d = x > S.x ? -1 : 1, k = Bau.kopf1(N, d < 0 ? G.A : G.B, x + d * 330, y, 0); const a = this.abzweig(N, S, ost, sued, { n: k }); if (durch) this.hinten(N, G, x, y, -d, sued); Bau.ausfahrt(N, G.id, durch || d < 0, durch || d > 0); return G;
  },
  hinten(N, G, x, y, d, sued) { const k = Bau.kopf1(N, d < 0 ? G.A : G.B, x + d * 330, y, 0), e = N.edges.get(N.gleis({ n: k }, this.strecke(N, x + d * 950, sued)) || 0); if (!e) throw Error('Hinteres Gleis ' + x); N.signal(e.id, e.a === k ? e.len - 60 : 60, e.a === k ? 1 : -1, 'H'); const X = x + d * 1010; if (!N.gleis(this.strecke(N, X, sued), this.strecke(N, X + d * 150, -sued))) throw Error('Spurwechsel ' + X); },
  kopf(N, S, d, weit = 215) { const s = N.stations.get(S.id), k = d * (weit + (s.len - 160) / 2); return Bau.kopf1(N, d < 0 ? S.A : S.B, s.x + Math.cos(s.a) * k, s.y + Math.sin(s.a) * k, s.a); },
  strasse(N, art, q, ...Q) { N.strasse({ art, q, k: 0, u: 0, Q }); },
};
SZENEN.demo = { name: 'Testlandschaft Moosbrugg', geld: 3e8, frei: true, bau() {
  const N = new Netz(), T = Testland, sig = (e, von, abst, kind) => { const E = N.edges.get(e.id ?? e), a = E.a === von; N.signal(E.id, a ? abst : E.len - abst, a ? -1 : 1, kind); }; N.setGelaende(TESTLAND);
  const [GR, AA, MO, TA, ZE] = T.haupt(N, [['Grenzau', -12600, 260], ['Aarwil', -6600, 260], ['Moosbrugg', 0, 260], ['Tannenried', 7400, 420], ['Zelgli', 13200, 260]]);

  // Depots: Betriebswerk und Halle an den Enden, Schutzdach mit zwei Ausfahrten, offene Gleise
  depotAnschluss(N, GR, 'A', 8, 260, 'werk', 'Betriebswerk Grenzau'); depotAnschluss(N, ZE, 'B', 6, 260, 'halle', 'Depot Zelgli');
  { const x = TA.x + 1980, D = N.depotBauen(x, -230, 0, 4, 260, 'dach', 'Depot Tannenried', 0, 2), l = T.abzweig(N, TA, 1, -1, { n: D.n2 }), r = N.nodes.get(D.n); const e = N.gleis({ n: D.n }, T.strecke(N, r.x + 520, -1)); if (!e) throw Error('Depot Ost'); sig(e, N.edges.get(e).a === D.n ? N.edges.get(e).b : N.edges.get(e).a, 60, 'K'); }

  // Güterbahnhöfe bei den sieben Betrieben
  const g = {}; for (const [k, S, ost, sued, name, x, n, durch] of [['term', AA, 1, -1, 'Containerterminal Aarwil', -4350, 3, 1], ['zem', GR, 1, 1, 'Zementwerk Grenzau', -10350, 2, 1], ['saeg', AA, -1, -1, 'Sägerei Aarwil', -8850], ['stein', MO, -1, -1, 'Steinbruch Birchegg', -2250], ['vertt', TA, -1, -1, 'Verteilzentrum Tannenried', 5150, 2, 1], ['bau', TA, 1, 1, 'Baustofflager Tannenried', 9650]]) g[k] = T.gueter(N, S, ost, sued, name, x, n, durch);
  { // Kieswerk: das Anschlussgleis überquert die Hauptstrecke auf einer Stahlbrücke
    const F = { br: 3 }, G = g.kies = N.station(10400, 300, 0, 2, 260, 'Kieswerk Zelgli', 'G', 0, 1), k = Bau.kopf1(N, G.B, 10730, 300, 0); T.an(N, T.zug(N, T.abzweig(N, ZE, -1, -1, { x: 11800, y: -70, a: Math.PI, z: 8.2 }), [11250, 70, 8.2, F, Math.PI]), k, F); T.hinten(N, G, 10400, 300, -1, 1); Bau.ausfahrt(N, G.id);
  }
  { // offene Abstellgleise
    const D = N.depotBauen(-4350, 230, Math.PI, 5, 200, 'frei', 'Abstellgleise Aarwil', 0); T.abzweig(N, AA, 1, 1, { n: D.n }, 'K');
  }
  { // Drehscheibe mit Rundschuppen
    const p = N.drehPlan(-1560, 235, 0, 9), D = N.drehBauen(p); if (!D) throw Error('Drehscheibe: ' + p.grund); T.abzweig(N, MO, -1, 1, { n: D.n }, 'K');
  }
  const ein = (e, n) => { sig(e, n, 60, 'H'); if (N.edges.get(e.id).len > 1300) sig(e, n, 1060, 'V'); }; // Einfahrt: Vorsignal einen Kilometer vor dem Hauptsignal
  // Nebenbahn nach Süden mit Bergstation
  const RO = N.station(4300, 900, .12, 2, 160, 'Rossmatt'), OB = N.station(6900, 3400, 1.75, 2, 160, 'Oberrüti', 'P', 57);
  { const rw = T.kopf(N, RO, -1), ro = T.kopf(N, RO, 1), oo = T.kopf(N, OB, -1); ein(T.an(N, T.abzweig(N, MO, 1, 1, { x: 1500, y: 225 }), rw), rw); let n = ro; for (const [x, y] of [[6100, 1450], [6900, 2350]]) { const e = N.edges.get(N.gleis({ n }, { x, y })); if (n === ro) ein(e, ro); n = e.b; } ein(T.an(N, n, oo), oo); Bau.ausfahrt(N, RO.id); Bau.ausfahrt(N, OB.id, true, false); }
  // Bergbahn mit Kehrtunnel, unten an Moosbrugg angeschlossen
  const [TB, AG] = bergbahn(N); { const t = T.kopf(N, TB, -1); ein(T.an(N, T.abzweig(N, MO, 1, -1, { x: 1330, y: -330, a: -1.25 }), t), t); Bau.ausfahrt(N, TB.id, true, false); }
  // Brückenbahn: Steinviadukt, Betonviadukt, Tunnel und Stahlfachwerk
  const KB = N.station(-10725, -2880, -1.36, 2, 160, 'Känerboden', 'P', 36), IF = N.station(-8755, -6900, -1.004, 2, 160, 'Ifenthal', 'P', 118.6);
  { const ka = T.kopf(N, KB, -1), kb = T.kopf(N, KB, 1), ia = T.kopf(N, IF, -1); ein(T.an(N, T.abzweig(N, GR, 1, -1, { x: -11060, y: -620, a: -1.5 }), ka, { br: 1 }), ka); let n = T.zug(N, kb, [-10100, -4600, 75, { br: 2 }]); ein([...N.edges.values()].find(e => e.b === n || e.a === n), kb); n = T.zug(N, n, [-9200, -6200, 107, { br: 3 }]); const e = T.an(N, n, ia); sig(e, ia, 60, 'H'); Bau.ausfahrt(N, KB.id); Bau.ausfahrt(N, IF.id, true, false); }
  // Strassen von Hand: alle drei Arten, dazu Bahnübergang, Brücke und Unterführung über die Hauptstrecke
  T.strasse(N, 0, 'a', [2150, -270], [3750, -270]); T.strasse(N, 1, 'a', [2150, 280], [3750, 280]);
  T.strasse(N, 1, 'b', [2350, -270], [2350, 280]); T.strasse(N, 0, 'o', [2950, -270], [2950, 280]); T.strasse(N, 1, 'u', [3550, -270], [3550, 280]); T.strasse(N, 2, 'a', [2650, -270], [2650, -420], [2760, -560], [2700, -700]);
  // Bahnstrom: Speicher- und Laufkraftwerk, Landesnetz, neun Unterwerke, Abspannmast
  anlagen(N, [['stau', 500, -3800, 1475, -2796], ['uw', 1250, -1500], ['uw', 700, 330], ['umf', 820, 480]]);
  const vom = p => [...N.strom.values()].reduce((a, o) => { const q = N.stromPunkt(a), r = N.stromPunkt(o); return Math.hypot(q.x - p[0], q.y - p[1]) < Math.hypot(r.x - p[0], r.y - p[1]) ? a : o; }).id;
  const kette = (von, ...L) => { let vor = vom(von); for (const [art, x, y] of L) { let P = null; for (const [a, b] of [[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90], [160, 90], [-160, 90], [160, -90], [-160, -90], [300, 0], [-300, 0]]) { P = N.stromPlan(art, x + a, y + b); if (P.ok) break; } const id = N.stromBauen(P); if (!id) throw Error(art + ' ' + x + ': ' + P.grund); N.leitungBauen(N.leitungPlan(vor, id)); vor = id; } };
  kette([700, 330], ['uw', -5500, 230], ['mast', -8300, 560], ['uw', -11600, 420], ['umf', -11300, 560], ['uw', -10950, -3500]);
  kette([820, 480], ['uw', 6200, 420], ['uw', 12100, 420]); kette([6200, 420], ['uw', 6300, 2700]); kette([1250, -1500], ['mast', 2050, -3700], ['uw', 3600, -5900]);
  { const L = []; for (const P of N.gel.gewaesser().bach) for (let i = 60; i < P.length; i += 12) L.push(P[i]); let gut = null; for (const [x, y] of L.sort((a, b) => Math.hypot(a[0] - 1200, a[1] + 600) - Math.hypot(b[0] - 1200, b[1] + 600))) { const p = N.stromPlan('lauf', x, y); if (p.ok) { gut = N.stromBauen(p); break; } } if (gut) { const o = N.strom.get(gut), a = [...N.strom.values()].filter(q => q.id !== gut).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0]; N.leitungBauen(N.leitungPlan(a.id, gut)); } }
  // Perronbausteine: neben dem Dach auch Bänke und Warteräume
  for (const h of N.stops.values()) if (N.stations.get(h.st).typ === 'P' && h.mod) { const m = [...h.mod], i = m.indexOf('D'); if (i > 1) { m[i - 1] = 'B'; m[i - 2] = 'W'; } const j = m.lastIndexOf('D'); if (j >= 0 && m[j + 1] === '.') m[j + 1] = 'B'; h.mod = m.join(''); }
  // Blocksignale, die nach dem Bau der Anschlüsse zu nah an einer Weiche stehen, versetzen: [alt x, Spur, neu x]
  for (const [x, spur, neu] of [[9298, -1, 9190], [9298, 1, 9500], [-9600, 1, -9670], [-3300, 1, -3470], [10340, -1, 10520], [4237, -1, 3900]]) for (const g of [...N.signals.values()]) { const q = Netz.at(N.edges.get(g.e), g.s); if (g.kind === 'K' && Math.abs(q.x - x) < 30 && Math.abs(q.y - 4 * spur) < 2) { N.signals.delete(g.id); const t = T.strecke(N, neu, spur); N.signal(t.e, t.s, g.dir, 'K'); } }
  N.rebuild(); for (let i = 0; i < 4; i++) { const R = N.signalRat().filter(r => r.art === 'vor'); if (!R.length) break; for (const r of R) N.signalSetze(r); } // Vorsignale, wie sie das Spiel selbst vorschlägt

  const B = new Betrieb(N); B.t = 7 * 3600; const L = (name, typ, farbe, takt, erste, ...H) => B.neueLinie({ name, typ, farbe, takt, erste, halte: H.map(h => Array.isArray(h) ? { st: h[0].id, halt: h[1] } : { st: h.id }) }); B.stromNeu();
  L('IC 1', 're460', '#d8232a', 60, 0, GR, [AA, 1], [MO, 1], [TA, 1], ZE); L('IC 2', 'giruno', '#e07a00', 60, 30, GR, MO, TA, ZE); L('IC 5', 'icn', '#b3123c', 60, 12, AA, MO, [TA, 1], ZE); L('IC 8', 'fv', '#8c1d18', 60, 42, GR, AA, MO, TA);
  L('IR 36', 'ir512', '#c2410c', 60, 20, AA, [MO, 1], TA); L('IR 70', 'k-re460-BBARBS', '#a16207', 60, 50, AA, MO, [TA, 1], ZE); L('RE 3', 'dosto', '#1f5fbf', 30, 6, GR, AA, MO, TA); L('EXT', 'k-re44-bbarbs', '#0e7490', 60, 35, MO, TA, ZE);
  L('S 1', 'x2-flirt', '#0f766e', 30, 16, TA, ZE); L('S 31', 'flirt', '#1c8a4c', 30, 8, MO, RO, OB); L('R 41', 'flirt', '#7a3f9d', 30, 3, MO, TB, AG); L('R 51', 'domino', '#be185d', 60, 10, GR, KB, IF);
  L('G 7', 'gemischt', '#5a4632', 60, 22, g.vertt, [g.term, 4]); L('G 9', 'container', '#17356f', 60, 52, g.term, [g.bau, 4]); L('G 11', 'k-re44-oouuoo', '#6b5b3e', 60, 27, g.stein, [g.bau, 4]); L('G 13', 'k-re66-kkggkk', '#4d5a63', 60, 5, g.zem, [g.bau, 4]); L('G 15', 'k-vectron-wwhhwh', '#7c5a2e', 60, 38, g.saeg, [g.vertt, 4]); L('G 17', 'k-re44-re44-qqqqoouu', '#57534e', 60, 47, g.kies, [g.vertt, 4]);
  for (let i = 0; i < 4800; i++) B.schritt(.5); return B; // 40 Minuten Vorlauf, damit beim Öffnen schon überall Züge unterwegs sind
} };
if (typeof module !== 'undefined') module.exports = { ORTSKARTEN, TESTLAND, Testland };
