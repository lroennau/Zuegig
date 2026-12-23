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
4. **Einmal pro Sekunde:** `locateTrains` (`lib/trains.ts`) bestimmt aus allen Positionen der letzten 5 Minuten je Zugnummer die Zugposition (siehe „Zugposition“). Auf die Karte kommen Züge mit mindestens so vielen Mitreisenden, wie in der Einstellung gewählt (mein eigener Zug immer). `fellowRiders` zählt die anderen Geräte in meinem Zug.
5. **Meldungen:** `watchReports(ZUG)` fragt die Meldungen der letzten 90 Minuten ab (`orderByChild('ts')`). `groupReports` fasst gleiche Kategorie + Wagen zusammen und zählt verschiedene Autoren. Pro Gerät, Kategorie und Wagen ist alle 5 Minuten eine Meldung möglich. Beim Öffnen löscht die App bis zu 50 Meldungen, die älter als 24 Stunden sind. Eigene Meldungen (`ReportGroup.own`) löscht `deleteReport` für alle; die Regeln erlauben das nur dem Autor. Eigene Meldungen einer Fahrt übernimmt der `TripRecorder` gleich beim Absenden ins Tagebuch (`Trip.reports`), abwählbar pro Meldung. Löschen entfernt sie auch dort.
6. **Sicherung:** Alle 30 s speichert die App den Stand der Fahrt auf dem Gerät. Wird sie beendet, ohne dass die Fahrt endet, erscheint die Fahrt beim nächsten Start als „unterbrochen“ im Tagebuch.
7. **Ende:** „Im Tagebuch speichern“ oder „Nicht speichern“. Die Position wird in Firebase gelöscht.

**Tastatur:** `hooks/useKeyboardTop.ts` liefert die Oberkante der Bildschirmtastatur (Apps: `Keyboard`, Browser: `visualViewport`). Das Panel sitzt dann direkt darüber, und das Meldeformular schaltet auf die kompakte Ansicht um.

Alle Stellschrauben stehen in `src/config.ts` (`TRIP`).

## Zugposition (`lib/trains.ts`)

Als Mitreisende eines Zugs zählen nur Geräte, die plausibel im selben Zug sitzen:

1. **Gleicher Zeitpunkt:** Fahrende Geräte werden entlang ihres Kurses auf den Zeitpunkt der neuesten Position vorgerechnet (höchstens 60 s). Bei 250 km/h liegen zwischen zwei Updates im 5-Sekunden-Takt sonst 350 m.
2. **Gleiche Richtung:** Ein Gerät fährt, wenn es mindestens 3 m/s und einen Kurs meldet. Fahrende Geräte gehören zusammen, wenn ihr Kurs höchstens 60° von der Fahrtrichtung abweicht. Stehende Geräte und Geräte ohne Kurs passen zu jeder Richtung (ein stehender Zug hat keinen Kurs).
3. **Eine Zuglänge:** Entlang der Fahrtrichtung liegen alle höchstens 400 m (Doppel-ICE) auseinander, quer dazu höchstens 50 m von der Mittellinie (GPS-Streuung). Bei stehenden Zügen ergibt sich die Richtung aus der Lage der Geräte.

Die größte solche Gruppe ist der Zug, seine Position ist ihre Mitte, das Tempo ihr Median. Geräte außerhalb (Tippfehler bei der Zugnummer, Gegenzug, App am Bahnsteig vergessen) zählen nicht. Die Werte stehen in `TRIP.locate`.

## Züge verfolgen (`components/WatchPanel.tsx`, `state/watch.tsx`)

Auf der Live-Karte (und während der Fahrt über den Stern-Knopf) sucht man Züge per Zugnummer und verfolgt bis zu 10 gleichzeitig. Sobald mindestens einer verfolgt wird, zeigt die Karte nur noch diese und den eigenen Zug. Die Liste zeigt pro Zug Mitreisende, Tempo und Alter der Position oder warum er fehlt („Teilt gerade niemand“, „Zu wenige Mitreisende“). Die Einstellung „Anzeigen ab 1/2/3/5 Mitreisenden“ gilt für alle Züge auf der Karte. Liste und Einstellung liegen nur auf dem Gerät (`zuegig.watch.v1`). Die Datenbankregeln ändern sich nicht: `positions` war schon vollständig lesbar.

## Stillstandsmelder (`lib/standstill.ts`)

Stillstand heißt: langsamer als 1 m/s (3,6 km/h) und nicht weiter als 60 m vom Haltepunkt entfernt, mindestens 60 Sekunden lang. Das zählt auch planmäßige Halte am Bahnhof, denn es gibt keine Fahrplandaten. Die Anzeige überlässt die Bewertung den Reisenden und bietet „Melden“ mit der Kategorie Verspätung an. Fixes ohne Tempo zählen nicht als Stillstand (anders als in der Swift-App, die fehlende Updates als Stillstand wertete).

## Zielwecker (`lib/destinationAlarm.ts`)

