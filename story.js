/* Storymodus: Kapitel, Aufgaben, Stufen, Freischaltungen, Aufträge. Reine Logik, läuft auch in Node. */
'use strict';
const STUFEN = [0, 200, 480, 850, 1300, 1850, 2500, 3250, 4100, 5050, 6100, 7300, 8600, 10000, 11500, 13200, 15000];
const TITEL = ['Nebenbahn', 'Regionalbahn', 'Talbahn', 'Kantonsbahn', 'Städtebahn', 'Bergbezwinger', 'Fernbahn', 'Grenzgänger', 'Landesbahn', 'Knotenpunkt'];
const PAKETE = [ // was sich kaufen lässt: Stufe, Preis, Inhalt (t Triebzug, l Loks, w Wagen)
  { id: 'domino', name: 'Domino', st: 1, preis: 0, t: ['domino'] }, { id: 'lok1', name: 'Re 4/4 II und EW IV', st: 1, preis: 0, l: ['re44'], w: 'ab', text: 'Lok und Wagen frei zusammenstellen.' },
  { id: 'steuer', name: 'EW IV Steuerwagen', st: 2, preis: 3e6, w: 's', text: 'Pendelzüge wenden ohne Umsetzen der Lok.' }, { id: 'flirt', name: 'FLIRT', st: 2, preis: 6e6, t: ['flirt'] },
  { id: 'gut1', name: 'Schüttgut- und Kesselwagen', st: 2, preis: 1e6, w: 'okqug', text: 'Auch Schotterwagen, Seitenkipper und Silowagen, für Kies, Schotter und Zement. Die Re 4/4 II zieht sie.' }, { id: 're66', name: 'Re 6/6, Schiebewand- und Rungenwagen', st: 2, preis: 5e6, l: ['re66'], w: 'hw', t: ['gemischt'] },
  { id: 'rest', name: 'EW IV Restaurant', st: 3, preis: 4e6, w: 'r', text: 'Mehr Komfort bringt mehr Reisende.' }, { id: 'icn', name: 'ICN Neigezug', st: 3, preis: 2e7, t: ['icn'] },
  { id: 'dosto', name: 'KISS', st: 4, preis: 3e7, t: ['dosto'] }, { id: 'ic2000', name: 'Re 460 und IC2000', st: 4, preis: 3.5e7, l: ['re460'], w: 'ABRS', t: ['re460'] },
  { id: 'vectron', name: 'Vectron und Containerwagen', st: 5, preis: 3e7, l: ['vectron'], w: 'c', t: ['container'] }, { id: 'doppel', name: 'Doppeltraktion', st: 5, preis: 2e7, text: 'Zwei gleiche Triebzüge gekuppelt fahren.' },
  { id: 'ir512', name: 'KISS RABe 512', st: 6, preis: 4.5e7, t: ['ir512'], text: 'InterRegio mit 200 km/h und viel 1. Klasse.' }, { id: 'giruno', name: 'Giruno', st: 7, preis: 7e7, t: ['giruno'] }, { id: 'fv', name: 'FV-Dosto', st: 8, preis: 9e7, t: ['fv'] },
];
const FORSCHUNG = { // je drei Ränge, ein Punkt je Rang
  bauhof: { name: 'Eigener Bauhof', text: 'Gleise, Weichen und Perrons 8 % günstiger' }, tunnel: { name: 'Tunnelbohrmaschine', text: 'Tunnel und Brücken 12 % günstiger' }, signal: { name: 'Stellwerktechnik', text: 'Signale 25 % günstiger' }, werk: { name: 'Werkstätte', text: 'Züge kosten 7 % weniger im Betrieb' },
  werbung: { name: 'Kundenwerbung', text: '6 % mehr Reisende' }, fracht: { name: 'Güterkunden', text: 'Betriebe liefern 12 % mehr' }, land: { name: 'Ortsentwicklung', text: 'Orte wachsen 30 % schneller' }, kanton: { name: 'Gute Beziehungen', text: '20 % mehr Beitrag vom Kanton' }, energie: { name: 'Kraftwerksbetrieb', text: 'Eigene Kraftwerke liefern 10 % mehr' },
};
const SPERRE = { kehre: [3, 'Kehren und Kehrtunnel'], gueter: [2, 'Güterbahnhof'], p420: [4, 'Perrons mit 420 m'], 'm:W': [2, 'Warteraum'], lauf: [2, 'Laufkraftwerk'], stau: [3, 'Speicherkraftwerk'], 'dv:dach': [2, 'Schutzdach'], 'dv:halle': [3, 'Abstellhalle'], 'dv:werk': [5, 'Betriebswerk'] };
const LEUTE = { vreni: ['Vreni Amsler', 'Betriebsleiterin'], beat: ['Beat Kälin', 'Regierungsrat'], nora: ['Nora Zgraggen', 'Industrieverband'], urs: ['Urs Imhof', 'Bauleiter'] };
const BASISPREIS = structuredClone(PREIS);
/* ---------- Strom für die Aufgaben ---------- */
const Saft = {
  sl: g => g.sl || {}, nah: (g, o, r = 4500) => { const p = Lage.ort(o); return [...g.netz.strom.values()].filter(s => s.art === 'uw' && Math.hypot(s.x - p.x, s.y - p.y) < r); }, versorgt: (g, U) => { const A = g.sl?.uw || []; return U.some(o => A.some(a => a.o.id === o.id && a.quelle)); },
  mw: (g, ...art) => { let s = 0; for (const I of g.sl?.inseln || []) if (I.some(o => o.art === 'uw')) for (const o of I) if (art.includes(o.art)) s += o.mw; return s; }, vorige: g => { const S = g.strom?.std || [], r = S[S.length - 2]; return r && r.h > (g.story.m.h ?? 0) ? r : null; },
};

