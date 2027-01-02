import { Link } from 'react-router-dom';
import { useI18n } from '../lib/I18nContext.jsx';
import { Icon, statusIcon } from './Icons.jsx';

export function StatusStamp({ status, tilted = false }) {
  const { t } = useI18n();
  return (
    <span className={`stamp stamp--${status}${tilted ? ' stamp--tilted' : ''}`}>
      <Icon name={statusIcon(status)} />
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}

export function DeptTag({ department }) {
  const { t } = useI18n();
  if (!department) return null;
  return <span className="dept-tag">{t(`dept.${department}`)}</span>;
}

export function LoadingPanel() {
  return (
    <div className="panel" aria-busy="true" aria-live="polite">
      <div className="skeleton" style={{ width: '40%', marginBottom: 12 }} />
      <div className="skeleton" style={{ width: '100%', marginBottom: 8 }} />
      <div className="skeleton" style={{ width: '82%' }} />
    </div>
  );
}

export function EmptyState({ icon = 'ticket', title, text, action }) {
  return (
    <div className="state-box">
      <Icon name={icon} className="state-box__icon" />
      <h3 className="state-box__title">{title}</h3>
      {text && <p className="state-box__text">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  const { t } = useI18n();
  return (
    <div className="state-box" role="alert">
      <Icon name="alert" className="state-box__icon" />
      <h3 className="state-box__title">{t('app.errorTitle')}</h3>
      <p className="state-box__text">{message || t('app.genericError')}</p>
      {onRetry && (
        <button type="button" className="btn btn--secondary" onClick={onRetry}>
          {t('app.retry')}
        </button>
      )}
    </div>
  );
}

export function Alert({ kind = 'info', icon, children }) {
  const ico = icon || (kind === 'error' || kind === 'warn' ? 'alert' : kind === 'ok' ? 'check' : 'clock');
  return (
    <div className={`alert alert--${kind}`} role={kind === 'error' || kind === 'warn' ? 'alert' : undefined}>
      <Icon name={ico} />
      <div>{children}</div>
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer }) {
  if (!open) return null;
  return (
    <div
      className="modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h2 className="modal-box__title">{title}</h2>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        {children}
        {footer && <div className="modal-box__actions">{footer}</div>}
      </div>
    </div>
  );
}

export function TicketCard({ job, to, hideStamp = false }) {
  const { t } = useI18n();
  const mechNames =
    job.mechanics && job.mechanics.length > 0
      ? job.mechanics.map((m) => m.fullName).join(', ')
      : t('jobs.unassigned');

  return (
    <Link to={to} className={`tcard tcard--${job.status}`}>
      <div className="tcard__top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="ticket__plate">{job.registrationNumber}</span>
          <span className="tcard__num">{job.jobNumber}</span>
        </div>
        {!hideStamp && <StatusStamp status={job.status} />}
      </div>
      <div className="tcard__customer">{job.customerName}</div>
      <p className="tcard__complaint">{job.customerComplaint}</p>
      <div className="tcard__foot">
        <DeptTag department={job.department} />
        <span>{mechNames}</span>
      </div>
    </Link>
  );
}
