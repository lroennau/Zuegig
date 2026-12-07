import { describe, expect, it } from 'vitest';
import { BACKGROUND_DISCLOSURE } from './disclosure';

describe('background location disclosure (Google Play requirements)', () => {
  const text = BACKGROUND_DISCLOSURE.message;

  it('names the data, the purpose and who receives it', () => {
    expect(text).toContain('Standortdaten');
    expect(text).toMatch(/Zug .*Live-Karte/);
    expect(text).toContain('anonym mit der Zugnummer geteilt');
  });

  it('says that collection continues when the app is closed or not in use', () => {
    expect(text).toContain('auch wenn die App geschlossen ist oder nicht verwendet wird');
  });

  it('asks for an explicit decision', () => {
    expect(BACKGROUND_DISCLOSURE.accept).toBe('Zustimmen');
    expect(BACKGROUND_DISCLOSURE.decline).toBe('Ablehnen');
  });
});
