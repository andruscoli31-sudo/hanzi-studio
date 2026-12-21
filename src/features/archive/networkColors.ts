// Colore di ogni tipo di collegamento della rete: gli stessi colori dei gruppi nella scheda e nell'albero.
import type { NetworkKind } from '../../core/relations';

export const KIND_COLOR: Record<NetworkKind, string> = {
  sameCharacter: 'var(--sec-dict)',
  sameSemantic: 'var(--comp-recall)',
  samePhonetic: 'var(--comp-listening)',
  homophone: 'var(--comp-pinyin)',
  sameSyllables: 'var(--comp-cloze)',
  sameField: 'var(--color-accent)',
  sameTag: 'var(--color-text-muted)',
  sameCategory: 'var(--sec-stats)',
};
