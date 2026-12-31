/* Wirtschaft: Baukosten, Unterhalt, Betrieb, Einnahmen. Eine Spielstunde zählt wie ein Betriebsjahr.
   Preise in Franken, gerundete Spielwerte in Schweizer Grössenordnung. */
'use strict';
const JAHR = 6500;        // so viele Betriebsstunden stehen hinter einer Spielstunde
const PREIS = {
  gleis: 9000, tunnel: 45000, bruecke: 32000, brueckeH: 250, erdbau: 700,       // je Meter, Erdbau zusätzlich je Meter Höhe
  weiche: 6e5, signal: { H: 2e5, V: 1e5, K: 2.6e5 }, bahnhof: { P: 2.5e6, G: 4e6 }, perron: { P: 12000, G: 9000 }, modul: { D: 2.5e5, B: 8e4, W: 4e5, U: 1.6e6, '.': 0 },
  unterhalt: { gleis: 70, tunnel: 260, bruecke: 300, weiche: 2e4, signal: 5000, bahnhof: 1.2e5, perron: 400 }, // je Jahr
  tarif: .23, grund: 1.2, fracht: .11, strom: .16, zins: .05,       // je Personen-km, je Fahrgast, je Tonnen-km, je kWh, je Jahr
};
const KATEGORIEN = { fahr: 'Billette', fracht: 'Fracht', abgeltung: 'Beitrag des Kantons', lohn: 'Prämien und Aufträge', malus: 'Abzug für Verspätung', betrieb: 'Zugbetrieb', strom: 'Bahnstrom vom Landesnetz', stromV: 'Stromverkauf', miete: 'Fahrzeuge', unterhalt: 'Unterhalt Anlagen', zins: 'Zinsen', abgabe: 'Gewinnabgabe an den Kanton', kauf: 'Konzessionen und Zulassungen', bau: 'Bau' };
const BRTYP = { 1: { name: 'Steinviadukt', preis: 1.15 }, 2: { name: 'Betonviadukt', preis: 1 }, 3: { name: 'Stahlfachwerk', preis: 1.08 } }; // 0: passend zum Gelände
const mio = (x, z = 1) => (x < 0 ? '−' : '') + (Math.abs(x) / 1e6).toLocaleString('de-CH', { minimumFractionDigits: z, maximumFractionDigits: z }) + ' Mio.';

const Kosten = {
  gleis(N, e) { // {bau, unterhalt} eines Gleises nach Bauart
    let bau = 0, u = 0; const n = Math.max(2, Math.ceil(e.len / 12)), d = e.len / n, P = PREIS, U = P.unterhalt;
    for (let i = 0; i < n; i++) { const q = Netz.at(e, (i + .5) * d), t = N.bauart(q.z, q.x, q.y); if (t === 1) { bau += P.tunnel * d; u += U.tunnel * d; } else if (t === 2) { bau += (P.bruecke + P.brueckeH * Math.min(80, q.z - N.H(q.x, q.y))) * (BRTYP[e.br]?.preis || 1) * d; u += U.bruecke * d; } else { bau += (P.gleis + P.erdbau * Math.abs(q.z - .6 - N.H(q.x, q.y))) * d; u += U.gleis * d; } }
    return { bau, unterhalt: u };
  },
  depot(n, len, dv, aus = 1) { const k = [n, len, dv, aus, PREIS.gleis].join(), M = this.dm ||= new Map(); if (!M.has(k)) { const N = new Netz(); N.depotBauen(0, 0, 0, n, len, dv, 'D', 0, aus); M.set(k, Kosten.netz(N).bau); } return M.get(k); },
  module: m => [...(m || '')].reduce((s, c) => s + (PREIS.modul[c] || 0), 0),
  bahnhof: (typ, gl, len) => PREIS.bahnhof[typ] + gl * (len * PREIS.perron[typ] + Kosten.module(modStd(len, typ))) + (gl > 1 && typ === 'P' ? gl * PREIS.modul.U : 0),
  netz(N) {
    let bau = 0, u = 0; const P = PREIS, U = P.unterhalt; for (const e of N.edges.values()) { const k = Kosten.gleis(N, e); bau += k.bau; u += k.unterhalt; }
    for (const n of N.nodes.values()) for (const s of n.ends) if (s.length > 1) { bau += P.weiche * (s.length - 1); u += U.weiche * (s.length - 1); }
    for (const s of N.signals.values()) { bau += P.signal[s.kind]; u += U.signal; }
    for (const s of N.stations.values()) { bau += s.typ === 'D' ? DEPOT[s.dv || 'frei'].preis : P.bahnhof[s.typ]; u += U.bahnhof; }
    for (const h of N.stops.values()) { const l = h.s1 - h.s0; const s = N.stations.get(h.st); bau += l * (s?.typ === 'D' ? DEPOT[s.dv || 'frei'].meter : P.perron[s?.typ || 'P']) + Kosten.module(h.mod); u += l * U.perron; }
    if (N.strom?.size) { const k = N.stromKosten(); bau += k.bau; u += k.unterhalt; } for (const o of N.dreh?.values() || []) { bau += DREH.bau(o); u += DREH.jahr(o); } { const k = N.strKosten(); bau += k.bau; u += k.unterhalt; } return { bau, unterhalt: u };
  },
};

