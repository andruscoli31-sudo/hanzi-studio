// Le cinque aree della barra in basso, nell'ordine: Allenamento, Home, Bozze, Archivio, Statistiche.
import { CalendarCheck, Dumbbell, ClipboardList, Archive, BarChart3 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface Area {
  path: string;
  key: 'train' | 'home' | 'drafts' | 'archive' | 'stats';
  icon: LucideIcon;
}

export const AREAS: Area[] = [
  { path: '/allenamento', key: 'train', icon: Dumbbell },
  { path: '/', key: 'home', icon: CalendarCheck },
  { path: '/bozze', key: 'drafts', icon: ClipboardList },
  { path: '/archivio', key: 'archive', icon: Archive },
  { path: '/statistiche', key: 'stats', icon: BarChart3 },
];
