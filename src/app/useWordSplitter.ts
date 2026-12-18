// Hook: il segmentatore jieba quando è pronto (null finché non si carica o se non è disponibile).
import { useEffect, useState } from 'react';
import { loadWordSplitter } from '../core/jiebaSplit';
import type { WordSplitter } from '../core/jiebaSplit';

export function useWordSplitter(): WordSplitter | null {
  const [splitter, setSplitter] = useState<WordSplitter | null>(null);
  useEffect(() => {
    let alive = true;
    void loadWordSplitter().then((s) => {
      if (alive) setSplitter(() => s);
    });
    return () => {
      alive = false;
    };
  }, []);
  return splitter;
}
