import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { Icon } from '../components/Icons.jsx';
import { EmptyState, ErrorBanner, LoadingPanel, TicketCard } from '../components/UI.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { ALL_STATUSES } from '../lib/jobStatus.js';
import { canCreateJobCard, DEPARTMENTS, isStaffRole, ROLES } from '../lib/permissions.js';

export function JobCardsListPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [jobs, setJobs] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    department: 'all',
    mechanicId: 'all',
    date: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const [list, mechs] = await Promise.all([
        api.listJobCards(activeFilters),
        isStaffRole(user?.role) ? api.listMechanics().catch(() => []) : Promise.resolve([]),
      ]);
      setJobs(list);
      setMechanics(mechs || []);
    } catch (err) {
      setError(err.message || t('app.genericError'));
    } finally {
      setLoading(false);
    }
  }, [t, user?.role]);

  useEffect(() => {
    const timer = setTimeout(() => load(filters), 120);
    return () => clearTimeout(timer);
  }, [filters, load]);

  const clearFilters = () =>
    setFilters({ search: '', status: 'all', department: 'all', mechanicId: 'all', date: '' });

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{user?.role === ROLES.CUSTOMER || user?.role === ROLES.MECHANIC ? t('nav.myJobs') : t('jobs.title')}</h1>
          <p className="page-sub">{t('jobs.sub')} · {t('jobs.count', { count: jobs.length })}</p>
        </div>
        {canCreateJobCard(user?.role) && (
          <Link to="/job-cards/new" className="btn btn--primary">
            <Icon name="plus" />
            <span>{t('dash.newJobCard')}</span>
          </Link>
        )}
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="filter-row">
          <div className="field">
            <label className="field__label" htmlFor="jf-search">{t('app.search')}</label>
            <input
              id="jf-search"
              type="search"
              className="field__input"
              placeholder={t('jobs.searchPh')}
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="jf-status">{t('jobs.filterStatus')}</label>
            <select
              id="jf-status"
              className="field__select"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="all">{t('app.all')}</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>{t(`status.${st}`)}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="jf-dept">{t('jobs.filterDept')}</label>
            <select
              id="jf-dept"
              className="field__select"
              value={filters.department}
              onChange={(e) => setFilters({ ...filters, department: e.target.value })}
            >
              <option value="all">{t('app.all')}</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>{t(d.key)}</option>
              ))}
            </select>
          </div>

          {user?.role !== ROLES.CUSTOMER && (
            <div className="field">
              <label className="field__label" htmlFor="jf-mech">{t('jobs.filterMech')}</label>
              <select
                id="jf-mech"
                className="field__select"
                value={filters.mechanicId}
                onChange={(e) => setFilters({ ...filters, mechanicId: e.target.value })}
              >
                <option value="all">{t('app.all')}</option>
                {mechanics.map((m) => (
                  <option key={m.id} value={m.id}>{m.fullName}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="actions" style={{ marginTop: 10 }}>
          <input
            type="date"
            aria-label={t('jobs.filterDate')}
            className="field__input"
            style={{ width: 'auto' }}
            value={filters.date}
            onChange={(e) => setFilters({ ...filters, date: e.target.value })}
          />
          <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
            {t('jobs.clearFilters')}
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingPanel />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => load(filters)} />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={t('jobs.emptyTitle')}
          text={t('jobs.emptyText')}
          action={
            canCreateJobCard(user?.role) && (
              <Link to="/job-cards/new" className="btn btn--primary">
                <Icon name="plus" />
                <span>{t('dash.newJobCard')}</span>
              </Link>
            )
          }
        />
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
