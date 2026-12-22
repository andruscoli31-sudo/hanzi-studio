// Un incontro nel mondo reale: frase con la parola in evidenza, traduzione, fonte, momento e pulsante per riascoltare quel punto.
import { useTranslation } from 'react-i18next';
import { Headphones, BookOpen } from 'lucide-react';
import { Pinyin } from '../../app/Pinyin';
import { linkContenuto } from '../../ponte/contratto';
import type { Arrivo } from '../../ponte/contratto';
import { hereUrl } from './InteractiveLink';

export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60));
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

export function Marked({ text, word }: { text: string; word: string }) {
  return (
    <>
      {text.split(word).map((part, i) => (
        <span key={i}>
          {i > 0 && <mark>{word}</mark>}
          {part}
        </span>
      ))}
    </>
  );
}

export function SourceLine({
  arrival,
  word,
  beforeLeave,
}: {
  arrival: Arrivo;
  word: string;
  beforeLeave?: () => Promise<string>;
}) {
  const { t, i18n } = useTranslation();
  const { fonte } = arrival;
  const sentence = arrival.tipo === 'frase' ? arrival.zh : arrival.frase;
  const pinyin = arrival.tipo === 'frase' ? arrival.pinyin : arrival.frasePinyin;
  const translation =
    arrival.fraseIt || (arrival.tipo === 'frase' ? arrival.significatoIt : '');
  const date = new Date(arrival.creatoIl).toLocaleDateString(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const point = { ms: fonte.ms, riga: fonte.riga };
  return (
    <div className="encounter">
      {sentence && sentence !== word && (
        <>
          <p className="encounter__zh hanzi" lang="zh-CN">
            <Marked text={sentence} word={word} />
          </p>
          {pinyin && <Pinyin text={pinyin} className="encounter__pinyin" />}
          {translation && <p className="encounter__it">{translation}</p>}
        </>
      )}
      <p className="encounter__source">
        <span lang="zh-CN">{fonte.titolo}</span>
        {fonte.editore && ` · ${fonte.editore}`}
        {fonte.ms !== null && ` · ${clock(fonte.ms)}`}
        {` · ${date}`}
      </p>
      {fonte.contenutoId && (
        <a
          className="encounter__play"
          href={linkContenuto(fonte.contenutoId, point, hereUrl())}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            void (beforeLeave ? beforeLeave() : Promise.resolve(hereUrl())).then((da) =>
              window.location.assign(linkContenuto(fonte.contenutoId, point, da)),
            );
          }}
        >
          {fonte.ms !== null ? (
            <>
              <Headphones aria-hidden="true" size={16} />{' '}
              {t('bridge.replay', { at: clock(fonte.ms) })}
            </>
          ) : (
            <>
              <BookOpen aria-hidden="true" size={16} /> {t('bridge.reread')}
            </>
          )}
        </a>
      )}
    </div>
  );
}
