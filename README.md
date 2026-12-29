# Knotenpunkt

Schweizer Bahnbauspiel im Browser: Strecken, Bahnhöfe, Depots, Strassen und Strom bauen, Signale setzen und Züge nach Fahrplan fahren lassen. Mit Storymodus, Szenarien und freiem Spiel, für PC und Handy.

## Starten

Es gibt keinen Build-Schritt. Im Ordner einen einfachen Webserver starten und die Seite öffnen:

    python3 -m http.server 8000

Dann http://localhost:8000 aufrufen. Three.js 0.160 liegt bei (MIT-Lizenz), nur die Schrift Inter kommt aus dem Internet.

## Als App

Unter https://fabrueegg.github.io/Knotenpunkt/ lässt sich das Spiel installieren und danach ohne Internet spielen. Vor jedem Hochladen `python3 version.py` ausführen, damit installierte Apps die neue Version laden.

## Aufbau

Reine Skripte ohne Module, die Reihenfolge steht in `index.html`. Alle Dateien ausser `spiel.js` teilen sich den globalen Namensraum.

| Datei | Inhalt |
| --- | --- |
| `spiel.js` | Bedienung, Werkzeuge, Baumenü, Spielschleife |
| `sim.js`, `signale.js`, `depot.js` | Gleisnetz, Zugfahrten, Signale, Depots |
| `geld.js`, `markt.js`, `strom.js` | Kosten, Aufträge, Bahnstrom |
| `story.js`, `lehre.js`, `welt-daten.js` | Kapitel, Anleitung, Landkarte |
| `welt.js`, `welt2.js`, `natur*.js`, `himmel.js` | 3D-Darstellung und Landschaft |
| `zuege.js`, `koepfe.js`, `fahrzeuge.js`, `lastwagen.js` | Modelle der Züge und Strassenfahrzeuge |
| `strassen.js`, `strassenbild.js` | Strassennetz und Darstellung |
| `app.js`, `sw.js`, `manifest.webmanifest` | Installation als App, Offline-Speicher, Updates |
| `style.css` | Gestaltung, inklusive Handy hoch und quer |

Stand: Prototyp 21
