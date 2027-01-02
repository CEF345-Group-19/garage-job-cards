import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { Icon } from '../components/Icons.jsx';
import { Alert, EmptyState, ErrorBanner, LoadingPanel, StatusStamp, TicketCard } from '../components/UI.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { BAY_COLUMNS, isOpenStatus, JOB_STATUS } from '../lib/jobStatus.js';
import { formatXAF } from '../lib/money.js';
import { canCreateJobCard, canSeeTotals, ROLES } from '../lib/permissions.js';

export function DashboardPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('board');
  const [phoneFilter, setPhoneFilter] = useState('open');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message || t('app.genericError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingPanel />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  // Service Admin view — strictly multi-garage overview (no internal jobs!)
  if (user.role === ROLES.SERVICE_ADMIN) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-title">{t('dash.adminTitle')}</h1>
            <p className="page-sub">{t('dash.adminSub')}</p>
          </div>
          <Link to="/garages" className="btn btn--primary">
            <Icon name="building" />
            <span>{t('nav.garages')}</span>
          </Link>
        </div>

        <div className="kpi-strip kpi-strip--4">
          <div className="kpi">
            <span className="kpi__label">{t('dash.kpiGarages')}</span>
            <span className="kpi__value">{data.totalGarages}</span>
          </div>
          <div className="kpi kpi--ok">
            <span className="kpi__label">{t('dash.kpiActiveGarages')}</span>
            <span className="kpi__value">{data.activeGarages}</span>
          </div>
          <div className="kpi kpi--accent">
            <span className="kpi__label">{t('dash.kpiSuspended')}</span>
            <span className="kpi__value">{data.suspendedGarages}</span>
          </div>
        </div>

        <Alert kind="info" icon="shield">
          {t('dash.privacyNote')}
        </Alert>

        <div className="panel section-mt">
          <div className="panel__head">
            <h2 className="panel__title">{t('nav.garages')}</h2>
            <Link to="/garages" className="btn btn--secondary btn--sm">
              {t('app.view')}
            </Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Garage</th>
                  <th>{t('garages.plan')}</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(data.garages || []).map((g) => (
                  <tr key={g.id}>
                    <td>
                      <strong>{g.name}</strong>
                      <div className="xs muted">{g.address}</div>
                    </td>
                    <td>{g.subscriptionPlan}</td>
                    <td>
                      <span className={`stamp ${g.isSuspended ? 'stamp--cancelled' : 'stamp--ready_for_collection'}`}>
                        <Icon name={g.isSuspended ? 'x' : 'check'} />
                        <span>{g.isSuspended ? t('garages.suspended') : t('garages.active')}</span>
                      </span>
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

  const jobs = data?.jobCards || [];
  const openJobs = jobs.filter((j) => isOpenStatus(j.status));
  const waitingApproval = jobs.filter((j) => j.status === JOB_STATUS.WAITING_FOR_APPROVAL);
  const waitingParts = jobs.filter((j) => j.status === JOB_STATUS.WAITING_FOR_PARTS);
  const readyJobs = jobs.filter((j) => j.status === JOB_STATUS.READY_FOR_COLLECTION);
  const inProgress = jobs.filter((j) => j.status === JOB_STATUS.IN_PROGRESS);

  // Customer view
  if (user.role === ROLES.CUSTOMER) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-title">{t('dash.custTitle')}</h1>
            <p className="page-sub">{t('dash.custSub')}</p>
          </div>
        </div>

        {waitingApproval.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <Alert kind="warn" icon="clock">
              <strong>{t('dash.approvalAlert', { count: waitingApproval.length })}</strong>
            </Alert>
          </div>
        )}

        {jobs.length === 0 ? (
          <EmptyState title={t('dash.custEmptyTitle')} text={t('dash.custEmptyText')} />
        ) : (
          <div className="tlist">
            {jobs.map((job) => (
              <TicketCard key={job.id} job={job} to={`/job-cards/${job.id}`} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Mechanic view (no prices/totals per FR-041)
  if (user.role === ROLES.MECHANIC) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-title">{t('dash.mechTitle')}</h1>
            <p className="page-sub">{t('dash.mechSub')}</p>
          </div>
        </div>

        <div className="kpi-strip kpi-strip--4">
          <div className="kpi">
            <span className="kpi__label">{t('dash.kpiMyOpen')}</span>
            <span className="kpi__value">{openJobs.length}</span>
          </div>
          <div className="kpi kpi--accent">
            <span className="kpi__label">{t('dash.kpiMyInProgress')}</span>
            <span className="kpi__value">{inProgress.length}</span>
          </div>
          <div className="kpi kpi--warn">
            <span className="kpi__label">{t('dash.kpiParts')}</span>
            <span className="kpi__value">{waitingParts.length}</span>
          </div>
          <div className="kpi kpi--ok">
            <span className="kpi__label">{t('dash.kpiReady')}</span>
            <span className="kpi__value">{readyJobs.length}</span>
          </div>
        </div>

        {openJobs.length === 0 ? (
          <EmptyState title={t('jobs.emptyTitle')} text={t('jobs.emptyText')} />
        ) : (
          <div className="tlist">
            {openJobs.map((job) => (
              <TicketCard key={job.id} job={job} to={`/job-cards/${job.id}`} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Owner / HOD / Secretary — Full Workshop Control Board
  const visibleMobileJobs =
    phoneFilter === 'open'
      ? openJobs
      : jobs.filter((j) => j.status === phoneFilter);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('dash.ownerTitle')}</h1>
          <p className="page-sub">
            {data?.garage?.name ? `${data.garage.name} · ` : ''}
            {t('dash.ownerSub')}
          </p>
        </div>

        <div className="actions">
          {canCreateJobCard(user.role) && (
            <Link to="/job-cards/new" className="btn btn--primary">
              <Icon name="plus" />
              <span>{t('dash.newJobCard')}</span>
            </Link>
          )}
        </div>
      </div>

      <div className="kpi-strip">
        <div className="kpi">
          <span className="kpi__label">{t('dash.kpiOpen')}</span>
          <span className="kpi__value">{openJobs.length}</span>
        </div>
        <div className="kpi kpi--warn">
          <span className="kpi__label">{t('dash.kpiApproval')}</span>
          <span className="kpi__value">{waitingApproval.length}</span>
        </div>
        <div className="kpi kpi--info">
          <span className="kpi__label">{t('dash.kpiParts')}</span>
          <span className="kpi__value">{waitingParts.length}</span>
        </div>
        <div className="kpi kpi--ok">
          <span className="kpi__label">{t('dash.kpiReady')}</span>
          <span className="kpi__value">{readyJobs.length}</span>
        </div>
        {canSeeTotals(user.role) && (
          <div className="kpi kpi--accent">
            <span className="kpi__label">{t('dash.kpiRevenue')}</span>
            <span className="kpi__value kpi__value--money">{formatXAF(data?.collectedTodayXaf || 0)}</span>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel__head">
          <h2 className="panel__title">{t('dash.bayBoard')}</h2>
          <div className="actions">
            <button
              type="button"
              className={`btn btn--sm ${viewMode === 'board' ? 'btn--ink' : 'btn--secondary'}`}
              onClick={() => setViewMode('board')}
            >
              <Icon name="board" />
              <span>{t('dash.bayBoard')}</span>
            </button>
            <button
              type="button"
              className={`btn btn--sm ${viewMode === 'list' ? 'btn--ink' : 'btn--secondary'}`}
              onClick={() => setViewMode('list')}
            >
              <Icon name="list" />
              <span>{t('dash.listView')}</span>
            </button>
          </div>
        </div>

        {viewMode === 'board' ? (
          <div className="bay-board" role="region" aria-label={t('dash.bayBoard')}>
            {BAY_COLUMNS.map((status) => {
              const colJobs = jobs.filter((j) => j.status === status);
              return (
                <section key={status} className="bay-col" aria-label={t(`status.${status}`)}>
                  <div className="bay-col__head">
                    <StatusStamp status={status} />
                    <span className="bay-col__count">{colJobs.length}</span>
                  </div>
                  {colJobs.length === 0 ? (
                    <div className="bay-empty">{t('dash.emptyBay')}</div>
                  ) : (
                    colJobs.map((job) => (
                      <TicketCard key={job.id} job={job} to={`/job-cards/${job.id}`} hideStamp />
                    ))
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <>
            <div className="tabs" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`tab${phoneFilter === 'open' ? ' is-active' : ''}`}
                onClick={() => setPhoneFilter('open')}
              >
                {t('dash.kpiOpen')} ({openJobs.length})
              </button>
              {BAY_COLUMNS.map((st) => {
                const count = jobs.filter((j) => j.status === st).length;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`tab${phoneFilter === st ? ' is-active' : ''}`}
                    onClick={() => setPhoneFilter(st)}
                  >
                    {t(`status.${st}`)} ({count})
                  </button>
                );
              })}
            </div>
            {visibleMobileJobs.length === 0 ? (
              <EmptyState title={t('jobs.emptyTitle')} text={t('jobs.emptyText')} />
            ) : (
              <div className="tlist">
                {visibleMobileJobs.map((job) => (
                  <TicketCard key={job.id} job={job} to={`/job-cards/${job.id}`} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
