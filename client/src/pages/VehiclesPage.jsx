import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { EmptyState, ErrorBanner, LoadingPanel, Modal, TicketCard } from '../components/UI.jsx';
import { useI18n } from '../lib/I18nContext.jsx';

export function VehiclesPage() {
  const { t } = useI18n();
  const [plate, setPlate] = useState('');
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listVehicles(q);
      setVehicles(list);
    } catch (err) {
      setError(err.message || t('app.genericError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = setTimeout(() => load(plate), 150);
    return () => clearTimeout(timer);
  }, [plate, load]);

  const openVehicle = async (id) => {
    const detail = await api.getVehicle(id);
    setSelected(detail);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('veh.title')}</h1>
          <p className="page-sub">{t('veh.sub')}</p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="field">
          <label className="skip-link" htmlFor="veh-search">{t('veh.searchPh')}</label>
          <input
            id="veh-search"
            type="search"
            className="field__input mono"
            placeholder={t('veh.searchPh')}
            value={plate}
            onChange={(e) => setPlate(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <LoadingPanel />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => load(plate)} />
      ) : vehicles.length === 0 ? (
        <EmptyState icon="car" title={t('veh.emptyTitle')} text={t('veh.emptyText')} />
      ) : (
        <div className="panel">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('veh.reg')}</th>
                  <th>{t('veh.brand')} / {t('veh.model')}</th>
                  <th>{t('veh.owner')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {vehicles.map((v) => (
                  <tr key={v.id}>
                    <td><span className="ticket__plate">{v.registrationNumber}</span></td>
                    <td>
                      <strong>{v.brand} {v.model}</strong> {v.modelYear ? `(${v.modelYear})` : ''}
                    </td>
                    <td>{v.customerName}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn--secondary btn--sm" onClick={() => openVehicle(v.id)}>
                        {t('veh.history')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={Boolean(selected)} title={selected?.registrationNumber || ''} onClose={() => setSelected(null)}>
        {selected && (
          <div className="form-stack">
            <dl className="ledger">
              <div className="ledger__row"><dt>{t('veh.brand')}</dt><dd>{selected.brand} {selected.model} {selected.modelYear || ''}</dd></div>
              <div className="ledger__row"><dt>{t('veh.owner')}</dt><dd>{selected.customerName}</dd></div>
              {selected.chassisNumber && <div className="ledger__row"><dt>{t('veh.chassis')}</dt><dd className="mono">{selected.chassisNumber}</dd></div>}
              {selected.engineNumber && <div className="ledger__row"><dt>{t('veh.engine')}</dt><dd className="mono">{selected.engineNumber}</dd></div>}
            </dl>

            <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{t('veh.history')}</h3>
            {selected.history?.length ? (
              <div className="form-stack" style={{ gap: 10 }}>
                {selected.history.map((job) => (
                  <TicketCard key={job.id} job={job} to={`/job-cards/${job.id}`} />
                ))}
              </div>
            ) : (
              <p className="muted small">{t('veh.noHistory')}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
