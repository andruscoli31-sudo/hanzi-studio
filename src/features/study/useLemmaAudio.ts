// Riproduce la pronuncia di un lemma: audio personale se c'è, altrimenti sintesi vocale del dispositivo.
import { useCallback, useEffect, useRef } from 'react';
import { speakChinese } from '../../app/speech';
import type { SpeakResult } from '../../app/speech';
import type { ArchiveRepository } from '../../data/repository';

export type PlayResult = SpeakResult | 'blocked';

/** Restituisce `play()`: prova l'audio personale (se presente) e poi la voce del dispositivo. */
export function useLemmaAudio(repo: ArchiveRepository, lemmaId: string, text: string) {
  const urlRef = useRef<{ id: string; url: string | null } | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current?.url) URL.revokeObjectURL(urlRef.current.url);
      urlRef.current = null;
    },
    [lemmaId],
  );

  return useCallback(async (): Promise<PlayResult> => {
    if (urlRef.current?.id !== lemmaId) {
      const [asset] = await repo.listAudio(lemmaId);
      urlRef.current = {
        id: lemmaId,
        url: asset ? URL.createObjectURL(asset.blob) : null,
      };
    }
    const url = urlRef.current.url;
    if (url) {
      try {
        await new Audio(url).play();
        return 'ok';
      } catch {
        return 'blocked';
      }
    }
    return speakChinese(text);
  }, [repo, lemmaId, text]);
}
