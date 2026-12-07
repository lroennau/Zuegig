/**
 * Prominent disclosure shown on Android right before asking for "Allow all the time".
 *
 * Google Play only approves background location if the app says, in the app and immediately
 * before the request, which data it collects, what for, and that this also happens when the
 * app is closed or not in use – and the user actively agrees. Keep the Play Console
 * declaration (docs/VEROEFFENTLICHUNG.md, D4) in line with this text.
 */
export const BACKGROUND_DISCLOSURE = {
  title: 'Standort im Hintergrund',
  message:
    'Zügig erhebt Standortdaten, damit während deiner Zugfahrt dein Zug auf der Live-Karte erscheint, das Reisetagebuch aufgezeichnet wird und der Zielwecker dich wecken kann – auch wenn die App geschlossen ist oder nicht verwendet wird, zum Beispiel bei ausgeschaltetem Display.\n\n' +
    'Deine Position wird anonym mit der Zugnummer geteilt und beim Beenden der Fahrt gelöscht. Das Tagebuch bleibt auf deinem Gerät. Keine Werbung, keine Weitergabe an Dritte.\n\n' +
    'Wenn du zustimmst, wähle auf der nächsten Seite „Immer zulassen“.',
  accept: 'Zustimmen',
  decline: 'Ablehnen',
} as const;
