import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, API_MODE } from '../api/index.js';
import { Icon, LogoMark } from '../components/Icons.jsx';
import { Alert } from '../components/UI.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { validateLoginForm } from '../lib/validators.js';

export function LoginPage() {
  const { login } = useAuth();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const check = validateLoginForm({ email, password });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message || t('app.genericError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-ticket">
        <div className="auth-ticket__head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <LogoMark size={40} />
            <div>
              <div className="ticket__eyebrow">Multi-Garage System</div>
              <h1 style={{ fontSize: '1.85rem', fontWeight: 800, letterSpacing: '0.06em', lineHeight: 1 }}>
                {t('app.name')}
              </h1>
            </div>
          </div>

          <div className="lang-toggle" role="group" aria-label="Language">
            <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => setLang('en')}>
              EN
            </button>
            <button type="button" className={lang === 'fr' ? 'is-active' : ''} onClick={() => setLang('fr')}>
              FR
            </button>
          </div>
        </div>

        <div className="perforation" aria-hidden="true" />

        <div className="ticket__section">
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, textTransform: 'uppercase' }}>
            {t('login.title')}
          </h2>
          <p className="muted small" style={{ marginTop: 2, marginBottom: 16 }}>
            {t('login.subtitle')}
          </p>

          {serverError && (
            <div style={{ marginBottom: 14 }}>
              <Alert kind="error">{serverError}</Alert>
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className={`field${errors.email ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="login-email">
                {t('login.email')}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="field__input"
                placeholder={t('login.emailPh')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              {errors.email && (
                <span className="field__error" role="alert">
                  {t(errors.email)}
                </span>
              )}
            </div>

            <div className={`field${errors.password ? ' field--invalid' : ''}`}>
              <label className="field__label" htmlFor="login-password">
                {t('login.password')}
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className="field__input"
                placeholder={t('login.passwordPh')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {errors.password && (
                <span className="field__error" role="alert">
                  {t(errors.password)}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
              <Icon name="arrowRight" />
              <span>{busy ? t('login.submitting') : t('login.submit')}</span>
            </button>
          </form>

          {API_MODE === 'mock' && api.demoAccounts?.length > 0 && (
            <details className="demo-drawer">
              <summary>{t('login.demoToggle')}</summary>
              <p className="xs muted" style={{ marginBottom: 6 }}>
                {t('login.demoHint')}
              </p>
              {api.demoAccounts.map((acct) => (
                <div key={acct.email} className="demo-row">
                  <div style={{ minWidth: 0 }}>
                    <strong>{acct.fullName}</strong>{' '}
                    <span className="muted">({t(`role.${acct.role}`)})</span>
                    {acct.garageId === 2 && <span className="xs" style={{ color: 'var(--danger)' }}> — suspended</span>}
                    <div className="mono xs muted" style={{ overflowWrap: 'anywhere' }}>
                      {acct.email} / {acct.password}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => {
                      setEmail(acct.email);
                      setPassword(acct.password);
                      setErrors({});
                      setServerError('');
                    }}
                  >
                    {t('login.use')}
                  </button>
                </div>
              ))}
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
