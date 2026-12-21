// Collega i suoni d'interfaccia: apertura dell'app e clic su pulsanti e link (data-sound="back" per il ritorno).
import { useEffect } from 'react';
import { playUiSound } from '../core/uiSounds';

export function UiSoundsProvider(): null {
  useEffect(() => {
    playUiSound('open');
    const onClick = (e: MouseEvent): void => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        'button, a[href]',
      );
      if (!el || (el as HTMLButtonElement).disabled) return;
      const kind = el.dataset.sound;
      if (kind === 'none') return;
      playUiSound(kind === 'back' ? 'back' : 'click');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
