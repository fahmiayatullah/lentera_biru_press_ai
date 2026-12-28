import { describe, expect, it } from 'vitest';
import { countWords, isWithinWordTarget, parseTargetWordCount } from '../src/utils/text';

describe('Text utilities', () => {
  it('counts words accurately', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
    expect(countWords('Satu dua   tiga\nempat')).toBe(4);
  });

  it('parses and evaluates Indonesian word-length targets accurately', () => {
    expect(parseTargetWordCount('300 kata')).toBe(300);
    expect(parseTargetWordCount('1.000 kata')).toBe(1000);
    expect(parseTargetWordCount('450 kata')).toBe(450);
    expect(parseTargetWordCount('50 kata')).toBe(100);
    expect(parseTargetWordCount('5.000 kata')).toBe(2500);
    expect(parseTargetWordCount('Custom', 500)).toBe(500);

    expect(isWithinWordTarget(450, 500)).toBe(true);
    expect(isWithinWordTarget(550, 500)).toBe(true);
    expect(isWithinWordTarget(449, 500)).toBe(false);
    expect(isWithinWordTarget(551, 500)).toBe(false);
    expect(isWithinWordTarget(0, 500)).toBe(false);
  });
});
