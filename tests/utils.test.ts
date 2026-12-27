import { describe, expect, it } from 'vitest';
import { countWords } from '../src/utils/text';

describe('Text utilities', () => {
  it('counts words accurately', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
    expect(countWords('Satu dua   tiga\nempat')).toBe(4);
  });
});
