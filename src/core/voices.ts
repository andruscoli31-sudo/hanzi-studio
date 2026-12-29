// Scelta della voce cinese tra quelle del dispositivo: mandarino (mai cantonese), preferendo la Cina continentale e le voci offline.
export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
  default?: boolean;
}

/** Codice lingua uniforme: alcuni telefoni scrivono `zh_CN`, altri `cmn-Hans-CN`. */
const norm = (lang: string) => lang.toLowerCase().replace(/_/g, '-');

/** Mandarino: il cantonese (Hong Kong, `yue`) si legge in un altro modo e insegnerebbe suoni sbagliati. */
export function isMandarin(voice: Pick<VoiceLike, 'lang' | 'name'>): boolean {
  const lang = norm(voice.lang);
  if (!/^(zh|cmn)(-|$)/.test(lang)) return false;
  return !/(^|-)(hk|mo|yue)(-|$)/.test(lang) && !/cantones|粤|廣東/i.test(voice.name);
}

/** Più basso = migliore: Cina continentale, poi mandarino generico, poi Singapore e Taiwan. */
function region(lang: string): number {
  const l = norm(lang);
  if (/-cn(-|$)/.test(l)) return 0;
  if (/-hans(-|$)/.test(l) || l === 'zh' || l === 'cmn') return 1;
  if (/-sg(-|$)/.test(l)) return 2;
  return 3;
}

/** Voci utilizzabili, dalla migliore. L'ordine d'arrivo del dispositivo decide a parità. */
export function mandarinVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  return voices
    .filter(isMandarin)
    .map((v, i) => ({ v, i }))
    .sort(
      (a, b) =>
        region(a.v.lang) - region(b.v.lang) ||
        Number(b.v.localService) - Number(a.v.localService) ||
        a.i - b.i,
    )
    .map((x) => x.v);
}

/** Voce da usare: quella scelta nelle impostazioni se c'è ancora, altrimenti la migliore. Null = nessuna voce cinese. */
export function pickVoice<V extends VoiceLike>(
  voices: readonly V[],
  preferred: string | null | undefined,
): V | null {
  const usable = mandarinVoices(voices);
  return usable.find((v) => v.name === preferred) ?? usable[0] ?? null;
}

export type VoicePlatform = 'android' | 'ios' | 'mac' | 'windows' | 'other';

/** Sistema del dispositivo, solo per mostrare le istruzioni giuste su come aggiungere la voce. */
export function voicePlatform(userAgent: string, touchPoints = 0): VoicePlatform {
  if (/android/i.test(userAgent)) return 'android';
  // L'iPad si presenta come un Mac, ma ha lo schermo a tocco.
  if (
    /iphone|ipad|ipod/i.test(userAgent) ||
    (/macintosh/i.test(userAgent) && touchPoints > 1)
  )
    return 'ios';
  if (/macintosh/i.test(userAgent)) return 'mac';
  if (/windows/i.test(userAgent)) return 'windows';
  return 'other';
}