Das Ziel wird auf der Karte angetippt (keine Bahnhofssuche, kein Geocoding-Dienst). Unterschreitet die Luftlinie den Radius, kommt einmal eine lokale Mitteilung, und der Wecker beginnt zu klingeln (`alarm/sound.ts`, expo-audio, Ton `assets/sounds/zielwecker.wav` aus `scripts/make-alarm-sound.py`, in Schleife, dazu Vibration). Die Lautstärke (`alarmVolume`) beginnt am Rand des Radius bei 2 % (kaum hörbar, etwa −34 dB) und erreicht 100 % erst am Ziel (letzte 100 m). Dazwischen steigt sie gleichmäßig in Dezibel, nicht linear: Ein linearer Anstieg klingt schon nach wenigen Prozent laut. Bei 10 km Radius sind es nach 5 km etwa 14 %, 2 km vor dem Ziel etwa 47 %. Sie sinkt nie wieder (GPS-Zittern, Ziel verpasst). Die Mitteilung ist stumm (ein Mitteilungston wäre sofort laut), die Vibration setzt erst ab 50 % Lautstärke ein. Der Wecker klingelt, bis man „Wecker aus“ tippt, den Wecker entfernt, den Radius ändert oder die Fahrt beendet. Die Lautstärke ist relativ zur Medienlautstärke des Telefons; der Stummschalter des iPhones wird übergangen (`playsInSilentMode`). „Ton testen“ spielt den Ton einmal.

Dazu zeigt die App die Restdistanz und, ab 2 m/s, die geschätzte Ankunftszeit. Bei gesperrtem Display funktioniert das nur im Entwicklungs-Build mit Standort „Immer“ (Hintergrundmodi `location` und `audio`, letzterer über `plugins/withBackgroundAudio.js`; die Audio-Sitzung mischt sich mit anderer Wiedergabe, damit iOS sie im Hintergrund starten lässt), in Expo Go und im Browser nur bei offener App bzw. Seite.

## Demo-Modus (`sync/demo*.ts`)

- `demoData.ts`: fünf fiktive Züge auf echten Bahnstrecken, Halte mit Haltezeit, Startmeldungen und ein Vorrat für neue Meldungen. Die Verläufe stehen als Encoded Polylines in `demoTracks.ts`, erzeugt von `scripts/build-demo-tracks.py` aus den Natural-Earth-Eisenbahnlinien 1:10 Mio. (gemeinfrei): Halte werden auf das Netz gelegt, dazwischen kürzester Weg über die Gleise, vereinfacht auf 40 m. Neue Linie oder neuer Halt: Station im Skript und in `demoData.ts` in gleicher Reihenfolge eintragen, Skript laufen lassen.
- `demoSim.ts`: fährt jeden Zug mit 0,5 m/s² Beschleunigung, Höchsttempo und Bremsen von Halt zu Halt, dann zurück. Rein und deterministisch, die Tests prüfen Verlauf und Tempo.
- `demoTransport.ts`: Geräte im Zug (bis ±100 m entlang des Zugs gestreut, dazu je ein Gerät mit falscher Zugnummer im ICE 578 und ICE 73, das die Zugerkennung aussortiert), die nach 3–15 Minuten aus- und neue einsteigen; alle 20–40 s eine neue Meldung, zur Hälfte in meinem Zug. Mein Zug ICE 1001 startet so, dass er nach gut 3 Minuten 2,5 Minuten an einem Signal hält (Stillstandsmelder ausprobieren).

## Sicherheit und Datenschutz

- Daten von anderen Geräten sind nicht vertrauenswürdig: `decodePositions` und `decodeReport` prüfen alles, die Web-Marker escapen die Beschriftung.
- Die Regeln (`firebase/database.rules.json`) begrenzen Schlüssel, Felder und Wertebereiche, Meldungen sind nicht änderbar und brauchen die eigene Kennung und Serverzeit.
- Es gibt keine Namen oder Profile. Sichtbar sind nur die zusammengefasste Zugposition, die Zahl der Geräte und die Meldungen.
- Das Reisetagebuch verlässt das Gerät nie.

Grenzen fürs Erste: Jeder angemeldete Client kann `positions` vollständig lesen (nötig für die Live-Karte), einzelne Positionen sind also technisch sichtbar, wenn auch ohne Namen. Wer Missbrauch verhindern will, braucht später eine Cloud Function, die nur zusammengefasste Züge veröffentlicht (siehe Roadmap).

## Karte: Bahnstrecken und Zugsymbol

- **Bahnstrecken:** Auf der Live-Karte liegt optional die Ebene „standard“ von OpenRailwayMap (`RAILWAY_TILE_URL` in `config.ts`, transparente Kacheln über der Grundkarte, Apps mit eigenem Kachel-Cache `rail-tiles`). Knopf auf der Karte, Einstellung in AsyncStorage (`useRailwayLayer`). Nutzung laut OpenRailwayMap-API-Regeln frei für kleine, öffentliche, kostenlose Apps ohne Anmeldung; Quellenangabe „OpenRailwayMap (CC-BY-SA 2.0), Daten © OpenStreetMap“ muss sichtbar bleiben. Bei vielen Nutzern eigenen Cache/Server vorsehen.
- **Zugsymbol:** Schild mit Spitze unten links; die Spitze ist der Ankerpunkt. Apple Maps zentriert Marker-Views und verschiebt sie mit `centerOffset`, Google Maps nutzt `anchor` – beides berechnet `tipPlacement` (`components/camera.ts`) aus der gemessenen Größe. Web: `divIcon` mit Anker 0/0, das HTML wird um Höhe + Spitze nach oben geschoben.
