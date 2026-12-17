// Profili di studio: un tocco applica nuovi lemmi, ripasso infinito e (per Rilassato) la pausa; il profilo attivo diventa «Personalizzato» quando si cambia un valore.
import { useTranslation } from 'react-i18next';
import { useStudySettings } from '../../app/useStudySettings';
import { PROFILES, activeProfile, profilePatch } from '../../core/profiles';

export function ProfilesSection() {
  const { t } = useTranslation();
  const { settings, update } = useStudySettings();
  if (!settings) return null;
  const current = activeProfile(settings);

  return (
    <section className="card" aria-labelledby="profiles-title">
      <h2 id="profiles-title">{t('settings.profiles.title')}</h2>
      <p className="muted small">{t('settings.profiles.hint')}</p>
      <p>
        <strong data-testid="profile-current">
          {current
            ? t(`settings.profiles.names.${current}`)
            : t('settings.profiles.custom')}
        </strong>
      </p>
      <div className="profile-grid">
        {PROFILES.map((p) => (
          <button
            key={p.id}
            type="button"
            className="profile-card"
            aria-pressed={current === p.id}
            data-testid={`profile-${p.id}`}
            onClick={() => void update(profilePatch(p))}
          >
            <span className="profile-card__name">
              {t(`settings.profiles.names.${p.id}`)}
            </span>
            <span className="muted small">
              {t('settings.profiles.line', {
                newPerDay: p.newPerDay,
                extraPerDay: p.extraPerDay,
              })}
              {p.sessionMinutes !== undefined &&
                ' · ' + t('settings.profiles.break', { minutes: p.sessionMinutes })}
            </span>
            <span className="muted small">
              {t('settings.profiles.retention', { percent: p.retentionPercent })}
            </span>
          </button>
        ))}
      </div>
      <p className="field__hint">{t('settings.profiles.notApplied')}</p>
    </section>
  );
}
