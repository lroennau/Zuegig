import type { Operator } from './operator';

/** A legal text as plain data, so it can be tested and rendered on every platform. */
export type LegalBlock = { kind: 'p'; text: string } | { kind: 'list'; items: string[] };

export interface LegalSection {
  title: string;
  blocks: LegalBlock[];
}

export interface LegalDocument {
  title: string;
  intro: string[];
  sections: LegalSection[];
}

const REQUIRED: [keyof Operator, string][] = [
  ['name', 'Name'],
  ['street', 'Straße und Hausnummer'],
  ['city', 'PLZ und Ort'],
  ['email', 'E-Mail'],
];

/** Labels of the required operator fields that are still empty. */
export function missingOperatorFields(operator: Operator): string[] {
  return REQUIRED.filter(([key]) => !operator[key].trim()).map(([, label]) => label);
}

const field = (value: string, label: string) => value.trim() || `[${label}]`;
const p = (text: string): LegalBlock => ({ kind: 'p', text });
const list = (...items: string[]): LegalBlock => ({ kind: 'list', items });

function addressLines(o: Operator): string[] {
  return [
    field(o.name, 'Name'),
    field(o.street, 'Straße und Hausnummer'),
    field(o.city, 'PLZ und Ort'),
    o.country.trim(),
  ].filter(Boolean);
}

function contactLines(o: Operator): string[] {
  const lines = [`E-Mail: ${field(o.email, 'E-Mail')}`];
  if (o.phone.trim()) lines.push(`Telefon: ${o.phone.trim()}`);
  return lines;
}

export function imprint(operator: Operator): LegalDocument {
  return {
    title: 'Impressum',
    intro: [],
    sections: [
      { title: 'Angaben gemäß § 5 DDG', blocks: addressLines(operator).map(p) },
      { title: 'Kontakt', blocks: contactLines(operator).map(p) },
      {
        title: 'Hinweis',
        blocks: [p('Zügig ist eine kostenlose App für Bahnreisende, ohne Werbung und ohne In-App-Käufe.')],
      },
    ],
  };
}

export interface PrivacyOptions {
  /** Provider of the web map tiles, see LEGAL_SETTINGS. */
  webMapProvider: string;
  /** Date of the text. */
  updated: string;
}

