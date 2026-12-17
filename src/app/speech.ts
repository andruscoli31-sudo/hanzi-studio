// Voce sintetica del dispositivo (Web Speech API): dichiarata come sintetica, mai presentata come registrazione reale.
export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  );
}

/** Legge il testo cinese con la voce sintetica del dispositivo; non fa nulla se il dispositivo non la offre. */
export function speakSynthetic(text: string): boolean {
  if (!canSpeak() || !text.trim()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
  return true;
}
