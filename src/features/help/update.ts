// Cerca una versione nuova dell'app: se c'è, compare l'avviso di sempre con «Aggiorna». Non tocca mai i dati.
export type UpdateState = 'none' | 'found' | 'failed';

export async function checkForUpdate(): Promise<UpdateState> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) return 'failed';
    await reg.update();
    return reg.installing || reg.waiting ? 'found' : 'none';
  } catch {
    return 'failed';
  }
}
