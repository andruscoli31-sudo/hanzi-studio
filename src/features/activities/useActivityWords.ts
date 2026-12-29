// Parole di un'attività: divisione della frase, conoscenza e significato (archivio, poi testo, poi catalogo), «+ Bozze».
import { useCallback, useMemo } from 'react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useWordSplitter } from '../../app/useWordSplitter';
import { CATALOG_LEVELS } from '../../core/catalogo';
import type { CatalogLemma } from '../../core/catalogo';
import { meaningText } from '../../core/lemmaText';
import {
  KNOWN_THRESHOLD,
  buildWordIndex,
  groupStates,
  knowledgeOf,
  segmentText,
} from '../../core/reader';
import type { Token } from '../../core/reader';
import type { TutorActivity } from '../../core/activities';
import type { WordTools } from './LineText';
import type { OpenWord } from './ActivityPlayer';
import type { WordInfo } from './WordSheet';

export function useActivityWords(activity: TutorActivity | undefined) {
  const { repo, catalog } = useData();
  const { data } = useRepoQuery(async (r) => {
    const [study, threshold] = await Promise.all([
      r.loadStudyData(),
      r.getSetting<number>('reader.knownThresholdDays'),
    ]);
    return { study, threshold: threshold ?? KNOWN_THRESHOLD.default };
  }, []);
  const splitter = useWordSplitter();
  const glossary = useMemo(
    () => new Map((activity?.glossary ?? []).map((g) => [g.zh, g])),
    [activity],
  );

  const { tools, index } = useMemo(() => {
    const lemmas = new Map((data?.study.lemmas ?? []).map((l) => [l.id, l]));
    const index = buildWordIndex([...lemmas.values()]);
    const states = groupStates(data?.study.states ?? []);
    const customWords = [...glossary.keys(), ...(activity?.words ?? [])];
    const cache = new Map<string, Token[]>();
    const tools: WordTools = {
      tokens: (zh) => {
        const known = cache.get(zh);
        if (known) return known;
        const tokens = segmentText(
          zh,
          index,
          { customWords, splitWords: [] },
          splitter,
        ).flatMap((s) => s.tokens);
        cache.set(zh, tokens);
        return tokens;
      },
      knowledge: (id) =>
        knowledgeOf(id, states, data?.threshold ?? KNOWN_THRESHOLD.default),
    };
    return { tools, index };
  }, [data, splitter, glossary, activity]);

  /** Ciò che si sa subito della parola, senza aspettare il catalogo. */
  const info = useCallback(
    ({ token, pinyin }: OpenWord): WordInfo => {
      // Per caratteri: la parola può essere entrata nelle bozze dopo che la scheda si è aperta.
      const lemma = index.get(token.text);
      const given = glossary.get(token.text);
      const own = lemma ? meaningText(lemma) : '';
      return {
        zh: token.text,
        // Nel testo la lettura giusta è quella della frase (多音字); la scheda serve se manca.
        pinyin: pinyin || given?.pinyin || lemma?.pinyin || null,
        meaning: own || given?.it || null,
        origin: own ? 'archive' : given ? 'activity' : null,
        lemmaId: lemma?.id ?? null,
        knowledge: tools.knowledge(lemma?.id ?? null),
        hskLevel: lemma?.hskLevel ?? null,
      };
    },
    [glossary, index, tools],
  );

  /** Cerca la parola nel catalogo di partenza, un livello alla volta. */
  const lookUp = useCallback(
    async (zh: string): Promise<CatalogLemma | null> => {
      for (const level of CATALOG_LEVELS) {
        const found = (await catalog.load('lemmi', level).catch(() => [])).find(
          (l) => l.simplified === zh,
        );
        if (found) return found;
      }
      return null;
    },
    [catalog],
  );

  const addDraft = useCallback(
    async (word: WordInfo) => {
      await repo.createLemma({
        simplified: word.zh,
        pinyin: word.pinyin ?? '',
        meaningsIt: word.meaning ? [word.meaning] : [],
        meaningsEn: [],
        partOfSpeech: null,
        hskLevel: null,
        notes: '',
        categoryId: null,
        tags: word.pinyin && word.meaning ? [] : ['da-completare'],
      });
    },
    [repo],
  );
  return { ready: !!data, tools, info, lookUp, addDraft };
}
