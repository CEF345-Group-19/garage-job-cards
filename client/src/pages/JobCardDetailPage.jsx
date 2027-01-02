import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { Icon } from '../components/Icons.jsx';
import { Alert, DeptTag, EmptyState, ErrorBanner, LoadingPanel, Modal, StatusStamp } from '../components/UI.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import {
  evaluateTransition,
  getMoveBackTarget,
  getPrimaryNextStatus,
  JOB_STATUS,
  MAIN_FLOW,
  mainFlowIndex,
} from '../lib/jobStatus.js';
import { formatDateTime, formatShortDate, formatXAF } from '../lib/money.js';
import { canMoveJobBack, canSeeCustomerPhone, canSeeTotals, maskPhone } from '../lib/permissions.js';
import { useToast } from '../lib/ToastContext.jsx';

export function JobCardDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const { showToast } = useToast();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState('');
  const [tab, setTab] = useState('overview');

  const [moveBackOpen, setMoveBackOpen] = useState(false);
  const [moveBackReason, setMoveBackReason] = useState('');
  const [moveBackErr, setMoveBackErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getJobCard(id);
      setJob(data);
    } catch (err) {
      setError(err.message || t('app.genericError'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingPanel />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!job) {
    return <EmptyState title={t('ticket.notFoundTitle')} text={t('ticket.notFoundText')} />;
  }

  const currentIdx = mainFlowIndex(job.status);
  const nextStatus = getPrimaryNextStatus(job.status);
  const nextEval = nextStatus
    ? evaluateTransition({
        from: job.status,
        to: nextStatus,
        role: user?.role,
        estimateApproved: Boolean(job.estimateApproved),
        balanceXaf: Number(job.balanceXaf) || 0,
        billingStatus: job.billingStatus || 'current',
      })
    : { allowed: false };

  const moveBackTarget = getMoveBackTarget(job.status);
  const showPhone = canSeeCustomerPhone(user, job);
  const showTotals = canSeeTotals(user?.role);

  const handleTransition = async (target, opts = {}) => {
    setActionErr('');
    setBusy(true);
    try {
      const updated = await api.transitionJobStatus(job.id, target, opts);
      setJob(updated);
      showToast(t('ticket.statusUpdated', { status: t(`status.${target}`) }), 'ok');
    } catch (err) {
      setActionErr(err.message || t('app.genericError'));
    } finally {
      setBusy(false);
    }
  };

  const handleMoveBackSubmit = async (e) => {
    e.preventDefault();
    if (!moveBackReason.trim()) {
      setMoveBackErr(t('val.reasonRequired'));
      return;
    }
    setMoveBackErr('');
    await handleTransition(moveBackTarget, { reason: moveBackReason.trim() });
    setMoveBackOpen(false);
    setMoveBackReason('');
  };

  return (
    <div>
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <Link to="/job-cards" className="back-link" style={{ marginBottom: 0 }}>
          <Icon name="back" />
          <span>{t('ticket.back')}</span>
        </Link>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.print()}>
          <Icon name="printer" />
          <span>{t('ticket.print')}</span>
        </button>
      </div>

      {/* Signature Workshop Ticket */}
      <article className="ticket">
        <header className="ticket__stub">
          <div>
            <div className="ticket__eyebrow">GARCARD · Workshop Job Card</div>
            <h1 className="ticket__number">{job.jobNumber}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              <span className="ticket__plate ticket__plate--dark">{job.registrationNumber}</span>
              <span style={{ fontSize: '0.86rem', color: '#d4d9df' }}>{job.vehicleLabel}</span>
            </div>
          </div>

          <StatusStamp status={job.status} tilted />
        </header>

        <div className="perforation" aria-hidden="true" />

        {/* Workflow stepper */}
        <section className="ticket__section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 className="panel__title">{t('ticket.workflow')}</h2>
            <DeptTag department={job.department} />
          </div>

          {job.status === JOB_STATUS.CANCELLED ? (
            <Alert kind="error" icon="x">
              {t('ticket.cancelledNote')}
            </Alert>
          ) : (
            <>
              <ol className="stepper" aria-label={t('ticket.workflow')}>
                {MAIN_FLOW.map((st, idx) => {
                  const done = idx < currentIdx;
                  const current = idx === currentIdx;
                  return (
                    <li
                      key={st}
                      className={`stepper__item${done ? ' is-done' : ''}${current ? ' is-current' : ''}`}
                      aria-current={current ? 'step' : undefined}
                    >
                      <span className="stepper__dot">{done ? '✓' : idx + 1}</span>
                      <span className="stepper__label">{t(`status.${st}`)}</span>
                    </li>
                  );
                })}
              </ol>

              {job.status === JOB_STATUS.WAITING_FOR_PARTS && (
                <div style={{ marginTop: 12 }}>
                  <Alert kind="warn" icon="box">
                    {t('ticket.waitingPartsNote')}
                  </Alert>
                </div>
              )}

              {actionErr && (
                <div style={{ marginTop: 12 }}>
                  <Alert kind="error">{actionErr}</Alert>
                </div>
              )}

              {!nextEval.allowed && nextStatus === JOB_STATUS.IN_PROGRESS && !job.estimateApproved && (
                <div style={{ marginTop: 12 }}>
                  <Alert kind="warn" icon="lock">
                    {t('ticket.approvalLock')}
                  </Alert>
                </div>
              )}

              {!nextEval.allowed && nextStatus === JOB_STATUS.COLLECTED && Number(job.balanceXaf) > 0 && (
                <div style={{ marginTop: 12 }}>
                  <Alert kind="warn" icon="lock">
                    {t('ticket.balanceLock')}
                  </Alert>
                </div>
              )}

              <div className="actions no-print" style={{ marginTop: 14 }}>
                {nextStatus && nextEval.allowed && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={busy}
                    onClick={() => handleTransition(nextStatus)}
                  >
                    <Icon name="arrowRight" />
                    <span>
                      {job.status === JOB_STATUS.WAITING_FOR_PARTS
                        ? t('ticket.resumeWork')
                        : t('ticket.advanceTo', { status: t(`status.${nextStatus}`) })}
                    </span>
                  </button>
                )}

                {job.status === JOB_STATUS.IN_PROGRESS && (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={busy}
                    onClick={() => handleTransition(JOB_STATUS.WAITING_FOR_PARTS)}
                  >
                    <Icon name="pause" />
                    <span>{t('ticket.pauseParts')}</span>
                  </button>
                )}

                {canMoveJobBack(user?.role) && moveBackTarget && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    disabled={busy}
                    onClick={() => setMoveBackOpen(true)}
                  >
                    <Icon name="arrowLeft" />
                    <span>{t('ticket.moveBack')}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        {/* Section Tabs */}
        <div className="ticket__section no-print" style={{ paddingTop: 10, paddingBottom: 10, background: 'var(--surface-tint)' }}>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'overview'} className={`tab${tab === 'overview' ? ' is-active' : ''}`} onClick={() => setTab('overview')}>
              {t('ticket.tabOverview')}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'repair'} className={`tab${tab === 'repair' ? ' is-active' : ''}`} onClick={() => setTab('repair')}>
              {t('ticket.tabRepair')}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'billing'} className={`tab${tab === 'billing' ? ' is-active' : ''}`} onClick={() => setTab('billing')}>
              {t('ticket.tabBilling')}
            </button>
          </div>
        </div>

        {tab === 'overview' && (
          <div className="ticket__section split split--ticket">
            <div>
              <h3 className="panel__title" style={{ marginBottom: 8 }}>{t('ticket.complaint')}</h3>
              <p style={{ marginBottom: 16 }}>{job.customerComplaint}</p>

              <dl className="ledger">
                <div className="ledger__row"><dt>{t('ticket.damage')}</dt><dd>{job.visibleDamage || '—'}</dd></div>
                <div className="ledger__row">
                  <dt>{t('ticket.accessories')}</dt>
                  <dd>{job.availableAccessories?.length ? job.availableAccessories.join(', ') : '—'}</dd>
                </div>
                <div className="ledger__row">
                  <dt>{t('ticket.assigned')}</dt>
                  <dd>{job.mechanics?.length ? job.mechanics.map((m) => m.fullName).join(', ') : t('jobs.unassigned')}</dd>
                </div>
              </dl>

              {!showTotals && (
                <div style={{ marginTop: 14 }}>
                  <Alert kind="info" icon="shield">{t('ticket.pricesHidden')}</Alert>
                </div>
              )}

              {job.statusHistory?.length > 0 && (
                <div style={{ marginTop: 18 }}>
                  <h3 className="panel__title" style={{ marginBottom: 8 }}>{t('ticket.historyTitle')}</h3>
                  <div className="form-stack" style={{ gap: 8 }}>
                    {job.statusHistory.map((h) => (
                      <div key={h.id} style={{ padding: 10, border: '1px solid var(--rule)', borderRadius: 5, background: 'var(--surface-tint)', fontSize: '0.84rem' }}>
                        <strong>{t(`status.${h.previousStatus}`)} → {t(`status.${h.newStatus}`)}</strong>
                        <div className="muted">{h.reason}</div>
                        <div className="xs muted">{h.changedByName} · {formatDateTime(h.changedAt, lang)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <h3 className="panel__title" style={{ marginBottom: 8 }}>Customer & Reception</h3>
              <dl className="ledger">
                <div className="ledger__row"><dt>{t('ticket.customer')}</dt><dd>{job.customerName}</dd></div>
                <div className="ledger__row">
                  <dt>{t('ticket.phone')}</dt>
                  <dd className="mono">
                    {showPhone ? job.customerPhone : <span className="muted">{maskPhone(job.customerPhone)}</span>}
                  </dd>
                </div>
                {!showPhone && (
                  <div className="xs muted" style={{ padding: '4px 0' }}>{t('ticket.phoneHidden')}</div>
                )}
                <div className="ledger__row"><dt>{t('ticket.plate')}</dt><dd className="mono">{job.registrationNumber}</dd></div>
                <div className="ledger__row"><dt>{t('ticket.mileage')}</dt><dd className="mono">{job.mileageKm != null ? `${job.mileageKm.toLocaleString()} km` : '—'}</dd></div>
                <div className="ledger__row"><dt>{t('ticket.fuel')}</dt><dd className="mono">{job.fuelLevelPercent != null ? `${job.fuelLevelPercent}%` : '—'}</dd></div>
                <div className="ledger__row"><dt>{t('ticket.receivedBy')}</dt><dd>{job.receivedByName || '—'}</dd></div>
                <div className="ledger__row"><dt>{t('ticket.receivedAt')}</dt><dd>{formatDateTime(job.createdAt, lang)}</dd></div>
                <div className="ledger__row"><dt>{t('ticket.expected')}</dt><dd>{formatShortDate(job.expectedCompletionAt, lang)}</dd></div>
                {showTotals && (
                  <>
                    <div className="ledger__row"><dt>Estimate total</dt><dd className="mono">{formatXAF(job.estimateTotalXaf || 0)}</dd></div>
                    <div className="ledger__row"><dt>Balance due</dt><dd className="mono" style={{ color: Number(job.balanceXaf) > 0 ? 'var(--danger)' : 'var(--ok)' }}>{formatXAF(job.balanceXaf || 0)}</dd></div>
                  </>
                )}
              </dl>
            </div>
          </div>
        )}

        {tab === 'repair' && (
          <div className="ticket__section">
            <EmptyState icon="wrench" title={t('ticket.tabRepair')} text={t('app.phase2Soon')} />
          </div>
        )}

        {tab === 'billing' && (
          <div className="ticket__section">
            <EmptyState icon="receipt" title={t('ticket.tabBilling')} text={t('app.phase3Soon')} />
          </div>
        )}
      </article>

      {/* Owner-only Move Back Modal (FR-037) */}
      <Modal
        open={moveBackOpen}
        title={t('ticket.moveBackTitle')}
        onClose={() => setMoveBackOpen(false)}
      >
        <form className="form-stack" onSubmit={handleMoveBackSubmit} noValidate>
          <p className="small muted">{t('ticket.moveBackDesc')}</p>
          {moveBackTarget && (
            <div className="small">
              <strong>{t(`status.${job.status}`)}</strong> → <strong>{t(`status.${moveBackTarget}`)}</strong>
            </div>
          )}
          <div className={`field${moveBackErr ? ' field--invalid' : ''}`}>
            <label className="field__label" htmlFor="mb-reason">{t('ticket.reasonLabel')}</label>
            <textarea
              id="mb-reason"
              className="field__textarea"
              placeholder={t('ticket.reasonPh')}
              value={moveBackReason}
              onChange={(e) => setMoveBackReason(e.target.value)}
            />
            {moveBackErr && <span className="field__error">{moveBackErr}</span>}
          </div>
          <div className="modal-box__actions">
            <button type="button" className="btn btn--secondary" onClick={() => setMoveBackOpen(false)}>{t('app.cancel')}</button>
            <button type="submit" className="btn btn--danger" disabled={busy}>{t('ticket.moveBack')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
