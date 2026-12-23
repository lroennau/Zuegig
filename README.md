# Zügig

**Wo ist mein Zug – und was ist los an Bord?** Zugortung per Crowdsourcing, als Nachfolger der SwiftUI-App [Zugortung](https://github.com/lroennau/Zugortung), neu aufgebaut mit derselben Architektur wie [Windschatten](https://github.com/lroennau/windschatten).

Wer im Zug sitzt, gibt die Zugnummer ein. Die App teilt die Position anonym, alle sehen den Zug auf der Live-Karte, wie viele Mitreisende Zügig nutzen und was im Zug gemeldet wird (Wagen voll, Bistro zu, WC defekt …). Nebenbei entsteht das eigene Reisetagebuch, das nur auf dem Handy bleibt.

## Funktionen (Version 1.0)

- **Live-Karte der Züge:** Position, Tempo und Zahl der meldenden Geräte. Aus allen Geräten eines Zugs bildet die App den Median, Ausreißer (falsch eingetippte Zugnummer) fallen weg.
- **Mitreisende:** wie viele andere im selben Zug Zügig nutzen
- **Meldungen** für alle: Wagen überfüllt, Bordbistro leer, Toilette defekt, Verspätung/Störung, Klimaanlage, Sonstiges, optional mit Wagennummer und kurzem Hinweis. Gleiche Meldungen werden zusammengefasst, sie gelten 90 Minuten. Eigene Meldungen kann man wieder löschen.
- **Tacho** mit Tempo, Strecke und Fahrzeit
- **Stillstandsmelder:** „Zug steht seit 14:03 Uhr“ nach einer Minute Stillstand, mit Abkürzung zur Verspätungsmeldung
- **Zielwecker:** Ziel auf der Karte antippen, Radius wählen (500 m bis 10 km). Ab dem Radius klingelt der Wecker leise und wird lauter, je näher der Zug dem Ziel kommt, bis man ihn ausschaltet; dazu Mitteilung und Vibration. Klingelt auch mit Stummschalter, bei gesperrtem Display nur im Entwicklungs-Build.
- **Reisetagebuch, nur auf dem Gerät:** Strecke auf der Karte, Datum, Dauer, Ø- und Höchsttempo, Stillstände, eigene Meldungen. Stürzt die App ab, bleibt die Fahrt als „unterbrochen“ erhalten.
- **Streckenabdeckung:** alle eigenen Fahrten auf einer Karte
- **Demo-Modus ohne Server:** fünf Züge auf echten Strecken (ICE Berlin–München, Hamburg–Köln, Frankfurt–Stuttgart, Berlin–Hamburg, RE 1), mit Mitreisenden und Meldungen von Anfang an. Alle 20–40 Sekunden kommt eine neue Meldung dazu. Du fährst im ICE 1001 mit, der nach etwa vier Minuten an einem Signal hält.
- **Wie Windschatten:** iPhone, Android und Browser aus einer Codebasis, Standort im Hintergrund im Entwicklungs-Build, installierbare Web-App, Geoapify-Karte mit Kachel-Speicher, anonyme Anmeldung, Impressum und Datenschutz eingebaut

## Schnellstart: Demo

Voraussetzungen: [Node.js 24 LTS](https://nodejs.org), die App **Expo Go** und ein kostenloses Expo-Konto.

```bash
git clone https://github.com/lroennau/zuegig.git
cd zuegig
npm install
npx expo login --browser   # einmalig
npx expo start --go        # QR-Code mit der iPhone-Kamera scannen, „w“ öffnet den Browser
```

Auf dem Startbildschirm **Demo starten**. Für den Live-Betrieb: [docs/SETUP-FIREBASE.md](docs/SETUP-FIREBASE.md). Für Hintergrund-Standort und Zielwecker bei gesperrtem Display: [docs/ENTWICKLUNGS-BUILD.md](docs/ENTWICKLUNGS-BUILD.md).

## Wo welche Daten liegen

| Daten | Ort | Wie lange |
|---|---|---|
| Position (mit Zugnummer) | Firebase Realtime Database | nur die letzte, gelöscht beim Beenden oder Verbindungsabbruch |
| Meldungen | Firebase Realtime Database | 90 min sichtbar, nach 24 h gelöscht, eigene jederzeit löschbar |
| Reisetagebuch | nur auf dem Gerät (AsyncStorage bzw. localStorage) | bis du es löschst |

## Projektstruktur

```
src/
  app/            Bildschirme (Expo Router): Start, Fahrt/Karte, Tagebuch, Abdeckung, Rechtstexte
  components/     TrainMap (Leaflet im Web, react-native-maps in den Apps), Meldungen, Tacho …
  hooks/          useTrip (alles einer Fahrt), useOwnLocation (GPS, Hintergrund)
  lib/            reine Logik: Zugnummern, Zusammenfassung der Züge, Meldungen, Stillstand, Zielwecker, Tagebuch
  sync/           TrainTransport: FirebaseTransport (live) und DemoTransport (Simulation)
  state/diary.tsx Reisetagebuch auf dem Gerät
  location/       Standort im Vorder- und Hintergrund (aus Windschatten)
  alarm/          Mitteilung und Weckton für den Zielwecker (App bzw. Browser)
firebase/database.rules.json   Sicherheitsregeln
```

Mehr: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md), [docs/ROADMAP.md](docs/ROADMAP.md), [docs/VEROEFFENTLICHUNG.md](docs/VEROEFFENTLICHUNG.md).

## Prüfen

```bash
npm run typecheck && npm run lint && npm test
npx expo export --platform web
```
