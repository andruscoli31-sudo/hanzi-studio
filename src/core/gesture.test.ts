// Test dei gesti del ripasso: swipe diagonale a quattro direzioni, soglia, mappa personalizzata e tasti equivalenti.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SWIPE_MAP,
  SWIPE_DIRECTIONS,
  SWIPE_THRESHOLD,
  cleanSwipeMap,
  isTapMove,
  swipeDirection,
  swipeRating,
} from './gesture';
import { isFlipKey, isUndoKey, ratingFromKey } from './studyKeys';

describe('swipe a quattro direzioni', () => {
  // dy positivo = verso il basso (coordinate dello schermo).
  it('sinistra-basso = 1, sinistra-alto = 2, destra-basso = 3, destra-alto = 4', () => {
    expect(swipeRating(-100, 90)).toBe(1);
    expect(swipeRating(-100, -90)).toBe(2);
    expect(swipeRating(100, 90)).toBe(3);
    expect(swipeRating(100, -90)).toBe(4);
  });

  it('riconosce le direzioni', () => {
    expect(swipeDirection(-120, 120)).toBe('lb');
    expect(swipeDirection(-120, -120)).toBe('lt');
    expect(swipeDirection(120, 120)).toBe('rb');
    expect(swipeDirection(120, -120)).toBe('rt');
  });

  it('la soglia è 90 px in orizzontale e i 2/3 (60 px) in verticale, come nella vecchia app', () => {
    expect(SWIPE_THRESHOLD.default).toBe(90);
    expect(swipeRating(90, 60)).toBe(3);
    expect(swipeRating(89, 60)).toBeNull();
    expect(swipeRating(90, 59)).toBeNull();
    // Troppo orizzontale o troppo verticale non conta: servono entrambe le componenti.
    expect(swipeRating(200, 10)).toBeNull();
    expect(swipeRating(10, 200)).toBeNull();
  });

  it('una soglia diversa sposta i limiti', () => {
    expect(swipeRating(60, 40, 50)).toBe(3);
    expect(swipeRating(60, 40, 90)).toBeNull();
    expect(swipeRating(150, 100, 160)).toBeNull();
    expect(swipeRating(160, 107, 160)).toBe(3);
  });

  it('le direzioni si possono riassegnare', () => {
    const swapped = { lb: 4, lt: 3, rb: 2, rt: 1 } as const;
    expect(swipeRating(-100, 90, 90, swapped)).toBe(4);
    expect(swipeRating(100, -90, 90, swapped)).toBe(1);
  });

  it('un tocco fermo non è uno swipe', () => {
    expect(isTapMove(2, 3)).toBe(true);
    expect(isTapMove(40, 40)).toBe(false);
    expect(swipeRating(2, 3)).toBeNull();
  });
});

describe('mappa salvata nelle impostazioni', () => {
  it('senza valori vale il predefinito', () => {
    expect(cleanSwipeMap(undefined)).toEqual(DEFAULT_SWIPE_MAP);
    expect(cleanSwipeMap(null)).toEqual(DEFAULT_SWIPE_MAP);
    expect(cleanSwipeMap('x')).toEqual(DEFAULT_SWIPE_MAP);
  });
  it('tiene i voti validi e rimette il predefinito agli altri', () => {
    expect(cleanSwipeMap({ lb: 4, lt: 9, rb: 'x', rt: 1 })).toEqual({
      lb: 4,
      lt: 2,
      rb: 3,
      rt: 1,
    });
  });
});

describe('tastiera uguale allo swipe', () => {
  it('i tasti 1–4 danno gli stessi voti dello swipe predefinito, direzione per direzione', () => {
    const swipes: Record<string, [number, number]> = {
      lb: [-100, 90],
      lt: [-100, -90],
      rb: [100, 90],
      rt: [100, -90],
    };
    SWIPE_DIRECTIONS.forEach((d, i) => {
      const [dx, dy] = swipes[d];
      // lb, lt, rb, rt sono nell'ordine dei tasti 1, 2, 3, 4.
      expect(ratingFromKey(String(i + 1))).toBe(swipeRating(dx, dy));
    });
  });
  it('gli altri tasti non votano', () => {
    for (const k of ['0', '5', 'a', ' ', 'Enter']) expect(ratingFromKey(k)).toBeNull();
  });
  it('Spazio e Invio girano la carta, non con i modificatori', () => {
    expect(isFlipKey({ key: ' ' })).toBe(true);
    expect(isFlipKey({ key: 'Enter' })).toBe(true);
    expect(isFlipKey({ key: 'Enter', ctrlKey: true })).toBe(false);
    expect(isFlipKey({ key: 'a' })).toBe(false);
  });
  it('Backspace, Z e Ctrl/Cmd+Z annullano', () => {
    expect(isUndoKey({ key: 'Backspace' })).toBe(true);
    expect(isUndoKey({ key: 'z' })).toBe(true);
    expect(isUndoKey({ key: 'Z' })).toBe(true);
    expect(isUndoKey({ key: 'z', ctrlKey: true })).toBe(true);
    expect(isUndoKey({ key: 'z', metaKey: true })).toBe(true);
    expect(isUndoKey({ key: 'z', ctrlKey: true, shiftKey: true })).toBe(false);
    expect(isUndoKey({ key: 'z', altKey: true })).toBe(false);
    expect(isUndoKey({ key: 'x' })).toBe(false);
  });
});
