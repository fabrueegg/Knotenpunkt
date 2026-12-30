"""Vor jedem Hochladen ausführen: trägt Dateiliste und Version in sw.js ein, damit die App Neues bemerkt."""
import hashlib, json, pathlib, re
D = pathlib.Path(__file__).parent
F = sorted(p.name for p in D.iterdir() if p.suffix in {'.html', '.css', '.js', '.png', '.webmanifest', '.woff2'} and p.name != 'sw.js')
s = (D / 'sw.js').read_text()
s = re.sub(r"const DATEIEN = .*;", lambda _: 'const DATEIEN = ' + json.dumps(F) + ';', s, count=1)
s = re.sub(r"const VERSION = .*;", "const VERSION = '';", s, count=1)
h = hashlib.sha256(s.encode())
for f in F: h.update(f.encode() + (D / f).read_bytes())
s = s.replace("const VERSION = '';", f"const VERSION = '{h.hexdigest()[:10]}';", 1)
(D / 'sw.js').write_text(s)
print(len(F), 'Dateien, Version', h.hexdigest()[:10])
