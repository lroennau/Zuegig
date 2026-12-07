import { describe, expect, it } from 'vitest';
import { imprint, missingOperatorFields, privacyPolicy, type LegalDocument } from './content';
import type { Operator } from './operator';

const EMPTY: Operator = { name: '', street: '', city: '', country: 'Deutschland', email: '', phone: '' };
const FILLED: Operator = {
  name: 'Erika Mustermann',
  street: 'Musterstraße 1',
  city: '12345 Musterstadt',
  country: 'Deutschland',
  email: 'kontakt@example.org',
  phone: '',
};
const OPTIONS = { webMapProvider: 'Beispiel-Kartendienst GmbH', updated: '1. Januar 2027' };

/** All visible text of a document, for simple assertions. */
function text(doc: LegalDocument): string {
  return [
    doc.title,
    ...doc.intro,
    ...doc.sections.flatMap((s) => [s.title, ...s.blocks.flatMap((b) => (b.kind === 'p' ? [b.text] : b.items))]),
  ].join('\n');
}

describe('legal content', () => {
  it('lists the required operator fields that are still empty', () => {
    expect(missingOperatorFields(EMPTY)).toEqual(['Name', 'Straße und Hausnummer', 'PLZ und Ort', 'E-Mail']);
    expect(missingOperatorFields(FILLED)).toEqual([]);
    expect(missingOperatorFields({ ...FILLED, email: '   ' })).toEqual(['E-Mail']);
  });

  it('builds the imprint from the operator data', () => {
    const doc = text(imprint(FILLED));
    expect(doc).toContain('Erika Mustermann');
    expect(doc).toContain('12345 Musterstadt');
    expect(doc).toContain('E-Mail: kontakt@example.org');
    expect(doc).not.toContain('Telefon');
    expect(doc).not.toMatch(/\[.+\]/);
    expect(text(imprint({ ...FILLED, phone: '+49 30 123456' }))).toContain('Telefon: +49 30 123456');
  });

  it('marks missing data with placeholders instead of leaving gaps', () => {
    expect(text(imprint(EMPTY))).toContain('[Name]');
    expect(text(privacyPolicy(EMPTY, OPTIONS))).toContain('Schreib dafür an [E-Mail]');
  });

  it('names the services that receive data and the background location', () => {
    const doc = text(privacyPolicy(FILLED, OPTIONS));
    for (const expected of [
      'Google Firebase',
      'europe-west1',
      'Apple Maps',
      'Google Maps',
      'Kartenbilder in allen Versionen (Web, iPhone, Android): Beispiel-Kartendienst GmbH',
      'Standort im Hintergrund',
      'Stand: 1. Januar 2027',
      'kontakt@example.org',
    ]) {
      expect(doc).toContain(expected);
    }
  });
});
