// Etichette di supporto per l'archivio: nome completo delle categorie (Padre › Figlio) e ordinamento ad albero.
import type { Category } from '../../core/model';

export function categoryLabel(categories: Category[], id: string | null): string {
  if (!id) return '';
  const c = categories.find((x) => x.id === id);
  if (!c) return '';
  const parent = c.parentId ? categories.find((x) => x.id === c.parentId) : undefined;
  return parent ? `${parent.name} › ${c.name}` : c.name;
}

/** Categorie principali seguite dalle proprie sottocategorie. */
export function categoryTree<T extends { category: Category }>(
  items: T[],
): (T & { depth: 0 | 1 })[] {
  const roots = items.filter((i) => !i.category.parentId);
  return roots.flatMap((root) => [
    { ...root, depth: 0 as const },
    ...items
      .filter((i) => i.category.parentId === root.category.id)
      .map((child) => ({ ...child, depth: 1 as const })),
  ]);
}
