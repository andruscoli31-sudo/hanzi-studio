// Lettura di testi da file (.txt, .md, .csv, .xlsx) e parole nuove da evidenziare: funzioni pure, senza Dexie.
import type { Sentence } from './reader';

export const IMPORT_FILE_ACCEPT =
  '.txt,.md,.csv,.xlsx,text/plain,text/markdown,text/csv,' +
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function importKind(name: string): 'text' | 'spreadsheet' | null {
  if (/\.(txt|md|csv)$/i.test(name)) return 'text';
  if (/\.xlsx$/i.test(name)) return 'spreadsheet';
  return null;
}

/** Testo da un foglio: ogni riga di ogni foglio diventa una riga di testo (celle separate da tab). */
export async function spreadsheetToText(data: ArrayBuffer): Promise<string> {
  // La libreria dei fogli di calcolo è grande: si carica solo quando se ne apre uno.
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(data, { type: 'array' });
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    return XLSX.utils.sheet_to_csv(sheet, { FS: '\t', RS: '\n', blankrows: false });
  })
    .join('\n')
    .trim();
}

/** Corpo del testo da un file importato; il titolo viene dal nome del file. */
export async function readImportedFile(
  file: File,
): Promise<{ title: string; body: string } | null> {
  const kind = importKind(file.name);
  if (!kind) return null;
  const title = file.name.replace(/\.(txt|md|csv|xlsx)$/i, '').trim() || file.name;
  if (kind === 'spreadsheet') {
    return { title, body: await spreadsheetToText(await file.arrayBuffer()) };
  }
  const text = await file.text();
  return {
    title,
    body: text
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .trim(),
  };
}

/**
 * Parole nuove da evidenziare: segmenti cinesi senza lemma nell'archivio, senza ripetizioni, nell'ordine
 * della prima comparsa. Una parola sconosciuta di più caratteri compare come singoli caratteri: la
 * segmentazione usa solo l'archivio, quindi il limite va dichiarato nella scheda del lettore.
 */
export function newWordsOf(sentences: readonly Sentence[]): string[] {
  const seen = new Set<string>();
  for (const s of sentences) {
    for (const t of s.tokens) {
      if (t.kind === 'word' && t.lemmaId === null) seen.add(t.text);
    }
  }
  return [...seen];
}
