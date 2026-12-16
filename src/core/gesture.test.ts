// Test del riconoscimento dei gesti: swipe a destra e a sinistra, tocco, scorrimento verticale ignorato.
import { describe, expect, it } from 'vitest';
import { classifyGesture } from './gesture';

describe('classifyGesture', () => {
  it('swipe a destra e a sinistra', () => {
    expect(classifyGesture(120, 10, 200)).toBe('right');
    expect(classifyGesture(-90, -20, 300)).toBe('left');
  });
  it('un tocco breve e fermo', () => {
    expect(classifyGesture(2, 3, 120)).toBe('tap');
  });
  it('ignora movimenti piccoli, lenti o verticali (scorrimento della pagina)', () => {
    expect(classifyGesture(40, 0, 100)).toBeNull();
    expect(classifyGesture(2, 3, 900)).toBeNull();
    expect(classifyGesture(70, 120, 200)).toBeNull();
    expect(classifyGesture(0, 150, 200)).toBeNull();
  });
});
