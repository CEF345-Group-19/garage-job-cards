(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var esc = root.utils.escapeHtml;

  root.views = root.views || {};

  function renderJobCardItem(job) {
    var s = root.strings;
    var unbilledCount = root.utils.getUnbilledParts(job.parts).length;
    var unbilledTag =
      unbilledCount > 0
        ? '<span class="badge badge--unbilled">' + unbilledCount + ' ' + esc(s.jobs.unbilledTag) + '</span>'
        : '';

    return (
      '<a href="#jobs/' +
      esc(job.id) +
      '" class="job-card">' +
      '<div class="job-card__top">' +
      '<div>' +
      '<span class="plate">' +
      esc(job.vehicleReg) +
      '</span>' +
      '<span class="job-card__ref">' +
      esc(job.ref) +
      '</span>' +
      '</div>' +
      root.ui.statusBadge(job.status) +
      '</div>' +
      '<div class="job-card__customer">' +
      esc(job.customerName) +
      (job.vehicleModel ? ' <span class="muted xs">· ' + esc(job.vehicleModel) + '</span>' : '') +
      '</div>' +
      '<p class="job-card__problem">' +
      esc(job.problem) +
      '</p>' +
      (unbilledTag ? '<div>' + unbilledTag + '</div>' : '') +
      '<div class="job-card__meta">' +
      '<span>' +
      esc(s.jobs.assignedTo) +
      ': ' +
      esc(job.mechanicName || s.jobs.unassigned) +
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

  root.views.renderJobsList = async function (container) {
    var s = root.strings;
    var state = { status: 'all', search: '', jobs: [] };

    container.innerHTML =
      '<div class="page-head">' +
      '<div>' +
      '<h1 class="page-head__title">' +
      esc(s.jobs.title) +
      '</h1>' +
      '<p class="page-head__sub">' +
      esc(s.jobs.sub) +
      '</p>' +
      '</div>' +
      '<a href="#jobs/new" class="btn btn--primary">' +
      root.ui.icons.plus +
      '<span>' +
      esc(s.jobs.newButton) +
      '</span>' +
      '</a>' +
      '</div>' +
      '<div class="toolbar">' +
      '<div class="search-box">' +
      '<label for="jobs-search" class="skip-link">' +
      esc(s.jobs.searchLabel) +
      '</label>' +
      '<span class="search-box__icon">' +
      root.ui.icons.search +
      '</span>' +
      '<input id="jobs-search" type="search" class="field__input" placeholder="' +
      esc(s.jobs.searchPlaceholder) +
      '" autocomplete="off" />' +
      '</div>' +
      '<div id="jobs-filter-tabs" class="filter-tabs" role="tablist" aria-label="Filter job cards by status"></div>' +
      '</div>' +
      '<div id="jobs-list-region">' +
      root.ui.renderLoading() +
      '</div>';

    var searchInput = document.getElementById('jobs-search');
    var tabsContainer = document.getElementById('jobs-filter-tabs');
    var listRegion = document.getElementById('jobs-list-region');

    function renderTabs() {
      var tabs = [{ key: 'all', label: s.jobs.filterAll }].concat(
        root.utils.STATUS_ORDER.map(function (st) {
          return { key: st, label: root.utils.statusLabel(st, s) };
        })
      );

      tabsContainer.innerHTML = tabs
        .map(function (tab) {
          var active = state.status === tab.key;
          var count =
            tab.key === 'all'
              ? state.jobs.length
              : state.jobs.filter(function (j) {
                  return j.status === tab.key;
                }).length;
          return (
            '<button type="button" role="tab" aria-selected="' +
            (active ? 'true' : 'false') +
            '" class="filter-tab' +
            (active ? ' filter-tab--active' : '') +
            '" data-status="' +
            esc(tab.key) +
            '">' +
            esc(tab.label) +
            ' <span>(' +
            count +
            ')</span>' +
            '</button>'
          );
        })
        .join('');

      tabsContainer.querySelectorAll('[data-status]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.status = btn.getAttribute('data-status');
          renderTabs();
          renderFiltered();
        });
      });
    }

    function renderFiltered() {
      var query = root.utils.normalizeRegistration(state.search);
      var filtered = state.jobs.filter(function (j) {
        if (state.status !== 'all' && j.status !== state.status) return false;
        if (query && root.utils.normalizeRegistration(j.vehicleReg).indexOf(query) === -1) {
          return false;
        }
        return true;
      });

      if (state.jobs.length === 0) {
        listRegion.innerHTML = root.ui.renderEmpty(
          s.jobs.emptyTitle,
          s.jobs.emptyText,
          '<a href="#jobs/new" class="btn btn--primary">' +
            root.ui.icons.plus +
            esc(s.jobs.newButton) +
            '</a>'
        );
        return;
      }

      if (filtered.length === 0) {
        listRegion.innerHTML = root.ui.renderEmpty(
          s.jobs.emptyFilterTitle,
          s.jobs.emptyFilterText,
          '<button id="jobs-clear-filters" type="button" class="btn btn--secondary">Clear filters</button>'
        );
        var clearBtn = document.getElementById('jobs-clear-filters');
        if (clearBtn) {
          clearBtn.addEventListener('click', function () {
            state.status = 'all';
            state.search = '';
            searchInput.value = '';
            renderTabs();
            renderFiltered();
          });
        }
        return;
      }

      listRegion.innerHTML = '<div class="job-list">' + filtered.map(renderJobCardItem).join('') + '</div>';
    }

    async function loadJobs() {
      listRegion.innerHTML = root.ui.renderLoading();
      try {
        state.jobs = await root.api.listJobs({});
        renderTabs();
        renderFiltered();
      } catch (err) {
        listRegion.innerHTML = root.ui.renderError(err.message, 'jobs-retry');
        var retryBtn = document.getElementById('jobs-retry');
        if (retryBtn) {
          retryBtn.addEventListener('click', loadJobs);
        }
      }
    }

    searchInput.addEventListener('input', function () {
      state.search = searchInput.value;
      renderFiltered();
    });

    renderTabs();
    await loadJobs();
  };

  root.views.renderNewJob = async function (container) {
    var s = root.strings;
    var user = root.api.getUser();
    container.innerHTML = root.ui.renderLoading();

    try {
      var mechanics = await root.api.listMechanics();
      var mechOptions = mechanics
        .map(function (m) {
          var selected = user && user.id === m.id ? ' selected' : '';
          return '<option value="' + esc(m.id) + '"' + selected + '>' + esc(m.name) + '</option>';
        })
        .join('');

      container.innerHTML =
        '<a href="#jobs" class="back-link">' +
        root.ui.icons.back +
        '<span>' +
        esc(s.detail.backToJobs) +
        '</span>' +
        '</a>' +
        '<div class="page-head">' +
        '<div>' +
        '<h1 class="page-head__title">' +
        esc(s.newJob.title) +
        '</h1>' +
        '<p class="page-head__sub">' +
        esc(s.newJob.sub) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<section class="card">' +
        '<div id="new-job-alert" class="alert alert--error" role="alert" hidden style="margin-bottom: 1rem;"></div>' +
        '<form id="new-job-form" class="form-stack" novalidate>' +
        '<div class="form-grid form-grid--2">' +
        '<div class="field">' +
        '<label class="field__label" for="jc-customer-name">' +
        esc(s.newJob.customerNameLabel) +
        ' *</label>' +
        '<input id="jc-customer-name" name="customerName" type="text" class="field__input" placeholder="' +
        esc(s.newJob.customerNamePlaceholder) +
        '" required />' +
        '</div>' +
        '<div class="field">' +
        '<label class="field__label" for="jc-customer-phone">' +
        esc(s.newJob.customerPhoneLabel) +
        ' *</label>' +
        '<input id="jc-customer-phone" name="customerPhone" type="tel" inputmode="tel" class="field__input" placeholder="' +
        esc(s.newJob.customerPhonePlaceholder) +
        '" required />' +
        '</div>' +
        '</div>' +
        '<div class="form-grid form-grid--2">' +
        '<div class="field">' +
        '<label class="field__label" for="jc-vehicle-reg">' +
        esc(s.newJob.vehicleRegLabel) +
        ' *</label>' +
        '<input id="jc-vehicle-reg" name="vehicleReg" type="text" class="field__input" style="text-transform: uppercase;" placeholder="' +
        esc(s.newJob.vehicleRegPlaceholder) +
        '" required />' +
        '</div>' +
        '<div class="field">' +
        '<label class="field__label" for="jc-vehicle-model">' +
        esc(s.newJob.vehicleModelLabel) +
        '</label>' +
        '<input id="jc-vehicle-model" name="vehicleModel" type="text" class="field__input" placeholder="' +
        esc(s.newJob.vehicleModelPlaceholder) +
        '" />' +
        '</div>' +
        '</div>' +
        '<div class="field">' +
        '<label class="field__label" for="jc-problem">' +
        esc(s.newJob.problemLabel) +
        ' *</label>' +
        '<textarea id="jc-problem" name="problem" class="field__textarea" placeholder="' +
        esc(s.newJob.problemPlaceholder) +
        '" required></textarea>' +
        '</div>' +
        '<div class="form-grid form-grid--2">' +
        '<div class="field">' +
        '<label class="field__label" for="jc-mechanic">' +
        esc(s.newJob.mechanicLabel) +
        ' *</label>' +
        '<select id="jc-mechanic" name="mechanicId" class="field__select" required>' +
        '<option value="">' +
        esc(s.newJob.mechanicPlaceholder) +
        '</option>' +
        mechOptions +
        '</select>' +
        '</div>' +
        '<div class="field">' +
        '<label class="field__label" for="jc-labour">' +
        esc(s.newJob.labourLabel) +
        '</label>' +
        '<input id="jc-labour" name="labourCharge" type="number" min="0" step="1" inputmode="numeric" class="field__input" value="0" />' +
        '</div>' +
        '</div>' +
        '<div class="sticky-action-bar">' +
        '<button id="new-job-submit" type="submit" class="btn btn--primary btn--block">' +
        esc(s.newJob.submit) +
        '</button>' +
        '</div>' +
        '</form>' +
        '</section>';

      var form = document.getElementById('new-job-form');
      var alertBox = document.getElementById('new-job-alert');
      var submitBtn = document.getElementById('new-job-submit');

      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        alertBox.hidden = true;
        var payload = {
          customerName: form.elements.customerName.value,
          customerPhone: form.elements.customerPhone.value,
          vehicleReg: root.utils.normalizeRegistration(form.elements.vehicleReg.value),
          vehicleModel: form.elements.vehicleModel.value,
          problem: form.elements.problem.value,
          mechanicId: form.elements.mechanicId.value ? Number(form.elements.mechanicId.value) : '',
          labourCharge: form.elements.labourCharge.value === '' ? 0 : Number(form.elements.labourCharge.value),
        };

        var check = root.utils.validateJobCard(payload);
        if (!check.valid) {
          root.ui.applyFormErrors(form, check.errors);
          return;
        }
        root.ui.clearFormErrors(form);

        await root.ui.withBusyButton(submitBtn, s.newJob.submitting, async function () {
          try {
            var created = await root.api.createJob(payload);
            root.ui.toast(s.newJob.createdToast + ' (' + created.ref + ')', 'success');
            root.navigate('#jobs/' + created.id);
          } catch (err) {
            alertBox.innerHTML = root.ui.icons.alert + '<span>' + esc(err.message || s.errors.generic) + '</span>';
            alertBox.hidden = false;
          }
        });
      });
    } catch (err) {
      container.innerHTML = root.ui.renderError(err.message, 'new-job-retry');
      var retryBtn = document.getElementById('new-job-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          root.views.renderNewJob(container);
        });
      }
    }
  };

  function renderStepper(currentStatus) {
    var currentIdx = root.utils.statusIndex(currentStatus);
    return (
      '<ol class="stepper" aria-label="Job status progress">' +
      root.utils.STATUS_ORDER.map(function (st, idx) {
        var cls = 'stepper__step';
        var marker = String(idx + 1);
        var ariaCurrent = '';
        if (idx < currentIdx) {
          cls += ' stepper__step--done';
          marker = '✓';
        } else if (idx === currentIdx) {
          cls += ' stepper__step--current';
          ariaCurrent = ' aria-current="step"';
        }
        return (
          '<li class="' +
          cls +
          '"' +
          ariaCurrent +
          '>' +
          '<span class="stepper__dot" aria-hidden="true">' +
          marker +
          '</span>' +
          '<span class="stepper__label">' +
          esc(root.utils.statusLabel(st, root.strings)) +
          '</span>' +
          '</li>'
        );
      }).join('') +
      '</ol>'
    );
  }

  root.views.renderJobDetail = async function (container, jobId) {
    var s = root.strings;
    container.innerHTML = root.ui.renderLoading();

    async function draw() {
      try {
        var job = await root.api.getJob(jobId);
        var nextSt = root.utils.nextStatus(job.status);
        var closeCheck = root.utils.canCloseJob(job);
        var isClosingStep = nextSt === 'completed' || nextSt === 'collected';

        var nextActionHtml = '';
        if (!nextSt) {
          nextActionHtml =
            '<div class="alert alert--info" style="margin-top: 1rem;">' +
            root.ui.icons.check +
            '<span>' +
            esc(s.detail.alreadyCollected) +
            '</span></div>';
        } else if (isClosingStep && !closeCheck.ok) {
          nextActionHtml =
            '<div class="alert alert--warning" role="alert" style="margin-top: 1rem;">' +
            root.ui.icons.alert +
            '<div><strong>' +
            esc(s.detail.unbilledWarningTitle) +
            '</strong><br>' +
            esc(closeCheck.reason) +
            '</div></div>' +
            '<button id="btn-next-status" type="button" class="btn btn--primary btn--block" style="margin-top: 0.75rem;" disabled>' +
            esc(s.detail.movePrefix + ' ' + root.utils.statusLabel(nextSt, s)) +
            '</button>';
        } else {
          nextActionHtml =
            '<button id="btn-next-status" type="button" class="btn btn--primary btn--block" style="margin-top: 1rem;">' +
            '<span>' +
            esc(s.detail.movePrefix + ' ' + root.utils.statusLabel(nextSt, s)) +
            '</span>' +
            root.ui.icons.arrowRight +
            '</button>';
        }

        container.innerHTML =
          '<a href="#jobs" class="back-link">' +
          root.ui.icons.back +
          '<span>' +
          esc(s.detail.backToJobs) +
          '</span>' +
          '</a>' +
          '<div class="page-head">' +
          '<div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<h1 class="page-head__title"><span class="plate">' +
          esc(job.vehicleReg) +
          '</span></h1>' +
          root.ui.statusBadge(job.status) +
          '</div>' +
          '<p class="page-head__sub">' +
          esc(job.ref) +
          ' · ' +
          esc(job.customerName) +
          '</p>' +
          '</div>' +
          '<a href="#jobs/' +
          esc(job.id) +
          '/receipt" class="btn btn--secondary">' +
          root.ui.icons.printer +
          '<span>' +
          esc(s.detail.viewReceipt) +
          '</span>' +
          '</a>' +
          '</div>' +
          '<section class="card">' +
          '<div class="card__header"><h2 class="card__title">' +
          esc(s.detail.statusSection) +
          '</h2></div>' +
          renderStepper(job.status) +
          nextActionHtml +
          '<div id="status-error-box" class="alert alert--error" role="alert" hidden style="margin-top:0.75rem;"></div>' +
          '</section>' +
          '<div class="dashboard-grid section-gap">' +
          '<section class="card">' +
          '<div class="card__header"><h2 class="card__title">' +
          esc(s.detail.detailsSection) +
          '</h2></div>' +
          '<dl class="info-list">' +
          '<div class="info-row"><dt>' +
          esc(s.detail.customer) +
          '</dt><dd>' +
          esc(job.customerName) +
          '</dd></div>' +
          '<div class="info-row"><dt>' +
          esc(s.detail.phone) +
          '</dt><dd><a href="tel:' +
          esc(root.utils.normalizePhone(job.customerPhone)) +
          '">' +
          esc(job.customerPhone) +
          '</a></dd></div>' +
          '<div class="info-row"><dt>' +
          esc(s.detail.plate) +
          '</dt><dd>' +
          esc(job.vehicleReg) +
          '</dd></div>' +
          (job.vehicleModel
            ? '<div class="info-row"><dt>' +
              esc(s.detail.vehicle) +
              '</dt><dd>' +
              esc(job.vehicleModel) +
              '</dd></div>'
            : '') +
          '<div class="info-row"><dt>' +
          esc(s.detail.date) +
          '</dt><dd>' +
          esc(root.utils.formatShortDate(job.createdAt)) +
          '</dd></div>' +
          '<div class="info-row"><dt>' +
          esc(s.detail.mechanic) +
          '</dt><dd>' +
          esc(job.mechanicName || s.jobs.unassigned) +
          '</dd></div>' +
          '</dl>' +
          '<div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--color-surface-alt);">' +
          '<div class="xs muted" style="font-weight:700;margin-bottom:4px;">' +
          esc(s.detail.problem) +
          '</div>' +
          '<p class="small">' +
          esc(job.problem) +
          '</p>' +
          '</div>' +
          '</section>' +
          '<div id="job-parts-bill-slot"></div>' +
          '</div>';

        var nextBtn = document.getElementById('btn-next-status');
        var statusErr = document.getElementById('status-error-box');
        if (nextBtn && !nextBtn.disabled && nextSt) {
          nextBtn.addEventListener('click', async function () {
            statusErr.hidden = true;
            if (nextSt === 'collected') {
              var ok = await root.ui.confirmDialog({
                title: s.detail.closeConfirmTitle,
                body: s.detail.collectConfirmBody,
                confirmLabel: 'Mark collected',
              });
              if (!ok) return;
            }
            await root.ui.withBusyButton(nextBtn, 'Updating...', async function () {
              try {
                await root.api.advanceJobStatus(job.id, nextSt);
                root.ui.toast(
                  s.detail.statusUpdatedToast + ' ' + root.utils.statusLabel(nextSt, s) + '.',
                  'success'
                );
                await draw();
              } catch (err) {
                statusErr.innerHTML = root.ui.icons.alert + '<span>' + esc(err.message || s.errors.generic) + '</span>';
                statusErr.hidden = false;
              }
            });
          });
        }

        var partsSlot = document.getElementById('job-parts-bill-slot');
        if (partsSlot && typeof root.views.renderJobPartsAndBill === 'function') {
          await root.views.renderJobPartsAndBill(partsSlot, job, draw);
        }
      } catch (err) {
        container.innerHTML = root.ui.renderError(err.message, 'job-detail-retry');
        var retryBtn = document.getElementById('job-detail-retry');
        if (retryBtn) {
          retryBtn.addEventListener('click', draw);
        }
      }
    }

    await draw();
  };
})();
