import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { Icon } from '../components/Icons.jsx';
import { Alert, EmptyState, LoadingPanel, Modal } from '../components/UI.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { canCreateJobCard, DEPARTMENTS } from '../lib/permissions.js';
import { useToast } from '../lib/ToastContext.jsx';
import { validateCustomerForm, validateJobCardForm, validateVehicleForm } from '../lib/validators.js';

export function NewJobCardPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    customerId: params.get('customerId') || '',
    vehicleId: params.get('vehicleId') || '',
    department: 'mechanical',
    complaint: '',
    mileageKm: '',
    fuelLevelPercent: '50',
    expectedCompletionAt: '',
    visibleDamage: '',
    availableAccessories: '',
  });

  // Inline quick registration modals so a first-time receptionist never leaves the form (NFR-009)
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [qcForm, setQcForm] = useState({ fullName: '', phoneNumber: '' });
  const [qcErr, setQcErr] = useState({});

  const [quickVehOpen, setQuickVehOpen] = useState(false);
  const [qvForm, setQvForm] = useState({ registrationNumber: '', brand: '', model: '', modelYear: '' });
  const [qvErr, setQvErr] = useState({});

  useEffect(() => {
    let active = true;
    api
      .listCustomers('')
      .then((list) => {
        if (active) setCustomers(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!form.customerId) {
      setVehicles([]);
      return;
    }
    let active = true;
    api
      .getCustomer(form.customerId)
      .then((detail) => {
        if (!active) return;
        const list = detail.vehicles || [];
        setVehicles(list);
        if (list.length === 1 && !form.vehicleId) {
          setForm((prev) => ({ ...prev, vehicleId: String(list[0].id) }));
        }
      })
      .catch(() => {
        if (active) setVehicles([]);
      });
    return () => {
      active = false;
    };
  }, [form.customerId]);

  if (!canCreateJobCard(user?.role)) {
    return (
      <EmptyState
        icon="lock"
        title={t('app.forbidden')}
        action={
          <Link to="/" className="btn btn--secondary">
            {t('nav.dashboard')}
          </Link>
        }
      />
    );
  }

  if (loading) return <LoadingPanel />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const check = validateJobCardForm(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const created = await api.createJobCard(form);
      showToast(t('newJob.createdToast', { jobNumber: created.jobNumber }), 'ok');
      navigate(`/job-cards/${created.id}`);
    } catch (err) {
      setServerError(err.message || t('app.genericError'));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCustomer = async (e) => {
    e.preventDefault();
    const check = validateCustomerForm(qcForm);
    if (!check.valid) {
      setQcErr(check.errors);
      return;
    }
    setQcErr({});
    const created = await api.createCustomer(qcForm);
    setCustomers((prev) => [created, ...prev]);
    setForm((prev) => ({ ...prev, customerId: String(created.id), vehicleId: '' }));
    setQcForm({ fullName: '', phoneNumber: '' });
    setQuickCustOpen(false);
    showToast(t('cust.createdToast'), 'ok');
  };

  const handleQuickVehicle = async (e) => {
    e.preventDefault();
    const check = validateVehicleForm(qvForm);
    if (!check.valid) {
      setQvErr(check.errors);
      return;
    }
    setQvErr({});
    try {
      const created = await api.createVehicle(form.customerId, qvForm);
      setVehicles((prev) => [...prev, created]);
      setForm((prev) => ({ ...prev, vehicleId: String(created.id) }));
      setQvForm({ registrationNumber: '', brand: '', model: '', modelYear: '' });
      setQuickVehOpen(false);
      showToast(t('veh.createdToast'), 'ok');
    } catch (err) {
      setQvErr({ registrationNumber: err.message });
    }
  };

  return (
    <div>
      <Link to="/job-cards" className="back-link">
        <Icon name="back" />
        <span>{t('ticket.back')}</span>
      </Link>

      <div className="page-head">
        <div>
          <h1 className="page-title">{t('newJob.title')}</h1>
          <p className="page-sub">{t('newJob.sub')}</p>
        </div>
      </div>

      <form className="ticket" onSubmit={handleSubmit} noValidate>
        <div className="ticket__stub">
          <div>
            <div className="ticket__eyebrow">Reception Ticket</div>
            <div className="ticket__number">JC-NEW</div>
          </div>
          <span className="stamp stamp--received">
            <Icon name="flag" />
            <span>{t('status.received')}</span>
          </span>
        </div>

        <div className="perforation" aria-hidden="true" />

        {serverError && (
          <div className="ticket__section">
            <Alert kind="error">{serverError}</Alert>
          </div>
        )}

        <div className="ticket__section form-stack">
          <h2 className="panel__title">{t('newJob.stepCustomer')}</h2>
          <div className="form-grid form-grid--2">
            <div className={`field${errors.customerId ? ' field--invalid' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="field__label" htmlFor="nj-customer">
                  {t('newJob.customer')} *
                </label>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setQuickCustOpen(true)}>
                  {t('newJob.quickCustomer')}
                </button>
              </div>
              <select
                id="nj-customer"
                className="field__select"
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value, vehicleId: '' })}
              >
                <option value="">{t('newJob.selectCustomer')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} — {c.phoneNumber}
                  </option>
                ))}
              </select>
              {errors.customerId && <span className="field__error">{t(errors.customerId)}</span>}
            </div>

            <div className={`field${errors.vehicleId ? ' field--invalid' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="field__label" htmlFor="nj-vehicle">
                  {t('newJob.vehicle')} *
                </label>
                {form.customerId && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setQuickVehOpen(true)}>
                    {t('newJob.quickVehicle')}
                  </button>
                )}
              </div>
              <select
                id="nj-vehicle"
                className="field__select"
                value={form.vehicleId}
                disabled={!form.customerId}
                onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
              >
                <option value="">{t('newJob.selectVehicle')}</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} — {v.brand} {v.model}
                  </option>
                ))}
              </select>
              {errors.vehicleId && <span className="field__error">{t(errors.vehicleId)}</span>}
            </div>
          </div>
        </div>

        <div className="ticket__section form-stack">
          <h2 className="panel__title">{t('newJob.stepReception')}</h2>
          <div className="form-grid form-grid--3">
            <div className={`field${errors.department ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="nj-dept">{t('newJob.department')} *</label>
              <select
                id="nj-dept"
                className="field__select"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.id} value={d.id}>{t(d.key)}</option>
                ))}
              </select>
              {errors.department && <span className="field__error">{t(errors.department)}</span>}
            </div>

            <div className={`field${errors.mileageKm ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="nj-mileage">{t('newJob.mileage')}</label>
              <input
                id="nj-mileage"
                type="number"
                min="0"
                step="1"
                className="field__input mono"
                placeholder="85000"
                value={form.mileageKm}
                onChange={(e) => setForm({ ...form, mileageKm: e.target.value })}
              />
              {errors.mileageKm && <span className="field__error">{t(errors.mileageKm)}</span>}
            </div>

            <div className={`field${errors.fuelLevelPercent ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="nj-fuel">{t('newJob.fuel')}</label>
              <input
                id="nj-fuel"
                type="number"
                min="0"
                max="100"
                step="1"
                className="field__input mono"
                value={form.fuelLevelPercent}
                onChange={(e) => setForm({ ...form, fuelLevelPercent: e.target.value })}
              />
              {errors.fuelLevelPercent && <span className="field__error">{t(errors.fuelLevelPercent)}</span>}
            </div>
          </div>

          <div className={`field${errors.complaint ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="nj-complaint">{t('newJob.complaint')} *</label>
            <textarea
              id="nj-complaint"
              className="field__textarea"
              placeholder={t('newJob.complaintPh')}
              value={form.complaint}
              onChange={(e) => setForm({ ...form, complaint: e.target.value })}
            />
            {errors.complaint && <span className="field__error">{t(errors.complaint)}</span>}
          </div>
        </div>

        <div className="ticket__section form-stack">
          <h2 className="panel__title">{t('newJob.stepOptional')}</h2>
          <div className="form-grid form-grid--2">
            <div className="field">
              <label className="field__label" htmlFor="nj-damage">{t('newJob.damage')}</label>
              <input
                id="nj-damage"
                className="field__input"
                placeholder={t('newJob.damagePh')}
                value={form.visibleDamage}
                onChange={(e) => setForm({ ...form, visibleDamage: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="field__label" htmlFor="nj-expected">{t('newJob.expectedDate')}</label>
              <input
                id="nj-expected"
                type="date"
                className="field__input"
                value={form.expectedCompletionAt}
                onChange={(e) => setForm({ ...form, expectedCompletionAt: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="nj-acc">{t('newJob.accessories')}</label>
            <input
              id="nj-acc"
              className="field__input"
              placeholder={t('newJob.accessoriesPh')}
              value={form.availableAccessories}
              onChange={(e) => setForm({ ...form, availableAccessories: e.target.value })}
            />
          </div>

          <Alert kind="info">{t('newJob.attachmentsNote')}</Alert>

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            <Icon name="check" />
            <span>{busy ? t('newJob.submitting') : t('newJob.submit')}</span>
          </button>
        </div>
      </form>

      {/* Quick Add Customer Modal */}
      <Modal open={quickCustOpen} title={t('cust.add')} onClose={() => setQuickCustOpen(false)}>
        <form className="form-stack" onSubmit={handleQuickCustomer} noValidate>
          <div className={`field${qcErr.fullName ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="qc-name">{t('cust.fullName')} *</label>
            <input id="qc-name" className="field__input" value={qcForm.fullName} onChange={(e) => setQcForm({ ...qcForm, fullName: e.target.value })} />
            {qcErr.fullName && <span className="field__error">{t(qcErr.fullName)}</span>}
          </div>
          <div className={`field${qcErr.phoneNumber ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="qc-phone">{t('cust.phone')} *</label>
            <input id="qc-phone" type="tel" className="field__input" placeholder="677 000 000" value={qcForm.phoneNumber} onChange={(e) => setQcForm({ ...qcForm, phoneNumber: e.target.value })} />
            {qcErr.phoneNumber && <span className="field__error">{t(qcErr.phoneNumber)}</span>}
          </div>
          <div className="modal-box__actions">
            <button type="button" className="btn btn--secondary" onClick={() => setQuickCustOpen(false)}>{t('app.cancel')}</button>
            <button type="submit" className="btn btn--primary">{t('app.create')}</button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Vehicle Modal */}
      <Modal open={quickVehOpen} title={t('cust.addVehicle')} onClose={() => setQuickVehOpen(false)}>
        <form className="form-stack" onSubmit={handleQuickVehicle} noValidate>
          <div className={`field${qvErr.registrationNumber ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="qv-reg">{t('veh.reg')} *</label>
            <input id="qv-reg" className="field__input mono" placeholder="SW 442 BD" value={qvForm.registrationNumber} onChange={(e) => setQvForm({ ...qvForm, registrationNumber: e.target.value })} />
            {qvErr.registrationNumber && <span className="field__error">{qvErr.registrationNumber.startsWith('val.') ? t(qvErr.registrationNumber) : qvErr.registrationNumber}</span>}
          </div>
          <div className="form-grid form-grid--2">
            <div className={`field${qvErr.brand ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="qv-brand">{t('veh.brand')} *</label>
              <input id="qv-brand" className="field__input" placeholder="Toyota" value={qvForm.brand} onChange={(e) => setQvForm({ ...qvForm, brand: e.target.value })} />
              {qvErr.brand && <span className="field__error">{t(qvErr.brand)}</span>}
            </div>
            <div className={`field${qvErr.model ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="qv-model">{t('veh.model')} *</label>
              <input id="qv-model" className="field__input" placeholder="Hilux" value={qvForm.model} onChange={(e) => setQvForm({ ...qvForm, model: e.target.value })} />
              {qvErr.model && <span className="field__error">{t(qvErr.model)}</span>}
            </div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="qv-year">{t('veh.year')}</label>
            <input id="qv-year" type="number" className="field__input" placeholder="2018" value={qvForm.modelYear} onChange={(e) => setQvForm({ ...qvForm, modelYear: e.target.value })} />
          </div>
          <div className="modal-box__actions">
            <button type="button" className="btn btn--secondary" onClick={() => setQuickVehOpen(false)}>{t('app.cancel')}</button>
            <button type="submit" className="btn btn--primary">{t('app.create')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
