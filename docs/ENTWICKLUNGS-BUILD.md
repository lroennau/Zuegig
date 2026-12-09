# Entwicklungs-Build fürs iPhone

Expo Go kann den Standort nicht im Hintergrund teilen. Dafür braucht Zügig einen **Entwicklungs-Build**: deine eigene App „Zügig“ auf dem Homescreen, mit eingebautem Hintergrundmodus. Im Alltag verhält sie sich wie Expo Go: Sie lädt den Code vom Dev-Server auf dem Mac, Änderungen erscheinen sofort.

Gebaut wird einmalig lokal mit Xcode. Eine kostenlose Apple-ID genügt.

Neu bauen musst du nur, wenn ein Modul mit nativem Code dazukommt (zuletzt `expo-audio` für den Weckton des Zielweckers samt Hintergrundmodus `audio`) oder sich `app.json` ändert.

## Was du brauchst

| | Hinweis |
|---|---|
| Xcode | aus dem App Store; einmal öffnen und die iOS-Komponenten installieren lassen |
| Apple-ID | kostenlos genügt: Xcode → Einstellungen → Accounts → „+“ → Apple ID |
| CocoaPods | `brew install cocoapods` (Homebrew: [brew.sh](https://brew.sh)); Expo CLI bietet die Installation sonst selbst an |
| iPhone mit USB-Kabel | beim ersten Mal per Kabel, danach reicht dasselbe WLAN |

Mit kostenloser Apple-ID läuft die App **7 Tage**, danach installierst du sie mit demselben Befehl neu. Andere iPhones (TestFlight) brauchen das Apple Developer Program für 99 €/Jahr, siehe [ROADMAP.md](ROADMAP.md).

## Einmalig: bauen und aufs iPhone bringen

1. **Xcode als Werkzeug auswählen** (behebt auch die frühere `simctl`-Meldung):
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```
2. **Code holen:** im Projektordner `git pull` und `npm ci`. `npm ci` installiert genau die Versionen aus `package-lock.json`, ohne die Datei zu verändern.
3. **iPhone anschließen**, entsperren und „Diesem Computer vertrauen“ bestätigen.
4. **Bauen und installieren:**
   ```bash
   npx expo run:ios --device
   ```
   iPhone in der Liste auswählen. Beim ersten Mal erzeugt Expo den Ordner `ios/`, installiert die Pods und baut mit Xcode. Das dauert 5–10 Minuten. Der Ordner wird bei Bedarf neu erzeugt und gehört nicht ins Git.
   - **Signing-Fehler** („requires a development team“ oder „No code signing certificates“): `open ios/Zugig.xcworkspace` (Xcode schreibt den Namen ohne „ü“), links auf „Zugig“ klicken, Reiter „Signing & Capabilities“, bei „Team“ deine Apple-ID („Personal Team“) wählen. Xcode schließen und Schritt 4 wiederholen.
5. **Entwicklermodus** einschalten, wenn das iPhone danach fragt: Einstellungen → Datenschutz & Sicherheit → Entwicklermodus → an. Das iPhone startet neu.
6. **Entwickler vertrauen:** Einstellungen → Allgemein → VPN & Geräteverwaltung → deine Apple-ID → „Vertrauen“.
7. Die App startet und verbindet sich mit dem Dev-Server, den der Befehl aus Schritt 4 gestartet hat.

Die Bundle-ID ist `de.lroennau.zuegig` (`app.json` → `ios.bundleIdentifier`). Meldet Xcode, dass sie vergeben ist, trägst du dort eine eigene ein, etwa `de.<name>.zuegig`, und wiederholst Schritt 4.

## Im Alltag

| Was | Befehl |
|---|---|
| Entwickeln mit dem Entwicklungs-Build | `npx expo start` (oder `npm start`), dann in der App „Zügig“ den Server antippen |
| Weiter mit Expo Go (ohne Hintergrund) | `npx expo start --go` (oder `npm run start:go`) |
| Neu bauen | nur nach neuen nativen Paketen oder Änderungen an `app.json`, z. B. an den Berechtigungstexten: `npx expo run:ios --device` |
| `.env.local` geändert (Firebase, Geoapify-Schlüssel) | kein neuer Build nötig: `npx expo start --clear`, dann die App neu laden |

Ist in `.env.local` `EXPO_PUBLIC_TILE_URL` eingetragen, zeigt auch die App die Geoapify-Karte statt Apple Maps.

## Unterwegs testen: Release-Build

Der Entwicklungs-Build lädt seinen Code vom Mac (`npx expo start`) und findet ihn außerhalb des WLANs nicht. Für Tests auf der Straße installierst du eine Release-Version. Sie enthält den ganzen Code und läuft ohne Mac, auch über Mobilfunk:

```bash
git pull
npx expo run:ios --device --configuration Release
```

- Signierung und Team wie oben. Firebase-Werte und Geoapify-Schlüssel kommen beim Bauen aus `.env.local` und stecken danach fest in der App.
- Mit kostenloser Apple-ID läuft sie **7 Tage**, danach mit demselben Befehl neu installieren.
- Sie ersetzt den Entwicklungs-Build. Zurück zum Entwickeln: `npx expo run:ios --device`.
- Codeänderungen landen erst mit einem neuen Release-Build auf dem Handy.
- Alternative ohne Neuinstallation: `npx expo start --tunnel`. Dann muss der Mac die ganze Zeit laufen und online sein, und es ist langsamer.

## Hintergrund testen

1. In der App eine Fahrt starten (Zugnummer eingeben, z. B. `ICE 999`). iOS fragt zweimal: erst „Beim Verwenden der App erlauben“, dann „Zu ‚Immer erlauben‘ ändern“. Beides bestätigen. Oben rechts darf **kein** Hinweis „Nur bei offener App“ stehen.
2. Zum Mitschauen am Mac im Browser `http://localhost:8081` öffnen und bei „Live-Karte und Zugsuche“ auf „Karte öffnen“ tippen. Dort erscheint dein Zug.
3. iPhone sperren oder eine andere App öffnen, dann losgehen oder losfahren. Die **blaue Markierung** in der Statusleiste zeigt, dass Zügig den Standort nutzt. Im Browser fährt dein Zug weiter.
4. Wieder in die App wechseln: Tacho, gefahrene Strecke und Tagebuch-Spur sind auch für die Zeit mit gesperrtem Display weitergelaufen.
5. **Zielwecker:** Ein Ziel wenige hundert Meter voraus setzen, iPhone sperren und darauf zugehen. Am Radius erscheint die Mitteilung „Bald da!“, der Weckton wird zum Ziel hin lauter. „Wecker aus“ in der App stoppt ihn.
6. **„Fahrt beenden“** speichert den Tagebuch-Eintrag und beendet die Standortnutzung, die blaue Markierung verschwindet.

Unbedingt auch eine längere Fahrt testen (eine Stunde und mehr, Display aus): Es gibt Berichte, dass iOS Hintergrund-Updates nach einiger Zeit drosselt.

### Schnelltest im Simulator

Ohne iPhone geht es auch am Mac: `npx expo run:ios` (ohne `--device`) installiert die App im Simulator. Danach `npx expo start`, die App im Simulator öffnen, eine Fahrt starten und „Immer erlauben“ wählen. Im Simulator-Menü **Features → Location → Freeway Drive** einstellen, mit ⇧⌘H zum Homescreen wechseln und im Browser (`http://localhost:8081`, zweites Profil) prüfen, ob dein Zug weiterfährt.

### Hinweis „Nur bei offener App“

Erscheint in der Fahrt oben rechts dieser Hinweis, teilt die App den Standort nur, solange sie im Vordergrund ist. Antippen zeigt den Grund:

| Grund | Lösung |
|---|---|
| Expo Go | Entwicklungs-Build nutzen (diese Anleitung) |
| Standortzugriff nicht „Immer“ | „Einstellungen öffnen“ → Standort → „Immer“. Kommst du zurück in die App, schaltet sie automatisch um. |
| Gerät unterstützt es nicht | App während der Fahrt geöffnet lassen |

## Was die App im Hintergrund tut

- Sie nutzt den Standort nur **während einer Fahrt**: Zugposition teilen, Tagebuch aufzeichnen, Stillstand erkennen, Zielwecker prüfen. Nach „Fahrt beenden“ endet das. Wischst du die App weg, stoppt iOS das Tracking; ein übrig gebliebenes Tracking beendet die App beim nächsten Start. Die bis dahin aufgezeichnete Fahrt bleibt im Tagebuch erhalten.
- Der Zielwecker klingelt auch bei gesperrtem Display (Hintergrundmodus `audio`), selbst wenn der Stummschalter an ist.
- Währenddessen zeigt iOS die blaue Markierung, Android eine Benachrichtigung.
- Der **Akku** wird stärker beansprucht, weil das GPS dauerhaft läuft. Für lange Zugfahrten lohnt sich eine Powerbank oder die Steckdose am Platz.

## Fehlerbehebung

| Problem | Lösung |
|---|---|
| `git pull`: „Your local changes to … package-lock.json would be overwritten“ | `git restore package-lock.json`, dann `git pull` und `npm ci` |
| `CocoaPods is not installed` | `brew install cocoapods`, dann Schritt 4 |
| `xcodebuild requires Xcode` oder `simctl … code: 72` | Schritt 1 |
| Build landet im Simulator (Pfad mit `Debug-iphonesimulator`, Gerät wie „iPhone 17e“) | `npx expo run:ios --device` und in der Liste dein iPhone wählen. Fehlt es dort: Kabel prüfen, iPhone entsperren, „Vertrauen“ bestätigen; in Xcode unter Fenster → Geräte und Simulatoren muss es erscheinen |
| `osascript … "System Events" … exited with non-zero code: 1` | Betrifft nur den Simulator: Terminal darf „System Events“ nicht steuern, der Befehl bricht samt Dev-Server ab. Einmal `osascript -e 'tell application "System Events" to count processes'` ausführen und erlauben (oder Systemeinstellungen → Datenschutz & Sicherheit → Automation → Terminal → System Events), dann `npx expo start` |
| Signing- oder Zertifikatsfehler | siehe Schritt 4 |
| „Personal development teams … do not support the Push Notifications capability“ | Kommt von einem `ios/`-Ordner, der vor dem 9.12.2026 erzeugt wurde (Zügig nutzt nur lokale Mitteilungen, kein Push). `git pull`, dann `npx expo prebuild --clean --platform ios` und Schritt 4 |
| „Nicht vertrauenswürdiger Entwickler“ beim Öffnen | Schritt 6 |
| „Failed to register bundle identifier“ | Bundle-ID ist vergeben, eine eigene eintragen (siehe oben) |
| App findet den Dev-Server nicht | Mac und iPhone im selben WLAN, `npx expo start` läuft; in der App den Server antippen oder den QR-Code mit der Kamera scannen. Unterwegs: [Release-Build](#unterwegs-testen-release-build) |
| Karte bleibt grau oder zeigt Apple Maps statt Geoapify | `EXPO_PUBLIC_TILE_URL` in `.env.local` prüfen, dann `npx expo start --clear` (beim Release-Build: neu bauen) |
| App startet nach einer Woche nicht mehr | Profil abgelaufen (kostenlose Apple-ID): `npx expo run:ios --device` |
| Punkt bleibt bei gesperrtem Display stehen | Hinweis „Nur bei offener App“ prüfen; Einstellungen → Zügig → Standort → „Immer“ und „Genauer Standort“ an |

## Alternative: Cloud-Build mit EAS

`npx eas-cli@latest build --profile development --platform ios` baut ohne Xcode in der Cloud. Für Builds auf echten iPhones braucht EAS allerdings die kostenpflichtige Apple-Developer-Mitgliedschaft. Der lokale Weg oben reicht für die Entwicklung.

## Android (später)

`npx expo run:android --device` mit installiertem Android Studio. Vorher den Google-Maps-Schlüssel einbinden ([VEROEFFENTLICHUNG.md, D2](VEROEFFENTLICHUNG.md#d2-google-maps-schlüssel-für-android)), sonst bleibt die Karte leer, auch mit Geoapify-Kacheln. Die App fragt nach „Immer zulassen“ (Android öffnet dafür die Einstellungen) und zeigt während der Fahrt eine Benachrichtigung.
