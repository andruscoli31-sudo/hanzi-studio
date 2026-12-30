// Come si compongono i disegni dello stagno: livelli di ogni forma, livree, e dove si appoggia ogni accessorio.
import type { MascotForm } from '../../core/pond/mascot';
import type { ItemId, Look } from '../../core/pond/shop';
import { ART_BOXES } from './artBoxes';
import type { ArtName } from './artBoxes';

// Sempre file a parte, mai dentro il codice: così l'app parte leggera e ogni disegno si legge una volta sola.
const urls = import.meta.glob<string>('./arte/*.svg', {
  eager: true,
  query: '?no-inline',
  import: 'default',
});
export const artUrl = (name: ArtName): string => urls[`./arte/${name}.svg`];

/** Tela della mascotte e tela dello stagno: le unità dei riquadri. */
export const MASCOT_CANVAS = { w: 400, h: 380 } as const;
export const SCENE_CANVAS = { w: 400, h: 440 } as const;

const has = (name: string): name is ArtName => name in ART_BOXES;
const pick = (...names: string[]): ArtName => {
  const found = names.find(has);
  if (!found) throw new Error(`Disegno mancante: ${names[0]}`);
  return found;
};

/** Parte che si muove: ognuna ha la sua animazione in stagno.css. */
export type LayerMotion =
  'tail' | 'fin' | 'eyes' | 'barbels' | 'pearl' | 'cloud' | 'swing';

export interface Layer {
  name: ArtName;
  motion?: LayerMotion;
  /** Punto fermo del movimento, nelle unità della tela. */
  pivot?: readonly [number, number];
  /** La testa del drago si muove tutta insieme, con ciò che indossa. */
  head?: boolean;
}

export const FORM_ART: Record<MascotForm, string> = {
  fry: 'avannotto',
  carp: 'carpa',
  whiskered: 'baffuta',
  dragon: 'drago',
  gold: 'drago_oro',
};
/** Corporatura per gli accessori: avannotto e drago hanno il muso di fronte, le carpe sono di profilo. */
export const BUILD: Record<MascotForm, 'avannotto' | 'carpa' | 'drago'> = {
  fry: 'avannotto',
  carp: 'carpa',
  whiskered: 'carpa',
  dragon: 'drago',
  gold: 'drago',
};
const LIVERY_SUFFIX: Partial<Record<ItemId, string>> = {
  cresta_rossa: '_dan',
  carpa_inchiostro: '_ink',
};

export const isFish = (form: MascotForm): boolean => BUILD[form] !== 'drago';

export const accessoryArt = (item: ItemId, form: MascotForm): ArtName =>
  pick(`${item}_${BUILD[form]}`, item);

export function mascotLayers(form: MascotForm, look?: Look): Layer[] {
  const worn = (item: ItemId | null | undefined, extra: Partial<Layer> = {}): Layer[] =>
    item ? [{ name: accessoryArt(item, form), ...extra }] : [];
  const base = FORM_ART[form];
  if (!isFish(form)) {
    const part = (p: string) => pick(`${base}_${p}`, `drago_${p}`);
    const head = { head: true } as const;
    return [
      { name: part('ciuffo') },
      { name: part('corpo') },
      ...worn(look?.neck),
      { name: part('criniera'), ...head },
      { name: part('testa'), ...head },
      { name: part('occhi'), motion: 'eyes', pivot: [159, 132], ...head },
      { name: part('fronte'), ...head },
      { name: part('baffi'), ...head },
      { name: part('barba'), ...head },
      ...worn(look?.face, head),
      ...worn(look?.head, head),
      // Il ventaglio sta nella zampa, davanti alla criniera.
      ...worn(look?.ornament),
      { name: 'perla', motion: 'pearl', pivot: [62, 286] },
      { name: 'nuvola', motion: 'cloud', pivot: [96, 348] },
    ];
  }
  const suffix = (look?.livery && LIVERY_SUFFIX[look.livery]) ?? '';
  const part = (p: string) => pick(`${base}${suffix}_${p}`, `${base}_${p}`);
  const fry = form === 'fry';
  return [
    { name: part('coda'), motion: 'tail', pivot: fry ? [256, 214] : [280, 200] },
    { name: part('corpo') },
    { name: part('pinna'), motion: 'fin', pivot: fry ? [208, 238] : [176, 232] },
    ...worn(look?.neck),
    ...worn(look?.ornament, { motion: 'swing', pivot: fry ? [238, 264] : [224, 286] }),
    { name: part('occhi'), motion: 'eyes', pivot: fry ? [174, 188] : [108, 178] },
    { name: part('muso') },
    ...(fry
      ? []
      : ([
          { name: part('baffi'), motion: 'barbels', pivot: [74, 216] },
          { name: part('fronte') },
        ] as Layer[])),
    ...worn(look?.face),
    ...worn(look?.head),
  ];
}

/** Disegno unico e leggero, per le misure piccole. */
export const smallArt = (form: MascotForm, look?: Look): ArtName => {
  const base = FORM_ART[form];
  const suffix = (isFish(form) && look?.livery && LIVERY_SUFFIX[look.livery]) || '';
  return pick(`${base}${suffix}_piccola`);
};

export const SCENE_ART: Partial<Record<ItemId, ArtName>> = {
  notte_luna: 'scena_luna',
  neve: 'scena_neve',
  festa_primavera: 'scena_festa',
};
export const sceneArt = (scene: ItemId | null | undefined): ArtName =>
  (scene && SCENE_ART[scene]) || 'scena_giorno';

/** Decorazioni dal fondo al primo piano: la posizione è quella del riquadro, sempre la stessa. */
export const DECOR_ORDER = [
  'padiglione',
  'porta_drago',
  'ponte',
  'lanterne',
  'fior_loto',
] as const satisfies readonly ItemId[];

/** Riquadro in percentuale di una tela, per lo stile di un livello. */
export function placeOn(
  name: ArtName,
  canvas: { w: number; h: number },
  pivot?: readonly [number, number],
): Record<'left' | 'top' | 'width' | 'height', string> & { transformOrigin?: string } {
  const [x, y, w, h] = ART_BOXES[name];
  const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
  return {
    left: pct(x / canvas.w),
    top: pct(y / canvas.h),
    width: pct(w / canvas.w),
    height: pct(h / canvas.h),
    ...(pivot
      ? { transformOrigin: `${pct((pivot[0] - x) / w)} ${pct((pivot[1] - y) / h)}` }
      : {}),
  };
}
