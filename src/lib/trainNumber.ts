/**
 * Train numbers as people type them ("ice 123", "RE1", "S 7") become one key per train:
 * upper case, letters and digits only ("ICE123"). Keys are what the backend stores;
 * the label ("ICE 123") is derived again for display.
 */

/** Same limits as in firebase/database.rules.json. */
export const TRAIN_KEY_MAX = 12;
export const TRAIN_KEY_PATTERN = /^[A-Z]{0,5}[0-9]{1,6}$/;

export function normalizeTrainNumber(input: string): string {
  return input
    .toUpperCase()
    .replace(/Ä/g, 'AE')
    .replace(/Ö/g, 'OE')
    .replace(/Ü/g, 'UE')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, TRAIN_KEY_MAX);
}

/** A key is valid if it has an optional category (up to 5 letters) and a number. */
export function isValidTrainKey(key: string): boolean {
  return key.length > 0 && key.length <= TRAIN_KEY_MAX && TRAIN_KEY_PATTERN.test(key);
}

/** "ICE123" → "ICE 123", "S7" → "S 7", "12345" → "12345". */
export function trainLabel(key: string): string {
  const m = /^([A-Z]+)([0-9].*)$/.exec(key);
  return m ? `${m[1]} ${m[2]}` : key;
}

/** Short category for the map badge: "ICE", "RE", "S" … (or "Zug" for bare numbers). */
export function trainCategory(key: string): string {
  const m = /^([A-Z]+)/.exec(key);
  return m ? m[1] : 'Zug';
}
