# Knotenpunkt

Schweizer Bahnbauspiel im Browser: Strecken, Bahnhöfe, Depots, Strassen und Strom bauen, Signale setzen und Züge nach Fahrplan fahren lassen. Mit Storymodus, Szenarien und freiem Spiel, für PC und Handy.

## Starten

Es gibt keinen Build-Schritt. Im Ordner einen einfachen Webserver starten und die Seite öffnen:

    python3 -m http.server 8000

Dann http://localhost:8000 aufrufen. Three.js 0.160 liegt bei (MIT-Lizenz), die Schrift Inter ebenso. Das Spiel lädt nichts von fremden Servern; eine Sicherheitsregel in `index.html` verbietet dem Browser fremden Code.

## Als App

Unter https://fabrueegg.github.io/Knotenpunkt/ lässt sich das Spiel installieren und danach ohne Internet spielen. Vor jedem Hochladen `python3 version.py` ausführen, damit installierte Apps die neue Version laden.

## Aufbau

Reine Skripte ohne Module, die Reihenfolge steht in `index.html`. Alle Dateien ausser `spiel.js` teilen sich den globalen Namensraum.

| Datei | Inhalt |
| --- | --- |
| `spiel.js` | Bedienung, Werkzeuge, Baumenü, Spielschleife |
| `sim.js`, `signale.js`, `depot.js` | Gleisnetz, Zugfahrten, Signale, Depots |
| `vorplatz.js` | Rund um den Bahnhof: Abgänge zur Unterführung, Veloständer, Parkplatz mit Zufahrt |
| `testland.js` | Testlandschaft der Sandbox mit fertigem Netz |
| `testland-stand.js` | Fertiger Startstand dazu, erzeugt von `stand.cjs` |
| `stand.cjs` | Erzeugt den Startstand neu: `node stand.cjs`, nötig nach Änderungen an Netz oder Simulation |
| `dreh.js`, `drehbild.js` | Drehscheibe mit Rundschuppen |
| `kacheln.js` | Netzbild in Kacheln, zeichnet nur Sichtbares |
| `messlauf.js` | Leistungstest: feste Kamerafahrt, misst Bildrate, Rechenzeit und Bauzeiten |
| `geld.js`, `markt.js`, `strom.js` | Kosten, Aufträge, Bahnstrom |
| `story.js`, `lehre.js`, `welt-daten.js` | Kapitel, Anleitung, Landkarte |
| `welt.js`, `welt2.js`, `natur*.js`, `himmel.js` | 3D-Darstellung und Landschaft |
| `zuege.js`, `koepfe.js`, `gueterwagen.js`, `fahrzeuge.js`, `lastwagen.js` | Modelle der Züge, Güterwagen und Strassenfahrzeuge |
| `strassen.js`, `strassenbild.js` | Strassennetz und Darstellung |
| `flur.js` | Flurplan: Parzellen, Strässchen, Höfe, Hecken, Rebberge |
| `schilder.js` | Zugzieltafeln, Bahnhofs- und Ortstafeln, Piktogramme, Verkehrszeichen |
| `app.js`, `sw.js`, `manifest.webmanifest` | Installation als App, Offline-Speicher, Updates |
| `style.css` | Gestaltung, inklusive Handy hoch und quer |

## Rechte

© 2026 beim Inhaber dieses Repositorys. Alle Rechte vorbehalten. Der Quelltext ist zum Anschauen öffentlich, daraus entsteht keine Erlaubnis, das Spiel oder Teile davon weiterzuverbreiten oder zu verändern.

Ausgenommen sind die beiliegenden Fremdteile mit eigener Lizenz: Three.js (`three.min.js`, MIT) und die Schrift Inter (`inter.woff2`, SIL Open Font License, siehe `inter-LIZENZ.txt`).

Stand: Prototyp 38
