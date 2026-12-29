// Aiuto per i test end-to-end: voce finta del dispositivo, che arriva in ritardo e ricorda i testi letti.
import type { Page } from '@playwright/test';

/** Sostituisce la sintesi vocale: registra i testi letti e, come i telefoni, dà l'elenco delle voci dopo un po'. */
export async function fakeVoice(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { spoken: { text: string; rate: number }[] };
    w.spoken = [];
    let ready = false;
    setTimeout(() => (ready = true), 400);
    const voices = [
      { name: 'Cantonese', lang: 'zh-HK', localService: true },
      { name: 'Mandarino', lang: 'zh_CN', localService: true },
    ];
    class Utterance {
      voice: { name: string } | null = null;
      lang = '';
      rate = 1;
      onstart?: () => void;
      onend?: () => void;
      constructor(readonly text: string) {}
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speaking: false,
        pending: false,
        getVoices: () => (ready ? voices : []),
        cancel: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        speak: (u: Utterance) => {
          if (u.voice ? u.voice.name !== 'Mandarino' : u.lang !== 'zh-CN')
            throw new Error('voce sbagliata');
          w.spoken.push({ text: u.text, rate: u.rate });
          setTimeout(() => u.onstart?.(), 10);
          // Durata credibile: una frase finita troppo presto l'app la considera muta.
          setTimeout(() => u.onend?.(), 20 + (u.text.length * 130) / u.rate);
        },
      },
    });
  });
}