export function privacyPolicy(operator: Operator, options: PrivacyOptions): LegalDocument {
  const email = field(operator.email, 'E-Mail');
  return {
    title: 'Datenschutzerklärung',
    intro: [
      'Diese Erklärung beschreibt, welche Daten Zügig verarbeitet, wofür und wie lange. Sie gilt für die Apps für iPhone und Android und für die Web-Version.',
      `Stand: ${options.updated}`,
    ],
    sections: [
      {
        title: 'Verantwortlich',
        blocks: [p(addressLines(operator).join(', ')), ...contactLines(operator).map(p)],
      },
      {
        title: 'Das Wichtigste in Kürze',
        blocks: [
          list(
            'Während einer Fahrt teilt die App deine Position anonym zusammen mit der Zugnummer, die du eingibst. Beim Beenden der Fahrt wird sie gelöscht.',
            'Dein Reisetagebuch bleibt nur auf deinem Gerät. Es wird nie hochgeladen.',
            'Es gibt kein Benutzerkonto mit E-Mail oder Passwort. Die App meldet sich anonym an.',
            'Keine Werbung, keine Analyse- oder Tracking-Werkzeuge, kein Verkauf von Daten.',
          ),
        ],
      },
      {
        title: 'Welche Daten verarbeitet werden',
        blocks: [
          list(
            'Standort während einer Fahrt: Position (Breiten- und Längengrad), Geschwindigkeit, Fahrtrichtung, Genauigkeit und Zeitpunkt, zusammen mit der Zugnummer.',
            'Meldungen, die du abschickst: Art der Meldung (zum Beispiel „Wagen überfüllt“), optional Wagennummer und ein kurzer Hinweistext, Zeitpunkt und deine anonyme Kennung.',
            'Anonyme Kennung: eine zufällige Nutzer-ID von Firebase Authentication. Sie sorgt dafür, dass nur du deine eigenen Einträge ändern kannst.',
            'Technische Daten: Beim Verbindungsaufbau verarbeiten die beteiligten Server deine IP-Adresse sowie Angaben zu Gerät und Browser, um die Verbindung herzustellen und abzusichern.',
          ),
        ],
      },
      {
        title: 'Zweck und Rechtsgrundlage',
        blocks: [
          p(
            'Die Daten werden verarbeitet, um dir die Funktionen der App bereitzustellen: die Live-Karte der Züge, die Zahl der Mitreisenden und die Meldungen aus dem Zug. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung des Dienstes, den du nutzt). Technische Daten werden zur sicheren Bereitstellung auf Grundlage des berechtigten Interesses verarbeitet (Art. 6 Abs. 1 lit. f DSGVO).',
          ),
          p(
            'Den Zugriff auf deinen Standort erteilst du über die Berechtigungen deines Geräts. Du kannst ihn jederzeit in den Einstellungen ändern oder entziehen.',
          ),
        ],
      },
      {
        title: 'Standort im Hintergrund',
        blocks: [
          p(
            'Erlaubst du den Standortzugriff „Immer“ (iPhone) bzw. „Immer zulassen“ (Android), arbeitet die App während einer Fahrt auch, wenn das Display aus ist oder eine andere App geöffnet ist: Sie teilt deine Position für die Live-Karte, zeichnet das Reisetagebuch auf und kann dich mit dem Zielwecker wecken. Das endet, sobald du die Fahrt beendest. Das iPhone zeigt währenddessen eine blaue Markierung in der Statusleiste, Android eine Benachrichtigung. Ohne diese Berechtigung arbeitet die App nur, solange sie geöffnet ist.',
          ),
        ],
      },
      {
        title: 'Wer die Daten sieht',
        blocks: [
          p(
            'Alle Nutzer der App sehen auf der Karte die Position der Züge, zusammengefasst aus den Positionen aller Mitreisenden, und die Zahl der Mitreisenden. Namen gibt es nicht. Technisch kann jedes angemeldete Gerät die einzelnen anonymen Positionen mit Zugnummer abrufen, solange die Fahrt läuft. Meldungen sind für alle Nutzer sichtbar, ohne Namen. Schreibe deshalb keine persönlichen Daten in den Hinweistext.',
          ),
          p('Darüber hinaus werden die Daten nicht weitergegeben, nicht verkauft und nicht für Werbung genutzt.'),
        ],
      },
      {
        title: 'Dienstleister',
        blocks: [
          p(
            'Google Firebase (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland) verarbeitet die Daten im Auftrag auf Grundlage der „Firebase Data Processing and Security Terms“:',
          ),
          list(
            'Realtime Database für Positionen und Meldungen, Serverstandort Belgien (Region europe-west1)',
            'Authentication für die anonyme Anmeldung',
            'Hosting für die Web-Version',
          ),
          p(
            'Eine Verarbeitung in den USA ist nicht ausgeschlossen. Sie stützt sich auf das EU-US Data Privacy Framework bzw. auf Standardvertragsklauseln der EU-Kommission. Mehr dazu unter firebase.google.com/support/privacy.',
          ),
        ],
      },
      {
        title: 'Karten',
        blocks: [
          p(
            'Für die Karte lädt die App Kartenbilder von einem Kartendienst. Dabei werden deine IP-Adresse und der angezeigte Kartenausschnitt an den Anbieter übertragen:',
          ),
          list(
            `Kartenbilder in allen Versionen (Web, iPhone, Android): ${options.webMapProvider}`,
            'iPhone-App zusätzlich: Apple Maps als Kartenansicht (Apple Distribution International Ltd., Irland)',
            'Android-App zusätzlich: Google Maps als Kartenansicht (Google Ireland Limited, Irland)',
            'Bahnstrecken auf der Karte (abschaltbar): OpenRailwayMap, ein ehrenamtliches Projekt auf Basis von OpenStreetMap (openrailwaymap.org)',
          ),
        ],
      },
      {
        title: 'Speicherung auf deinem Gerät',
        blocks: [
          p(
            'Auf deinem Gerät gespeichert werden das Reisetagebuch (Strecke, Zeiten, Tempo, Stillstände und deine eigenen Meldungen deiner Fahrten), die zuletzt eingegebene Zugnummer, die Züge, die du verfolgst, samt deiner Einstellung zur Mindestzahl an Mitreisenden, ob die Bahnstrecken eingeblendet sind, und die anonyme Anmeldung, in der Web-Version im Speicher des Browsers – dort außerdem, ob du den Hinweis „Als App nutzen“ ausgeblendet hast, sowie bis zu 30 Tage die Kartenkacheln, die du dir angesehen hast. Das ist für die Funktion technisch erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Cookies für Werbung oder Analyse werden nicht gesetzt. Einzelne Fahrten löschst du im Tagebuch, alles zusammen, indem du die App löschst bzw. die Website-Daten im Browser entfernst.',
          ),
        ],
      },
      {
        title: 'Speicherdauer',
        blocks: [
          list(
            'Position: Gespeichert wird nur die jeweils letzte Position. Beendest du die Fahrt oder bricht die Verbindung ab, löscht der Server sie automatisch.',
            'Meldungen: Sie werden 90 Minuten angezeigt und nach spätestens 24 Stunden gelöscht. Eigene Meldungen kannst du in der App vorher selbst löschen.',
            'Reisetagebuch: nur auf deinem Gerät, bis du es löschst.',
            'Anonyme Kennung: bei Firebase Authentication, bis zur Löschung. Auf Anfrage wird sie sofort gelöscht.',
          ),
        ],
      },
      {
        title: 'Berechtigungen der App',
        blocks: [
          list(
            'Standort („Beim Verwenden der App“ und optional „Immer“): für die Live-Karte, das Tagebuch, den Stillstandsmelder und den Zielwecker',
            'Mitteilungen (optional): nur für den Zielwecker',
          ),
        ],
      },
      {
        title: 'Deine Rechte',
        blocks: [
          p(
            `Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Schreib dafür an ${email}. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel bei der Behörde deines Bundeslands.`,
          ),
        ],
      },
      {
        title: 'Änderungen',
        blocks: [
          p(
            'Diese Erklärung wird angepasst, wenn sich die App oder die Rechtslage ändert. Es gilt die jeweils hier veröffentlichte Fassung.',
          ),
        ],
      },
    ],
  };
}
