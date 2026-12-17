// Bozza dei metadati di un audio nei moduli (fonte, licenza, testo della licenza, parlante).
import type { AudioLicense, AudioMeta } from '../../core/audio';

export type MetaDraft = {
  source: string;
  license: AudioLicense | '';
  licenseText: string;
  speaker: string;
};

export const EMPTY_META: MetaDraft = {
  source: '',
  license: '',
  licenseText: '',
  speaker: '',
};

/** Converte la bozza nei metadati da salvare (la validazione è in core/audio.ts). */
export function draftToMeta(d: MetaDraft): Partial<AudioMeta> {
  return {
    source: d.source,
    license: d.license || undefined,
    licenseText: d.licenseText,
    speaker: d.speaker,
  };
}
