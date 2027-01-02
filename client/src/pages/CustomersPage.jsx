import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { Icon } from '../components/Icons.jsx';
import { Alert, EmptyState, ErrorBanner, LoadingPanel, Modal } from '../components/UI.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { useToast } from '../lib/ToastContext.jsx';
import { validateCustomerForm, validateVehicleForm } from '../lib/validators.js';

export function CustomersPage() {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ fullName: '', phoneNumber: '', alternativePhone: '', email: '' });
  const [formErrors, setFormErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const [selected, setSelected] = useState(null);
  const [vehForm, setVehForm] = useState({ registrationNumber: '', brand: '', model: '', modelYear: '', chassisNumber: '', engineNumber: '' });
  const [vehErrors, setVehErrors] = useState({});
  const [vehServerErr, setVehServerErr] = useState('');

  const load = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listCustomers(q);
      setCustomers(list);
    } catch (err) {
      setError(err.message || t('app.genericError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = setTimeout(() => load(search), 150);
    return () => clearTimeout(timer);
  }, [search, load]);

  const openCustomer = async (id) => {
    try {
      const detail = await api.getCustomer(id);
      setSelected(detail);
      setVehServerErr('');
      setVehErrors({});
    } catch (err) {
      showToast(err.message || t('app.genericError'), 'error');
    }
  };

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    const check = validateCustomerForm(form);
    if (!check.valid) {
      setFormErrors(check.errors);
      return;
    }
    setFormErrors({});
    setBusy(true);
    try {
      const created = await api.createCustomer(form);
      showToast(t('cust.createdToast'), 'ok');
      setForm({ fullName: '', phoneNumber: '', alternativePhone: '', email: '' });
      setShowAdd(false);
      await load(search);
      openCustomer(created.id);
    } catch (err) {
      showToast(err.message || t('app.genericError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    setVehServerErr('');
    const check = validateVehicleForm(vehForm);
    if (!check.valid) {
      setVehErrors(check.errors);
      return;
    }
    setVehErrors({});
    setBusy(true);
    try {
      await api.createVehicle(selected.id, vehForm);
      showToast(t('veh.createdToast'), 'ok');
      setVehForm({ registrationNumber: '', brand: '', model: '', modelYear: '', chassisNumber: '', engineNumber: '' });
      await openCustomer(selected.id);
      await load(search);
    } catch (err) {
      setVehServerErr(err.message || t('app.genericError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('cust.title')}</h1>
          <p className="page-sub">{t('cust.sub')}</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setShowAdd(true)}>
          <Icon name="plus" />
          <span>{t('cust.add')}</span>
        </button>
      </div>

      <div className="filter-bar">
        <div className="field">
          <label className="skip-link" htmlFor="cust-search">
            {t('cust.searchPh')}
          </label>
          <input
            id="cust-search"
            type="search"
            className="field__input"
            placeholder={t('cust.searchPh')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <LoadingPanel />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => load(search)} />
      ) : customers.length === 0 ? (
        <EmptyState icon="users" title={t('cust.emptyTitle')} text={t('cust.emptyText')} />
      ) : (
        <>
          <div className="mobile-cards-only mobile-card-list">
            {customers.map((c) => (
              <div key={c.id} className="row-card">
                <div style={{ minWidth: 0 }}>
                  <strong>{c.fullName}</strong>
                  <div className="mono small muted">{c.phoneNumber}</div>
                  <div className="xs muted">{t('cust.vehiclesCount', { count: c.vehicleCount || 0 })}</div>
                </div>
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => openCustomer(c.id)}>
                  {t('app.view')}
                </button>
              </div>
            ))}
          </div>
          <div className="panel desktop-table-only">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('cust.fullName')}</th>
                    <th>{t('cust.phone')}</th>
                    <th>{t('nav.vehicles')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.fullName}</strong>
                        {c.email && <div className="xs muted">{c.email}</div>}
                      </td>
                      <td className="mono nowrap">{c.phoneNumber}</td>
                      <td className="nowrap">{t('cust.vehiclesCount', { count: c.vehicleCount || 0 })}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="btn btn--secondary btn--sm" onClick={() => openCustomer(c.id)}>
                          {t('app.view')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Register Customer Modal */}
      <Modal open={showAdd} title={t('cust.add')} onClose={() => setShowAdd(false)}>
        <form className="form-stack" onSubmit={handleAddCustomer} noValidate>
          <div className={`field${formErrors.fullName ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="c-name">{t('cust.fullName')} *</label>
            <input id="c-name" className="field__input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            {formErrors.fullName && <span className="field__error">{t(formErrors.fullName)}</span>}
          </div>
          <div className={`field${formErrors.phoneNumber ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="c-phone">{t('cust.phone')} *</label>
            <input id="c-phone" type="tel" className="field__input" placeholder="677 000 000" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
            {formErrors.phoneNumber && <span className="field__error">{t(formErrors.phoneNumber)}</span>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="c-alt">{t('cust.altPhone')} <span className="field__opt">({t('app.optional')})</span></label>
            <input id="c-alt" type="tel" className="field__input" value={form.alternativePhone} onChange={(e) => setForm({ ...form, alternativePhone: e.target.value })} />
          </div>
          <div className={`field${formErrors.email ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="c-email">{t('cust.email')} <span className="field__opt">({t('app.optional')})</span></label>
            <input id="c-email" type="email" className="field__input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            {formErrors.email && <span className="field__error">{t(formErrors.email)}</span>}
          </div>
          <div className="modal-box__actions">
            <button type="button" className="btn btn--secondary" onClick={() => setShowAdd(false)}>{t('app.cancel')}</button>
            <button type="submit" className="btn btn--primary" disabled={busy}>{t('app.save')}</button>
          </div>
        </form>
      </Modal>

      {/* Customer Profile + Vehicles Modal (FR-053) */}
      <Modal open={Boolean(selected)} title={selected?.fullName || ''} onClose={() => setSelected(null)}>
        {selected && (
          <div className="form-stack">
            <dl className="ledger">
              <div className="ledger__row"><dt>{t('cust.phone')}</dt><dd className="mono">{selected.phoneNumber}</dd></div>
              {selected.alternativePhone && <div className="ledger__row"><dt>{t('cust.altPhone')}</dt><dd className="mono">{selected.alternativePhone}</dd></div>}
              {selected.email && <div className="ledger__row"><dt>{t('cust.email')}</dt><dd>{selected.email}</dd></div>}
            </dl>

            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 8 }}>{t('cust.detailVehicles')}</h3>
              {selected.vehicles?.length ? (
                <div className="form-stack" style={{ gap: 8 }}>
                  {selected.vehicles.map((v) => (
                    <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 8, border: '1px solid var(--rule)', borderRadius: 5 }}>
                      <div>
                        <span className="ticket__plate">{v.registrationNumber}</span>
                        <div className="small muted">{v.brand} {v.model} {v.modelYear || ''}</div>
                      </div>
                      <Link to={`/job-cards/new?customerId=${selected.id}&vehicleId=${v.id}`} className="btn btn--secondary btn--sm">
                        {t('dash.newJobCard')}
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="small muted">{t('veh.emptyTitle')}</p>
              )}
            </div>

            <form className="form-stack" style={{ borderTop: '1px dashed var(--rule-strong)', paddingTop: 12 }} onSubmit={handleAddVehicle} noValidate>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{t('cust.addVehicle')}</h3>
              {vehServerErr && <Alert kind="error">{vehServerErr}</Alert>}
              <div className="form-grid form-grid--2">
                <div className={`field${vehErrors.registrationNumber ? ' field--invalid' : ''}`}>
                  <label className="field__label" htmlFor="cv-reg">{t('veh.reg')} *</label>
                  <input id="cv-reg" className="field__input mono" placeholder="SW 219 BC" value={vehForm.registrationNumber} onChange={(e) => setVehForm({ ...vehForm, registrationNumber: e.target.value })} />
                  {vehErrors.registrationNumber && <span className="field__error">{t(vehErrors.registrationNumber)}</span>}
                </div>
                <div className={`field${vehErrors.modelYear ? ' field--invalid' : ''}`}>
                  <label className="field__label" htmlFor="cv-year">{t('veh.year')}</label>
                  <input id="cv-year" type="number" className="field__input" placeholder="2018" value={vehForm.modelYear} onChange={(e) => setVehForm({ ...vehForm, modelYear: e.target.value })} />
                  {vehErrors.modelYear && <span className="field__error">{t(vehErrors.modelYear)}</span>}
                </div>
              </div>
              <div className="form-grid form-grid--2">
                <div className={`field${vehErrors.brand ? ' field--invalid' : ''}`}>
                  <label className="field__label" htmlFor="cv-brand">{t('veh.brand')} *</label>
                  <input id="cv-brand" className="field__input" placeholder="Toyota" value={vehForm.brand} onChange={(e) => setVehForm({ ...vehForm, brand: e.target.value })} />
                  {vehErrors.brand && <span className="field__error">{t(vehErrors.brand)}</span>}
                </div>
                <div className={`field${vehErrors.model ? ' field--invalid' : ''}`}>
                  <label className="field__label" htmlFor="cv-model">{t('veh.model')} *</label>
                  <input id="cv-model" className="field__input" placeholder="Corolla" value={vehForm.model} onChange={(e) => setVehForm({ ...vehForm, model: e.target.value })} />
                  {vehErrors.model && <span className="field__error">{t(vehErrors.model)}</span>}
                </div>
              </div>
              <div className="form-grid form-grid--2">
                <div className="field">
                  <label className="field__label" htmlFor="cv-chassis">{t('veh.chassis')}</label>
                  <input id="cv-chassis" className="field__input mono" value={vehForm.chassisNumber} onChange={(e) => setVehForm({ ...vehForm, chassisNumber: e.target.value })} />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="cv-engine">{t('veh.engine')}</label>
                  <input id="cv-engine" className="field__input mono" value={vehForm.engineNumber} onChange={(e) => setVehForm({ ...vehForm, engineNumber: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn btn--primary" disabled={busy}>{t('cust.addVehicle')}</button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
