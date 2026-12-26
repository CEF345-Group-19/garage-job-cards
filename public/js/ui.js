(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var utils = root.utils;
  var esc = utils.escapeHtml;

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/></svg>',
    jobs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/><path d="M9 10h6"/><path d="M9 14h6"/><path d="M9 18h4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
    parts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-9"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    printer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  };

  function statusBadge(status) {
    var label = utils.statusLabel(status, root.strings);
    return (
      '<span class="badge badge--' +
      esc(status) +
      '"><span class="badge__dot" aria-hidden="true"></span>' +
      esc(label) +
      '</span>'
    );
  }

  function logoSvg(size) {
    var px = size || 56;
    return (
      '<svg viewBox="0 0 36 36" width="' +
      px +
      '" height="' +
      px +
      '" aria-hidden="true">' +
      '<rect x="2" y="2" width="32" height="32" rx="9" fill="#183153"/>' +
      '<path d="M11 8h10l4 4v16a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" fill="#ffffff" fill-opacity="0.14"/>' +
      '<path d="M22.8 11.4a4.2 4.2 0 0 0-5.1 5.1l-6.3 6.3a1.6 1.6 0 0 0 2.3 2.3l6.3-6.3a4.2 4.2 0 0 0 5.1-5.1l-2.3 2.3-2.3-.5-.5-2.3 2.8-1.8Z" fill="#f59e0b"/>' +
      '<circle cx="12.5" cy="24" r="0.9" fill="#183153"/>' +
      '</svg>'
    );
  }

  function renderLoading(message) {
    return (
      '<div class="state-card" role="status" aria-live="polite">' +
      '<div class="spinner" aria-hidden="true"></div>' +
      '<p class="state-card__text">' +
      esc(message || root.strings.loading) +
      '</p></div>'
    );
  }

  function renderEmpty(title, text, actionHtml) {
    return (
      '<div class="state-card">' +
      '<div class="state-card__icon">' +
      ICONS.inbox +
      '</div>' +
      '<h2 class="state-card__title">' +
      esc(title) +
      '</h2>' +
      '<p class="state-card__text">' +
      esc(text) +
      '</p>' +
      (actionHtml || '') +
      '</div>'
    );
  }

  function renderError(message, retryId) {
    var btn = retryId
      ? '<button id="' +
        esc(retryId) +
        '" type="button" class="btn btn--secondary">' +
        esc(root.strings.retry) +
        '</button>'
      : '';
    return (
      '<div class="state-card" role="alert">' +
      '<div class="state-card__icon" style="color: var(--color-danger);">' +
      ICONS.alert +
      '</div>' +
      '<h2 class="state-card__title">Could not load data</h2>' +
      '<p class="state-card__text">' +
      esc(message || root.strings.errors.generic) +
      '</p>' +
      btn +
      '</div>'
    );
  }

  function renderOwnerOnly(title, text) {
    return (
      '<div class="state-card">' +
      '<div class="state-card__icon">' +
      ICONS.lock +
      '</div>' +
      '<h2 class="state-card__title">' +
      esc(title) +
      '</h2>' +
      '<p class="state-card__text">' +
      esc(text) +
      '</p>' +
      '<a href="#home" class="btn btn--secondary">' +
      esc(root.strings.nav.home) +
      '</a>' +
      '</div>'
    );
  }

  function toast(message, kind) {
    var region = document.getElementById('toast-region');
    if (!region) return;
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast--' + kind : '');
    el.textContent = message;
    region.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3400);
  }

  function confirmDialog(options) {
    return new Promise(function (resolve) {
      var modal = document.getElementById('modal-root');
      var titleEl = document.getElementById('modal-title');
      var bodyEl = document.getElementById('modal-body');
      var cancelBtn = document.getElementById('modal-cancel');
      var confirmBtn = document.getElementById('modal-confirm');
      var previousFocus = document.activeElement;

      titleEl.textContent = options.title || root.strings.confirm;
      bodyEl.textContent = options.body || '';
      cancelBtn.textContent = options.cancelLabel || root.strings.cancel;
      confirmBtn.textContent = options.confirmLabel || root.strings.confirm;
      confirmBtn.className = options.danger ? 'btn btn--danger' : 'btn btn--primary';
      modal.hidden = false;
      confirmBtn.focus();

      function cleanup(result) {
        modal.hidden = true;
        cancelBtn.removeEventListener('click', onCancel);
        confirmBtn.removeEventListener('click', onConfirm);
        modal.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKey);
        if (previousFocus && typeof previousFocus.focus === 'function') {
          previousFocus.focus();
        }
        resolve(result);
      }

      function onCancel() {
        cleanup(false);
      }
      function onConfirm() {
        cleanup(true);
      }
      function onBackdrop(e) {
        if (e.target === modal) cleanup(false);
      }
      function onKey(e) {
        if (e.key === 'Escape') cleanup(false);
      }

      cancelBtn.addEventListener('click', onCancel);
      confirmBtn.addEventListener('click', onConfirm);
      modal.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKey);
    });
  }

  function setFieldError(fieldEl, message) {
    if (!fieldEl) return;
    var errEl = fieldEl.querySelector('.field__error');
    if (message) {
      fieldEl.classList.add('field--invalid');
      if (!errEl) {
        errEl = document.createElement('span');
        errEl.className = 'field__error';
        errEl.setAttribute('role', 'alert');
        fieldEl.appendChild(errEl);
      }
      errEl.textContent = message;
    } else {
      fieldEl.classList.remove('field--invalid');
      if (errEl) errEl.remove();
    }
  }

  function clearFormErrors(form) {
    if (!form) return;
    form.querySelectorAll('.field').forEach(function (field) {
      setFieldError(field, '');
    });
  }

  function applyFormErrors(form, errors) {
    clearFormErrors(form);
    var firstInvalid = null;
    Object.keys(errors || {}).forEach(function (name) {
      var input = form.querySelector('[name="' + name + '"]');
      if (!input) return;
      var field = input.closest('.field');
      setFieldError(field, errors[name]);
      if (!firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) firstInvalid.focus();
  }

  /**
   * Disables a button while an async request runs to prevent double taps.
   */
  async function withBusyButton(button, busyText, fn) {
    if (!button) return fn();
    var originalHtml = button.innerHTML;
    button.disabled = true;
    if (busyText) button.textContent = busyText;
    try {
      return await fn();
    } finally {
      button.disabled = false;
      button.innerHTML = originalHtml;
    }
  }

  function isOwner() {
    var user = root.api.getUser();
    return Boolean(user && user.role === 'owner');
  }

  root.ui = {
    icons: ICONS,
    logoSvg: logoSvg,
    statusBadge: statusBadge,
    renderLoading: renderLoading,
    renderEmpty: renderEmpty,
    renderError: renderError,
    renderOwnerOnly: renderOwnerOnly,
    toast: toast,
    confirmDialog: confirmDialog,
    setFieldError: setFieldError,
    clearFormErrors: clearFormErrors,
    applyFormErrors: applyFormErrors,
    withBusyButton: withBusyButton,
    isOwner: isOwner,
  };
})();
