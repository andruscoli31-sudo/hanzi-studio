// Coppie di parole confuse più spesso: in Statistiche tutte, nella scheda del lemma solo le sue.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { meaningText } from '../../core/lemmaText';
import type { Lemma } from '../../core/model';

const LIMIT = 10;

function Word({ lemma }: { lemma: Lemma }) {
  return (
    <Link to={`/archivio/lemma/${lemma.id}`} className="confused__word">
      <span className="hanzi" lang="zh-Hans">
        {lemma.simplified}
      </span>
      <Pinyin text={lemma.pinyin} />
      <small>{meaningText(lemma)}</small>
    </Link>
  );
}

/** Con `lemmaId` mostra solo le parole confuse con quella, e niente se non ce ne sono. */
export function ConfusedPairs({ lemmaId }: { lemmaId?: string }) {
  const { t } = useTranslation();
  const { data } = useRepoQuery(
    async (r) => {
      const pairs = (await r.confusionPairs())
        .filter((p) => !lemmaId || p.a === lemmaId || p.b === lemmaId)
        .slice(0, LIMIT);
      const ids = [...new Set(pairs.flatMap((p) => [p.a, p.b]))];
      const details = await Promise.all(ids.map((id) => r.getLemma(id)));
      return {
        pairs,
        byId: new Map(
          details.flatMap((d) => (d ? [[d.lemma.id, d.lemma] as const] : [])),
        ),
      };
    },
    [lemmaId],
  );
  if (!data) return null;
  const rows = data.pairs.flatMap((p) => {
    const a = data.byId.get(lemmaId === p.b ? p.b : p.a);
    const b = data.byId.get(lemmaId === p.b ? p.a : p.b);
    return a && b ? [{ ...p, first: a, second: b }] : [];
  });
  if (!rows.length)
    return lemmaId ? null : <p className="muted">{t('confusion.empty')}</p>;
  const list = (
    <ul className="confused" data-testid="confused-pairs">
      {rows.map((p) => (
        <li key={`${p.a}|${p.b}`}>
          {!lemmaId && <Word lemma={p.first} />}
          <Word lemma={p.second} />
          <span className="confused__count">
            {t('confusion.times', { count: p.count })}
          </span>
        </li>
      ))}
    </ul>
  );
  if (!lemmaId) return list;
  return (
    <section className="card" aria-labelledby="confused-title">
      <h2 id="confused-title">{t('confusion.withTitle')}</h2>
      {list}
    </section>
  );
}
