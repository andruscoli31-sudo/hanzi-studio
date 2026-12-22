// Lettura del catalogo di partenza: manifest, file caricati solo quando servono, cache del browser e scaricamento per l'uso offline.
import {
  CATALOG_MANIFEST,
  CATALOG_MANIFEST_SCHEMA,
  readCatalogItems,
} from '../core/catalogo';
import type {
  CatalogFileEntry,
  CatalogGrammar,
  CatalogItems,
  CatalogLevel,
  CatalogManifest,
  CatalogType,
} from '../core/catalogo';

/** Unico accesso al catalogo: sola lettura, separato dall'archivio dell'utente. */
export interface CatalogSource {
  manifest(): Promise<CatalogManifest>;
  /** Voci di un tipo e di un livello, senza quelle ritirate. */
  load<T extends CatalogType>(type: T, level: CatalogLevel): Promise<CatalogItems[T][]>;
  /** Tutte le schede di grammatica, anche ritirate (chi le ha già studiate le ritrova). */
  grammar(): Promise<CatalogGrammar[]>;
  /** Cerca una versione nuova, scarica ciò che manca e toglie i file vecchi. Da chiamare in background. */
  sync(): Promise<void>;
  /** Avvisa quando arriva una versione nuova del catalogo. */
  subscribe(listener: () => void): () => void;
}

export const CATALOG_CACHE = 'hanzi-catalogo';
const DOWNLOADS = 3;

/**
 * Catalogo servito dallo stesso sito dell'app. I file hanno l'impronta nell'indirizzo (`?v=<sha256>`): una copia in
 * cache non scade mai e un aggiornamento è un indirizzo nuovo. La cache è quella del browser (Cache Storage), usata
 * dalla pagina e non dal service worker, così il catalogo resta disponibile offline già dalla prima visita.
 */
export class HttpCatalogSource implements CatalogSource {
  private current: Promise<CatalogManifest> | null = null;
  private readonly files = new Map<string, Promise<unknown[]>>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly base = `${import.meta.env.BASE_URL}catalogo/`) {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  manifest(): Promise<CatalogManifest> {
    this.current ??= this.firstManifest().catch((e: unknown) => {
      this.current = null; // si potrà riprovare
      throw e;
    });
    return this.current;
  }

  /** Il manifest già salvato (di norma con tutti i suoi file in cache); la prima volta, quello del sito. */
  private async firstManifest(): Promise<CatalogManifest> {
    const cache = await this.cache();
    const saved = await cache?.match(this.base + CATALOG_MANIFEST);
    if (saved) {
      const manifest = parseManifest(await saved.text());
      if (manifest) return manifest;
    }
    const manifest = await this.fetchManifest();
    await this.save(cache, manifest);
    return manifest;
  }

  private async save(cache: Cache | null, manifest: CatalogManifest): Promise<void> {
    await cache
      ?.put(
        this.base + CATALOG_MANIFEST,
        new Response(JSON.stringify(manifest), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .catch(() => undefined);
  }

  private async fetchManifest(): Promise<CatalogManifest> {
    const response = await fetch(this.base + CATALOG_MANIFEST, { cache: 'no-cache' });
    const manifest = response.ok ? parseManifest(await response.text()) : null;
    if (!manifest) throw new Error('Catalogo non disponibile');
    return manifest;
  }

  async load<T extends CatalogType>(
    type: T,
    level: CatalogLevel,
  ): Promise<CatalogItems[T][]> {
    const { files } = await this.manifest();
    const items = await this.readAll(
      type,
      files.filter((f) => f.type === type && f.level === level),
    );
    return items.filter((i) => !i.retired);
  }

  async grammar(): Promise<CatalogGrammar[]> {
    const { files } = await this.manifest();
    return this.readAll(
      'grammatica',
      files.filter((f) => f.type === 'grammatica'),
    );
  }

  private async readAll<T extends CatalogType>(
    type: T,
    files: readonly CatalogFileEntry[],
  ): Promise<CatalogItems[T][]> {
    return (await Promise.all(files.map((f) => this.readFile(type, f)))).flat();
  }

  private readFile<T extends CatalogType>(
    type: T,
    file: CatalogFileEntry,
  ): Promise<CatalogItems[T][]> {
    const url = this.url(file);
    let items = this.files.get(url) as Promise<CatalogItems[T][]> | undefined;
    if (!items) {
      items = this.fetchFile(url).then((r) =>
        r.text().then((x) => readCatalogItems(type, x)),
      );
      this.files.set(url, items);
      // Un errore (per esempio offline e mai scaricato) non resta in memoria.
      items.catch(() => this.files.delete(url));
    }
    return items;
  }

  private url(file: CatalogFileEntry): string {
    return `${this.base}${file.path}?v=${file.sha256.slice(0, 16)}`;
  }

  /** Dalla cache, altrimenti dal sito (e poi in cache). */
  private async fetchFile(url: string): Promise<Response> {
    const cache = await this.cache();
    const hit = await cache?.match(url);
    if (hit) return hit;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Catalogo non disponibile');
    // Spazio esaurito: il file si usa lo stesso, solo senza copia.
    await cache?.put(url, response.clone()).catch(() => undefined);
    return response;
  }

  async sync(): Promise<void> {
    const cache = await this.cache();
    if (!cache) return;
    const latest = await this.fetchManifest();
    const urls = latest.files.map((f) => this.url(f));
    const queue = [...urls];
    const worker = async () => {
      for (let url = queue.shift(); url; url = queue.shift())
        if (!(await cache.match(url))) {
          const response = await fetch(url);
          if (!response.ok) throw new Error('Catalogo non disponibile');
          await cache.put(url, response);
        }
    };
    await Promise.all(Array.from({ length: DOWNLOADS }, worker));

    // Solo ora il manifest nuovo prende il posto del vecchio: chi resta offline a metà usa quello di prima.
    const before = await this.manifest();
    await this.save(cache, latest);
    const keep = new Set(
      [this.base + CATALOG_MANIFEST, ...urls].map((u) => new URL(u, location.href).href),
    );
    for (const request of await cache.keys())
      if (!keep.has(request.url)) await cache.delete(request);
    this.current = Promise.resolve(latest);
    if (before.version !== latest.version) this.listeners.forEach((l) => l());
  }

  /** Cache Storage manca nelle pagine http e può essere vietata nella navigazione privata. */
  private async cache(): Promise<Cache | null> {
    if (typeof caches === 'undefined') return null;
    return caches.open(CATALOG_CACHE).catch(() => null);
  }
}

function parseManifest(text: string): CatalogManifest | null {
  try {
    const m = JSON.parse(text) as CatalogManifest;
    return m.schema === CATALOG_MANIFEST_SCHEMA && Array.isArray(m.files) ? m : null;
  } catch {
    return null; // una pagina HTML al posto del file
  }
}

/** Il catalogo dell'app. */
export const catalogSource: CatalogSource = new HttpCatalogSource();
