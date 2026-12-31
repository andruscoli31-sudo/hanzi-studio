// Materiale creato dall'IA, una pagina per sezione: testi, frasi, esercizi, grammatica, etimologia, curiosità.
import { TappableZh } from '../../app/TappableZh';
import { EmptyScene } from '../../app/Quiet';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { AI_SECTIONS } from '../../core/aiImport';
import type { AiItemRecord } from '../../core/aiImport';

type Str = (v: unknown) => string;
const text: Str = (v) => (typeof v === 'string' ? v : '');
const obj = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};

export function MaterialsPage() {
  const { t } = useTranslation();
  const { section = '' } = useParams();
  const known = (AI_SECTIONS as readonly string[]).includes(section);
  const { data: items } = useRepoQuery(
    (r) => (known ? r.listAiItems(section) : Promise.resolve([] as AiItemRecord[])),
    [section, known],
  );

  if (!known) return <p>{t('materials.unknown')}</p>;
  return (
    <section>
      <h1>{t(`materials.section.${section}`)}</h1>
      {items && items.length === 0 && (
        <EmptyScene>
          <p className="muted">{t('materials.empty')}</p>
        </EmptyScene>
      )}
      <div className="materials-list">
        {(items ?? []).map((item) => (
          <MaterialCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

function MaterialCard({ item }: { item: AiItemRecord }) {
  const d = item.data;
  const body = obj(d.body);
  const title = text(d.title) || text(d.character) || text(d.pattern) || text(d.question);
  return (
    <article className="card material-card" data-kind={item.kind}>
      {title && <h3>{title}</h3>}
      {text(d.zh) && (
        <p className="hanzi" lang="zh-CN">
          <TappableZh text={text(d.zh)} translation={text(d.it)} />
        </p>
      )}
      {text(body.zh) && (
        <p className="hanzi" lang="zh-CN">
          <TappableZh text={text(body.zh)} translation={text(body.it)} />
        </p>
      )}
      {(text(d.pinyin) || text(body.pinyin)) && (
        <p className="muted">{text(d.pinyin) || text(body.pinyin)}</p>
      )}
      {text(d.it) && <p>{text(d.it)}</p>}
      {text(body.it) && <p>{text(body.it)}</p>}
      {Array.isArray(d.options) && (
        <ul>
          {(d.options as unknown[]).map((o, i) => (
            <li key={i}>{text(o)}</li>
          ))}
        </ul>
      )}
      {text(d.answer) && (
        <p>
          <strong>{text(d.answer)}</strong>
        </p>
      )}
    </article>
  );
}
