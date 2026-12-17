// Testo del significato di un lemma: l'italiano, e se manca (parola aggiunta dalla lista HSK) l'inglese.
import type { Lemma } from './model';

/** Significati da mostrare: quelli italiani, altrimenti quelli inglesi; vuoto se non ce n'è nessuno. */
export function meaningList(lemma: Pick<Lemma, 'meaningsIt' | 'meaningsEn'>): string[] {
  return lemma.meaningsIt.length ? lemma.meaningsIt : lemma.meaningsEn;
}

/** Il significato su una riga, per esercizi e feedback. */
export function meaningText(lemma: Pick<Lemma, 'meaningsIt' | 'meaningsEn'>): string {
  return meaningList(lemma).join('; ');
}
