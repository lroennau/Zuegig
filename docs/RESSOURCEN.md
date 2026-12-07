# Ressourcen und Kosten

Stand: Dezember 2026. Preise und Bedingungen der Anbieter können sich ändern; die Quellen stehen unten.

## Überblick

| Bereich | Was | Kosten | Ab wann |
|---|---|---|---|
| Entwicklung | Mac mit Xcode, VS Code, Node.js 24 LTS, Git | 0 € | sofort |
| Test | App „Expo Go“ auf dem iPhone; für Tests mit Mitreisenden ein zweites Gerät oder ein Browser | 0 € | sofort |
| Entwicklungs-Build | eigene App aus Xcode aufs iPhone (für den Hintergrund), kostenlose Apple-ID, CocoaPods | 0 € | ab Version 0.3 |
| Code | GitHub-Repository (privat) inkl. GitHub Actions | 0 € | sofort |
| Backend | Firebase-Projekt im Spark-Tarif (Realtime Database + anonyme Anmeldung) | 0 € | Live-Betrieb |
| Karten | Geoapify (OpenStreetMap-Karte) in Browser und Apps, Gratis-Tarif 3.000 Credits/Tag ≈ 12.000 Kacheln, ohne Kreditkarte; Kacheln werden 30 Tage auf dem Gerät gespeichert | 0 € | seit 1.1 (Web), 1.3 (Apps) |
| Expo-Konto | Pflicht für Expo Go (Anmeldung im Terminal und in der App mit demselben Konto); später auch für Cloud-Builds (EAS) | 0 € im Free-Tarif | sofort |
| iOS-Verteilung | Apple Developer Program (TestFlight, App Store) | 99 €/Jahr | sobald andere die native iOS-App bekommen sollen |
| Android | Google-Play-Entwicklerkonto; Google-Maps-API-Key | 25 $ einmalig | Android-Phase |
| Web-Hosting | Firebase Hosting, https://zuegig-xxxxx.web.app | 0 € im Spark-Tarif | in Betrieb |
| Test unterwegs | Release-Build aufs eigene iPhone (kostenlose Apple-ID, 7 Tage) | 0 € | sofort |

## Was in welcher Phase nötig ist

**Phase 1 – MVP (jetzt):** Mac, iPhone, Node.js, Expo Go mit Expo-Konto, GitHub, Firebase. Kosten: 0 €.

- Auf dem eigenen iPhone testest du ohne Mitgliedschaft im Developer Program: sofort mit Expo Go, später mit einem Build aus Xcode und deiner Apple-ID.
- Andere können die Browser-Version nutzen (Link öffnen, kein Install). Den Standort gibt es dort allerdings nur, solange das Display an ist.

**Phase 2 – Echtbetrieb iOS:** eigener Entwicklungs-Build und Hintergrund-Tracking (beides seit Version 0.3), danach TestFlight für Testerinnen und Tester. Das Apple Developer Program (99 €/Jahr) wird nötig, sobald andere iPhones die native App bekommen sollen.

- Hintergrund-Tracking (Handy in der Tasche) funktioniert nicht in Expo Go, sondern nur mit dem Entwicklungs-Build: [ENTWICKLUNGS-BUILD.md](ENTWICKLUNGS-BUILD.md).
- Mit kostenloser Apple-ID läuft der Build 7 Tage und nur auf deinen eigenen Geräten. Cloud-Builds mit EAS für echte iPhones setzen die kostenpflichtige Mitgliedschaft voraus.

**Phase 3 – Android und Web:** Google-Play-Konto (25 $ einmalig) und ein Google-Maps-API-Key für Android; den braucht `react-native-maps` auch, wenn die Geoapify-Kacheln Googles Karte verdecken. Web-Hosting und Kartenanbieter sind schon eingerichtet.

## Firebase Spark-Tarif: reicht das?

- **Gleichzeitige Verbindungen:** maximal 100 (ein Gerät oder Browser-Tab = eine Verbindung). Das reicht für die Testphase; danach Blaze-Tarif oder mehrere Datenbanken.
- **Datenmenge:** Eine Position ist etwa 100 Byte groß und wird alle 2 Sekunden gesendet. Eine dreistündige Ausfahrt mit 6 Personen erzeugt grob 10–20 MB Download insgesamt, das Freikontingent liegt bei rund 10 GB im Monat.
- **Kein Kostenrisiko:** Im Spark-Tarif wird bei Überschreitung abgeschaltet, nicht abgerechnet.
- **Bewusst nicht genutzt:** Firebase Storage. Es verlangt inzwischen den kostenpflichtigen Blaze-Tarif. Profilbilder liegen deshalb als kleine Vorschaubilder (128 px, ca. 5–10 KB) direkt in der Datenbank.

## Warum Firebase und nicht Supabase?

Beide hätten funktioniert. Den Ausschlag gaben zwei Punkte: Kostenlose Supabase-Projekte werden nach einer Woche mit wenig Datenbank-Aktivität pausiert, was bei wöchentlichen Ausfahrten lästig wäre. Und Firebase bringt mit `onDisconnect` eine serverseitige Aufräumfunktion mit, die Positionen sofort löscht, wenn ein Gerät die Verbindung verliert. Der Backend-Zugriff steckt hinter einer Schnittstelle (`src/sync/types.ts`). Ein Wechsel wäre also eine zusätzliche Klasse, kein Umbau.

## Quellen

- Expo: Hintergrund-Standort braucht eine Development-Build – https://docs.expo.dev/versions/v58.0.0/sdk/location/
- Apple: Testen auf eigenen Geräten ohne Mitgliedschaft – https://developer.apple.com/de/help/account/membership/programs-overview/
- Apple Developer Program, 99 € pro Jahr – https://www.ifun.de/apple-entwicklerprogramm-fuer-gemeinnuetzige-organisationen-kostenlos-149331/
- Firebase Storage benötigt den Blaze-Tarif – https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- Firebase Realtime Database, Limit von 100 Verbindungen im Spark-Tarif – https://firebase.google.com/docs/database/usage/limits
- Supabase, Pausieren kostenloser Projekte – https://supabase.com/docs/guides/platform/free-project-pausing
- Geoapify, Preise und Gratis-Tarif – https://www.geoapify.com/pricing
