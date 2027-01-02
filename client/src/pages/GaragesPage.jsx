import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { Icon } from '../components/Icons.jsx';
import { ErrorBanner, LoadingPanel } from '../components/UI.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { useToast } from '../lib/ToastContext.jsx';

export function GaragesPage() {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [garages, setGarages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setGarages(await api.listGarages());
    } catch (err) {
      setError(err.message || t('app.genericError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (g) => {
    try {
      const updated = await api.setGarageSuspension(g.id, !g.isSuspended);
      setGarages((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      showToast(t('garages.updated'), 'ok');
    } catch (err) {
      showToast(err.message || t('app.genericError'), 'error');
    }
  };

  if (loading) return <LoadingPanel />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('garages.title')}</h1>
          <p className="page-sub">{t('garages.sub')}</p>
        </div>
      </div>

      <div className="panel">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Garage</th>
                <th>{t('garages.plan')}</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {garages.map((g) => (
                <tr key={g.id}>
                  <td>
                    <strong>{g.name}</strong>
                    <div className="xs muted">{g.address} · {g.contactNumber}</div>
                  </td>
                  <td>{g.subscriptionPlan}</td>
                  <td>
                    <span className={`stamp ${g.isSuspended ? 'stamp--cancelled' : 'stamp--ready_for_collection'}`}>
                      <Icon name={g.isSuspended ? 'x' : 'check'} />
                      <span>{g.isSuspended ? t('garages.suspended') : t('garages.active')}</span>
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className={`btn btn--sm ${g.isSuspended ? 'btn--primary' : 'btn--secondary'}`}
                      onClick={() => toggle(g)}
                    >
                      {g.isSuspended ? t('garages.activate') : t('garages.suspend')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
