import { formatXof, isE164, parseAmount } from '../format';

describe('formatXof', () => {
  it('formate en francs CFA avec séparateur de milliers', () => {
    expect(formatXof(12500)).toBe('12 500 F CFA');
    expect(formatXof(0)).toBe('0 F CFA');
  });
});

describe('parseAmount', () => {
  it('accepte un entier, avec ou sans espaces', () => {
    expect(parseAmount('5000')).toBe(5000);
    expect(parseAmount('25 000')).toBe(25000);
  });
  it('refuse les décimales, les négatifs, zéro et les montants trop élevés', () => {
    expect(parseAmount('10.5')).toBeNull();
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('10000001')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('isE164', () => {
  it('valide les numéros internationaux', () => {
    expect(isE164('+2290197000000')).toBe(true);
    expect(isE164('0197000000')).toBe(false);
  });
});