/* ---------- Abfragen für die Aufgaben ---------- */
const Lage = {
  st: (g, o) => [...g.netz.stations.values()].filter(s => g.ortVon(s.id)?.o.id === o), gleise: (g, o) => Math.max(0, ...Lage.st(g, o).map(s => g.netz.halteVon(s.id).length)),
  linien: g => g.linien.filter(L => L.aktiv && L.plan), orte: (g, L) => L.halte.map(h => g.ortVon(h.st)?.o.id), ort: id => LANDKARTE.orte.find(o => o.id === id),
  direkt: (g, a, b) => Lage.linien(g).filter(L => { const O = Lage.orte(g, L); return O.includes(a) && O.includes(b); }), ja: x => [x ? 1 : 0, 1],
  proStunde: (g, a, b) => Lage.direkt(g, a, b).filter(L => !typVon(L.typ).fracht && L.zurueck).reduce((s, L) => s + 60 / L.takt, 0),
  minuten(g, a, b) { let m = 1e9; for (const L of Lage.direkt(g, a, b)) { if (typVon(L.typ).fracht) continue; const P = L.plan.map(p => g.ortVon(p.st)?.o.id); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (P[i] === a && P[j] === b) m = Math.min(m, (L.plan[j].an - L.plan[i].ab) / 60); } return m; },
  gewinn: g => { const S = g.fin.std, r = S[S.length - 2]; return r && r.h > (g.story.m.h ?? 0) ? g.ergebnis(r) : 0; }, quote: g => { const p = g.story.pk || ''; return p.length < 100 ? 0 : [...p].filter(c => c === '1').length; }, folge: g => Math.min(g.stat.serie, g.stat.an - g.story.m.an),
  seit: (g, k, id) => (id ? (g.story[k][id] || 0) - (g.story.m[k]?.[id] || 0) : g.story[k] - (g.story.m[k] || 0)), prostunde: g => { let s = 0; for (const B of g.markt?.buckets.values() || []) s += B.R * 60; return s; }, bedient: g => [...(g.markt?.orte || [])].filter(([, o]) => o.ist > 1).length,
};
const { ja, seit } = Lage, zahlBis = (a, b) => [Math.min(b, Math.max(0, Math.floor(a))), b];
/* ---------- Kapitel. z liefert [erreicht, nötig] ---------- */
const KAPITEL = [
  { name: 'Die letzte Chance', wer: 'vreni', text: 'Willkommen bei der Aarebahn. Die Strecke wurde vor zwanzig Jahren stillgelegt, jetzt bezahlt der Kanton einen Neuanfang. Zwei Orte, ein Zug, mehr haben wir nicht. Zeig, dass es geht.', M: [
    { t: 'Zwei Bahnhöfe', x: 'Baue je einen Bahnhof mit einem Gleis in Moosbrugg und in Birchegg. Er darf höchstens 1,1 km vom Ortskern entfernt liegen, näher ist besser.', ort: 'moos', tool: 'bahnhof', opt: { gl: 1, len: 160, art: 'P' }, lohn: 5e6, xp: 30, z: g => [['moos', 'birch'].filter(o => Lage.st(g, o).length).length, 2] },
    { t: 'Der erste Zug', x: 'Verbinde die beiden Bahnhöfe und das Depot mit Gleisen und richte unter «Linien» eine Linie ein. Ist das Depot angeschlossen, fährt der erste Zug von dort los.', ort: 'birch', tool: 'gleis', lohn: 8e6, xp: 40, z: g => ja(Lage.direkt(g, 'moos', 'birch').length) },
    { t: 'Volle Wagen', x: 'Befördere 700 Reisende. Mit dem Tempoknopf vergeht die Zeit schneller.', lohn: 1e7, xp: 40, z: g => zahlBis(seit(g, 'pax'), 700) },
    { t: 'Rossmatt wartet', x: 'Schliesse Rossmatt im Osten an. Eine Linie durch alle drei Orte bringt am meisten.', ort: 'ross', tool: 'bahnhof', lohn: 1.4e7, xp: 45, z: g => ja(Lage.direkt(g, 'moos', 'ross').length) },
    { t: 'Kreuzen lernen', x: 'Vier Züge je Stunde und Richtung zwischen Moosbrugg und Birchegg. Dafür braucht es ein zweites Gleis im Bahnhof oder auf der Strecke, gesichert mit Signalen.', ort: 'moos', tool: 'bahnhof', opt: { bm: 'aus' }, lohn: 1.4e7, xp: 45, z: g => zahlBis(Lage.proStunde(g, 'moos', 'birch'), 4) },
    { t: 'Auf die Minute', x: '20 pünktliche Ankünfte in Folge.', lohn: 1e7, xp: 40, z: g => zahlBis(Lage.folge(g), 20) },
    { t: 'Aus den roten Zahlen', x: 'Erreiche in einer vollen Stunde 4 Mio. Betriebsgewinn. Passe Zug und Takt an die Nachfrage an.', lohn: 1.5e7, xp: 50, z: g => zahlBis(Lage.gewinn(g) / 1e6, 4) },
    { erst: 1, t: 'Ein Zuhause für die Züge', x: 'Bevor etwas fährt, braucht es ein Depot. Setze es auf flachen Boden bei Moosbrugg, abseits vom Ort. Die Seite, in die du zeigst, wird die Ausfahrt. Hier stehen die Züge nachts, von hier kommen sie am Morgen.', ort: 'moos', tool: 'bahnhof', opt: { bm: 'neu', art: 'D', gl: 2, len: 160, dv: 'frei' }, lohn: 1e7, xp: 20, z: g => ja(g.netz.depots().length) }] },
  { name: 'Kies und See', wer: 'nora', text: 'Die Region spricht über die Bahn. Das Kieswerk Hard sucht einen Weg nach Rossmatt, und im Seeland stehen die Pendler im Stau. Du entscheidest, womit du beginnst.', M: [
    { t: 'Kies auf die Schiene', x: 'Güterbahnhöfe beim Kieswerk Hard und beim Baustofflager Rossmatt, dazu ein Güterzug mit Schüttgutwagen.', ort: 'kies', tool: 'bahnhof', opt: { art: 'G', gl: 1, len: 260 }, lohn: 1.8e7, xp: 55, z: g => ja(seit(g, 'f', 'kies>bau:kies') > 0 || (g.story.f['kies>bau:kies'] || 0) > 0) },
    { t: 'Konzession Seeland', x: 'Kaufe auf der Karte die Konzession für das Seeland.', karte: 1, lohn: 5e6, xp: 30, z: g => ja(g.story.reg.includes('seeland')) },
    { t: 'Nach Aarwil', x: 'Direkte Züge von Moosbrugg nach Aarwil.', ort: 'aar', tool: 'gleis', lohn: 2.2e7, xp: 60, z: g => ja(Lage.direkt(g, 'moos', 'aar').length) },
    { t: 'Ein eigener Zug', x: 'Stelle unter «Fuhrpark» eine Komposition mit mindestens vier Wagen und Steuerwagen zusammen und setze sie ein.', karte: 'flotte', lohn: 1e7, xp: 45, z: g => ja(Lage.linien(g).some(L => { const T = typVon(L.typ); return T.komp && T.pendel && T.folge.length >= 4; })) },
    { t: 'Sonntag am See', x: 'Bringe 1500 Reisende nach Seefeldegg oder von dort zurück.', ort: 'seef', tool: 'bahnhof', lohn: 1.8e7, xp: 55, z: g => zahlBis(seit(g, 'z', 'seef'), 1500) },
    { t: 'Ein Güterring', x: 'Liefere 3000 Tonnen Kies oder Zement vom oder zum Zementwerk Aarwil.', ort: 'zem', tool: 'bahnhof', opt: { art: 'G', gl: 1, len: 260 }, lohn: 2.2e7, xp: 60, z: g => zahlBis((g.story.f['kies>zem:kies'] || 0) + (g.story.f['zem>bau:zement'] || 0), 3000) },
    { strom: 1, t: 'Saft für das Seeland', x: 'Das Unterwerk Moosbrugg reicht nur 9 km weit, dahinter fahren die Züge mit halber Kraft. Baue mit dem Werkzeug «Strom» ein Unterwerk bei Aarwil und ziehe eine Leitung nach Moosbrugg.', ort: 'aar', tool: 'strom', opt: { st: 'uw' }, lohn: 3e7, xp: 60, z: g => ja(Saft.versorgt(g, Saft.nah(g, 'aar'))) }] },
  { name: 'Ins Nordtal', wer: 'urs', text: 'Jetzt wird es steil. Hinterwil liegt 80 Meter über dem Haupttal, Chrüzmatt 250. Prüfe vor dem Bau, welche Steigung deine Züge schaffen.', M: [
    { t: 'Konzession Nordtal', x: 'Kaufe die Konzession für das Nordtal.', karte: 1, lohn: 5e6, xp: 30, z: g => ja(g.story.reg.includes('nordtal')) },
    { t: 'Bis Hinterwil', x: 'Zweige bei Moosbrugg ab und erreiche Hinterwil. Direkte Züge ab Moosbrugg.', ort: 'hinter', tool: 'gleis', lohn: 2.4e7, xp: 65, z: g => ja(Lage.direkt(g, 'moos', 'hinter').length) },
    { t: 'Knoten Moosbrugg', x: 'Baue den Bahnhof Moosbrugg auf mindestens vier Perrongleise aus.', ort: 'moos', tool: 'bahnhof', opt: { bm: 'aus' }, lohn: 2e7, xp: 55, z: g => zahlBis(Lage.gleise(g, 'moos'), 4) },
    { t: 'Ausflugsziel Chrüzmatt', x: 'Zwei Züge je Stunde und Richtung zwischen Moosbrugg und Chrüzmatt.', ort: 'chruez', tool: 'gleis', lohn: 2.8e7, xp: 70, z: g => zahlBis(Lage.proStunde(g, 'moos', 'chruez'), 2) },
    { t: 'Schotter für das Land', x: 'Liefere 3000 Tonnen Schotter aus dem Steinbruch.', ort: 'stein', tool: 'bahnhof', opt: { art: 'G', gl: 1, len: 260 }, lohn: 2.8e7, xp: 70, z: g => zahlBis((g.story.f['stein>bau:schotter'] || 0) + (g.story.f['stein>zem:schotter'] || 0), 3000) },
    { t: 'Verlässlich im Berg', x: '40 pünktliche Ankünfte in Folge im ganzen Netz.', lohn: 2.2e7, xp: 70, z: g => zahlBis(Lage.folge(g), 40) },
    { strom: 1, t: 'Strom aus eigenem Wasser', x: 'Jede Megawattstunde vom Landesnetz kostet. Baue ein eigenes Kraftwerk an einem Bach oder einen Stausee im Berg und verbinde es mit einem Unterwerk.', ort: 'hinter', tool: 'strom', opt: { st: 'stau' }, lohn: 5e7, xp: 90, z: g => ja(Saft.mw(g, 'lauf', 'stau') > 0) }] },
  { name: 'Die grosse Stadt', wer: 'beat', text: 'Tannenried hat 42 000 Einwohner und verstopfte Strassen. Wer hier bestehen will, braucht lange Perrons, Doppelspur und Züge mit vielen Plätzen.', M: [
    { t: 'Konzession Tannenried', x: 'Kaufe die Konzession für die Agglomeration.', karte: 1, lohn: 1e7, xp: 40, z: g => ja(g.story.reg.includes('stadt')) },
    { t: 'Hauptbahnhof', x: 'Ein Bahnhof in Tannenried mit mindestens drei Gleisen und Perrons ab 260 m.', ort: 'tann', tool: 'bahnhof', opt: { gl: 3, len: 260, art: 'P' }, lohn: 3e7, xp: 80, z: g => zahlBis(Math.max(0, ...Lage.st(g, 'tann').map(s => g.netz.halteVon(s.id).filter(h => h.s1 - h.s0 > 255).length)), 3) },
    { t: 'InterCity', x: 'Direkte Züge Aarwil – Tannenried in höchstens 16 Minuten. Halte weglassen hilft, Doppelspur auch.', ort: 'tann', tool: 'gleis', lohn: 5e7, xp: 100, z: g => { const m = Lage.minuten(g, 'aar', 'tann'); return m > 900 ? [0, 1] : [m <= 16 ? 1 : 0, 1, Math.round(m * 2) / 2 + ' min']; } },
    { t: 'Vorort im Takt', x: 'Sechs Züge je Stunde und Richtung zwischen Tannenried und Zelgli.', ort: 'zelg', tool: 'bahnhof', lohn: 3.5e7, xp: 90, z: g => zahlBis(Lage.proStunde(g, 'tann', 'zelg'), 6) },
    { t: 'Stosszeit', x: '12 000 Reisende seit Beginn dieser Aufgabe.', lohn: 4e7, xp: 90, z: g => zahlBis(seit(g, 'pax'), 12000) },
    { t: 'Rentabel wachsen', x: '30 Mio. Betriebsgewinn in einer vollen Stunde.', lohn: 4e7, xp: 90, z: g => zahlBis(Lage.gewinn(g) / 1e6, 30) },
    { strom: 1, t: 'Volle Spannung', x: 'Schwere Züge ziehen viel Strom. 45 Minuten lang darf kein Unterwerk überlastet sein, während mindestens acht Züge fahren und Tannenried ein eigenes Unterwerk hat.', ort: 'tann', tool: 'strom', opt: { st: 'uw' }, lohn: 4e7, xp: 90, z: g => !Saft.versorgt(g, Saft.nah(g, 'tann')) ? [0, 1, 'kein Unterwerk'] : g.zuege.filter(z => !z.wartet).length < 8 ? [0, 1, g.zuege.filter(z => !z.wartet).length + ' Züge'] : zahlBis((g.strom?.gut || 0) / 60, 45) }] },
  { name: 'Hinauf nach Hochmatt', wer: 'urs', text: 'Hochmatt liegt 430 Meter über dem Haupttal. Gerade hinauf geht es nicht. Am Gotthard haben sie es bei Wassen mit Kehrtunneln gelöst, und das machen wir hier auch.', M: [
    { t: 'Konzession Oberland', x: 'Kaufe die Konzession für das Oberland.', karte: 1, lohn: 1e7, xp: 40, z: g => ja(g.story.reg.includes('oberland')) },
    { t: 'Talboden', x: 'Züge von Moosbrugg nach Talboden.', ort: 'tal', tool: 'gleis', lohn: 3.5e7, xp: 90, z: g => ja(Lage.direkt(g, 'moos', 'tal').length) },
    { t: 'Holz ins Unterland', x: 'Liefere 3000 Tonnen Holz von der Sägerei zum Verteilzentrum Tannenried.', ort: 'saeg', tool: 'bahnhof', opt: { art: 'G', gl: 1, len: 260 }, lohn: 4e7, xp: 100, z: g => zahlBis(g.story.f['saeg>vertt:holz'] || 0, 3000) },
    { t: 'Der Kehrtunnel', x: 'Verbinde Talboden mit Hochmatt. Das Werkzeug «Kehre» legt eine Schlaufe in den Berg, jede gewinnt je nach Steigung 50 bis 80 Meter Höhe. Eine allein reicht hier kaum.', ort: 'hoch', tool: 'kehre', lohn: 9e7, xp: 180, z: g => ja(Lage.direkt(g, 'tal', 'hoch').length) },
    { t: 'Wintersaison', x: 'Bringe 2500 Gäste nach Hochmatt oder zurück.', ort: 'hoch', lohn: 6e7, xp: 140, z: g => zahlBis(seit(g, 'z', 'hoch'), 2500) },
    { strom: 1, t: 'Kraft aus den Bergen', x: 'Bergstrecken brauchen Leistung. Schliesse eigene Wasserkraftwerke mit zusammen 40 MW an.', ort: 'hoch', tool: 'strom', opt: { st: 'stau' }, lohn: 7e7, xp: 140, z: g => zahlBis(Saft.mw(g, 'lauf', 'stau'), 40) }] },
  { name: 'Der Taktfahrplan', wer: 'vreni', text: 'Alle halben Stunden treffen sich die Züge, alle steigen um, alle fahren weiter. Das ist die Idee, die dieses Land zum Bahnland gemacht hat. Bauen wir sie.', M: [
    { t: 'Konzession Westtal', x: 'Kaufe die Konzession für das Westtal.', karte: 1, lohn: 1e7, xp: 50, z: g => ja(g.story.reg.includes('westtal')) },
    { t: 'Kurort Ifenthal', x: 'Züge von Aarwil über Känerboden nach Ifenthal.', ort: 'ifen', tool: 'gleis', lohn: 7e7, xp: 150, z: g => ja(Lage.direkt(g, 'aar', 'ifen').length && Lage.direkt(g, 'aar', 'kaen').length) },
    { t: 'Taktknoten', x: 'Sechsmal stehen drei Linien gleichzeitig in Moosbrugg. Verschiebe die ersten Abfahrten, bis sich die Züge treffen, und gib ihnen 2 Minuten Halt.', ort: 'moos', lohn: 6e7, xp: 150, z: g => zahlBis((g.story.knoten || 0) - (g.story.m.knoten || 0), 6) },
    { t: 'Bahnland', x: '5000 Reisende steigen je Stunde in deine Züge.', lohn: 6e7, xp: 150, z: g => zahlBis(Lage.prostunde(g), 5000) },
    { t: 'Verlässlicher Takt', x: 'Von den letzten 100 Ankünften sind 92 pünktlich. Kreuzungsgleise und Doppelspur helfen, ein lockererer Takt auch.', lohn: 6e7, xp: 150, z: g => zahlBis(Lage.quote(g), 92) },
    { strom: 1, t: 'Selbstversorger', x: 'Erzeuge in einer vollen Stunde mindestens so viel Strom, wie deine Züge verbrauchen.', lohn: 7e7, xp: 150, z: g => { const r = Saft.vorige(g); return r ? zahlBis(r.p / Math.max(1, r.v) * 100, 100) : [0, 100]; } }] },
  { name: 'Über die Grenze', wer: 'nora', text: 'Hinter Unterwasen beginnt das Ausland. Dort warten Container, die heute mit Lastwagen durch unsere Dörfer fahren.', M: [
    { t: 'Konzession Grenzland', x: 'Kaufe die Konzession für das Grenzland.', karte: 1, lohn: 1.5e7, xp: 50, z: g => ja(g.story.reg.includes('grenze')) },
    { t: 'Grenzau', x: 'Direkte Züge von Tannenried nach Grenzau.', ort: 'grenz', tool: 'gleis', lohn: 8e7, xp: 170, z: g => ja(Lage.direkt(g, 'tann', 'grenz').length) },
    { t: 'Verlagerung', x: 'Fahre 8000 Tonnen Container vom Terminal zum Verteilzentrum Tannenried.', ort: 'term', tool: 'bahnhof', opt: { art: 'G', gl: 2, len: 260 }, lohn: 9e7, xp: 180, z: g => zahlBis(g.story.f['term>vertt:container'] || 0, 8000) },
    { t: 'International', x: 'Ein Giruno fährt direkt von Aarwil nach Grenzau.', ort: 'grenz', lohn: 8e7, xp: 170, z: g => ja(Lage.direkt(g, 'aar', 'grenz').some(L => L.typ.includes('giruno'))) },
    { t: 'Volle Kasse', x: '110 Mio. Betriebsgewinn in einer vollen Stunde.', lohn: 8e7, xp: 180, z: g => zahlBis(Lage.gewinn(g) / 1e6, 110) },
    { strom: 1, t: 'Stromhandel', x: 'Verkaufe 40 MWh Überschuss an das Landesnetz. Verkauft wird, sobald Stauseen fast voll sind und ein Netzanschluss verbunden ist.', lohn: 7e7, xp: 150, z: g => zahlBis((g.strom?.vk || 0) - (g.story.m.vk || 0), 40) }] },
  { name: 'Knotenpunkt', wer: 'beat', text: 'Aus der stillgelegten Strecke ist ein Netz geworden. Bring es zu Ende: jeder Ort am Netz, jeder Zug pünktlich.', M: [
    { t: 'Jeder Ort am Netz', x: 'Alle 16 Orte haben Züge.', lohn: 1e8, xp: 220, z: g => zahlBis(Lage.bedient(g), 16) },
    { t: 'Vollknoten', x: 'Der Bahnhof Moosbrugg hat sechs Perrongleise und sechsmal stehen vier Linien gleichzeitig dort.', ort: 'moos', lohn: 1e8, xp: 220, z: g => Lage.gleise(g, 'moos') < 6 ? [0, 6, Lage.gleise(g, 'moos') + ' Gleise'] : zahlBis((g.story.knoten4 || 0) - (g.story.m.knoten4 || 0), 6) },
    { t: 'Hunderttausend', x: 'Befördere 100 000 Reisende seit Beginn dieser Aufgabe.', lohn: 1.2e8, xp: 250, z: g => zahlBis(seit(g, 'pax'), 100000) },
    { t: 'Meisterstück', x: 'Von den letzten 100 Ankünften sind 97 pünktlich, bei mindestens zehn Linien.', lohn: 1.5e8, xp: 300, z: g => g.linien.filter(L => L.aktiv && L.plan && !L.fehler).length < 10 ? [0, 97, g.linien.length + ' Linien'] : zahlBis(Lage.quote(g), 97) }] },
];

