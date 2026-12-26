(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var esc = root.utils.escapeHtml;

  root.views = root.views || {};

  root.views.renderLogin = function (container) {
    var s = root.strings;
    var demoHtml = '';
    if (root.api.USE_MOCK) {
      var rows = root.api.DEMO_ACCOUNTS.map(function (u) {
        return (
          '<div class="demo-account">' +
          '<div><strong>' +
          esc(u.name) +
          '</strong> <span class="muted">(' +
          esc(s.roles[u.role] || u.role) +
          ')</span><br><span class="xs muted">' +
          esc(u.phone) +
          ' / ' +
          esc(u.password) +
          '</span></div>' +
          '<button type="button" class="btn btn--secondary btn--sm" data-fill-phone="' +
          esc(u.phone) +
          '" data-fill-password="' +
          esc(u.password) +
          '">' +
          esc(s.login.demoUse) +
          '</button>' +
          '</div>'
        );
      }).join('');
      demoHtml =
        '<details class="demo-box">' +
        '<summary>' +
        esc(s.login.demoTitle) +
        '</summary>' +
        '<p class="muted xs">' +
        esc(s.login.demoHint) +
        '</p>' +
        '<div class="demo-account-list">' +
        rows +
        '</div>' +
        '</details>';
    }

    container.innerHTML =
      '<section class="auth-card" aria-labelledby="login-heading">' +
      '<div class="auth-brand">' +
      root.ui.logoSvg(56) +
      '<h1 id="login-heading" class="auth-brand__title">' +
      esc(s.appName) +
      '</h1>' +
      '<p class="auth-brand__tagline">' +
      esc(s.appTagline) +
      '</p>' +
      '</div>' +
      '<div id="login-alert" class="alert alert--error" role="alert" hidden style="margin-bottom: 1rem;"></div>' +
      '<form id="login-form" class="form-stack" novalidate>' +
      '<div class="field">' +
      '<label class="field__label" for="login-phone">' +
      esc(s.login.phoneLabel) +
      '</label>' +
      '<input id="login-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" class="field__input" placeholder="' +
      esc(s.login.phonePlaceholder) +
      '" required />' +
      '</div>' +
      '<div class="field">' +
      '<label class="field__label" for="login-password">' +
      esc(s.login.passwordLabel) +
      '</label>' +
      '<input id="login-password" name="password" type="password" autocomplete="current-password" class="field__input" placeholder="' +
      esc(s.login.passwordPlaceholder) +
      '" required />' +
      '</div>' +
      '<button id="login-submit" type="submit" class="btn btn--primary btn--block">' +
      esc(s.login.submit) +
      '</button>' +
      '</form>' +
      demoHtml +
      '</section>';

    var form = document.getElementById('login-form');
    var alertBox = document.getElementById('login-alert');
    var submitBtn = document.getElementById('login-submit');

    container.querySelectorAll('[data-fill-phone]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        form.elements.phone.value = btn.getAttribute('data-fill-phone');
        form.elements.password.value = btn.getAttribute('data-fill-password');
        root.ui.clearFormErrors(form);
        alertBox.hidden = true;
      });
    });

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      alertBox.hidden = true;
      var payload = {
        phone: form.elements.phone.value,
        password: form.elements.password.value,
      };
      var check = root.utils.validateLogin(payload);
      if (!check.valid) {
        root.ui.applyFormErrors(form, check.errors);
        return;
      }
      root.ui.clearFormErrors(form);

      await root.ui.withBusyButton(submitBtn, s.login.submitting, async function () {
        try {
          var res = await root.api.login(payload.phone, payload.password);
          root.api.setSession(res.token, res.user);
          root.ui.toast('Welcome, ' + res.user.name + '.', 'success');
          root.navigate('#home');
        } catch (err) {
          alertBox.innerHTML = root.ui.icons.alert + '<span>' + esc(err.message || s.errors.generic) + '</span>';
          alertBox.hidden = false;
        }
      });
    });
  };

  function jobRowCard(job) {
    var unbilledCount = root.utils.getUnbilledParts(job.parts).length;
    var unbilledBadge =
      unbilledCount > 0
        ? '<span class="badge badge--unbilled">' + unbilledCount + ' ' + esc(root.strings.jobs.unbilledTag) + '</span>'
        : '';
    return (
      '<a href="#jobs/' +
      esc(job.id) +
      '" class="job-card">' +
      '<div class="job-card__top">' +
      '<div><span class="plate">' +
      esc(job.vehicleReg) +
      '</span><span class="job-card__ref">' +
      esc(job.ref) +
      '</span></div>' +
      root.ui.statusBadge(job.status) +
      '</div>' +
      '<div class="job-card__customer">' +
      esc(job.customerName) +
      '</div>' +
      '<p class="job-card__problem">' +
      esc(job.problem) +
      '</p>' +
      unbilledBadge +
      '<div class="job-card__meta">' +
      '<span>' +
      esc(job.mechanicName || root.strings.jobs.unassigned) +
      ' · ' +
      esc(root.utils.formatShortDate(job.createdAt)) +
      '</span>' +
      '<span class="job-card__total">' +
      esc(root.utils.formatXAF(root.utils.calculateJobTotal(job))) +
      '</span>' +
      '</div>' +
      '</a>'
    );
  }

  root.views.renderHome = async function (container) {
    var s = root.strings;
    var user = root.api.getUser();
    var owner = root.ui.isOwner();
    container.innerHTML = root.ui.renderLoading();

    try {
      var requests = [
        root.api.listJobs(owner ? {} : { mechanicId: user.id }),
        owner ? root.api.listParts(true) : Promise.resolve([]),
        owner ? root.api.getDailyReport(root.utils.todayISO()) : Promise.resolve(null),
      ];
      var results = await Promise.all(requests);
      var jobs = results[0] || [];
      var lowParts = results[1] || [];
      var report = results[2];

      var openJobs = jobs.filter(function (j) {
        return root.utils.isOpenStatus(j.status);
      });
      var readyJobs = jobs.filter(function (j) {
        return j.status === 'completed';
      });
      var unbilledJobs = jobs.filter(function (j) {
        return root.utils.getUnbilledParts(j.parts).length > 0;
      });

      var statsHtml = owner
        ? '<div class="stats-grid">' +
          '<a href="#jobs" class="stat-card stat-card--primary">' +
          '<span class="stat-card__label">' +
          esc(s.home.openJobs) +
          '</span>' +
          '<span class="stat-card__value">' +
          openJobs.length +
          '</span>' +
          '<span class="stat-card__meta">' +
          unbilledJobs.length +
          ' with unbilled parts</span>' +
          '</a>' +
          '<a href="#jobs" class="stat-card stat-card--success">' +
          '<span class="stat-card__label">' +
          esc(s.home.readyToCollect) +
          '</span>' +
          '<span class="stat-card__value">' +
          readyJobs.length +
          '</span>' +
          '<span class="stat-card__meta">Completed, waiting pickup</span>' +
          '</a>' +
          '<a href="#parts" class="stat-card stat-card--danger">' +
          '<span class="stat-card__label">' +
          esc(s.home.lowStock) +
          '</span>' +
          '<span class="stat-card__value">' +
          lowParts.length +
          '</span>' +
          '<span class="stat-card__meta">At or below alert level</span>' +
          '</a>' +
          '<a href="#report" class="stat-card stat-card--accent">' +
          '<span class="stat-card__label">' +
          esc(s.home.todayTotal) +
          '</span>' +
          '<span class="stat-card__value stat-card__value--money">' +
          esc(root.utils.formatXAF(report ? report.total : 0)) +
          '</span>' +
          '<span class="stat-card__meta">' +
          (report ? report.jobCount : 0) +
          ' job(s) completed</span>' +
          '</a>' +
          '</div>'
        : '<div class="stats-grid">' +
          '<a href="#jobs" class="stat-card stat-card--primary">' +
          '<span class="stat-card__label">' +
          esc(s.home.openJobs) +
          '</span>' +
          '<span class="stat-card__value">' +
          openJobs.length +
          '</span>' +
          '</a>' +
          '<a href="#jobs" class="stat-card stat-card--accent">' +
          '<span class="stat-card__label">With unbilled parts</span>' +
          '<span class="stat-card__value">' +
          unbilledJobs.length +
          '</span>' +
          '</a>' +
          '</div>';

      var activeListHtml =
        openJobs.length > 0
          ? '<div class="job-list">' + openJobs.slice(0, 4).map(jobRowCard).join('') + '</div>'
          : root.ui.renderEmpty(
              s.home.noOpenJobsTitle,
              s.home.noOpenJobsText,
              '<a href="#jobs/new" class="btn btn--primary">' + root.ui.icons.plus + esc(s.home.newJobCta) + '</a>'
            );

      var lowStockHtml = '';
      if (owner) {
        var lowBody =
          lowParts.length > 0
            ? '<div class="line-list">' +
              lowParts
                .map(function (p) {
                  return (
                    '<div class="line-item line-item--unbilled">' +
                    '<div class="line-item__main">' +
                    '<div><div class="line-item__name">' +
                    esc(p.name) +
                    '</div><div class="line-item__sub">Alert at ' +
                    p.minQuantity +
                    ' ' +
                    esc(p.unit) +
                    '</div></div>' +
                    '<span class="badge badge--low"><span class="badge__dot" aria-hidden="true"></span>' +
                    p.quantity +
                    ' left</span>' +
                    '</div></div>'
                  );
                })
                .join('') +
              '</div>'
            : '<p class="muted small">' + esc(s.home.noLowStockText) + '</p>';

        lowStockHtml =
          '<section class="card">' +
          '<div class="card__header">' +
          '<h2 class="card__title">' +
          esc(s.home.lowStockTitle) +
          '</h2>' +
          '<a href="#parts" class="btn btn--ghost btn--sm">' +
          esc(s.home.viewAllParts) +
          '</a>' +
          '</div>' +
          lowBody +
          '</section>';
      }

      container.innerHTML =
        '<div class="page-head">' +
        '<div>' +
        '<h1 class="page-head__title">' +
        esc(owner ? s.home.ownerTitle : s.home.mechanicTitle) +
        '</h1>' +
        '<p class="page-head__sub">' +
        esc(owner ? s.home.ownerSub : s.home.mechanicSub) +
        '</p>' +
        '</div>' +
        '<a href="#jobs/new" class="btn btn--primary">' +
        root.ui.icons.plus +
        '<span>' +
        esc(s.home.newJobCta) +
        '</span>' +
        '</a>' +
        '</div>' +
        statsHtml +
        '<div class="' +
        (owner ? 'dashboard-grid' : '') +
        '">' +
        '<section class="card">' +
        '<div class="card__header">' +
        '<h2 class="card__title">' +
        esc(s.home.recentOpenTitle) +
        '</h2>' +
        '<a href="#jobs" class="btn btn--ghost btn--sm">' +
        esc(s.home.viewAllJobs) +
        '</a>' +
        '</div>' +
        activeListHtml +
        '</section>' +
        lowStockHtml +
        '</div>';
    } catch (err) {
      container.innerHTML = root.ui.renderError(err.message, 'home-retry');
      var retryBtn = document.getElementById('home-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          root.views.renderHome(container);
        });
      }
    }
  };
})();
