// Albero della rete in sovraimpressione durante il ripasso: la sessione resta aperta sotto, come con Approfondisci.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { Lemma } from '../../core/model';
import { RelationTree } from '../archive/RelationTree';

export function RelationSheet({ lemma, onClose }: { lemma: Lemma; onClose: () => void }) {
  const { t } = useTranslation();
  const [root, setRoot] = useState(lemma.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="rtree-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={t('network.treeTitle')}
    >
      <div className="rtree-sheet__bar">
        <span className="rtree-sheet__title">{t('network.treeTitle')}</span>
        <button type="button" className="button button--secondary" onClick={onClose}>
          <X aria-hidden="true" size={18} /> {t('network.close')}
        </button>
      </div>
      <div className="rtree-sheet__body">
        <RelationTree key={root} rootId={root} onCenter={setRoot} />
      </div>
    </div>,
    document.body,
  );
}
