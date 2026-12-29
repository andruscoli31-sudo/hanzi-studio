// Test delle registrazioni: si usa il file se c'è, la voce del dispositivo se manca o non arriva, e il blocco si dice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const speakSynthetic = vi.fn();
vi.mock('./speech', () => ({
  canSpeak: () => true,
  preferredSpeechRate: () => 0.8,
  speakSynthetic: (...a: unknown[]) => speakSynthetic(...a) as unknown,
  spokenListeningReady: () => Promise.resolve(false),
  stopSpeaking: () => undefined,
}));

let played: { src: string; playbackRate: number }[];
let play: () => Promise<void>;

beforeEach(() => {
  vi.resetModules();
  speakSynthetic.mockClear();
  played = [];
  play = () => Promise.resolve();
  vi.stubGlobal(
    'Audio',
    class {
      playbackRate = 1;
      constructor(readonly src: string) {
        played.push(this);
      }
      pause = () => undefined;
      play = () => play();
    },
  );
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response(JSON.stringify({ persona: ['朋友'] }))),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function load() {
  const m = await import('./wordRecordings');
  await m.loadRecordings();
  return m;
}

describe('registrazioni delle parole', () => {
  it('usa il file alla velocità scelta, e la voce del dispositivo per le altre parole', async () => {
    const m = await load();
    const onStart = vi.fn();
    m.speakWord('朋友', { onStart });
    await vi.waitFor(() => expect(onStart).toHaveBeenCalled());
    expect(played[0].src).toContain(`voci/${encodeURIComponent('朋友')}.mp3`);
    expect(played[0].playbackRate).toBe(0.8);
    expect(speakSynthetic).not.toHaveBeenCalled();
    m.speakWord('网站');
    expect(speakSynthetic).toHaveBeenCalledOnce();
  });

  it('file non raggiungibile: voce del dispositivo; browser che blocca: lo dice', async () => {
    const m = await load();
    play = () => Promise.reject(new Error('rete'));
    m.speakWord('朋友');
    await vi.waitFor(() => expect(speakSynthetic).toHaveBeenCalledOnce());
    play = () => Promise.reject(new DOMException('', 'NotAllowedError'));
    const onProblem = vi.fn();
    m.speakWord('朋友', { onProblem });
    await vi.waitFor(() => expect(onProblem).toHaveBeenCalledWith('blocked'));
    expect(speakSynthetic).toHaveBeenCalledOnce();
  });
});
