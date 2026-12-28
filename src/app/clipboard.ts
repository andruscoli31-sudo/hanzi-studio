// Copia un testo negli appunti, con un piano B (campo di testo nascosto) per i browser che non permettono l'API.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

/**
 * Copia un testo ancora da preparare. Safari permette la copia solo subito dopo il tocco: si passa la promessa agli
 * appunti senza aspettarla; altrove si aspetta e si usa la copia normale. Rifiuta se il testo non si può preparare.
 */
export async function copyTextWhenReady(text: Promise<string>): Promise<boolean> {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const blob = text.then((s) => new Blob([s], { type: 'text/plain' }));
      blob.catch(() => undefined); // l'errore del testo si riceve sotto, da `await text`
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      return true;
    } catch {
      /* si prova con la copia normale */
    }
  }
  return copyText(await text);
}
