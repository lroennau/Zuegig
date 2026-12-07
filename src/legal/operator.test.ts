import { describe, expect, it } from 'vitest';
import { missingOperatorFields } from './content';
import { OPERATOR } from './operator';

describe('operator data', () => {
  it('is complete, so the imprint can be published', () => {
    expect(missingOperatorFields(OPERATOR)).toEqual([]);
  });

  it('has a plausible e-mail address', () => {
    expect(OPERATOR.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  });
});
