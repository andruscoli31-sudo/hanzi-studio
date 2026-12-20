// Formula di una struttura a blocchi: parole fisse in vermiglio con pinyin, parti da riempire tratteggiate.
import { useTranslation } from 'react-i18next';
import { parsePattern } from '../../core/grammarView';
import type { PatternToken } from '../../core/grammarView';

function Token({ token }: { token: PatternToken }) {
  switch (token.kind) {
    case 'fixed':
      return (
        <span className="formula__fixed">
          <span className="formula__zh" lang="zh-CN">
            {token.text}
          </span>
          {token.pinyin && <span className="formula__py">{token.pinyin}</span>}
        </span>
      );
    case 'slot':
      return <span className="formula__slot">{token.text}</span>;
    case 'plus':
      return <span className="formula__op">+</span>;
    case 'or':
      return <span className="formula__op">/</span>;
    case 'comma':
      return <span className="formula__op">，</span>;
  }
}

export function PatternFormula({
  pattern,
  patternPinyin,
  legend = true,
}: {
  pattern: string;
  patternPinyin: string;
  legend?: boolean;
}) {
  const { t } = useTranslation();
  const parts = parsePattern(pattern, patternPinyin);
  return (
    <div className="formula-wrap">
      {/* Agli screen reader si legge la formula com'è scritta nella scheda. */}
      <p className="formula" role="img" aria-label={`${pattern} · ${patternPinyin}`}>
        {parts.map((p, i) =>
          p.kind === 'optional' ? (
            <span key={i} className="formula__optional" aria-hidden="true">
              {p.parts.map((q, j) => (
                <Token key={j} token={q} />
              ))}
            </span>
          ) : (
            <span key={i} className="formula__part" aria-hidden="true">
              <Token token={p} />
            </span>
          ),
        )}
      </p>
      {legend && (
        <p className="formula__legend" aria-hidden="true">
          <span>
            <i className="formula__key formula__key--fixed" /> {t('grammar.legend.fixed')}
          </span>
          <span>
            <i className="formula__key formula__key--slot" /> {t('grammar.legend.slot')}
          </span>
          <span>
            <i className="formula__key formula__key--optional" />{' '}
            {t('grammar.legend.optional')}
          </span>
        </p>
      )}
    </div>
  );
}
