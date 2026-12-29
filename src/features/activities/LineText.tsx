// Una frase cinese divisa in parole toccabili, con pinyin sopra le parole quando è richiesto. Solo testo, mai HTML.
import { TonedPinyin } from '../../app/Pinyin';
import { syllablesByCharacter } from '../../core/pinyin';
import { piecesOf } from './pieces';
import type { ActivityLine } from '../../core/activities';
import type { Knowledge, Token } from '../../core/reader';

export type WordToken = Extract<Token, { kind: 'word' }>;

/** Divisione in parole e conoscenza: arrivano dall'archivio (useActivityWords). */
export interface WordTools {
  tokens: (zh: string) => Token[];
  knowledge: (lemmaId: string | null) => Knowledge;
}

/** Pinyin di ogni parola della frase, preso dal pinyin della frase stessa (il contesto decide i toni). */
export function pinyinOfTokens(line: ActivityLine, tokens: readonly Token[]) {
  const syllables = syllablesByCharacter(line.zh, line.pinyin);
  let at = 0;
  return tokens.map((t) => {
    if (t.kind !== 'word') return null;
    const n = [...t.text].length;
    const own = syllables?.slice(at, at + n).join('') ?? null;
    at += n;
    return own;
  });
}

export function LineText({
  line,
  tools,
  showPinyin,
  selected,
  onWord,
}: {
  line: ActivityLine;
  tools: WordTools;
  showPinyin: boolean;
  /** Posizione della parola aperta in questa frase. */
  selected: number | null;
  onWord: (token: WordToken, pinyin: string | null) => void;
}) {
  const tokens = tools.tokens(line.zh);
  const readings = pinyinOfTokens(line, tokens);
  const aligned = readings.some((r) => r !== null);
  return (
    <>
      <span className="act-line" lang="zh-CN">
        {piecesOf(tokens).map((p, k) => {
          const i = p.word;
          const tok = i === null ? null : tokens[i];
          return (
            <span key={k} className={tok ? 'act-piece' : undefined}>
              {p.before}
              {i !== null && tok?.kind === 'word' && (
                <button
                  type="button"
                  className={`act-word act-word--${tools.knowledge(tok.lemmaId)}`}
                  data-knowledge={tools.knowledge(tok.lemmaId)}
                  aria-pressed={selected === tok.start}
                  onClick={() => onWord(tok, readings[i])}
                >
                  {showPinyin && readings[i] ? (
                    <ruby>
                      {tok.text}
                      <rt lang="zh-Latn-pinyin">
                        <TonedPinyin text={readings[i]} />
                      </rt>
                    </ruby>
                  ) : (
                    tok.text
                  )}
                </button>
              )}
              {p.after}
            </span>
          );
        })}
      </span>
      {showPinyin && !aligned && line.pinyin && (
        <span className="act-line__pinyin pinyin" lang="zh-Latn-pinyin">
          {line.pinyin}
        </span>
      )}
    </>
  );
}