// Erweitert den Betrieb um Kasse, Nachfrage und Buchungen
const Kasse = {
  finNeu(geld) { this.fin = { geld, frei: false, kredit: 0, std: [] }; this.wart = new Map(); this.uh = null; },
  stunde() { const h = Math.floor(this.t / 3600), S = this.fin.std; let r = S[S.length - 1]; if (!r || r.h !== h) { S.push(r = { h, k: {}, l: {} }); if (S.length > 13) S.shift(); } return r; },
  buche(kat, x, L) { const r = this.stunde(); this.fin.geld += x; r.k[kat] = (r.k[kat] || 0) + x; if (L) r.l[L] = (r.l[L] || 0) + x; },
  ergebnis(r) { let s = 0; for (const k in r?.k || {}) if (k !== 'bau' && k !== 'kauf' && k !== 'lohn' && k !== 'abgabe') s += r.k[k]; return s; },
  // Wartende Reisende oder Tonnen: wächst mit der Zeit und der Grösse des Bahnhofs, aber wer zu lange wartet, nimmt das Auto
  wartend(st, fracht) {
    if (this.story) return this.storyWartend(st, fracht);
    const s = this.netz.stations.get(st); if (!s || s.typ === 'D' || (s.typ === 'G' && !fracht)) return 0; const key = st + (fracht ? 'f' : ''), n = this.netz.halteVon(st).length;
    const rate = (fracht ? (s.typ === 'G' ? 22 : 11) : (1.8 + 1.3 * n) * this.netz.komfort(st)) * (this.netz.zufahrt?.get(st)?.f ?? 1) * (fracht ? 1 : this.nf ?? 1), w = this.wart.get(key) || { w: rate * 15, t: this.t }; w.w = Math.min(rate * (fracht ? 60 : 22), w.w + rate * (this.t - w.t) / 60); w.t = this.t; this.wart.set(key, w); return w.w;
  },
  einsteigen(z, i) {
    if (this.story) return this.storyEin(z, i);
    const f = !!z.T.fracht, st = z.plan[i].st, w = this.wartend(st, f), frei = (f ? z.T.fracht : ZUGKOSTEN[z.T.id][0]) - z.last, h = this.netz.stops.get(z.hs), kurz = f || !h ? 1 : Math.min(1, (h.s1 - h.s0 + 10) / z.T.len), n = Math.max(0, Math.min(w, frei, kurz < 1 ? ZUGKOSTEN[z.T.id][0] * kurz : 1e9)); // zu kurzes Perron: hintere Türen bleiben zu
    if (this.wart.has(st + (f ? 'f' : ''))) this.wart.get(st + (f ? 'f' : '')).w -= n;
    z.last += n; z.neuP = n; z.km = 0; z.auf = 0; z.hh = null;
  },
  abrechnen(z) { // bei jeder Ankunft
    if (this.story) return this.storyAb(z);
    const i = z.idx, A = this.netz.stations.get(z.plan[i - 1]?.st), B = this.netz.stations.get(z.plan[i].st), L = z.L, f = z.T.fracht; if (!A || !B) return;
    const km = Math.hypot(A.x - B.x, A.y - B.y, 0) / 1000 * 1.15; // Tarif nach Luftlinie: Umwege zahlt niemand
    const ein = (f ? z.last * km * PREIS.fracht : z.last * km * PREIS.tarif + (z.neuP || 0) * PREIS.grund) * JAHR;
    this.buche(f ? 'fracht' : 'fahr', ein, L); if (z.spaet >= 180) this.buche('malus', -ein * .25, L);
    this.buche('betrieb', -ZUGKOSTEN[z.T.id][1] * (z.km || 0) * JAHR, L); if (z.auf > 1 && !this.strom) this.buche('strom', -z.T.t * 9.81 * z.auf / 3600 * 1.15 * PREIS.strom * JAHR, L);
    const l = this.linien.find(l => l.id === L), wende = l?.zurueck ? (z.plan.length - 1) / 2 : z.plan.length - 1, rest = (i <= wende ? wende : z.plan.length - 1) - i; z.weg = z.last; z.last = f || rest <= 0 ? 0 : z.last * (1 - 1 / (rest + 1)); z.neuP = 0;
  },
  laufend(dt) {
    const h = dt / 3600, werk = this.story ? 1 - .07 * (this.story.bonus?.werk || 0) : 1; for (const z of this.zuege) { if (z.wartet) continue; const m = ZUGKOSTEN[z.T.id][2] * h * werk * (1 - (z.pfl || 0) - (DREH.lok(z.T) ? this.netz.drehRabatt() : 0)); this.buche('miete', -m, z.L); }
    this.uh ??= Kosten.netz(this.netz).unterhalt; this.buche('unterhalt', -this.uh * h * (this.story ? TARIF.unterhalt : 1)); const schuld = this.fin.kredit + Math.max(0, -this.fin.geld); if (schuld > 0) this.buche('zins', -schuld * PREIS.zins * h);
    if (this.fin.geld < 0 && !this.fin.frei && !this.fin.warnt) { this.fin.warnt = true; this.melde('Die Kasse ist leer. Bauen geht erst wieder mit Gewinn oder Kredit.', 'warn'); } if (this.fin.geld > 5e6) this.fin.warnt = false;
  },
};
if (typeof module !== 'undefined') module.exports = { Kosten, Kasse, PREIS, KATEGORIEN, JAHR, BRTYP, mio };
