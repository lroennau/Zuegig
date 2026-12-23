# Changelog

## Unveröffentlicht

- **Text beim Melden sichtbar:** Das Formular rückt über die Bildschirmtastatur, statt von ihr verdeckt zu werden. Beim Tippen stehen die Kategorien in einer Zeile, das Hinweisfeld ist dreizeilig. Gilt auch für die Zugsuche.
- **Eigene Meldungen löschen:** Unter eigenen Meldungen steht „Löschen“ (zweimal tippen). Sie verschwindet bei allen und aus der laufenden Tagebuchfahrt.
- **Meldungen 90 Minuten sichtbar** (vorher 45).
- **Eigene Meldungen im Reisetagebuch:** Sie werden mit der Fahrt gespeichert, einzeln abwählbar über „Im Tagebuch“, und lassen sich im Tagebuch wieder entfernen.
- **iPhone-Build mit kostenloser Apple-ID:** `expo-notifications` trägt keine Push-Berechtigung (`aps-environment`) mehr ein (`enableRemoteNotifications: false`). Zügig nutzt nur lokale Mitteilungen für den Zielwecker; das kostenlose „Personal Team“ kann keine Push-Berechtigung signieren, der Build brach deshalb ab.
- **Züge verfolgen:** Züge per Zugnummer suchen und bis zu 10 gleichzeitig auf der Karte verfolgen, einzeln wieder entfernen. Mit verfolgten Zügen zeigt die Karte nur diese und den eigenen Zug. Auf der Live-Karte direkt, während der Fahrt über den Stern-Knopf.
- **Einstellung „Anzeigen ab … Mitreisenden“** (1, 2, 3 oder 5), gespeichert auf dem Gerät.
- **Neue Zugposition:** Es zählen nur Mitreisende, die in dieselbe Richtung fahren (±60°) und höchstens eine Zuglänge (400 m) auseinanderliegen; ältere Positionen werden vorgerechnet. Die Position ist die Mitte dieser Gruppe (vorher Median aller Geräte mit 5 km Ausreißergrenze).
- Demo: Geräte sitzen entlang des Zugs, je ein Gerät mit falscher Zugnummer im ICE 578 und ICE 73.
- Datenschutzerklärung: verfolgte Züge und Einstellung in „Speicherung auf deinem Gerät“.
- **Demo-Züge fahren auf echten Bahnstrecken:** Verläufe aus den Natural-Earth-Eisenbahnlinien (gemeinfrei), zwischen den Halten über das Streckennetz geroutet und auf 40 m vereinfacht (`scripts/build-demo-tracks.py` → `src/sync/demoTracks.ts`).
- **Bahnstrecken auf der Karte:** OpenRailwayMap-Overlay auf der Live-Karte, per Knopf ein- und ausblendbar (Einstellung bleibt auf dem Gerät), mit Quellenangabe. Datenschutzerklärung ergänzt.
- **Zielwecker wird langsam lauter:** beginnt am Rand des Radius kaum hörbar (2 %) und erreicht die volle Lautstärke erst am Ziel, gleichmäßig in Dezibel statt linear (vorher 15 % am Rand und voll schon bei 20 % des Radius, das klang sofort laut). Mitteilung ohne Ton, Vibration erst ab halber Lautstärke.
- **Zielwecker klingelt:** Ab dem eingestellten Radius beginnt ein Weckton leise (15 %) und wird lauter, je näher der Zug dem Ziel kommt (volle Lautstärke bei 20 % des Radius). Klingelt in Schleife mit Vibration, bis man „Wecker aus“ tippt; „Ton testen“ zum Prüfen der Lautstärke. Klingelt auch mit Stummschalter. Neu: `expo-audio` (in Expo Go enthalten), Hintergrundmodus `audio` fürs iPhone im Entwicklungs-Build.
- **Zugsymbol mit Spitze:** Das Zugschild hat unten links eine kleine Spitze, die genau auf die Position des Zugs zeigt (vorher saß das Schild mittig darauf, der eigene Zug darüber).

## 1.0.0 – 7. Dezember 2026

Neuaufbau von Zugortung als „Zügig“ mit der Architektur von Windschatten.

- Expo SDK 58 (iOS, Android, Browser), Firebase Realtime Database mit anonymer Anmeldung, kein eigener Server
- Live-Karte der Züge: Median der Positionen aller Geräte, Ausreißer fallen weg; Liste aller Züge
- Mitreisende im eigenen Zug
- Meldungen (überfüllt, Bistro, WC, Verspätung, Klima, Sonstiges) mit Wagennummer und Hinweis, 45 Minuten sichtbar, nach 24 Stunden gelöscht
- Tacho, Stillstandsmelder, Zielwecker mit Mitteilung
- Reisetagebuch nur auf dem Gerät, mit Karte, Statistik und Stillständen; Streckenabdeckung
- Demo-Modus: fünf Züge mit Mitreisenden und Meldungen, laufend neue Meldungen, eigener ICE mit Signalhalt
- Standort im Hintergrund, installierbare Web-App, Geoapify-Karte und Rechtstexte aus Windschatten
