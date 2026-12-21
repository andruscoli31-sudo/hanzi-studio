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
  synonym: 'var(--comp-writing)',
  antonym: 'var(--comp-grammar)',
  derived: 'var(--comp-production)',
  confusable: 'var(--sec-drafts)',
  related: 'var(--comp-cloze)',
  hypernym: 'var(--comp-listening)',
  hyponym: 'var(--comp-listening)',
  coordinate: 'var(--comp-pinyin)',
};
