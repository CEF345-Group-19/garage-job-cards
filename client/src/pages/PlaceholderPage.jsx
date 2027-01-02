import { EmptyState } from '../components/UI.jsx';
import { useI18n } from '../lib/I18nContext.jsx';

export function PlaceholderPage({ titleKey, textKey, icon = 'settings' }) {
  const { t } = useI18n();
  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t(titleKey)}</h1>
        </div>
      </div>
      <EmptyState icon={icon} title={t(titleKey)} text={t(textKey)} />
    </div>
  );
}
