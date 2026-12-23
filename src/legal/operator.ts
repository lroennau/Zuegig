/**
 * Who runs Zügig – shown in the imprint (Impressum) and the privacy policy.
 *
 * Fill in before publishing the web version or a store build. As long as a required field
 * is empty, both legal pages show a warning.
 */
export interface Operator {
  /** Vor- und Nachname (bzw. Name der Organisation) */
  name: string;
  /** Straße und Hausnummer – kein Postfach */
  street: string;
  /** PLZ und Ort */
  city: string;
  country: string;
  /** Kontakt, auch für Datenschutzanfragen */
  email: string;
  /** Optional, empfohlen als zweiter schneller Kontaktweg */
  phone: string;
}

export const OPERATOR: Operator = {
  name: 'Lars Rönnau',
  street: 'Schönhauser Allee 169a',
  city: '10435 Berlin',
  country: 'Deutschland',
  email: 'lroennau@web.de',
  phone: '',
};

export const LEGAL_SETTINGS = {
  /**
   * Who serves the map tiles of the web version (see EXPO_PUBLIC_TILE_URL in .env.local).
   * Update this line when switching the tile provider: company name, address and country as
   * stated in the provider's own privacy policy.
   */
  webMapProvider:
    'Geoapify (KEPTAGO LTD, Paphos, Zypern) über den EU-Zugang api-eu.geoapify.com; Server in Rechenzentren in der EU',
  /** Date of the current privacy policy text. */
  updated: '23. Dezember 2026',
};
