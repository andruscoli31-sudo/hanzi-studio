// Testata delle sezioni delle Impostazioni: titolo, breve descrizione, carattere decorativo e nota verticale.
import { ChevronDown } from 'lucide-react';

/** Carattere della testata e nota verticale del pannello aperto (decorativi, solo semplificati). */
const SECTION_ZH: Record<string, { char: string; note: string }> = {
  cat: { char: '类', note: '类别管理' },
  rip: { char: '复', note: '复习设置' },
  ver: { char: '版', note: '卡片版本' },
  es: { char: '练', note: '练习设置' },
  scr: { char: '写', note: '书写设置' },
  asp: { char: '色', note: '外观设置' },
  aud: { char: '音', note: '声音设置' },
  ges: { char: '手', note: '手势键盘' },
  dati: { char: '存', note: '数据同步' },
  ai: { char: '稿', note: '草稿智能' },
  adv: { char: '高', note: '高级设置' },
  interactive: { char: '门', note: '真实世界' },
  data: { char: '存', note: '数据备份' },
  about: { char: '信', note: '关于应用' },
  licenses: { char: '证', note: '许可来源' },
};

export function SectionSummary({
  id,
  title,
  desc,
}: {
  id: string;
  title: string;
  desc: string;
}) {
  const zh = SECTION_ZH[id];
  return (
    <summary className="settings-section__summary">
      <span className="settings-section__head">
        <span className="settings-section__title">{title}</span>
        <small className="settings-section__desc">{desc}</small>
      </span>
      {zh && (
        <span className="settings-section__zh" aria-hidden="true" lang="zh-CN">
          {zh.char}
        </span>
      )}
      <ChevronDown aria-hidden="true" size={20} className="settings-section__chevron" />
    </summary>
  );
}

/** Nota verticale in cinese a sinistra del pannello aperto. */
export function SectionNote({ id }: { id: string }) {
  const zh = SECTION_ZH[id];
  if (!zh) return null;
  return (
    <span className="settings-section__note" aria-hidden="true" lang="zh-CN">
      {zh.note}
    </span>
  );
}
