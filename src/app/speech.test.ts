// Test della voce del dispositivo con un motore finto: telefoni che non elencano, non suonano o perdono la frase dopo uno stop.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class Utterance {
  voice: { name: string } | null = null;
  lang = '';
  rate = 1;
  volume = 1;
  onstart?: () => void;
  onend?: () => void;
  onerror?: (e: { error: string }) => void;
  constructor(readonly text: string) {}
}

const VOICE = { name: 'Rotta', lang: 'zh_CN', localService: true };
let spoken: Utterance[];
let cancels: number;
/** Come risponde il motore a una richiesta. */
let engine: (u: Utterance) => 'ok' | 'silent' | string;
let voices: (typeof VOICE)[];

async function load() {
  vi.resetModules();
  return import('./speech');
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  spoken = [];
  cancels = 0;
  engine = () => 'ok';
  voices = [VOICE];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    resume: () => undefined,
    cancel: () => {
      cancels += 1;
      synth.speaking = false;
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    speak: (u: Utterance) => {
      spoken.push(u);
      const result = engine(u);
      if (result === 'silent') return;
      if (result === 'mute') {
        setTimeout(() => u.onstart?.(), 5);
        setTimeout(() => u.onend?.(), 15);
        return;
      }
      if (result !== 'ok')
        return void setTimeout(() => u.onerror?.({ error: result }), 5);
      setTimeout(() => {
        synth.speaking = true;
        u.onstart?.();
      }, 20);
      setTimeout(() => {
        synth.speaking = false;
        u.onend?.();
      }, 400);
    },
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('voce del dispositivo', () => {
  it('se la voce elencata non suona, prova con la sola lingua e poi se lo ricorda', async () => {
    const s = await load();
    engine = (u) => (u.voice ? 'silent' : 'ok');
    const onStart = vi.fn();
    const onProblem = vi.fn();
    s.speakSynthetic('书', { onStart, onProblem });
    await vi.advanceTimersByTimeAsync(4000);
    expect(spoken.map((u) => [u.voice?.name ?? null, u.lang])).toEqual([
      ['Rotta', 'zh-CN'],
      [null, 'zh-CN'],
    ]);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onProblem).not.toHaveBeenCalled();
    s.speakSynthetic('人');
    await vi.advanceTimersByTimeAsync(500);
    expect(spoken.at(-1)).toMatchObject({ text: '人', voice: null });
    expect(spoken).toHaveLength(3);
  });

  it('telefono che non elenca voci: si può provare, confermare e poi usare l’ascolto', async () => {
    voices = [];
    const s = await load();
    const settings = { competencies: ['listening' as const], listeningVoice: true };
    const before = s.spokenListeningReady(settings);
    await vi.advanceTimersByTimeAsync(2000);
    expect(await before).toBe(false);
    s.speakSynthetic('书');
    await vi.advanceTimersByTimeAsync(500);
    expect(spoken).toHaveLength(1);
    s.rememberMethod({ voice: null, lang: 'zh-CN' });
    expect(await s.spokenListeningReady(settings)).toBe(true);
    // Resta valido alla prossima apertura.
    expect(await (await load()).spokenListeningReady(settings)).toBe(true);
  });

  it('nessuno stop a vuoto; dopo uno stop vero la frase aspetta un attimo', async () => {
    const s = await load();
    s.stopSpeaking();
    expect(cancels).toBe(0);
    const onEnd = vi.fn();
    s.speakSynthetic('书', { onEnd });
    await vi.advanceTimersByTimeAsync(100);
    s.speakSynthetic('人');
    expect(cancels).toBe(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(spoken).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(150);
    expect(spoken.map((u) => u.text)).toEqual(['书', '人']);
  });

  it('una frase che finisce subito è muta: prova altri modi e alla fine lo dice', async () => {
    const s = await load();
    engine = () => 'mute';
    const onProblem = vi.fn();
    s.speakSynthetic('我们开始吧', { onProblem });
    await vi.advanceTimersByTimeAsync(2000);
    expect(spoken).toHaveLength(2);
    expect(onProblem).toHaveBeenCalledExactlyOnceWith('failed');
    s.noteComparison('Voce italiana', true);
    expect(s.voiceReport()).toContain('finita subito, muta');
    expect(s.voiceReport()).toContain('Voce italiana: si sente');
  });

  it('blocco del browser e guasto totale si dicono', async () => {
    const s = await load();
    const onProblem = vi.fn();
    engine = () => 'not-allowed';
    s.speakSynthetic('书', { onProblem });
    await vi.advanceTimersByTimeAsync(50);
    expect(onProblem).toHaveBeenLastCalledWith('blocked');
    engine = () => 'synthesis-failed';
    s.speakSynthetic('书', { onProblem });
    await vi.advanceTimersByTimeAsync(1000);
    expect(onProblem).toHaveBeenLastCalledWith('failed');
    expect(s.voiceReport()).toContain('synthesis-failed');
  });

  it('un testo lungo si legge frase per frase, con un solo avviso di fine', async () => {
    const s = await load();
    const onEnd = vi.fn();
    s.speakSynthetic('你好。我走了。\n再见', { onEnd });
    await vi.advanceTimersByTimeAsync(3000);
    expect(spoken.map((u) => u.text)).toEqual(['你好。', '我走了。', '再见']);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
