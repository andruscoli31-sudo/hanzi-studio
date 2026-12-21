// Test della pianificazione delle parole esterne: precedenza dell'archivio, doppioni, auto-collegamenti.
import { describe, expect, it } from 'vitest';
import { externalRef, isExternalRef, planWordImport } from './externalWords';

const WORDS: Record<string, [string, string]> = {
  猫: ['māo', 'gatto'],
  狗: ['gǒu', 'cane'],
  宠物: ['chǒngwù', 'animale domestico'],
};

const base = {
  words: WORDS,
  lemmas: [{ id: 'L1', simplified: '猫' }],
  externals: [],
  existing: [],
};

describe('planWordImport', () => {
  it('usa il lemma dell’archivio e crea una parola esterna per l’altra', () => {
    const plan = planWordImport({
      ...base,
      pairs: [{ from: '猫', to: '狗', kind: 'coordinate' }],
    });
    expect(plan.newWords).toEqual([{ simplified: '狗', pinyin: 'gǒu', gloss: 'cane' }]);
    expect(plan.relations).toEqual([
      { from: { ref: 'L1' }, to: { newWord: '狗' }, kind: 'coordinate' },
    ]);
  });

  it('riusa una parola esterna già salvata invece di crearne un’altra', () => {
    const plan = planWordImport({
      ...base,
      externals: [{ id: 'E1', simplified: '狗' }],
      pairs: [{ from: '猫', to: '狗', kind: 'related' }],
    });
    expect(plan.newWords).toEqual([]);
    expect(plan.relations[0]!.to).toEqual({ ref: externalRef('E1') });
  });

  it('conta i doppioni in entrambe le direzioni per i tipi simmetrici, non per i direzionali', () => {
    const sym = planWordImport({
      ...base,
      externals: [{ id: 'E1', simplified: '狗' }],
      existing: [{ fromId: 'ext:E1', toId: 'L1', kind: 'coordinate' }],
      pairs: [{ from: '猫', to: '狗', kind: 'coordinate' }],
    });
    expect(sym.duplicates).toBe(1);
    expect(sym.relations).toEqual([]);

    const dir = planWordImport({
      ...base,
      externals: [{ id: 'E1', simplified: '狗' }],
      existing: [{ fromId: 'ext:E1', toId: 'L1', kind: 'hypernym' }],
      pairs: [{ from: '猫', to: '狗', kind: 'hypernym' }],
    });
    expect(dir.duplicates).toBe(0);
    expect(dir.relations).toHaveLength(1);
  });

  it('scarta i collegamenti di una parola con se stessa e non crea parole per loro', () => {
    const plan = planWordImport({
      ...base,
      pairs: [{ from: '猫', to: '猫', kind: 'synonym' }],
    });
    expect(plan.selfLinks).toBe(1);
    expect(plan.newWords).toEqual([]);
  });

  it('non duplica una parola nuova citata più volte', () => {
    const plan = planWordImport({
      ...base,
      pairs: [
        { from: '猫', to: '宠物', kind: 'hypernym' },
        { from: '狗', to: '宠物', kind: 'hypernym' },
      ],
    });
    expect(plan.newWords.map((w) => w.simplified)).toEqual(['宠物', '狗']);
    expect(plan.relations).toHaveLength(2);
  });

  it('riconosce i riferimenti esterni', () => {
    expect(isExternalRef(externalRef('x'))).toBe(true);
    expect(isExternalRef('L1')).toBe(false);
  });
});
