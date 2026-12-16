// Funzioni di testo per la ricerca: minuscole e senza accenti (città = citta).
export function foldText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
