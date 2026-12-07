# Architektur

## Überblick

```mermaid
flowchart LR
  subgraph Gerät["Gerät (iOS / Android / Browser)"]
    Task["Hintergrund-Task<br/>expo-task-manager"] -.-> GPS
    GPS["useOwnLocation<br/>GPS + Tempo-Glättung"] --> Trip["useTrip"]
    Trip --> Rec["TripRecorder<br/>Tagebuch"]
    Trip --> Still["StandstillDetector"]
    Trip --> Alarm["Zielwecker"]
    Rec --> Diary[("Reisetagebuch<br/>nur auf dem Gerät")]
    Trip <--> T{{"TrainTransport"}}
    Trip --> UI["Karte · Tacho · Meldungen"]
  end
  T -- "Live" --> DB[("Firebase Realtime Database<br/>europe-west1")]
  T -- "Demo" --> Sim["DemoTransport<br/>5 simulierte Züge"]
  UI -- "Kartenkacheln" --> Tiles[("Geoapify / OSM")]
```

Wie bei Windschatten gibt es keinen eigenen Server. Jedes Gerät schreibt seine Position unter der Zugnummer in die Realtime Database und abonniert die Positionen aller Züge. **Alles Weitere rechnet das Gerät**: die Position jedes Zugs, die Zahl der Mitreisenden, das Zusammenfassen der Meldungen, Stillstand, Zielwecker, Tagebuch. Das alte Python-Backend von Zugortung (In-Memory-Aggregation) entfällt damit.

## Von Windschatten übernommen

Expo SDK 58 mit Expo Router, Firebase (anonyme Anmeldung, Realtime Database), Standort im Vorder- und Hintergrund (`src/location`, unverändert bis auf Genauigkeit und Texte), installierbare Web-App ohne Service Worker, Geoapify-Kacheln mit Kachel-Speicher, Rechtstexte als Daten (`src/legal`), Vitest für die reine Logik, CI.

Neu bzw. anders: statt Gruppen per Code **Züge per Zugnummer**, statt Profil und Abständen **Meldungen**, **Tagebuch**, **Stillstand** und **Zielwecker** (Funktionen aus der SwiftUI-App Zugortung).

## Dateien nach Plattform

| Datei | iOS / Android | Web |
|---|---|---|
| `components/TrainMap.native.tsx` | ✔ Apple/Google Maps, optional Geoapify-Kacheln | |
| `components/TrainMap.tsx` | | ✔ Leaflet |
| `alarm/notify.native.ts` | ✔ expo-notifications + Vibration | |
| `alarm/notify.ts` | | ✔ Notification-API (wo erlaubt) + Vibration |
| `sync/firebaseAuth(.native).ts`, `location/*(.native).ts`, `InstallHint`, `LocationHelp` | wie bei Windschatten | |

## Ablauf einer Fahrt (`hooks/useTrip.ts`)

1. **Verbinden:** `transport.connect()` meldet anonym an und abonniert `positions` (alle Züge). `setTrain(ZUG)` legt fest, unter welcher Zugnummer meine Position steht, und registriert `onDisconnect` zum Löschen.
2. **GPS** wie bei Windschatten (`useOwnLocation`); im Demo-Modus kommt meine Position aus der Simulation (`DemoTransport.subscribeOwnFixes`).
3. **Pro Fix:** senden (höchstens alle 5 s, im Stand alle 30 s), ins Tagebuch (`lib/trip.ts`: Punkte ab 40 m Abstand, GPS-Sprünge > 500 km/h und Fixes mit > 100 m Ungenauigkeit fallen weg), Stillstand prüfen, Zielwecker prüfen.
4. **Einmal pro Sekunde:** `aggregateTrains` (`lib/trains.ts`) fasst alle Positionen der letzten 5 Minuten je Zug zusammen: Median der Positionen, Geräte weiter als 5 km davon fallen als Ausreißer weg, Median-Tempo. `fellowRiders` zählt die anderen Geräte in meinem Zug.
5. **Meldungen:** `watchReports(ZUG)` fragt die Meldungen der letzten 45 Minuten ab (`orderByChild('ts')`). `groupReports` fasst gleiche Kategorie + Wagen zusammen und zählt verschiedene Autoren. Pro Gerät, Kategorie und Wagen ist alle 5 Minuten eine Meldung möglich. Beim Öffnen löscht die App bis zu 50 Meldungen, die älter als 24 Stunden sind.
6. **Sicherung:** Alle 30 s speichert die App den Stand der Fahrt auf dem Gerät. Wird sie beendet, ohne dass die Fahrt endet, erscheint die Fahrt beim nächsten Start als „unterbrochen“ im Tagebuch.
7. **Ende:** „Im Tagebuch speichern“ oder „Nicht speichern“. Die Position wird in Firebase gelöscht.

