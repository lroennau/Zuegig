# Veröffentlichung: Browser, iPhone und Android

> **Hinweis:** Diese Anleitung stammt aus Windschatten und gilt für Zügig genauso (Expo, EAS, Firebase Hosting, Stores). Die Beispieltexte für die Stores, die Hinweise für die App-Prüfung und die Google-Play-Erklärung (D4) beschreiben noch eine Radgruppen-App und müssen vor dem ersten Release auf Zügig angepasst werden: Zugnummer statt Gruppe, Meldungen, Reisetagebuch nur auf dem Gerät, Zielwecker mit Mitteilungen.

Diese Anleitung führt Schritt für Schritt von der jetzigen Entwicklungsversion zu einer App, die deine Radgruppe ohne Xcode und ohne Dev-Server nutzen kann: im Browser, im App Store und bei Google Play.

Stand: Dezember 2026. Die Stores ändern ihre Regeln regelmäßig, die offiziellen Seiten stehen unter [Quellen](#quellen). Zu den Rechtstexten: Das hier ist eine technische Anleitung, keine Rechtsberatung.

## Überblick

| | Browser | iPhone (App Store) | Android (Google Play) |
|---|---|---|---|
| Konto | Firebase (hast du) | Apple Developer Program | Google-Play-Entwicklerkonto |
| Kosten | 0 € | 99 € pro Jahr | 25 $ einmalig |
| Prüfung | keine | Apple prüft jede Version, meist 1–2 Tage | Google prüft; neue private Konten brauchen vorher **14 Tage geschlossenen Test mit 12 Testern** |
| Bis live | ein Abend | etwa 1 Woche (Registrierung, TestFlight, Prüfung) | etwa 3–4 Wochen |
| Standort im Hintergrund | nein, nur bei geöffneter Seite | ja | ja |

**Empfohlene Reihenfolge**

1. **Vorbereitung** (Teil A): Rechtstexte, Code-Anpassungen, Store-Texte, EAS. Die Konten bei Apple und Google gleich zu Beginn beantragen, weil die Prüfung ein paar Tage dauert.
2. **Browser** (Teil B): schnell und kostenlos. Ab dann hat jeder in der Gruppe einen Link, und die Rechtstexte bekommen ihre öffentliche Adresse, die beide Stores verlangen.
3. **iPhone** (Teil C): zuerst über **TestFlight** an die Gruppe, danach in den App Store.
4. **Android** (Teil D): parallel zu iOS anfangen, weil der Pflicht-Test 14 Tage dauert.

Gebaut wird für beide Stores mit **EAS** (Expo Application Services) in der Cloud. Du brauchst dafür kein Xcode mehr und auch kein Android Studio, nur das Expo-Konto, das du schon hast.

---

## Teil A: Vorbereitung

### A1. Konten beantragen (dauert ein paar Tage)

**Apple Developer Program**
1. Voraussetzung: Apple-Account mit Zwei-Faktor-Authentifizierung, im Account dein echter Vor- und Nachname.
2. Registrieren über die **Apple Developer App** auf iPhone oder Mac oder auf [developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/), als **Einzelperson**. Im App Store steht dann dein Name als Anbieter.
3. Adresse (kein Postfach) und Telefonnummer angeben, Vertrag annehmen, 99 € pro Jahr zahlen.

**Google Play**
1. Auf [play.google.com/console](https://play.google.com/console) mit deinem Google-Konto ein **privates** Entwicklerkonto anlegen, 25 $ einmalig zahlen.
2. **Identität bestätigen** (Ausweisfoto, Adresse); das kann einige Werktage dauern.
3. Private Konten müssen außerdem den Zugriff auf ein **Android-Gerät** über die App „Play Console“ bestätigen. Du brauchst also ein Android-Handy, das brauchst du ohnehin zum Testen (Teil D).

### A2. Rechtstexte: Datenschutzerklärung und Impressum

Beide Stores verlangen die **Adresse einer Datenschutzerklärung**, Apple zusätzlich eine **Support-Adresse**. Für Apps im Store raten deutsche Fachanwälte auch zu einem **Impressum**, weil Gerichte die Veröffentlichung im Store meist als öffentliches Angebot werten.

**Was in die Datenschutzerklärung gehört** (als Grundlage für einen Generator):

| Thema | Zügig |
|---|---|
| Verantwortlicher | dein Name, deine Adresse, E-Mail |
| Verarbeitete Daten | genauer Standort mit Tempo und Richtung, frei gewählter Anzeigename, optionales Profilbild (128 px), Gruppen-Code, eine zufällige anonyme Nutzerkennung |
| Zweck | Anzeige der Position für die Mitglieder der eigenen Gruppe während einer gemeinsamen Fahrt, auch im Hintergrund |
| Empfänger | nur die Mitglieder derselben Gruppe; Speicherung bei Google Firebase (Realtime Database in Belgien, `europe-west1`; anonyme Anmeldung) |
| Speicherdauer | Position nur, solange das Gerät verbunden ist (danach automatisch gelöscht); Profil in der Gruppe bis zum Verlassen; Profil auf dem Gerät bis zum Löschen der App |
| Karten | Kartenbilder überall von Geoapify (B1), dazu Apple Maps bzw. Google Maps als Kartenansicht der Apps. Dabei wird die IP-Adresse an den jeweiligen Anbieter übertragen. |
| Rechtsgrundlage, Rechte | Auskunft, Löschung, Widerspruch, Beschwerde bei der Aufsichtsbehörde |
| Kein Tracking | keine Werbung, keine Analyse-Tools |

Zum Erstellen eignen sich Generatoren wie der [Datenschutz-Generator](https://datenschutz-generator.de/) von Dr. Schwenke oder [eRecht24](https://www.e-recht24.de/). Achte darauf, eine Variante **für Apps** zu wählen.

Die Auftragsverarbeitung mit Google regeln die „Firebase Data Processing and Security Terms“, die Teil der Firebase-Bedingungen sind. Google wird in der Datenschutzerklärung als Auftragsverarbeiter genannt.

**Die Seiten sind schon eingebaut** (seit Version 1.0.0): `/datenschutz` und `/impressum`, in der Web-Version also `https://zuegig-xxxxx.web.app/datenschutz` und `…/impressum`. In der App sind sie unten auf der Startseite und auf der Profilseite verlinkt. Was du noch tun musst:

1. **Deine Angaben eintragen** in `src/legal/operator.ts`: Name, Straße, PLZ und Ort, E-Mail, optional Telefon. Solange etwas fehlt, zeigen beide Seiten einen gelben Hinweis.
2. **Den Text prüfen:** `src/legal/content.ts` enthält einen auf Zügig zugeschnittenen Entwurf mit allen Punkten aus der Tabelle oben. Gleiche ihn mit einem Generator ab oder lass ihn prüfen und passe ihn dort an.
3. **Kartenanbieter der Web-Version:** Geoapify steht in `src/legal/operator.ts` unter `webMapProvider`. Bei einem Wechsel dort anpassen (B1).

### A3. Anpassungen im Code

| Was | Warum | Stand |
|---|---|---|
| Seiten **Datenschutz** und **Impressum** in App und Web, verlinkt auf Start- und Profilseite, mit Versionsnummer | Pflicht in beiden Stores | ✅ 1.0.0, Angaben eingetragen |
| **Hinweistext vor der Hintergrund-Abfrage** auf Android nach Googles Vorgabe (welche Daten, wofür, „auch wenn die App geschlossen ist oder nicht verwendet wird“, Knöpfe „Zustimmen“/„Ablehnen“) | Google lehnt Hintergrund-Standort ohne diesen Hinweis ab | ✅ 1.0.0, Text in `src/location/disclosure.ts` |
| Ungenutzten Hintergrundmodus `fetch` entfernen, den `expo-task-manager` automatisch einträgt | Apple prüft, ob jeder Hintergrundmodus gebraucht wird | ✅ 1.0.0, `plugins/withoutBackgroundFetch.js` |
| `ios.config.usesNonExemptEncryption: false` in `app.json` | Die App nutzt nur Standard-HTTPS; erspart die Exportfrage bei jedem Upload | ✅ 1.0.0 |
| `eas.json` mit Profilen für Entwicklung, Test und Store | Grundlage für die Cloud-Builds | ✅ 1.0.0 |
| Version auf **1.0.0** setzen | erster Store-Release | ✅ (aktuelle Version: `app.json`) |
| Google-Maps-Schlüssel für Android einbinden (siehe D2) | Android-Karten laufen über Google Maps | offen, braucht deinen Schlüssel |
| Optional: Knopf „Meine Daten löschen“ (Profil und Gruppeneintrag) | macht die Datenschutzangaben in den Stores einfacher | offen |

### A4. Texte und Bilder für die Stores

| Was | App Store | Google Play |
|---|---|---|
| Name | max. 30 Zeichen, **muss im App Store einmalig sein**; ist „Zügig“ vergeben, z. B. „Zügig – Radgruppe“ | max. 30 Zeichen |
| Kurztext | Untertitel, 30 Zeichen | Kurzbeschreibung, 80 Zeichen |
| Beschreibung | bis 4.000 Zeichen | bis 4.000 Zeichen |
| Symbol | kommt aus dem Build (1024 × 1024, ohne Transparenz) | 512 × 512 PNG |
| Screenshots | siehe C6 | mindestens 2 Handy-Screenshots |
| Weitere Grafik | – | Feature-Grafik 1024 × 500 |
| Schlüsselwörter | 100 Zeichen, z. B. „Rad,Fahrrad,Gruppe,Rennrad,Live,Karte,Abstand,Tempo“ | – |
| Kategorie | z. B. Sport oder Navigation | z. B. Sport oder Karten & Navigation |
| Adressen | Datenschutz-URL, Support-URL | Datenschutz-URL, Kontakt-E-Mail |

**Vorschlag für die Beschreibung** (zum Anpassen):

> Zügig zeigt deiner Radgruppe auf einer Karte, wo alle gerade fahren – mit Profilbild, Tempo und dem Abstand entlang der Strecke. Gruppe starten, Code teilen, losfahren. Ohne Registrierung.
>
> • Live-Karte mit allen Mitfahrern • Eigenes Tempo und das der anderen • Abstand in Metern entlang der Strecke oder einer geladenen GPX-Route • Reihenfolge, Lücken und Länge der Gruppe • Läuft auch bei gesperrtem Display weiter
>
> Dein Standort wird nur während einer Fahrt und nur an deine Gruppe übertragen. Die Nutzung des GPS im Hintergrund kann die Akkulaufzeit verkürzen.

### A5. EAS einrichten (einmalig, im Projektordner)

```bash
npm install -g eas-cli
eas login                      # dein Expo-Konto
eas init                       # verknüpft das Projekt mit Expo, schreibt die Projekt-ID in app.json
```

Die `eas.json` liegt schon im Projekt, mit drei Profilen: `development` (Entwicklungs-Build), `preview` (Testversion zum Verteilen) und `production` (Store). Die Build-Nummern zählt EAS selbst hoch.

`eas init` ändert `app.json`. Diese Änderung committen und pushen, damit wir nicht aneinander vorbei arbeiten.

**Firebase-Zugangsdaten und Kartenkacheln für die Cloud-Builds:** `.env.local` liegt nur auf deinem Mac und wird nicht hochgeladen. Ohne die folgenden Variablen startet die Store-App mit dem gelben Hinweis „Firebase nicht konfiguriert“, und ohne die beiden `TILE`-Variablen zeigt sie Apple bzw. Google Maps statt der Geoapify-Karte. Die Werte sind dieselben wie in deiner `.env.local`:

```bash
eas env:create --name EXPO_PUBLIC_FIREBASE_API_KEY      --value "…" --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN  --value "zuegig-xxxxx.firebaseapp.com" --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_FIREBASE_DATABASE_URL --value "…" --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_FIREBASE_PROJECT_ID   --value "zuegig-xxxxx" --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_FIREBASE_APP_ID       --value "…" --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_TILE_URL              --value "…" --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_TILE_ATTRIBUTION      --value "…" --environment production --visibility plaintext
eas env:list --environment production                    # prüfen
```

Das Profil `production` der `eas.json` holt sich diese Werte über `"environment": "production"`. Für Testversionen mit dem Profil `preview` legst du dieselben Variablen zusätzlich mit `--environment preview` an.

**Kosten:** Der kostenlose EAS-Tarif enthält eine begrenzte Zahl Builds pro Monat mit Wartezeit (niedrige Priorität). Für den Start reicht das. Wer schneller oder öfter bauen will, nimmt den Starter-Tarif.

---

## Teil B: Browser (Web-Version)

Die Web-Version liegt bei **Firebase Hosting**, die Konfiguration steht schon in `firebase.json`. Ergebnis: `https://zuegig-xxxxx.web.app`, mit HTTPS, das der Browser für den Standort braucht.

### B1. Kartenanbieter: Geoapify (eingerichtet)

Die Web-Karte lädt ihre Kacheln im Betrieb von **Geoapify** (OpenStreetMap-Karte im Stil `osm-carto`). Ohne Eintrag nimmt sie `tile.openstreetmap.org`; deren Nutzungsrichtlinie erlaubt das für die Entwicklung, schließt aber eine öffentlich verteilte App mit intensiver Nutzung aus.

- **Gratis-Tarif:** 3.000 Credits pro Tag, eine Kachel kostet etwa einen Viertel-Credit (rund 12.000 Kacheln am Tag). Geoapify erlaubt den Gratis-Tarif auch für den echten Betrieb. Bedingung ist der Link „Powered by Geoapify“ an der Karte, er steht in der Namensnennung unten. Browser und Apps speichern gesehene Kacheln 30 Tage und laden sie nicht erneut.
- **Auch in den Apps** (seit 1.3.0): Ist `EXPO_PUBLIC_TILE_URL` gesetzt, legen iPhone- und Android-App die Geoapify-Kacheln über Apple bzw. Google Maps und blenden deren Karte aus. Für Store-Builds gehören die beiden Variablen deshalb auch zu den EAS-Variablen (A5). Achtung Credits: Dann zählen alle Mitfahrer mit, nicht nur die im Browser; die Apps speichern Kacheln 30 Tage auf dem Gerät.
- **Betreiber** laut Impressum: KEPTAGO LTD, Paphos, Zypern; Server in Rechenzentren in der EU. Der EU-Zugang `api-eu.geoapify.com` läuft über BunnyCDN statt über das weltweite Cloudflare-Netz. So steht es auch in der Datenschutzerklärung (`webMapProvider` in `src/legal/operator.ts`).

1. In Geoapify MyProjects ein Konto und ein Projekt anlegen (ohne Kreditkarte) und den API-Schlüssel kopieren.
2. In `.env.local` eintragen:
   ```
   EXPO_PUBLIC_TILE_URL=https://api-eu.geoapify.com/v1/tile/osm-carto/{z}/{x}/{y}.png?apiKey=DEIN_SCHLÜSSEL
   EXPO_PUBLIC_TILE_ATTRIBUTION=Powered by <a href="https://www.geoapify.com/">Geoapify</a> | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende
   ```
3. Mit `npm run deploy:web` veröffentlichen (B3) und die Karte prüfen. Bleibt sie leer, statt `api-eu.geoapify.com` die Standardadresse `maps.geoapify.com` nehmen und `webMapProvider` anpassen (die läuft über Cloudflare).

Der Schlüssel steht später im Code der Webseite. Das ist bei Kartendiensten normal: Ohne hinterlegte Kreditkarte entstehen keine Kosten, schlimmstenfalls ist das Tageskontingent früher verbraucht. Den Verbrauch zeigt das Geoapify-Dashboard. Für einen anderen Anbieter genügt es, die beiden Zeilen in `.env.local` und `webMapProvider` zu ändern.

### B2. Bei Firebase anmelden (einmalig)

```bash
npx firebase-tools login       # öffnet den Browser: mit dem Google-Konto des Firebase-Projekts anmelden
```

Die Firebase CLI muss dafür nicht installiert sein: `npx` lädt sie beim ersten Aufruf (dauert etwa eine Minute) und merkt sie sich. Die Projekt-ID `zuegig-xxxxx` steht schon in `.firebaserc`.

### B3. Bauen und hochladen

```bash
npm run deploy:web
```

Das baut die Web-Version nach `dist/` (`npx expo export --platform web --clear`, mit den Werten aus `.env.local` und `app.json`) und lädt sie hoch (`npx firebase-tools deploy --only hosting`). Am Ende zeigt die Konsole die Adresse. Für jedes Update genügt dieser eine Befehl. `--clear` sorgt dafür, dass Metro keine zwischengespeicherten Werte (z. B. eine alte Versionsnummer) übernimmt.

Fragt die CLI beim ersten Mal nach einer Site-ID, `zuegig-xxxxx` eingeben. Firebase legt die Standard-Seite für neue Projekte seit Oktober 2026 nicht mehr automatisch an; mit aktivierter Authentication gibt es sie normalerweise schon.

Tipp: `npm run deploy:rules` veröffentlicht die Sicherheitsregeln aus `firebase/database.rules.json` direkt, ohne Kopieren in die Konsole.

### B4. Testen und teilen

- Auf dem Handy und am Rechner öffnen, Profil anlegen, Gruppe starten, mit einem zweiten Gerät beitreten.
- Einladungslinks haben die Form `https://zuegig-xxxxx.web.app/?g=CODE`.
- **Als App installieren** (seit 1.1.0): In Chrome auf Android zeigt die Startseite die Karte „Als App nutzen“ mit „Installieren“ (sonst Chrome-Menü → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“). Auf dem iPhone in Safari „Teilen“ (ab iOS 26 unter „…“) → „Zum Home-Bildschirm“ und „Als Web-App öffnen“ eingeschaltet lassen. Danach startet Zügig mit eigenem Symbol und ohne Browserleiste. Am Rechner bieten Chrome und Edge das Installieren ebenfalls an. Kommt in der App vom Home-Bildschirm unter iOS kein Standort, empfiehlt Zügig nach 15 Sekunden, die Seite in Safari zu öffnen; iOS fragt dort zuverlässiger nach.
- Grenze: Im Browser wird der Standort nur geteilt, solange die Seite offen und das Display an ist, auch als installierte Web-App. Die App hält das Display während der Fahrt an, weist beim Start darauf hin und meldet, wenn die Seite zwischendurch im Hintergrund war.

### B5. Optional

- **Eigene Domain:** Firebase Hosting → „Benutzerdefinierte Domain hinzufügen“, dann die angezeigten DNS-Einträge beim Domain-Anbieter setzen. Die Domain beim Kachel-Anbieter freigeben.
- **Automatisch veröffentlichen:** Ein GitHub-Workflow kann bei jedem Push auf `main` bauen und hochladen. Den richte ich dir bei Bedarf ein.
- **App-Symbol geändert?** Die Web-Symbole in `public/` erzeugt `python3 scripts/make-web-icons.py` aus `assets/icon.png` (braucht Pillow: `pip install pillow`).
- **Kostenrahmen:** Der Spark-Tarif von Firebase Hosting hat ein tägliches Datenkontingent. Für eine Radgruppe reicht das locker, eine größere Nutzerzahl prüfst du in der Konsole unter „Nutzung“.

---

## Teil C: iPhone (TestFlight und App Store)

### C1. Voraussetzungen

- Apple Developer Program aktiv (A1)
- A3 und A5 erledigt, insbesondere die EAS-Variablen
- Datenschutz- und Support-Adresse online (Teil B)

### C2. App in App Store Connect anlegen

1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps** → „+“ → **Neue App**.
2. Plattform **iOS**, Name (siehe A4), Primärsprache **Deutsch**.
3. Bundle-ID **`de.lroennau.zuegig`**. Steht sie noch nicht in der Liste, legt EAS sie beim ersten Build an; danach erneut auswählen.
4. SKU, eine interne Kennung, z. B. `zuegig-ios`.

### C3. Store-Build in der Cloud bauen

```bash
eas build --platform ios --profile production
```

- EAS fragt nach deinem Apple-Account und legt Zertifikat und Profil für den Vertrieb selbst an. Die Fragen einfach mit Ja beantworten.
- Der Build läuft auf Expo-Servern, im kostenlosen Tarif mit Wartezeit. Den Fortschritt siehst du im Terminal und auf expo.dev.

### C4. Zu Apple hochladen

```bash
eas submit --platform ios --latest
```

EAS lädt den letzten Build zu App Store Connect hoch. Danach verarbeitet Apple ihn noch etwa 10–30 Minuten, bis er unter **TestFlight** erscheint.

### C5. TestFlight für die Gruppe

| | Interne Tester | Externe Tester |
|---|---|---|
| Wer | Mitglieder deines App-Store-Connect-Teams | alle, per E-Mail oder öffentlichem Link |
| Anzahl | bis 100 | bis 10.000 |
| Prüfung | keine, sofort | Beta-Prüfung durch Apple beim ersten Build jeder Version |

Für die Radgruppe ist der **öffentliche Link** am bequemsten:
1. TestFlight → **Testinformationen** ausfüllen: Beta-Beschreibung, Feedback-E-Mail, Hinweise für die Prüfung (Text wie in C7).
2. Externe Gruppe anlegen („Radgruppe“), Build hinzufügen, „Öffentlichen Link aktivieren“.
3. Link verschicken. Die Mitfahrer installieren die App „TestFlight“ und darüber Zügig.

Ein TestFlight-Build läuft 90 Tage. Danach oder für Updates einfach neu bauen und hochladen (C3, C4).

### C6. App-Store-Eintrag ausfüllen

In App Store Connect bei der App:

1. **Screenshots:** App Store Connect verlangt derzeit Bilder für „iPhone mit Dynamic Island (mittelgroßes Display)“, also 1206 × 2622 oder 1179 × 2556 Pixel. Am einfachsten im Simulator „iPhone 17“: Demo starten, mit ⌘S speichern. Was noch fehlt, zeigt App Store Connect an. Sinnvolle Motive: Karte mit Gruppe, Gruppenliste mit Abständen, geladene Route, Profil.
2. **Texte:** Untertitel, Beschreibung, Schlüsselwörter, Support-URL, Datenschutz-URL (A4).
3. **Kategorie** und **Altersfreigabe-Fragebogen** ausfüllen.
4. **App-Datenschutz:** angeben, welche Daten die App erhebt und wofür. Für Zügig: genauer Standort, Name, Foto (Profilbild) und eine Nutzerkennung, jeweils für **App-Funktionalität**; **kein Tracking**. Die Angaben müssen zu deiner Datenschutzerklärung passen.
5. **Preis:** kostenlos; Verfügbarkeit: alle Länder oder nur Deutschland.
6. **Händlerstatus nach dem EU-Digital-Services-Act:** Business → Vereinbarungen → Compliance. Wer Händler ist, dessen Adresse und Telefonnummer zeigt Apple im EU-App-Store an. Für eine kostenlose App ohne Einnahmen wählen viele „kein Händler“; im Zweifel rechtlich prüfen lassen.
7. Unter **Version** den Build aus TestFlight auswählen.

### C7. Hinweise für die App-Prüfung

Apple prüft genau, ob der Standort im Hintergrund zur Kernfunktion gehört. Ins Feld „Notizen“ der App-Prüfung:

> Zügig ist eine Live-Karte für Radgruppen. Während einer gemeinsamen Fahrt sehen sich die Mitglieder einer Gruppe gegenseitig auf der Karte, samt Tempo und Abstand. Damit das auch mit dem Handy in der Trikottasche funktioniert, teilt die App den Standort während der Fahrt im Hintergrund. Das Teilen endet, sobald der Nutzer die Gruppe verlässt. Es gibt keine Anmeldung.
>
> Zum Testen ohne zweites Gerät: auf der Startseite „Demo starten“ tippen. Fünf simulierte Mitfahrer fahren dann eine Runde. Für den Live-Modus „Gruppe starten“ und den Code auf einem zweiten Gerät oder unter https://zuegig-xxxxx.web.app eingeben.

Apple weist im Store-Eintrag selbst darauf hin, dass Hintergrund-Standort den Akku belastet. Ein kurzer Satz in der Beschreibung schadet trotzdem nicht (siehe Vorschlag in A4).

### C8. Einreichen und freigeben

1. **Zur Prüfung einreichen.** Die Prüfung dauert meist ein bis zwei Tage.
2. Wähle, ob die App nach der Freigabe automatisch oder per Klick erscheint.
3. **Bei Ablehnung** nennt Apple die Richtlinie. Häufig bei solchen Apps: 2.5.4 (Hintergrund-Standort nicht nachvollziehbar, dann die Notizen schärfen) oder 5.1.1 (Datenschutzangaben unvollständig). Antworten kannst du direkt in App Store Connect; schick mir die Meldung, dann formulieren wir die Antwort oder passen die App an.

### C9. Updates

Version in `app.json` erhöhen (z. B. 1.0.1), dann `eas build --platform ios --profile production` und `eas submit --platform ios --latest`. Die Build-Nummer zählt EAS selbst hoch. Neue Version in App Store Connect anlegen, Build wählen, einreichen.

---

## Teil D: Android (Google Play)

### D1. Zuerst auf Android testen

Die App lief bisher nur auf dem iPhone und im Browser. Vor dem Store-Release einmal auf einem echten Android-Gerät testen:

1. Google-Maps-Schlüssel anlegen und einbinden (D2), sonst bleibt die Karte leer.
2. Entwicklungs-Build bauen, ohne Android Studio über die Cloud:
   ```bash
   eas build --platform android --profile development
   ```
   Die fertige APK über den Link oder QR-Code aufs Android-Handy laden und installieren. Dann `npx expo start` und die App mit dem Dev-Server verbinden.
3. Prüfen: Karte, Gruppe starten, Hinweis vor der Hintergrund-Abfrage, „Immer zulassen“, Benachrichtigung während der Fahrt, Display aus und weiterfahren.

### D2. Google-Maps-Schlüssel für Android

Auf Android läuft die Karte von `react-native-maps` über Google Maps. Dafür braucht die App einen API-Schlüssel, auch seit 1.3.0, wenn die Geoapify-Kacheln Googles eigene Karte ausblenden: Das Google Maps SDK bleibt der Kartenrahmen.

1. [console.cloud.google.com](https://console.cloud.google.com) öffnen und das Projekt **zuegig-xxxxx** wählen (das Google-Cloud-Projekt hinter Firebase).
2. **Abrechnung** aktivieren. Google verlangt ein Rechnungskonto, auch wenn die Karten in der App kostenlos sind: Kartenaufrufe über das Maps SDK in mobilen Apps kosten laut Preisliste 0 $.
3. **APIs & Dienste → Bibliothek →** „Maps SDK for Android“ aktivieren.
4. **APIs & Dienste → Anmeldedaten → Anmeldedaten erstellen → API-Schlüssel.**
5. Schlüssel **einschränken**:
   - Anwendungen: **Android-Apps**, Paketname `de.lroennau.zuegig` plus SHA-1-Fingerabdrücke. Den Fingerabdruck des EAS-Schlüssels zeigt `eas credentials -p android`; nach dem ersten Upload kommt der von Google Play dazu (Play Console → App-Integrität → App-Signatur).
   - APIs: nur „Maps SDK for Android“.
6. Den Schlüssel trägst du in `app.json` ein, oder du schickst ihn mir:
   ```json
   ["react-native-maps", { "androidGoogleMapsApiKey": "AIza…" }]
   ```
   Durch die Einschränkung auf Paket und Fingerabdruck funktioniert er nur in deiner App.
7. Danach neu bauen.

### D3. App in der Play Console anlegen

1. [play.google.com/console](https://play.google.com/console) → **App erstellen**.
2. Name, Standardsprache **Deutsch**, **App**, **Kostenlos**, Erklärungen bestätigen.
3. Die Play Console zeigt danach eine Checkliste „Einrichtung“. Die Punkte D4 bis D6 gehören dazu.

### D4. App-Inhalte (Erklärungen gegenüber Google)

Auf der Seite **App-Inhalte**:

| Punkt | Angabe für Zügig |
|---|---|
| Datenschutzerklärung | URL aus Teil B |
| App-Zugriff | alle Funktionen ohne Anmeldung nutzbar; Hinweis auf „Demo starten“ |
| Werbung | keine |
| Altersfreigabe | IARC-Fragebogen ausfüllen |
| Zielgruppe | Erwachsene, keine Kinder (sonst gelten die strengeren Familien-Richtlinien) |
| Datensicherheit | erhoben: genauer Standort, Name, Fotos, Nutzerkennung; Zweck App-Funktionalität; Übertragung verschlüsselt; Weitergabe nur an die selbst gewählte Gruppe; Löschung durch Verlassen der Gruppe |
| **Standort im Hintergrund** | Berechtigungserklärung: Beschreibung wie in C7 plus **kurzes Video** (YouTube, „nicht gelistet“), das zeigt: Hinweistext in der App → Abfrage „Immer zulassen“ → Funktion (Display aus, Punkt bewegt sich weiter) |
| **Vordergrunddienste** | Typ „Standort“ angeben, mit Beschreibung und Video (dasselbe Video passt) |
| Gesundheit, Finanzen, Behörden | nein |

Google genehmigt Hintergrund-Standort nur, wenn er zur Kernfunktion gehört und die App **vor** der Abfrage deutlich darauf hinweist. Diesen Hinweis zeigt die App seit Version 1.0.0 (Text in `src/location/disclosure.ts`); genau dieser Dialog gehört ins Video.

### D5. Store-Eintrag

Unter **Store-Eintrag**: Name, Kurzbeschreibung, Beschreibung, App-Symbol 512 × 512, Feature-Grafik 1024 × 500, mindestens zwei Screenshots, Kategorie, Kontakt-E-Mail (A4).

### D6. Store-Build bauen und hochladen

```bash
eas build --platform android --profile production       # erzeugt ein App Bundle (.aab), EAS verwaltet den Signierschlüssel
```

Hochladen, entweder automatisch:
1. Ein **Google-Dienstkonto** mit Schlüssel (JSON) anlegen und ihm in der Play Console Rechte geben. Die Anleitung dafür ist unter „Creating a Google Service Account key“ in der Expo-Doku verlinkt.
2. Den JSON-Schlüssel auf expo.dev unter **Credentials → Android** hinterlegen (nie ins Git).
3. `eas submit --platform android --latest`. Die erste Version landet im Track **Interner Test**.

Oder per Hand: das `.aab` von expo.dev herunterladen und in der Play Console unter **Testen → Interner Test → Neuer Release** hochladen. Die Expo-Doku beschreibt beides. Sollte `eas submit` beim allerersten Mal scheitern, nimm den Weg per Hand.

### D7. Geschlossener Test: 12 Tester, 14 Tage

Pflicht für private Konten, die nach dem 13. November 2023 angelegt wurden. Erst danach lässt Google die Veröffentlichung zu.

1. **Testen → Geschlossener Test** → Track anlegen, Release mit dem Build erstellen.
2. **Tester** per E-Mail-Liste oder Google-Gruppe hinzufügen. Die Tester brauchen ein Android-Gerät und das Google-Konto, das in der Liste steht.
3. Release **zur Prüfung senden.** Nach der Freigabe den **Opt-in-Link** an die Tester schicken. Jeder muss über den Link teilnehmen und die App über Google Play installieren.
4. **Mindestens 12 Tester müssen 14 Tage am Stück teilnehmen.** Die Zählung in der Play Console im Blick behalten; tritt jemand aus, sinkt die Zahl. Lieber 15 bis 20 Leute einladen.
5. Danach auf dem Dashboard **„Produktionszugriff beantragen“** und die Fragen zum Test beantworten (wie viele haben getestet, was wurde verbessert). Die Antwort von Google kann einige Tage dauern.

Tipp: Der geschlossene Test lässt sich schon starten, während iOS noch in der Prüfung ist. Die Gruppe nutzt die Testversion bereits auf echten Ausfahrten.

### D8. Veröffentlichen

1. **Produktion → Neuer Release**, den getesteten Build übernehmen, Versionshinweise schreiben.
2. Länder wählen, zur Prüfung senden. Die Prüfung der ersten Version kann einige Tage dauern.

### D9. Updates

Version in `app.json` erhöhen, `eas build --platform android --profile production`, dann `eas submit --platform android --latest`. Den Ziel-Track legst du in `eas.json` fest (z. B. erst `internal`, später `production`).

---

## Teil E: Checkliste vor dem ersten Release

- [ ] Deine Angaben in `src/legal/operator.ts` eingetragen, Datenschutztext geprüft
- [ ] Datenschutzerklärung und Impressum online und in der App erreichbar (ohne gelben Hinweis)
- [ ] Sicherheitsregeln veröffentlicht (`npm run deploy:rules` oder Konsole)
- [ ] Web-Version mit eigenem Kartenanbieter online
- [ ] Web-App auf Android installiert und auf dem iPhone zum Home-Bildschirm hinzugefügt: startet ohne Browserleiste, Fahrt mit Display an getestet
- [ ] EAS-Variablen für `production` gesetzt, Store-Build verbindet sich mit Firebase
- [ ] Versionsnummer passt (`app.json`, aktuell 1.3.0)
- [ ] EAS-Variablen vollständig: fünf für Firebase, zwei für die Karte (A5)
- [ ] iPhone: Demo, Live-Modus, Hintergrund mit gesperrtem Display, GPX-Route getestet
- [ ] Android: dasselbe auf einem echten Gerät, Karte sichtbar, Benachrichtigung während der Fahrt
- [ ] Screenshots und Texte fertig
- [ ] Datenschutzangaben in beiden Stores passen zur Datenschutzerklärung
- [ ] Hinweise für die Prüfung mit Verweis auf „Demo starten“

## Kosten

| Posten | Kosten |
|---|---|
| Apple Developer Program | 99 € pro Jahr |
| Google-Play-Konto | 25 $ einmalig |
| EAS (Cloud-Builds) | 0 € im Free-Tarif (begrenzte Builds pro Monat, mit Wartezeit); Starter 19 $ pro Monat |
| Firebase (Datenbank, Anmeldung, Hosting) | 0 € im Spark-Tarif (bis 100 gleichzeitige Verbindungen) |
| Google Maps auf Android | 0 € für mobile Kartenaufrufe, Rechnungskonto nötig |
| Kartenanbieter (Geoapify, Web und Apps) | 0 € im Gratis-Tarif (3.000 Credits pro Tag ≈ 12.000 Kacheln) |
| Eigene Domain (optional) | etwa 10–20 € pro Jahr |

## Zeitplan-Vorschlag

| Wann | Was |
|---|---|
| Tag 1 | Apple- und Google-Konto beantragen, Rechtstexte erstellen, Code-Anpassungen (A3) |
| Tag 2–3 | Web-Version live (Teil B), EAS einrichten (A5), Android-Test (D1) |
| Tag 3–5 | iOS-Build, TestFlight-Link an die Gruppe (C3–C5); Android: App anlegen, App-Inhalte, geschlossener Test starten (D3–D7) |
| ab Woche 2 | App-Store-Eintrag fertig, zur Prüfung einreichen (C6–C8) |
| nach 14 Tagen Test | Produktionszugriff bei Google beantragen, veröffentlichen (D7–D8) |

## Quellen

- Apple: [Developer Program, Registrierung](https://developer.apple.com/programs/enroll/) · [Screenshot-Größen](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications) · [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/overview-of-testflight/) · [EU-Händlerstatus (DSA)](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements) · [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- Google Play: [Konto anlegen](https://support.google.com/googleplay/android-developer/answer/6112435) · [Testanforderungen für neue private Konten](https://support.google.com/googleplay/android-developer/answer/14151465) · [Standort im Hintergrund](https://support.google.com/googleplay/android-developer/answer/9799150) · [Hinweis vor Berechtigungen](https://support.google.com/googleplay/android-developer/answer/11150561) · [Vordergrunddienste](https://support.google.com/googleplay/android-developer/answer/13392821)
- Expo: [EAS Submit Android](https://docs.expo.dev/submit/android/) · [Erster Upload per Hand](https://docs.expo.dev/submit/android-manual/) · [TestFlight](https://docs.expo.dev/submit/testflight/) · [Umgebungsvariablen](https://docs.expo.dev/eas/environment-variables/manage/) · [Preise](https://expo.dev/pricing)
- Karten: [Google Maps SDK for Android, Preise](https://developers.google.com/maps/documentation/android-sdk/usage-and-billing) · [OSM-Kachelrichtlinie](https://operations.osmfoundation.org/policies/tiles/) · [Kachel-Anbieter](https://wiki.openstreetmap.org/wiki/Raster_tile_provider) · [Geoapify, Preise](https://www.geoapify.com/pricing) · [Geoapify, Kartenstile](https://apidocs.geoapify.com/docs/maps/map-tiles)
- Recht: [eRecht24: App-Impressum](https://www.e-recht24.de/impressum/10176-app-impressum.html) · [Datenschutz-Generator](https://datenschutz-generator.de/)
