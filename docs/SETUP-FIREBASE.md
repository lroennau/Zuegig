# Firebase einrichten (Live-Betrieb)

Ohne Firebase läuft nur der Demo-Modus. Die Einrichtung dauert etwa 10 Minuten und kostet nichts (Spark-Tarif). Zügig bekommt ein **eigenes Firebase-Projekt**, getrennt von Windschatten.

## 1. Projekt anlegen

1. https://console.firebase.google.com öffnen und mit dem Google-Konto anmelden.
2. **Projekt erstellen** → Name `zuegig`. Google Analytics wird nicht gebraucht.
3. Die Projekt-ID ist `zuegig` und steht schon in [`.firebaserc`](../.firebaserc).

## 2. Anonyme Anmeldung aktivieren

**Authentication** → **Jetzt starten** → Tab **Anmeldemethode** → Anbieter **Anonym** → aktivieren → Speichern.

Es gibt keine Registrierung. Die anonyme Kennung erlaubt den Regeln aber zu prüfen, dass jedes Gerät nur seine eigene Position und seine eigenen Meldungen schreibt.

## 3. Realtime Database anlegen

**Realtime Database** → **Datenbank erstellen**:

- Standort: **Belgien (europe-west1)**
- Sicherheitsregeln: **Im gesperrten Modus starten**

Die URL lautet dann `https://zuegig-default-rtdb.europe-west1.firebasedatabase.app` (so steht sie schon in `.env.example`). Zeigt die Konsole eine andere, diese eintragen.

## 4. Sicherheitsregeln veröffentlichen

Tab **Regeln** → den kompletten Inhalt von [`firebase/database.rules.json`](../firebase/database.rules.json) einfügen → **Veröffentlichen**. Oder mit der CLI:

```bash
npx firebase-tools login     # einmalig
npm run deploy:rules         # Projekt-ID aus .firebaserc
```

Die Regeln bewirken:

- Lesen darf nur, wer (anonym) angemeldet ist.
- Zugnummern als Schlüssel nur in der Form `ICE123`, `RE1`, `S7`, `12345` (bis 5 Buchstaben, dann 1–6 Ziffern).
- Jedes Gerät schreibt nur seine eigene Position (`positions/<ZUG>/<uid>`), mit plausiblen Werten (Tempo < 140 m/s ≈ 500 km/h).
- Meldungen: nur neue anlegen, mit eigener Kennung (`by`), Serverzeit, bekannter Kategorie, Wagennummer bis 3 Ziffern, Hinweis bis 140 Zeichen. Ändern geht nicht. Löschen darf der Autor, und jeder darf Meldungen löschen, die älter als 24 Stunden sind (so räumen die Apps die Datenbank selbst auf).
- Index auf `ts` für die Abfrage „Meldungen der letzten 45 Minuten“.

## 5. Web-App registrieren

**Projekteinstellungen** → **Allgemein** → **Meine Apps** → **`</>`** (Web) → Name `zuegig-app` → **App registrieren**.

Die angezeigte `firebaseConfig` enthält die Werte für den nächsten Schritt. Sie sind nicht geheim (jede Web-App liefert sie aus, geschützt wird über die Regeln), gehören aber trotzdem nicht ins Repository.

## 6. `.env.local` anlegen

```bash
cp .env.example .env.local
```

| Variable | Wert aus `firebaseConfig` |
|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `EXPO_PUBLIC_FIREBASE_DATABASE_URL` | `databaseURL` (mit `europe-west1`) |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | `appId` |

Optional für die Karte: `EXPO_PUBLIC_TILE_URL` und `EXPO_PUBLIC_TILE_ATTRIBUTION` (Geoapify, siehe [VEROEFFENTLICHUNG.md, B1](VEROEFFENTLICHUNG.md#b1-kartenanbieter-geoapify-eingerichtet)). Der Geoapify-Schlüssel von Windschatten funktioniert auch hier, ein eigener für Zügig ist aber übersichtlicher.

Dann `npx expo start --clear`. Der gelbe Hinweis „Live-Modus noch nicht eingerichtet“ verschwindet.

**Test:** Auf dem iPhone „Fahrt starten“ mit z. B. `ICE 999`. Im Browser (`w` im Dev-Server) dieselbe Zugnummer: Beide zählen sich als Mitreisende, eine Meldung erscheint auf beiden Geräten. In der Konsole stehen die Daten unter `positions/ICE999` und `reports/ICE999`.

## 7. Optional: Web-Version hosten

```bash
npm run deploy:web         # baut dist/ und veröffentlicht unter https://<projekt-id>.web.app
```

## Fehlerbehebung

| Meldung / Verhalten | Ursache und Lösung |
|---|---|
| „Die anonyme Anmeldung ist in Firebase noch nicht aktiviert“ | Schritt 2 |
| „Firebase verweigert den Zugriff …“ (`PERMISSION_DENIED`) | Regeln aus Schritt 4 nicht veröffentlicht |
| Meldung senden schlägt fehl | Regeln veraltet, oder die Uhr des Geräts geht stark falsch |
| Bleibt bei „Verbinde …“ hängen | Falsche `DATABASE_URL` (Region fehlt); danach `npx expo start --clear` |
| Firebase warnt „Using an unspecified index“ | Regeln mit `.indexOn` nicht veröffentlicht |

## Datenmodell

```
positions/
  ICE123/                     ← Zugnummer (normalisiert)
    <uid>/                    ← anonyme Firebase-Kennung
      lat, lon, v (m/s), h (Grad), acc (m), ts (Serverzeit)
reports/
  ICE123/
    <pushId>/
      cat:   voll | bistro | wc | verspaetung | klima | sonstiges
      coach: "7"            (optional, Wagennummer)
      note:  "…"            (optional, ≤ 140 Zeichen)
      ts:    Serverzeit
      by:    <uid>
```

Eine Position wird etwa alle 5 Sekunden überschrieben (im Stand alle 30 s), es gibt keinen Verlauf. Bricht die Verbindung ab, löscht der Server sie (`onDisconnect`), „Fahrt beenden“ löscht sie sofort. Das **Reisetagebuch** liegt nicht in Firebase, sondern nur auf dem Gerät.
