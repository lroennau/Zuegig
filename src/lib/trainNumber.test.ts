import { describe, expect, it } from 'vitest';
import { isValidTrainKey, normalizeTrainNumber, trainCategory, trainLabel } from './trainNumber';

describe('train numbers', () => {
  it('normalises what people type', () => {
    expect(normalizeTrainNumber(' ice 123 ')).toBe('ICE123');
    expect(normalizeTrainNumber('RE-1')).toBe('RE1');
    expect(normalizeTrainNumber('s7')).toBe('S7');
  });

  it('validates keys like the database rules', () => {
    expect(isValidTrainKey('ICE123')).toBe(true);
    expect(isValidTrainKey('12345')).toBe(true);
    expect(isValidTrainKey('ICE')).toBe(false);
    expect(isValidTrainKey('123ICE')).toBe(false);
    expect(isValidTrainKey('')).toBe(false);
    expect(isValidTrainKey('ABCDEF1')).toBe(false); // max. 5 letters
  });

  it('builds labels for display', () => {
    expect(trainLabel('ICE123')).toBe('ICE 123');
    expect(trainLabel('12345')).toBe('12345');
    expect(trainCategory('RE1')).toBe('RE');
    expect(trainCategory('123')).toBe('Zug');
  });
});
