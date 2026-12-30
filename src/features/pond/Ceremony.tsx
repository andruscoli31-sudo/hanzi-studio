// La festa di una forma nuova, a schermo intero: raggi, bolle e la mascotte che cresce. Si chiude con un tocco e si rivede dalla stirpe.
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import { COINS } from '../../core/pond/coins';
import { FORMS, FORM_INFO } from '../../core/pond/mascot';
import type { MascotForm } from '../../core/pond/mascot';
import { EMPTY_LOOK } from '../../core/pond/shop';
import type { Look } from '../../core/pond/shop';
import { playUiSound } from '../../core/uiSounds';
import { Coins } from './Coins';
import { Mascot, MascotIcon } from './Mascot';

export function Ceremony({
  name,
  form,
  look = EMPTY_LOOK,
  coins = false,
  onClose,
}: {
  name: string;
  form: MascotForm;
  look?: Look;
  /** La prima volta si vedono anche le monete arrivate. */
  coins?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.showModal?.();
    close.current?.focus();
    playUiSound('correct');
  }, []);
  const before = FORMS[FORMS.indexOf(form) - 1];
  const info = FORM_INFO[form];
  return (
    <dialog
      ref={ref}
      className="ceremony"
      data-form={form}
      aria-labelledby="ceremony-title"
      data-testid="ceremony"
      onClose={onClose}
    >
      <span className="ceremony__rays" aria-hidden="true" />
      <div className="ceremony__stage" aria-hidden="true">
        {before && (
          <span className="ceremony__before">
            <MascotIcon form={before} />
          </span>
        )}
        <div className="ceremony__now">
          <Mascot form={form} look={look} />
        </div>
      </div>
      <div className="ceremony__text">
        <p className="ceremony__zh">
          <span lang="zh-CN" className="hanzi">
            {info.zh}
          </span>
          <Pinyin text={info.pinyin} />
        </p>
        <h2 id="ceremony-title">
          {t(`pond.ceremony.${form}`, { name, interpolation: { escapeValue: false } })}
        </h2>
        {coins && form !== 'fry' && (
          <p className="ceremony__coins">
            <Coins value={COINS.form} plus size={26} />
          </p>
        )}
        <button
          ref={close}
          type="button"
          className="button"
          onClick={() => ref.current?.close()}
        >
          {t('pond.ceremony.close')}
        </button>
      </div>
    </dialog>
  );
}
