/** Turns common Firebase errors into an actionable German message. */
export function describeError(e: unknown): string {
  const code = e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : '';
  const message = e instanceof Error ? e.message : String(e);
  const text = `${code} ${message}`;
  if (/configuration-not-found/.test(text)) {
    return 'Firebase Authentication ist noch nicht eingerichtet: In der Firebase-Konsole unter Authentication auf „Jetzt starten“ klicken und den Anbieter „Anonym“ aktivieren.';
  }
  if (/operation-not-allowed|admin-restricted-operation/.test(text)) {
    return 'Die anonyme Anmeldung ist in Firebase noch nicht aktiviert (Authentication → Anmeldemethode → „Anonym“).';
  }
  if (/api-key-not-valid|invalid-api-key/.test(text)) {
    return 'Der API-Key in .env.local stimmt nicht. Wert neu aus den Firebase-Projekteinstellungen kopieren und mit „npx expo start --clear“ neu starten.';
  }
  if (/permission[_ ]denied/i.test(text)) {
    return 'Firebase verweigert den Zugriff. Sind die Regeln aus firebase/database.rules.json veröffentlicht?';
  }
  if (/network-request-failed/.test(text)) return 'Keine Verbindung zum Internet.';
  return message;
}
