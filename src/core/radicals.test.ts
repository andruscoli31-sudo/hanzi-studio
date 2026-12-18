// Test dei colori stabili assegnati ai radicali.
import { describe, expect, it } from 'vitest';
import { radicalColor, radicalHue, radicalTint } from './radicals';

describe('colori dei radicali', () => {
  it("la tinta è stabile e nell'intervallo 0–359", () => {
    expect(radicalHue('氵')).toBe(radicalHue('氵'));
    for (const ch of ['氵', '口', '艹', '木', '扌']) {
      const h = radicalHue(ch);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(360);
    }
  });

  it('radicali diversi hanno tinte diverse nei casi comuni', () => {
    expect(radicalHue('氵')).not.toBe(radicalHue('口'));
    expect(radicalHue('木')).not.toBe(radicalHue('扌'));
  });

  it('produce stringhe CSS valide', () => {
    expect(radicalColor('木')).toMatch(/^hsl\(\d+ 62% 44%\)$/);
    expect(radicalTint('木')).toMatch(/^hsl\(\d+ 70% 92%\)$/);
  });
});
