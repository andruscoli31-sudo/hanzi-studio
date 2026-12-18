// Colore stabile per radicale: ogni radicale ha sempre la stessa tinta, così si riconosce a colpo d'occhio.
export function radicalHue(ch: string): number {
  const cp = ch.codePointAt(0) ?? 0;
  return Math.round((cp * 137.508) % 360);
}

/** Colore CSS del radicale (tinta fissa, saturazione e luminosità leggibili su chiaro e scuro). */
export function radicalColor(ch: string): string {
  return `hsl(${radicalHue(ch)} 62% 44%)`;
}

/** Colore più chiaro per sfondi tenui del radicale. */
export function radicalTint(ch: string): string {
  return `hsl(${radicalHue(ch)} 70% 92%)`;
}
