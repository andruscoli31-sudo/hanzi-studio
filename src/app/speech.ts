// Sintesi vocale del dispositivo (speechSynthesis) in cinese: cerca una voce zh-CN senza generare errori.

export type SpeakResult = 'ok' | 'unsupported' | 'noVoice';

function isChinese(v: SpeechSynthesisVoice): boolean {
  const lang = v.lang.toLowerCase().replace('_', '-');
  return (
    lang === 'zh-cn' ||
    lang.startsWith('zh-hans') ||
    lang === 'cmn-hans-cn' ||
    lang === 'zh'
  );
}

/** Le voci a volte arrivano in ritardo: aspetta l'evento voiceschanged per al massimo 1,5 secondi. */
async function loadVoices(
  synth: SpeechSynthesis,
  timeoutMs = 1500,
): Promise<SpeechSynthesisVoice[]> {
  const voices = synth.getVoices();
  if (voices.length) return voices;
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener?.('voiceschanged', done);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', done);
    setTimeout(done, timeoutMs);
  });
}

export async function findChineseVoice(
  timeoutMs = 1500,
): Promise<SpeechSynthesisVoice | null | 'unsupported'> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window))
    return 'unsupported';
  const voices = await loadVoices(window.speechSynthesis, timeoutMs);
  return (
    voices.find((v) => v.lang.toLowerCase().replace('_', '-') === 'zh-cn') ??
    voices.find(isChinese) ??
    null
  );
}

export async function speakChinese(text: string): Promise<SpeakResult> {
  const voice = await findChineseVoice();
  if (voice === 'unsupported') return 'unsupported';
  if (!voice) return 'noVoice';
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN';
  u.voice = voice;
  u.rate = 0.9;
  synth.speak(u);
  return 'ok';
}

let voiceCheck: Promise<boolean> | null = null;

/** Il dispositivo ha una voce cinese? Controllo breve, fatto una sola volta (serve a decidere se proporre l'ascolto). */
export function isChineseVoiceAvailable(): Promise<boolean> {
  voiceCheck ??= findChineseVoice(800).then((v) => v !== null && v !== 'unsupported');
  return voiceCheck;
}
