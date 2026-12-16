// Elenco delle cinque aree principali (percorso, chiave di traduzione, icona).
import { CalendarCheck, Dumbbell, BookOpen, Archive, BarChart3 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface Area {
  path: string;
  key: 'today' | 'train' | 'immersion' | 'archive' | 'stats';
  icon: LucideIcon;
}

export const AREAS: Area[] = [
  { path: '/', key: 'today', icon: CalendarCheck },
  { path: '/allenamento', key: 'train', icon: Dumbbell },
  { path: '/immersione', key: 'immersion', icon: BookOpen },
  { path: '/archivio', key: 'archive', icon: Archive },
  { path: '/statistiche', key: 'stats', icon: BarChart3 },
];
