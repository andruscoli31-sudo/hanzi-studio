// Applica alla pagina le scelte di aspetto e suoni delle Impostazioni: caratteri sulla carta, colori dei toni, animazioni, suoni.
import { saveUiSoundsEnabled } from '../core/uiSounds';

export function applyLook(values: Record<string, unknown>): void {
  const root = document.documentElement;
  root.style.setProperty('--zh-scale', String(values.zhSize ?? 1));
  root.dataset.tones = values.tones === 'off' ? 'off' : 'std';
  root.dataset.motion = values.motion === 'ridotte' ? 'ridotte' : 'auto';
  root.dataset.mascot = values.mascotMotion ? 'live' : 'still';
  saveUiSoundsEnabled(Boolean(values.sounds));
}

/** Movimento ridotto: lo chiede il sistema, oppure «Animazioni: ridotte» nelle Impostazioni. */
export function reducedMotion(): boolean {
  return (
    document.documentElement.dataset.motion === 'ridotte' ||
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  );
}
