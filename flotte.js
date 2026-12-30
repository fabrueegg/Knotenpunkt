/* Fahrzeuge: feste Triebzüge und frei zusammengestellte Kompositionen aus Lok und Wagen.
   Angaben nach den Vorbildern, für das Spiel gerundet. kN Anfahrzugkraft, kw Leistung am Rad, t Masse leer mit halber Last. */
'use strict';
const TYPEN = {
  flirt:  { name: 'FLIRT (RABe 523)', kurz: 'FLIRT', dienst: 'S-Bahn', v: 160, t: 133, kw: 2600, kN: 200, am: 1.2, b: .9, sm: 50, wagen: [18.5, 18.5, 18.5, 18.5], kosten: [180, 9, 1.2e6], doppel: true, text: 'Leicht und spurtstark. Für kurze Abstände und Steilstrecken.' },
  domino: { name: 'Domino (RBDe 560)', kurz: 'Domino', dienst: 'Regionalzug', v: 140, t: 190, kw: 1650, kN: 180, am: .9, b: .7, sm: 38, wagen: [25, 25, 25, 25], kosten: [240, 10, 9e5], text: 'Günstig, aber gemächlich. Gut für den Anfang.' },
  dosto:  { name: 'KISS (RABe 511)', kurz: 'KISS', dienst: 'RegioExpress', v: 160, t: 300, kw: 6000, kN: 400, am: 1.1, b: .8, sm: 40, wagen: [25, 25, 25, 25, 25, 25], kosten: [540, 15, 2.8e6], doppel: true, text: 'Viele Plätze und kräftiger Antritt für Züge mit vielen Halten.' },
  ir512:  { name: 'KISS (RABe 512)', kurz: 'IR-Dosto', dienst: 'InterRegio', v: 200, t: 315, kw: 6000, kN: 400, am: 1, b: .8, sm: 40, wagen: [25, 25, 25, 25, 25, 25], kosten: [500, 16, 3.3e6], doppel: true, text: 'Schneller KISS für InterRegio-Linien mit mehr Plätzen in der 1. Klasse.' },
  icn:    { name: 'ICN Neigezug (RABDe 500)', kurz: 'ICN', dienst: 'InterCity', v: 200, t: 355, kw: 5200, kN: 210, am: .6, b: .75, sm: 35, neige: 1.12, wagen: [27, 27, 27, 27, 27, 27, 27], kosten: [450, 17, 3.2e6], doppel: true, text: 'Neigt sich in den Bogen und fährt dort 12 % schneller als andere Züge.' },
  fv:     { name: 'FV-Dosto (RABe 502)', kurz: 'FV-Dosto', dienst: 'InterCity', v: 200, t: 480, kw: 7500, kN: 380, am: .75, b: .8, sm: 40, wagen: [25.6, 24.9, 24.9, 24.9, 24.9, 24.9, 24.9, 25.6], kosten: [600, 21, 4.4e6], doppel: true, text: 'Der längste Doppelstockzug für die Hauptachsen.' },
  giruno: { name: 'Giruno (RABe 501)', kurz: 'Giruno', dienst: 'Schneller InterCity', v: 250, t: 380, kw: 6000, kN: 300, am: .75, b: .8, sm: 40, wagen: [21, 18, 18, 18, 18, 18, 18, 18, 18, 18, 21], kosten: [405, 18, 4e6], doppel: true, text: 'Schnellster Zug der Flotte, mit niedrigem Einstieg.' },
  re460:  { name: 'IC2000 mit Re 460', kurz: 'IC2000', dienst: 'InterCity', v: 200, t: 440, kw: 6100, kN: 300, am: .7, b: .65, sm: 45, wagen: [18.5, 26.8, 26.8, 26.8, 26.8, 26.8, 26.8, 26.8], kosten: [590, 20, 3e6], text: 'Lok, sechs Doppelstockwagen und Steuerwagen.' },
  gemischt: { name: 'Güterzug mit Re 6/6', kurz: 'Güterzug', dienst: 'Fracht', v: 100, t: 1250, kw: 7850, kN: 398, am: .4, b: .5, sm: 45, fracht: 780, wagen: [19.3, 16.5, 16.5, 13, 17, 18.5, 16, 16, 20, 13, 15.5, 18, 16.5, 17, 17.5], arten: [2, 5, 51, 52, 4, 42, 6, 61, 64, 62, 63, 44, 43, 31, 3], kosten: [0, 17, 2.2e6], text: 'Schwerer gemischter Zug, sechs angetriebene Achsen.' },
  container: { name: 'Containerzug mit Vectron', kurz: 'Container', dienst: 'Fracht', v: 120, t: 900, kw: 6400, kN: 320, am: .4, b: .55, sm: 45, fracht: 520, wagen: [19, ...Array(11).fill(20)], arten: [2, 3, 31, 32, 33, 3, 32, 31, 3, 33, 31, 32], kosten: [0, 15, 2e6], text: 'Leichter und schneller als der schwere Güterzug.' },
};
/* ---------- Baukasten: Loks und Wagen ---------- */
const LOKS = {
  re44: { name: 'Re 4/4 II', m: 're44', len: 14.9, t: 80, kw: 4700, kN: 255, v: 140, kosten: [8, 5e5] },
  re460: { name: 'Re 460', m: 're460', len: 18.5, t: 84, kw: 6100, kN: 300, v: 200, kosten: [9.5, 1.1e6] },
  re66: { name: 'Re 6/6', m: 're620', len: 19.3, t: 120, kw: 7850, kN: 398, v: 140, kosten: [10, 9e5] },
  vectron: { name: 'Vectron', m: 'vectron', len: 19, t: 90, kw: 6400, kN: 320, v: 160, kosten: [9, 1.15e6] },
};
const WAGEN = { // Kürzel -> Wagen. art: Aussehen (0 zweite, 7 erste Klasse, 1 Steuerwagen, 8 Restaurant)
  b: { name: 'EW IV 2. Klasse', kurz: 'EW IV', m: 'ewiv', art: 0, len: 26.4, t: 46, pl: 86, v: 200, kosten: [1.1, 1.1e5] },
  a: { name: 'EW IV 1. Klasse', kurz: 'EW IV', m: 'ewiv', art: 7, len: 26.4, t: 46, pl: 60, kom: .02, v: 200, kosten: [1.1, 1.2e5] },
  r: { name: 'EW IV Restaurant', kurz: 'EW IV', m: 'ewiv', art: 8, len: 26.4, t: 48, pl: 40, kom: .08, v: 200, kosten: [1.6, 2e5] },
  s: { name: 'EW IV Steuerwagen', kurz: 'EW IV', m: 'ewiv', art: 1, len: 26.4, t: 45, pl: 70, steuer: true, v: 200, kosten: [1.1, 2e5] },
  B: { name: 'IC2000 2. Klasse', kurz: 'IC2000', m: 'ic2000', art: 0, len: 26.8, t: 54, pl: 113, v: 200, kosten: [1.6, 2.6e5] },
  A: { name: 'IC2000 1. Klasse', kurz: 'IC2000', m: 'ic2000', art: 7, len: 26.8, t: 54, pl: 76, kom: .02, v: 200, kosten: [1.6, 2.8e5] },
  R: { name: 'IC2000 Restaurant', kurz: 'IC2000', m: 'ic2000', art: 8, len: 26.8, t: 55, pl: 60, kom: .08, v: 200, kosten: [2, 3.6e5] },
  S: { name: 'IC2000 Steuerwagen', kurz: 'IC2000', m: 'ic2000', art: 1, len: 26.8, t: 53, pl: 86, steuer: true, v: 200, kosten: [1.6, 3.6e5] },
  c: { name: 'Containerwagen', kurz: 'Container', m: 'gut', art: 31, arten: [3, 31, 32, 33], len: 20, t: 74, last: 48, v: 120, kosten: [.7, 7e4] },
  k: { name: 'Kesselwagen', kurz: 'Kessel', m: 'gut', art: 4, arten: [4, 42, 41], len: 16.5, t: 84, last: 58, v: 100, kosten: [.7, 8e4] },
  h: { name: 'Schiebewandwagen', kurz: 'Schiebewand', m: 'gut', art: 5, arten: [5, 51, 5, 52], len: 16.5, t: 78, last: 52, v: 120, kosten: [.7, 8e4] },
  o: { name: 'Schüttgutwagen', kurz: 'Schüttgut', m: 'gut', art: 6, arten: [6, 6, 61], len: 16.5, t: 86, last: 60, v: 100, kosten: [.7, 6e4] },
  q: { name: 'Schotterwagen', kurz: 'Schotter', m: 'gut', art: 62, len: 13, t: 40, last: 27, v: 100, kosten: [.35, 3.5e4] },
  u: { name: 'Seitenkipper', kurz: 'Kipper', m: 'gut', art: 63, len: 15.5, t: 80, last: 55, v: 100, kosten: [.7, 6.5e4] },
  w: { name: 'Rungenwagen', kurz: 'Rungen', m: 'gut', art: 64, len: 20, t: 84, last: 58, v: 100, kosten: [.7, 6e4] },
  g: { name: 'Silowagen', kurz: 'Silo', m: 'gut', art: 43, arten: [43, 44, 45], len: 17.5, t: 86, last: 60, v: 100, kosten: [.7, 8e4] },
};
const ZUGMAX = 420; // längster Zug in Metern
const ZUGKOSTEN = {};
function typFertig(id, T) { // abgeleitete Werte: Beschleunigung, grösste Steigung, Kosten
  T.id = id; T.len = T.wagen.reduce((a, b) => a + b, 0); T.a = Math.round(Math.min(T.am, T.kN / (T.t * 1.08)) * 100) / 100;
  T.steig = Math.max(1, Math.floor(Math.min(T.sm, T.kN / (T.t * 9.81) * 1000 - 4))); T.kom ??= 0; ZUGKOSTEN[id] = T.kosten; TYPEN[id] = T; return T;
}
for (const k in TYPEN) typFertig(k, TYPEN[k]);
/* Kennung einer Komposition: k-<Lok>[-<Lok>]-<Wagenfolge>, Doppeltraktion eines Triebzugs: x2-<Typ> */
function typVon(id) {
  if (Object.hasOwn(TYPEN, id)) return TYPEN[id]; id = String(id); let m = /^x2-(\w+)$/.exec(id);
  if (m && Object.hasOwn(TYPEN, m[1]) && TYPEN[m[1]].doppel) { const e = TYPEN[m[1]]; return typFertig(id, { ...e, doppel: false, zwei: e.id, name: '2 × ' + e.name, kurz: '2 × ' + e.kurz, t: 2 * e.t, kw: 2 * e.kw, kN: 2 * e.kN, wagen: [...e.wagen, ...e.wagen], kosten: e.kosten.map((x, i) => x * (i === 1 ? 1.8 : 2)), text: 'Zwei Einheiten gekuppelt: doppelt so viele Plätze.' }); }
  m = /^k-((?:\w+-){1,2})([abrsBARSckhoquwg]{1,24})$/.exec(id); const L = m && m[1].split('-').filter(Boolean); if (!m || L.some(l => !Object.hasOwn(LOKS, l))) return null;
  const lok = L.map(l => LOKS[l]), W = [...m[2]].map(c => WAGEN[c]), gut = W.some(w => w.last); if (gut && W.some(w => w.pl)) return null; if (W.some((w, i) => w.steuer && i < W.length - 1)) return null;
  const s = (A, f) => A.reduce((n, x) => n + f(x), 0), zahl = new Map(); for (const w of W) zahl.set(w.kurz, (zahl.get(w.kurz) || 0) + 1); const wt = [...zahl].map(([k, n]) => n + ' ' + k).join(' + '), ln = (lok.length > 1 ? '2 × ' : '') + lok[0].name;
  const T = { komp: true, name: `${ln} + ${wt}`, kurz: `${lok[0].name} + ${W.length}`, dienst: gut ? 'Fracht' : 'Reisezug', v: Math.min(...lok.map(l => l.v), ...W.map(w => w.v)), t: s(lok, l => l.t) + s(W, w => w.t), kw: s(lok, l => l.kw), kN: s(lok, l => l.kN), am: gut ? .4 : .75, b: gut ? .52 : .65, sm: 45,
    wagen: [...lok.map(l => l.len), ...W.map(w => w.len)], teile: [...lok.map(l => [l.m, 2]), ...W.map((w, i) => [w.m, w.arten ? w.arten[i % w.arten.length] : w.art])], kosten: [s(W, w => w.pl || 0), s(lok, l => l.kosten[0]) + s(W, w => w.kosten[0]), s(lok, l => l.kosten[1]) + s(W, w => w.kosten[1])], kom: Math.min(.12, s(W, w => w.kom || 0)), pendel: !!W[W.length - 1].steuer, folge: m[2], loks: L };
  if (gut) T.fracht = s(W, w => w.last); T.umsetzen = !T.pendel && !gut ? 1 : 0; T.text = T.umsetzen ? 'Ohne Steuerwagen muss die Lok am Ende umsetzen, das kostet 4 Minuten.' : gut ? 'Eigener Güterzug.' : 'Pendelzug mit Steuerwagen, wendet ohne Umsetzen.';
  return typFertig(id, T);
}
function typPruefen(id) { const T = typVon(id); if (!T) return 'Diese Reihung geht nicht'; if (T.len > ZUGMAX) return `Zu lang: ${Math.round(T.len)} m, höchstens ${ZUGMAX} m`; if (T.steig < 8) return 'Zu schwer für diese Lok'; return ''; }
const zeitBis = (T, kmh) => { const v1 = Math.min(T.v, kmh) / 3.6; let v = 0, t = 0; while (v < v1 && t < 900) { const a = Math.min(T.a, T.kw * .85 / (T.t * 1.08 * Math.max(v, 1))) - (.015 + .00009 * v * v * (200 / T.len) ** .3 * .5); v += Math.max(.005, a); t++; } return t; };
if (typeof module !== 'undefined') module.exports = { TYPEN, LOKS, WAGEN, ZUGKOSTEN, ZUGMAX, typVon, typPruefen, zeitBis };
