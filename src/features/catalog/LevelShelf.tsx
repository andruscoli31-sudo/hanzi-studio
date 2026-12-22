// «Scaffale»: i livelli HSK come dorsi di libro colorati; quelli senza contenuti si vedono ma non si aprono.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CATALOG_LEVELS } from '../../core/catalogo';
import type { CatalogLevel, CatalogManifest, CatalogType } from '../../core/catalogo';
import { catalogUrl, LEVEL_NUMBER_ZH } from './catalogView';

export function LevelShelf({
  manifest,
  current,
  type,
}: {
  manifest: CatalogManifest;
  current?: CatalogLevel;
  type?: CatalogType;
}) {
  const { t } = useTranslation();
  const total = (level: CatalogLevel, only?: CatalogType) =>
    manifest.files
      .filter((f) => f.level === level && (!only || f.type === only))
      .reduce((n, f) => n + f.count, 0);
  return (
    <ul className="shelf" aria-label={t('catalog.levels')}>
      {CATALOG_LEVELS.map((level) => {
        const all = total(level);
        const words = total(level, 'lemmi');
        const body = (
          <>
            <span className="shelf__zh" aria-hidden="true" lang="zh-CN">
              {LEVEL_NUMBER_ZH[level - 1]}
            </span>
            <span className="shelf__hsk">HSK</span>
            <span className="shelf__num">{level === 7 ? '7–9' : level}</span>
            <span className="shelf__count">
              {words
                ? t('catalog.wordCount', { count: words })
                : all
                  ? t('catalog.itemCount', { count: all })
                  : t('catalog.soon')}
            </span>
          </>
        );
        return (
          <li key={level} data-level={level}>
            {all ? (
              <Link
                to={catalogUrl(level, type)}
                replace={current !== undefined}
                className="shelf__book"
                aria-current={current === level ? 'true' : undefined}
              >
                {body}
              </Link>
            ) : (
              <span className="shelf__book shelf__book--empty">{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
