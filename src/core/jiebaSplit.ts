// Divisione in parole con jieba (MIT, WebAssembly, dizionario incluso): caricata una sola volta, nessun server.
import initJieba, { cut } from 'jieba-wasm/web';

/** Divide un blocco di soli caratteri cinesi in parole. */
export type WordSplitter = (han: string) => string[];

let ready: Promise<WordSplitter | null> | null = null;

/** Carica il segmentatore; se il caricamento fallisce (per esempio offline al primo uso) restituisce null. */
export function loadWordSplitter(): Promise<WordSplitter | null> {
  if (!ready) {
    ready = initJieba()
      .then(() => (han: string) => cut(han, true))
      .catch(() => null);
  }
  return ready;
}
