// Le cinque aree della barra in basso, nell'ordine: Home, Allenamento, Immersione, Archivio, Statistiche.
import { CalendarCheck, Dumbbell, BookOpen, Archive, BarChart3 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface Area {
  path: string;
  key: 'train' | 'home' | 'immersion' | 'archive' | 'stats';
  icon: LucideIcon;
}

export const AREAS: Area[] = [
  { path: '/', key: 'home', icon: CalendarCheck },
  { path: '/allenamento', key: 'train', icon: Dumbbell },
  { path: '/immersione', key: 'immersion', icon: BookOpen },
  { path: '/archivio', key: 'archive', icon: Archive },
  { path: '/statistiche', key: 'stats', icon: BarChart3 },
];
