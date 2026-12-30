// Frasi della mascotte: quali si possono dire e quando. I testi (cinese, pinyin, traduzione) sono in `pond.say`.
export const PHRASES = {
  tap: ['hello', 'swim', 'water', 'tickle', 'friends', 'happy', 'tea', 'go'],
  greet: ['hello', 'seeYou', 'welcomeBack', 'goodDay', 'go'],
  goal: ['great', 'awesome', 'strong', 'step'],
  finish: ['great', 'awesome', 'strong', 'step', 'rest', 'tomorrow'],
  grow: ['grow', 'awesome', 'happy'],
  gift: ['thanks', 'pretty', 'like'],
} as const;
export type Occasion = keyof typeof PHRASES;
export type PhraseId = (typeof PHRASES)[Occasion][number] | TimeGreeting;
type TimeGreeting = 'morning' | 'afternoon' | 'evening';

/** Il saluto giusto per l'ora. */
export const timeGreeting = (hour: number): TimeGreeting =>
  hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

/** Una frase per l'occasione, mai la stessa due volte di fila. */
export function pickPhrase(
  occasion: Occasion,
  previous?: PhraseId,
  random: () => number = Math.random,
): PhraseId {
  const list = (PHRASES[occasion] as readonly PhraseId[]).filter((p) => p !== previous);
  return list[Math.floor(random() * list.length)];
}
