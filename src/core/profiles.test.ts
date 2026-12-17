// Test dei profili di studio: rilevamento del profilo attivo e patch da applicare.
import { describe, expect, it } from 'vitest';
import { PROFILES, activeProfile, profilePatch } from './profiles';

const base = { newCardsPerDay: 10, extraPerDay: 100, sessionMinutes: 15 };

describe('profili', () => {
  it('riconosce il profilo consigliato con i valori predefiniti', () => {
    expect(activeProfile(base)).toBe('recommended');
  });

  it('diventa personalizzato appena un valore cambia', () => {
    expect(activeProfile({ ...base, newCardsPerDay: 11 })).toBeNull();
  });

  it('il profilo rilassato richiede la pausa di 20 minuti, gli altri non cambiano la durata', () => {
    const relaxed = PROFILES.find((p) => p.id === 'relaxed')!;
    expect(profilePatch(relaxed)).toEqual({
      newCardsPerDay: 5,
      extraPerDay: 60,
      sessionMinutes: 20,
    });
    const recommended = PROFILES.find((p) => p.id === 'recommended')!;
    expect(profilePatch(recommended)).toEqual({ newCardsPerDay: 10, extraPerDay: 100 });
  });

  it('solo ripasso non introduce parole nuove', () => {
    expect(
      activeProfile({ newCardsPerDay: 0, extraPerDay: 300, sessionMinutes: 15 }),
    ).toBe('reviewOnly');
  });
});
