# Knotenpunkt

Schweizer Bahnbauspiel im Browser: Strecken, Bahnhöfe, Depots, Strassen und Strom bauen, Signale setzen und Züge nach Fahrplan fahren lassen. Mit Storymodus, Szenarien und freiem Spiel, für PC und Handy.

## Starten

Es gibt keinen Build-Schritt. Im Ordner einen einfachen Webserver starten und die Seite öffnen:

    python3 -m http.server 8000

Dann http://localhost:8000 aufrufen. Three.js 0.160 und die Schrift Inter werden aus dem Internet geladen.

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
| `style.css` | Gestaltung, inklusive Handy hoch und quer |

Stand: Prototyp 21