Alle Stellschrauben stehen in `src/config.ts` (`TRIP`).

## Stillstandsmelder (`lib/standstill.ts`)

Stillstand heißt: langsamer als 1 m/s (3,6 km/h) und nicht weiter als 60 m vom Haltepunkt entfernt, mindestens 60 Sekunden lang. Das zählt auch planmäßige Halte am Bahnhof, denn es gibt keine Fahrplandaten. Die Anzeige überlässt die Bewertung den Reisenden und bietet „Melden“ mit der Kategorie Verspätung an. Fixes ohne Tempo zählen nicht als Stillstand (anders als in der Swift-App, die fehlende Updates als Stillstand wertete).

## Zielwecker (`lib/destinationAlarm.ts`)

Das Ziel wird auf der Karte angetippt (keine Bahnhofssuche, kein Geocoding-Dienst). Unterschreitet die Luftlinie den Radius, klingelt der Wecker einmal: lokale Mitteilung mit Ton und Vibration. Dazu zeigt die App die Restdistanz und, ab 2 m/s, die geschätzte Ankunftszeit. Bei gesperrtem Display funktioniert das nur im Entwicklungs-Build mit Standort „Immer“, im Browser nur bei offener Seite.

## Demo-Modus (`sync/demo*.ts`)

- `demoData.ts`: fünf fiktive Züge auf echten Korridoren (grobe Verläufe aus wenigen Punkten), Halte mit Haltezeit, Startmeldungen und ein Vorrat für neue Meldungen.
- `demoSim.ts`: fährt jeden Zug mit 0,5 m/s² Beschleunigung, Höchsttempo und Bremsen von Halt zu Halt, dann zurück. Rein und deterministisch, die Tests prüfen Verlauf und Tempo.
- `demoTransport.ts`: Geräte im Zug (bis ±100 m gestreut), die nach 3–15 Minuten aus- und neue einsteigen; alle 20–40 s eine neue Meldung, zur Hälfte in meinem Zug. Mein Zug ICE 1001 startet so, dass er nach etwa 4 Minuten 2,5 Minuten an einem Signal hält (Stillstandsmelder ausprobieren).

## Sicherheit und Datenschutz

- Daten von anderen Geräten sind nicht vertrauenswürdig: `decodePositions` und `decodeReport` prüfen alles, die Web-Marker escapen die Beschriftung.
- Die Regeln (`firebase/database.rules.json`) begrenzen Schlüssel, Felder und Wertebereiche, Meldungen sind nicht änderbar und brauchen die eigene Kennung und Serverzeit.
- Es gibt keine Namen oder Profile. Sichtbar sind nur die zusammengefasste Zugposition, die Zahl der Geräte und die Meldungen.
- Das Reisetagebuch verlässt das Gerät nie.

Grenzen fürs Erste: Jeder angemeldete Client kann `positions` vollständig lesen (nötig für die Live-Karte), einzelne Positionen sind also technisch sichtbar, wenn auch ohne Namen. Wer Missbrauch verhindern will, braucht später eine Cloud Function, die nur zusammengefasste Züge veröffentlicht (siehe Roadmap).
