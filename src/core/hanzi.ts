// Validazione e pulizia dei caratteri cinesi (ideogrammi CJK) inseriti o incollati.

/** Toglie spazi, spazi non separabili e caratteri invisibili che arrivano spesso con l'incolla. */
export function cleanHanzi(input: string): string {
  return input.normalize('NFC').replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, '');
}

/** true se il testo (dopo la pulizia) contiene solo ideogrammi CJK. */
export function isValidHanzi(input: string): boolean {
  const text = cleanHanzi(input);
  return text.length > 0 && /^\p{Script=Han}+$/u.test(text);
}

/** true se il testo contiene almeno un ideogramma CJK. */
export function containsHanzi(input: string): boolean {
  return /\p{Script=Han}/u.test(input);
}
