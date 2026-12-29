/* Die Welt des Storymodus: Landschaft, Regionen, Orte und Betriebe */
'use strict';
const KARTEN = [{
  gel: { s: 11, nord: [750, 4300, 1000], sued: [1150, 4700, 900], see: { x: -4350, y: 1330, rx: 1150, ry: 480 }, taeler: [
    { P: [[-7800, 0, 2], [7800, 0, 4]], b: 620, r: 700 },
    { P: [[1100, -500, 0], [1500, -2000, 42], [1750, -3300, 76], [2500, -4600, 112]], b: 330 },
    { P: [[-700, 600, 2], [-900, 2300, 44], [-500, 3000, 58]], b: 340 }, { P: [[-500, 3000, 58], [300, 3900, 180], [900, 4600, 222]], b: 260, r: 900 },
    { P: [[5200, -500, 3], [5700, -2500, 40], [6500, -4400, 78], [6500, -5200, 84]], b: 420 },
    { P: [[-6200, -500, 3], [-5800, -2600, 55], [-4700, -4300, 108], [-4000, -4700, 116]], b: 330 }] },
  regionen: {
    unterland: { name: 'Unterland', farbe: '#6d9a4a', stufe: 1, preis: 0, text: 'Das Stammgebiet der Aarebahn: Felder, Kies und drei Orte ohne Zug.' },
    seeland: { name: 'Seeland', farbe: '#3b87b0', stufe: 2, preis: 1.5e7, text: 'Aarwil und das Seeufer. Viele Pendler, dazu das Zementwerk.' },
    nordtal: { name: 'Nordtal', farbe: '#8b6bb0', stufe: 3, preis: 3e7, text: 'Enges Tal mit gleichmässiger Steigung und einem Steinbruch.' },
    stadt: { name: 'Agglomeration Tannenried', farbe: '#c65a3a', stufe: 4, preis: 1.2e8, text: 'Die grösste Stadt der Karte. Hier zählen lange Züge und dichter Takt.' },
    oberland: { name: 'Oberland', farbe: '#b08a2e', stufe: 5, preis: 8e7, text: 'Vom Talboden 200 Meter hinauf nach Hochmatt. Ohne Kehrtunnel geht es nicht.' },
    westtal: { name: 'Westtal', farbe: '#4f8f86', stufe: 6, preis: 2e8, text: 'Langes Seitental mit dem Kurort Ifenthal.' },
    grenze: { name: 'Grenzland', farbe: '#7a5a48', stufe: 7, preis: 3.5e8, text: 'Tor ins Ausland mit Containerterminal.' },
  },
  // ew Einwohner, art: stadt | dorf | kur (Ausflugsort) | gut (Betrieb). a: Ausrichtung der Hauptstrasse
  orte: [
    { id: 'moos', name: 'Moosbrugg', x: 0, y: -330, a: .02, ew: 9000, reg: 'unterland', art: 'stadt' },
    { id: 'birch', name: 'Birchegg', x: -2700, y: -420, a: .04, ew: 4200, reg: 'unterland', art: 'dorf' },
    { id: 'ross', name: 'Rossmatt', x: 2700, y: 330, a: -.05, ew: 3400, reg: 'unterland', art: 'dorf' },
    { id: 'kies', name: 'Kieswerk Hard', x: -1500, y: 420, a: 0, reg: 'unterland', art: 'gut', gibt: { kies: 900 } },
    { id: 'bau', name: 'Baustofflager Rossmatt', x: 3300, y: -420, a: 0, reg: 'unterland', art: 'gut', nimmt: ['kies', 'zement', 'schotter'] },
    { id: 'aar', name: 'Aarwil', x: -6350, y: -350, a: .1, ew: 15000, reg: 'seeland', art: 'stadt' },
    { id: 'loch', name: 'Lochmüli', x: -4500, y: -420, a: -.05, ew: 2800, reg: 'seeland', art: 'dorf' },
    { id: 'seef', name: 'Seefeldegg', x: -2700, y: 1250, a: 1.35, ew: 3600, reg: 'seeland', art: 'kur' },
    { id: 'zem', name: 'Zementwerk Aarwil', x: -7000, y: 620, a: 0, reg: 'seeland', art: 'gut', nimmt: ['kies', 'schotter'], gibt: { zement: 800 } },
    { id: 'hinter', name: 'Hinterwil', x: 1330, y: -2000, a: 1.35, ew: 2600, reg: 'nordtal', art: 'dorf' },
    { id: 'chruez', name: 'Chrüzmatt', x: 2330, y: -4450, a: 1.1, ew: 2300, reg: 'nordtal', art: 'kur' },
    { id: 'stein', name: 'Steinbruch Chrüz', x: 1930, y: -3180, a: 1.3, reg: 'nordtal', art: 'gut', gibt: { schotter: 1000 } },
    { id: 'tann', name: 'Tannenried', x: 5250, y: -330, a: .03, ew: 42000, reg: 'stadt', art: 'stadt' },
    { id: 'zelg', name: 'Zelgli', x: 7050, y: 360, a: -.08, ew: 7800, reg: 'stadt', art: 'dorf' },
    { id: 'vertt', name: 'Verteilzentrum Tannenried', x: 6500, y: -430, a: 0, reg: 'stadt', art: 'gut', nimmt: ['container', 'holz'], gibt: { pakete: 600 } },
    { id: 'tal', name: 'Talboden', x: -1080, y: 2120, a: 1.6, ew: 2400, reg: 'oberland', art: 'dorf' },
    { id: 'hoch', name: 'Hochmatt', x: 780, y: 4560, a: .8, ew: 1900, reg: 'oberland', art: 'kur' },
    { id: 'saeg', name: 'Sägerei Talboden', x: -480, y: 2720, a: 1, reg: 'oberland', art: 'gut', gibt: { holz: 700 } },
    { id: 'kaen', name: 'Känerboden', x: -6050, y: -2350, a: 1.3, ew: 3100, reg: 'westtal', art: 'dorf' },
    { id: 'ifen', name: 'Ifenthal', x: -4500, y: -4560, a: .4, ew: 4200, reg: 'westtal', art: 'kur' },
    { id: 'unter', name: 'Unterwasen', x: 5450, y: -2450, a: 1.3, ew: 4800, reg: 'grenze', art: 'dorf' },
    { id: 'grenz', name: 'Grenzau', x: 6250, y: -4350, a: 1.25, ew: 21000, reg: 'grenze', art: 'stadt' },
    { id: 'term', name: 'Terminal Grenzau', x: 6620, y: -5050, a: 1.5, reg: 'grenze', art: 'gut', gibt: { container: 1800 }, nimmt: ['zement', 'pakete', 'holz'] },
  ],
}];
/* Zweite Karte: doppelt so weite Wege, hohe Seitentäler nach dem Vorbild von Gotthard und Albula. m: Massstab gegenüber der ersten Karte */
KARTEN.push({ m: 2, W: 16000, B: 12000, regionen: {
  ...KARTEN[0].regionen, nordtal: { ...KARTEN[0].regionen.nordtal, text: 'Enges Tal, das über neun Kilometer gleichmässig um 250 Meter ansteigt. Unterwegs liegt ein Steinbruch.' },
  oberland: { ...KARTEN[0].regionen.oberland, text: 'Hochmatt liegt 430 Meter über dem Haupttal. Die Bahn muss sich in Kehrtunneln hinaufschrauben wie bei Wassen am Gotthard.' },
  westtal: { ...KARTEN[0].regionen.westtal, text: 'Zwischen Känerboden und dem Kurort Ifenthal liegen 220 Höhenmeter auf fünf Kilometern. Vorbild ist die Albulabahn.' } },
  gel: { s: 11, W: 16000, B: 12000, gr: 4300, nord: [1500, 8200, 1500], sued: [2000, 9000, 1400], see: { x: -9000, y: 1750, rx: 2100, ry: 640 }, taeler: [
    { P: [[-15900, 0, 0], [-9000, 0, 2], [0, 0, 12], [5400, 0, 20], [10500, 0, 34], [15900, 0, 48]], b: 640, r: 900 },
    { P: [[2200, -800, 15], [3000, -3800, 92], [3500, -6600, 172], [5000, -9300, 262]], b: 340, r: 1000 },
    { P: [[-1400, 900, 14], [-1800, 4300, 96], [-1000, 6000, 140]], b: 340, r: 1000 }, { P: [[-1000, 6000, 140], [600, 7800, 345], [1800, 9200, 440]], b: 260, r: 1000 },
    { P: [[10400, -900, 36], [11400, -5000, 112], [13000, -8800, 195], [13000, -10400, 208]], b: 430, r: 1200 },
    { P: [[-12400, -900, 4], [-11600, -5200, 120], [-9400, -8600, 335], [-8000, -9400, 352]], b: 330, r: 1000 }] },
  orte: [] });
{ const L = { moos: [0, -330], birch: [-5400, -420], ross: [5400, 330], kies: [-3000, 420], bau: [6600, -420], aar: [-12700, -350], loch: [-9000, -420], seef: [-6250, 1600], zem: [-13800, 620], hinter: [2860, -4000], chruez: [4830, -9100], stein: [3680, -6360], tann: [10500, -330], zelg: [14100, 360], vertt: [13000, -430], tal: [-2000, 4240], hoch: [1680, 9160], saeg: [-1080, 5440], kaen: [-11890, -4700], ifen: [-9000, -8975], unter: [11130, -4900], grenz: [12730, -8700], term: [13120, -10100] };
  KARTEN[1].orte = KARTEN[0].orte.map(o => ({ ...o, x: L[o.id][0], y: L[o.id][1] })); }
const LANDKARTE = {}, karteSetzen = i => Object.assign(LANDKARTE, { m: 1, W: 8000, B: 6000 }, KARTEN[i] || KARTEN[0]); // die gerade gespielte Karte
karteSetzen(1);
const WAREN = { kies: 'Kies', zement: 'Zement', schotter: 'Schotter', holz: 'Holz', container: 'Container', pakete: 'Pakete' };
if (typeof module !== 'undefined') module.exports = { LANDKARTE, KARTEN, karteSetzen, WAREN };