const Story = {
  neu(karte = 1) { karteSetzen(karte); const N = new Netz(); N.setGelaende(LANDKARTE.gel); if (karte) { const p = (art, x, y) => { const id = N.id(); N.strom.set(id, { id, art, x, y, z: r2(N.H(x, y)), mw: STROM[art].mw }); return id; }, a = p('uw', 430, 330), b = p('umf', 540, 390), l = N.id(); N.ltg.set(l, { id: l, a, b }); N.rebuild(); } const B = new Betrieb(N); B.finNeu(6.5e7); if (karte) B.stromNeu();
    B.story = { v: 1, karte, kap: 0, fertig: [], xp: 0, punkte: 0, stufe: 1, reg: ['unterland'], hat: ['domino', 'lok1'], bonus: {}, ew: {}, z: {}, f: {}, pax: 0, t: 0, lager: {}, fest: {}, auf: [], angebot: [], ruf: .9, m: {}, gesehen: -1, knoten: 0, knoten4: 0, komp: [], h: 0 }; Story.aktivieren(B); Story.basis(B); return B; },
  aktivieren(B) { const S = B.story, b = S.bonus; karteSetzen(S.karte || 0); B.netz.orte = LANDKARTE.orte; if (!B.strom) KAPITEL.forEach((C, k) => C.M.forEach((m, i) => m.strom && !S.fertig.includes(k + '.' + i) && S.fertig.push(k + '.' + i))); B.markt = null; B.ereignis = [];
    Object.assign(PREIS, structuredClone(BASISPREIS)); const f = 1 - .08 * (b.bauhof || 0), t = 1 - .12 * (b.tunnel || 0), s = 1 - .25 * (b.signal || 0); for (const k of ['gleis', 'erdbau', 'weiche']) PREIS[k] *= f; for (const k in PREIS.perron) PREIS.perron[k] *= f; for (const k of ['tunnel', 'bruecke', 'brueckeH']) PREIS[k] *= t; const m = LANDKARTE.m; for (const k of ['gleis', 'tunnel', 'bruecke', 'brueckeH', 'erdbau']) PREIS[k] /= m; for (const k of ['gleis', 'tunnel', 'bruecke']) PREIS.unterhalt[k] /= m; for (const k in PREIS.signal) PREIS.signal[k] *= s; },
  ruhe() { Object.assign(PREIS, structuredClone(BASISPREIS)); }, // andere Spielarten rechnen mit Grundpreisen
  basis(g) { const S = g.story; S.m = { pax: S.pax, z: { ...S.z }, f: { ...S.f }, an: g.stat.an, t: g.t, h: Math.floor(g.t / 3600), knoten: S.knoten, knoten4: S.knoten4, vk: g.strom?.vk || 0 }; },
  aufgaben: g => KAPITEL[g.story.kap]?.M || [], offen(g) { const S = g.story; const A = Story.aufgaben(g).map((m, i) => ({ m, i })).filter(({ i }) => !S.fertig.includes(S.kap + '.' + i)).sort((a, b) => (b.m.erst || 0) - (a.m.erst || 0)); return A[0]?.m.erst && !g.netz.stations.size ? [A[0]] : A; }, // das Depot kommt zuerst
  stand: (g, m) => { try { return m.z(g); } catch { return [0, 1]; } }, erfuellt: r => r[0] >= r[1],
  region(x, y) { let b = null, d = 1e18; for (const o of LANDKARTE.orte) { const k = (o.x - x) ** 2 + (o.y - y) ** 2; if (k < d) { d = k; b = o; } } return b.reg; },
  gesperrt(g, P) { for (const [x, y] of P) { const r = Story.region(x, y); if (!g.story.reg.includes(r)) return r; } return null; },
  kaufbar(g, id) { const R = LANDKARTE.regionen[id], S = g.story; return S.reg.includes(id) ? '' : S.stufe < R.stufe ? `Ab Stufe ${R.stufe}` : g.fin.geld < R.preis ? 'Zu wenig Geld' : 'ok'; },
  konzession(g, id) { if (Story.kaufbar(g, id) !== 'ok') return false; g.buche('kauf', -LANDKARTE.regionen[id].preis); g.story.reg.push(id); g.ereignis.push({ art: 'region', name: LANDKARTE.regionen[id].name }); return true; },
  paketFrei(g, p) { const S = g.story; return S.hat.includes(p.id) ? '' : S.stufe < p.st ? `Ab Stufe ${p.st}` : g.fin.geld < p.preis ? 'Zu wenig Geld' : 'ok'; },
  paketKauf(g, id) { const p = PAKETE.find(p => p.id === id); if (!p || Story.paketFrei(g, p) !== 'ok') return false; g.buche('kauf', -p.preis); g.story.hat.push(id); g.ereignis.push({ art: 'paket', name: p.name }); return true; },
  forschen(g, id) { const S = g.story, r = S.bonus[id] || 0; if (!S.punkte || r >= 3) return false; S.punkte--; S.bonus[id] = r + 1; const e = g.ereignis; Story.aktivieren(g); g.ereignis = e; g.uh = null; return true; },
  typErlaubt(g, id) { if (!g.story) return ''; const H = PAKETE.filter(p => g.story.hat.includes(p.id)), T = typVon(id); if (!T) return 'Unbekannter Zug'; if (T.zwei) return !H.some(p => p.id === 'doppel') ? 'Doppeltraktion fehlt' : Story.typErlaubt(g, T.zwei); if (T.komp) { for (const l of T.loks) if (!H.some(p => p.l?.includes(l))) return LOKS[l].name + ' fehlt'; for (const c of T.folge) if (!H.some(p => p.w?.includes(c))) return WAGEN[c].name + ' fehlt'; return ''; } return H.some(p => p.t?.includes(id)) ? '' : T.kurz + ' fehlt'; },
  sperre: (g, k) => g.story && SPERRE[k] && g.story.stufe < SPERRE[k][0] ? `${SPERRE[k][1]} ab Stufe ${SPERRE[k][0]}` : '',
  abschluss(g, k, m) { g.buche('lohn', m.lohn); g.story.xp += m.xp; g.ereignis.push({ art: 'aufgabe', name: m.t, lohn: m.lohn }); },
  /* einmal je Simulationssekunde */
  tick(g) {
    const S = g.story; if (!g.markt || g.t - g.markt.zeit > 60) g.marktRechnen(); for (const o of g.netz.orte) if (o.art !== 'gut' && g.markt.orte.get(o.id)?.ist > 1) g.buche('abgeltung', (o.art === 'stadt' ? 4e5 : 7e5) * (1 + .2 * (S.bonus.kanton || 0)) / 3600);
    const h = Math.floor(g.t / 3600); if (S.h !== h) { S.h = h; Story.stunde(g); }
    const M = new Map(); for (const z of g.zuege) if (z.steht && !z.wartet) { const o = g.markt.stOrt.get(z.plan[z.idx].st)?.o.id; if (o === 'moos') M.set(z.L, 1); } if (M.size >= 3 && !g.k3) S.knoten++; g.k3 = M.size >= 3; if (M.size >= 4 && !g.k4) S.knoten4++; g.k4 = M.size >= 4;
    if ((g.tk = (g.tk || 0) + 1) % 2) return; let neu = false;
    for (const { m, i } of Story.offen(g)) if (Story.erfuellt(Story.stand(g, m))) { S.fertig.push(S.kap + '.' + i); Story.abschluss(g, S.kap, m); neu = true; }
    if (neu && !Story.offen(g).length && S.kap < KAPITEL.length) { S.kap++; Story.basis(g); g.ereignis.push({ art: 'kapitel', nr: S.kap }); }
    while (S.stufe < STUFEN.length && S.xp >= STUFEN[S.stufe]) { S.stufe++; S.punkte++; g.ereignis.push({ art: 'stufe', nr: S.stufe }); }
    for (const a of [...S.auf]) { const s = Story.aufStand(g, a); if (s[0] >= s[1]) { g.buche('lohn', a.lohn); S.xp += a.xp; S.auf.splice(S.auf.indexOf(a), 1); S.erl = (S.erl || 0) + 1; g.ereignis.push({ art: 'auftrag', name: a.t, lohn: a.lohn }); } else if (g.t > a.bis) { S.auf.splice(S.auf.indexOf(a), 1); g.ereignis.push({ art: 'verpasst', name: a.t }); } }
  },
  FREI: 4e7, SATZ: .65,
  stunde(g) { // Orte wachsen mit gutem Angebot, neue Aufträge
    const S = g.story; { const r = g.fin.std.find(r => r.h === S.h - 1), e = r ? g.ergebnis(r) - Story.FREI : 0; if (e > 0) g.buche('abgabe', -e * Story.SATZ); } for (const o of g.netz.orte) { if (o.art === 'gut') continue; const m = g.markt.orte.get(o.id), q = m && m.pot ? m.ist / m.pot : 0, e = g.einwohner(o); S.ew[o.id] = Math.round(e * (1 + .11 * q * (1 + .3 * (S.bonus.land || 0)) * Math.max(0, 1 - e / (o.ew * 2.4)))); }
    S.angebot = S.angebot.filter(a => a.verf > g.t); while (S.angebot.length < 3) { const a = Story.auftrag(g); if (!a) break; S.angebot.push(a); }
  },
  auftrag(g, r = Math.random) { // Angebot passend zum heutigen Netz, immer etwas mehr als der Alltag
    const S = g.story, M = g.markt, L = [...M.orte].filter(([, o]) => o.ist > 30), da = new Set([...S.angebot, ...S.auf].map(a => a.art + (a.o || a.k || ''))); const wahl = A => A[r() * A.length | 0], gut = [...new Set(M.gut.map(q => q.a + '>' + q.b + ':' + q.w))], nm = id => Lage.ort(id).name, sp = 1 + S.stufe * .22, rund = (x, q) => Math.ceil(x / q) * q, mach = a => da.has(a.art + (a.o || a.k || '')) ? null : { ...a, id: Math.round(g.t) + '' + (r() * 1e4 | 0), verf: g.t + 3 * 3600 };
    for (let i = 0; i < 8; i++) { const q = r(); let a = null;
      if (q < .4 && L.length) { const [o, w] = wahl(L), n = rund(Math.min(2600, w.ist * 2) * 1.7, 50); a = mach({ art: 'fest', o, n, std: 2, t: 'Fest in ' + nm(o), x: `${n} Reisende von oder nach ${nm(o)} in 2 Stunden. Während des Fests wollen 70 % mehr Leute hin.`, lohn: rund(n * 3800 * (1 + sp / 4), 5e5), xp: 10 + S.stufe * 3 }); }
      else if (q < .72 && gut.length) { const k = wahl(gut), [ab, w] = k.split(':'), [v, b] = ab.split('>'), n = rund(Lage.ort(v).gibt[w] * 2.2, 100); a = mach({ art: 'fracht', k, n, std: 3, t: 'Eilfracht ' + WAREN[w], x: `${n} Tonnen ${WAREN[w]} von ${nm(v)} nach ${nm(b)} in 3 Stunden.`, lohn: rund(n * 9000, 5e5), xp: 12 + S.stufe * 3 }); }
      else if (g.stat.an > 40) { const n = 20 + 5 * Math.min(8, g.zuege.length); a = mach({ art: 'puenkt', n, std: 3, t: 'Pünktlichkeitswette', x: `${n} pünktliche Ankünfte in Folge, innert 3 Stunden.`, lohn: rund(3e6 * sp + n * 6e4, 5e5), xp: 8 + S.stufe * 3 }); }
      if (a) return a; } return null;
  },
  annehmen(g, id) { const S = g.story, i = S.angebot.findIndex(a => a.id === id); if (i < 0 || S.auf.length >= 2) return false; const a = S.angebot.splice(i, 1)[0]; a.bis = g.t + a.std * 3600; a.ab = a.art === 'fest' ? S.z[a.o] || 0 : a.art === 'fracht' ? S.f[a.k] || 0 : g.stat.an; if (a.art === 'fest') { S.fest[a.o] = a.bis; g.markt = null; } S.auf.push(a); return true; },
  aufStand: (g, a) => zahlBis(a.art === 'fest' ? (g.story.z[a.o] || 0) - a.ab : a.art === 'fracht' ? (g.story.f[a.k] || 0) - a.ab : Math.min(g.stat.serie, g.stat.an - a.ab), a.n),
};
if (typeof SZENEN !== 'undefined') SZENEN.story = { name: 'Aarebahn', kamera: [-900, -120, 4200], bau: () => Story.neu() };
if (typeof module !== 'undefined') module.exports = { Story, KAPITEL, PAKETE, FORSCHUNG, STUFEN, TITEL, Lage, SPERRE, LEUTE, Saft };
