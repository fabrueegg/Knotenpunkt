/* Schreibt testland-stand.js: die fertig gebaute und eingefahrene Testlandschaft als Spielstand, damit sie beim Öffnen nicht jedes Mal neu entsteht.
   Nach Änderungen an einer der QUELLEN ausführen: node stand.cjs (version.py erinnert daran). */
const fs = require('fs'), crypto = require('crypto'), pfad = f => __dirname + '/' + f;
const QUELLEN = ['ausbau.js', 'bauhilfe.js', 'depot.js', 'dreh.js', 'flotte.js', 'flur.js', 'gelaende.js', 'geld.js', 'markt.js', 'signale.js', 'sim.js', 'strassen.js', 'strom.js', 'testland.js', 'wege.js', 'welt-daten.js', 'wetter.js'];
const h = crypto.createHash('sha256'); for (const f of QUELLEN) h.update(fs.readFileSync(pfad(f)));
const { SZENEN } = require('./sim.js'), M = require('./strassen.js'), S = new (M.Strassen || globalThis.Strassen)();
const g = SZENEN.demo.bau(); S.max = 55; S.neu(g.netz); for (let i = 0; i < 1500; i++) g.schritt(.5); // 12 Minuten nach dem Vorlauf: überall sind Züge unterwegs
const s = JSON.parse(JSON.stringify({ sz: 'demo', netz: g.netz.toJSON(), b: g.toJSON(), stat: g.stat, x: [g.knoten, g.serie2, false, -1], zz: g.zuegeJSON() }));
fs.writeFileSync(pfad('testland-stand.js'), `/* Von stand.cjs erzeugt, nicht von Hand ändern */\nconst TESTSTAND = { quelle: '${h.digest('hex').slice(0, 16)}', s: JSON.parse(${JSON.stringify(JSON.stringify(s)).replace(/</g, '\\u003c')}) };\n`);
console.log('testland-stand.js', fs.statSync(pfad('testland-stand.js')).size, 'Bytes,', g.zuege.length, 'Züge');
