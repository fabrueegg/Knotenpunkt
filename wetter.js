/* Tag, Nacht und Wetter als reine Funktion der Spielzeit: gleiche Zeit, gleiches Wetter. Kein Zustand, darum auch nichts zu speichern. */
'use strict';
const Wetter = (() => {
  const B = 3 * 3600, hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, weich = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const ART = { klar: { name: 'Klar', wolken: .05 }, heiter: { name: 'Heiter', wolken: .3 }, wolkig: { name: 'Bewölkt', wolken: .8 }, regen: { name: 'Regen', wolken: 1, regen: 1 }, schnee: { name: 'Schneefall', wolken: 1, schnee: 1 }, nebel: { name: 'Nebel', wolken: .7, nebel: 1 } };
  const basis = (tag, sd) => tag === 0 ? 15 : hash(tag, sd + 7) < .24 ? -3 + hash(tag, sd + 8) * 5 : 7 + hash(tag, sd + 9) * 15, temp = (t, sd) => { const d = t / 86400 - .5, i = Math.floor(d), a = basis(Math.max(0, i), sd), b = basis(Math.max(0, i + 1), sd); return a + (b - a) * weich((d - i - .3) / .4) + 4 * Math.sin((t / 86400 - .375) * 6.2832); };
  const block = (i, sd) => { if (i < 4) return 'heiter'; const q = hash(i, sd), h = i % 8, frueh = h === 1 || h === 2; if (q < .3) return 'klar'; if (q < .55) return 'heiter'; if (q < .74) return 'wolkig'; if (q < .93) return temp((i + .5) * B, sd) < 3 ? 'schnee' : 'regen'; return frueh ? 'nebel' : 'wolkig'; };
  const bei = (t, sd = 1) => { // Übergang in der letzten Dreiviertelstunde eines Abschnitts
    const i = Math.floor(t / B), a = ART[block(i, sd)], n = ART[block(i + 1, sd)], f = weich((t - i * B - (B - 2700)) / 2700), m = k => (a[k] || 0) + ((n[k] || 0) - (a[k] || 0)) * f; let liegt = 0; for (let k = 0; k < 20; k++) { const u = t - k * 1500; if (u < 0) break; const j = Math.floor(u / B); if (block(j, sd) === 'schnee') liegt += .16 * (1 - k / 20); }
    return { art: f < .5 ? block(i, sd) : block(i + 1, sd), wolken: m('wolken'), regen: m('regen'), schnee: m('schnee'), nebel: m('nebel'), liegt: Math.min(1, liegt), temp: temp(t, sd) };
  };
  const vorschau = (t, sd, n = 6) => { const i = Math.floor(t / B); return Array.from({ length: n }, (_, k) => ({ t: (i + k) * B, art: block(i + k, sd), temp: temp((i + k + .5) * B, sd) })); };
  const reisende = t => { const h = t / 3600 % 24, P = [[0, .68], [4.5, .65], [6, 1.05], [7, 1.2], [19, 1.2], [21, 1], [23, .75], [24, .68]]; for (let i = 1; i < P.length; i++) if (h <= P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i]; return x + (y - x) * (h - a) / (b - a); } return .68; };
  return { ART, B, bei, block, vorschau, reisende };
})();
const Klima = { // Einfluss auf den Betrieb. Ohne this.klima bleibt alles wie bei trockenem Tag
  klimaSetzen(o) { this.klima = o; this.kt = 0; this.bf = 1; this.nf = 1; this.we = null; },
  klimaTakt(dt) {
    if ((this.kt -= dt) > 0) return; this.kt = 60; const K = this.klima, sd = this.klimaSaat(), w = this.we = this.wetterJetzt(); if (!K.wirkt) return;
    this.bf = w ? 1 - .12 * w.regen - .22 * w.schnee : 1; this.nf = (K.nacht ? Wetter.reisende(this.t) : 1) * (this.ed?.andrang ?? 1); if (this.ed?.art) return;
    if (w) { const i = Math.floor((this.t + 5400) / Wetter.B), a = Wetter.block(i, sd), v = Wetter.block(i - 1, sd); if (this.kv !== i && this.t < i * Wetter.B - 1800) { this.kv = i; if (a !== v && (a === 'regen' || a === 'schnee') && v !== 'regen' && v !== 'schnee') this.melde(`Vorhersage: ${a === 'regen' ? 'Regen' : 'Schnee'} ab ${i * 3 % 24} Uhr. Die Züge bremsen dann etwas länger.`, 'info'); } }
  },
  wetterJetzt() { // in der Sandbox von Hand gestellt, sonst nach Spielzeit
    const E = this.ed; if (E?.art) { const a = Wetter.ART[E.art], k = E.kraft; return { art: E.art, wolken: a.wolken, regen: (a.regen || 0) * k, schnee: (a.schnee || 0) * k, nebel: (a.nebel || 0) * k, liegt: E.liegt, temp: E.temp }; }
    return this.klima?.wetter ? Wetter.bei(this.t, this.klimaSaat()) : null;
  },
  klimaSaat() { return (this.netz.gel?.p?.s || 1) * 13 + 5; },
};
if (typeof module !== 'undefined') module.exports = { Wetter, Klima };
