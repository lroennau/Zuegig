# Roadmap

## Version 1.0 – Neuaufbau ✅

Neu aufgebaut mit der Architektur von Windschatten (Expo, Firebase, kein eigener Server). Alle Funktionen der SwiftUI-App Zugortung sind übernommen: Live-Karte der Züge, Meldungen, Mitreisende, Tacho, Reisetagebuch (nur auf dem Gerät), Stillstandsmelder, Zielwecker, Streckenabdeckung. Dazu ein Demo-Modus mit fünf Zügen und laufend neuen Meldungen.

## Als Nächstes

- [ ] Firebase-Projekt `zuegig` anlegen, Regeln veröffentlichen, `.env.local` füllen ([SETUP-FIREBASE.md](SETUP-FIREBASE.md))
- [ ] Entwicklungs-Build aufs iPhone, eine echte Zugfahrt testen (Hintergrund, Zielwecker bei gesperrtem Display)
- [ ] Geoapify-Schlüssel für Zügig, Web-Version auf Firebase Hosting
- [ ] Store-Texte und Screenshots ([VEROEFFENTLICHUNG.md](VEROEFFENTLICHUNG.md))

## Ideen

- Voreinstellung der Mindestzahl an Mitreisenden erhöhen, sobald es genug Nutzer gibt (`TRIP.minRidersToShow`; einstellbar ist sie schon)
- Cloud Function, die nur zusammengefasste Züge veröffentlicht, statt der einzelnen Positionen (Datenschutz, Missbrauch)
- Meldungen bestätigen („stimmt noch“ / „erledigt“)
- Bahnhofssuche für den Zielwecker (offline aus einer Haltestellenliste, ohne Geocoding-Dienst)
- Tagebuch exportieren (GPX) und Statistik pro Jahr
- Zugnummer vorschlagen, wenn andere Geräte in der Nähe mit gleichem Tempo fahren
