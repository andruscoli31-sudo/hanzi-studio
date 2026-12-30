// Icona e colore di ogni tipo di messaggio, uguali nell'elenco e nella pagina.
import { Bug, CircleHelp, Lightbulb, MessageCircleHeart } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ContactKind } from '../../core/support';

export const CONTACT_LOOK: Record<ContactKind, { icon: LucideIcon; tint: string }> = {
  problema: { icon: Bug, tint: 'var(--color-accent)' },
  idea: { icon: Lightbulb, tint: 'var(--sec-drafts-text)' },
  domanda: { icon: CircleHelp, tint: 'var(--comp-recognition)' },
  feedback: { icon: MessageCircleHeart, tint: 'var(--sec-stats)' },
};
