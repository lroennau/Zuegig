import { describe, expect, it } from 'vitest';
import { describeError } from './errors';

const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe('describeError', () => {
  it('explains missing Firebase Authentication setup', () => {
    expect(describeError(firebaseError('auth/configuration-not-found'))).toMatch(/Jetzt starten/);
  });

  it('explains a disabled anonymous provider', () => {
    expect(describeError(firebaseError('auth/admin-restricted-operation'))).toMatch(/Anonym/);
    expect(describeError(firebaseError('auth/operation-not-allowed'))).toMatch(/Anonym/);
  });

  it('explains a wrong API key', () => {
    expect(describeError(firebaseError('auth/api-key-not-valid.-please-pass-a-valid-api-key.'))).toMatch(/API-Key/);
  });

  it('explains missing database rules', () => {
    expect(describeError(new Error('PERMISSION_DENIED: Permission denied'))).toMatch(/Regeln/);
  });

  it('passes unknown errors through', () => {
    expect(describeError(new Error('Etwas anderes'))).toBe('Etwas anderes');
  });
});
