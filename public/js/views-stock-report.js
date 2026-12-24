(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var esc = root.utils.escapeHtml;

  root.views = root.views || {};

  root.views.renderParts = async function (container) {
    var s = root.strings;
    if (!root.ui.isOwner()) {
      container.innerHTML = root.ui.renderOwnerOnly(s.parts.ownerOnlyTitle, s.parts.ownerOnlyText);
      return;
    }

    var state = { lowOnly: false, parts: [] };
    container.innerHTML = root.ui.renderLoading();

    async function draw() {
      try {
        state.parts = await root.api.listParts(false);
        var visible = state.lowOnly ? state.parts.filter(root.utils.isLowStock) : state.parts;
        var lowCount = state.parts.filter(root.utils.isLowStock).length;

        var listHtml =
          visible.length > 0
            ? '<div class="part-list">' +
              visible
                .map(function (p) {
                  var low = root.utils.isLowStock(p);
                  return (
                    '<article class="part-card' +
                    (low ? ' part-card--low' : '') +
                    '" data-part-id="' +
                    esc(p.id) +
                    '">' +
                    '<div class="part-card__top">' +
                    '<div>' +
                    '<h3 class="part-card__name">' +
                    esc(p.name) +
                    '</h3>' +
                    '<div class="xs muted">' +
                    esc(root.utils.formatXAF(p.unitPrice)) +
                    ' per ' +
                    esc(p.unit) +
                    '</div>' +
                    '</div>' +
                    '<span class="badge ' +
                    (low ? 'badge--low' : 'badge--ok') +
                    '"><span class="badge__dot" aria-hidden="true"></span>' +
                    esc(low ? s.parts.lowBadge : s.parts.okBadge) +
                    '</span>' +
                    '</div>' +
                    '<div class="part-card__meta">' +
                    '<span><strong>' +
                    esc(p.quantity) +
                    '</strong> ' +
                    esc(p.unit) +
                    ' in stock</span>' +
                    '<span>Alert at: ' +
                    esc(p.minQuantity) +
                    '</span>' +
                    '</div>' +
                    '<div class="part-card__actions">' +
                    '<details style="width:100%;">' +
                    '<summary class="btn btn--secondary btn--sm" style="display:inline-flex;margin-right:8px;">' +
                    esc(s.parts.restock) +
                    '</summary>' +
                    '<form class="form-stack restock-form" data-id="' +
                    esc(p.id) +
                    '" style="margin-top:0.75rem;" novalidate>' +
                    '<div class="field">' +
                    '<label class="field__label" for="restock-' +
                    esc(p.id) +
                    '">' +
                    esc(s.parts.restockQtyLabel) +
                    '</label>' +
                    '<div style="display:flex;gap:8px;">' +
                    '<input id="restock-' +
                    esc(p.id) +
                    '" name="quantity" type="number" min="1" step="1" inputmode="numeric" class="field__input" value="5" required />' +
                    '<button type="submit" class="btn btn--primary">' +
                    esc(s.parts.restockSave) +
                    '</button>' +
                    '</div>' +
                    '</div>' +
                    '</form>' +
                    '</details>' +
                    '<details style="width:100%;">' +
                    '<summary class="btn btn--ghost btn--sm" style="display:inline-flex;">' +
                    esc(s.parts.editPrice) +
                    '</summary>' +
                    '<form class="form-stack edit-part-form" data-id="' +
                    esc(p.id) +
                    '" style="margin-top:0.75rem;" novalidate>' +
                    '<div class="form-grid form-grid--2">' +
                    '<div class="field">' +
                    '<label class="field__label" for="price-' +
                    esc(p.id) +
                    '">' +
                    esc(s.parts.newPriceLabel) +
                    '</label>' +
                    '<input id="price-' +
                    esc(p.id) +
                    '" name="unitPrice" type="number" min="0" step="1" inputmode="numeric" class="field__input" value="' +
                    esc(p.unitPrice) +
                    '" required />' +
                    '</div>' +
                    '<div class="field">' +
                    '<label class="field__label" for="min-' +
                    esc(p.id) +
                    '">' +
                    esc(s.parts.newMinLabel) +
                    '</label>' +
                    '<input id="min-' +
                    esc(p.id) +
                    '" name="minQuantity" type="number" min="0" step="1" inputmode="numeric" class="field__input" value="' +
                    esc(p.minQuantity) +
                    '" required />' +
                    '</div>' +
                    '</div>' +
                    '<button type="submit" class="btn btn--secondary btn--sm">' +
                    esc(s.save) +
                    '</button>' +
                    '</form>' +
                    '</details>' +
                    '</div>' +
                    '</article>'
                  );
                })
                .join('') +
              '</div>'
            : root.ui.renderEmpty(s.parts.emptyTitle, s.parts.emptyText);

        var resetBtnHtml = root.api.USE_MOCK
          ? '<button id="reset-demo-btn" type="button" class="btn btn--secondary btn--sm">' +
            esc(s.validation.resetDemoData) +
            '</button>'
          : '';

        container.innerHTML =
          '<div class="page-head">' +
          '<div>' +
          '<h1 class="page-head__title">' +
          esc(s.parts.title) +
          '</h1>' +
          '<p class="page-head__sub">' +
          esc(s.parts.sub) +
          ' · ' +
          lowCount +
          ' low stock</p>' +
          '</div>' +
          resetBtnHtml +
          '</div>' +
          '<details class="card">' +
          '<summary class="btn btn--primary btn--block">' +
          root.ui.icons.plus +
          '<span>' +
          esc(s.parts.addTitle) +
          '</span>' +
          '</summary>' +
          '<div id="add-stock-alert" class="alert alert--error" role="alert" hidden style="margin:0.75rem 0;"></div>' +
          '<form id="new-part-form" class="form-stack" style="margin-top:0.9rem;" novalidate>' +
          '<div class="form-grid form-grid--3">' +
          '<div class="field">' +
          '<label class="field__label" for="pt-name">' +
          esc(s.parts.nameLabel) +
          ' *</label>' +
          '<input id="pt-name" name="name" type="text" class="field__input" placeholder="' +
          esc(s.parts.namePlaceholder) +
          '" required />' +
          '</div>' +
          '<div class="field">' +
          '<label class="field__label" for="pt-unit">' +
          esc(s.parts.unitLabel) +
          ' *</label>' +
          '<input id="pt-unit" name="unit" type="text" class="field__input" placeholder="' +
          esc(s.parts.unitPlaceholder) +
          '" required />' +
          '</div>' +
          '<div class="field">' +
          '<label class="field__label" for="pt-price">' +
          esc(s.parts.priceLabel) +
          ' *</label>' +
          '<input id="pt-price" name="unitPrice" type="number" min="0" step="1" inputmode="numeric" class="field__input" required />' +
          '</div>' +
          '</div>' +
          '<div class="form-grid form-grid--2">' +
          '<div class="field">' +
          '<label class="field__label" for="pt-qty">' +
          esc(s.parts.quantityLabel) +
          ' *</label>' +
          '<input id="pt-qty" name="quantity" type="number" min="0" step="1" inputmode="numeric" class="field__input" value="0" required />' +
          '</div>' +
          '<div class="field">' +
          '<label class="field__label" for="pt-min">' +
          esc(s.parts.minQuantityLabel) +
          ' *</label>' +
          '<input id="pt-min" name="minQuantity" type="number" min="0" step="1" inputmode="numeric" class="field__input" value="3" required />' +
          '</div>' +
          '</div>' +
          '<button id="new-part-submit" type="submit" class="btn btn--primary">' +
          root.ui.icons.plus +
          '<span>' +
          esc(s.parts.addButton) +
          '</span>' +
          '</button>' +
          '</form>' +
          '</details>' +
          '<div class="section-gap filter-tabs" role="tablist" aria-label="Filter parts by stock level">' +
          '<button id="parts-filter-all" type="button" role="tab" aria-selected="' +
          (!state.lowOnly ? 'true' : 'false') +
          '" class="filter-tab' +
          (!state.lowOnly ? ' filter-tab--active' : '') +
          '">All parts (' +
          state.parts.length +
          ')</button>' +
          '<button id="parts-filter-low" type="button" role="tab" aria-selected="' +
          (state.lowOnly ? 'true' : 'false') +
          '" class="filter-tab' +
          (state.lowOnly ? ' filter-tab--active' : '') +
          '">Low stock only (' +
          lowCount +
          ')</button>' +
          '</div>' +
          '<div class="section-gap">' +
          listHtml +
          '</div>';

        // Filter tabs
        document.getElementById('parts-filter-all').addEventListener('click', function () {
          state.lowOnly = false;
          draw();
        });
        document.getElementById('parts-filter-low').addEventListener('click', function () {
          state.lowOnly = true;
          draw();
        });

        // Reset demo data button
        var resetBtn = document.getElementById('reset-demo-btn');
        if (resetBtn) {
          resetBtn.addEventListener('click', async function () {
            var ok = await root.ui.confirmDialog({
              title: s.validation.resetConfirmTitle,
              body: s.validation.resetConfirmBody,
              confirmLabel: s.validation.resetDemoData,
              danger: true,
            });
            if (!ok) return;
            root.api.resetMockData();
            root.ui.toast(s.validation.resetDone, 'success');
            await draw();
          });
        }

        // Add new part form
        var newForm = document.getElementById('new-part-form');
        var newAlert = document.getElementById('add-stock-alert');
        var newSubmit = document.getElementById('new-part-submit');
        newForm.addEventListener('submit', async function (event) {
          event.preventDefault();
          newAlert.hidden = true;
          var payload = {
            name: newForm.elements.name.value,
            unit: newForm.elements.unit.value,
            unitPrice: newForm.elements.unitPrice.value === '' ? '' : Number(newForm.elements.unitPrice.value),
            quantity: newForm.elements.quantity.value === '' ? '' : Number(newForm.elements.quantity.value),
            minQuantity: newForm.elements.minQuantity.value === '' ? '' : Number(newForm.elements.minQuantity.value),
          };
          var check = root.utils.validatePartForm(payload);
          if (!check.valid) {
            root.ui.applyFormErrors(newForm, check.errors);
            return;
          }
          root.ui.clearFormErrors(newForm);

          await root.ui.withBusyButton(newSubmit, s.parts.adding, async function () {
            try {
              await root.api.createPart(payload);
              root.ui.toast(s.parts.createdToast, 'success');
              await draw();
            } catch (err) {
              newAlert.innerHTML = root.ui.icons.alert + '<span>' + esc(err.message || s.errors.generic) + '</span>';
              newAlert.hidden = false;
            }
          });
        });

        // Restock forms
        container.querySelectorAll('.restock-form').forEach(function (form) {
          form.addEventListener('submit', async function (event) {
            event.preventDefault();
            var partId = Number(form.getAttribute('data-id'));
            var qtyInput = form.elements.quantity;
            var qtyVal = qtyInput.value === '' ? '' : Number(qtyInput.value);
            var check = root.utils.validateRestock(qtyVal);
            var field = qtyInput.closest('.field');
            if (!check.valid) {
              root.ui.setFieldError(field, check.message);
              qtyInput.focus();
              return;
            }
            root.ui.setFieldError(field, '');
            var btn = form.querySelector('button[type="submit"]');
            await root.ui.withBusyButton(btn, 'Adding...', async function () {
              try {
                await root.api.restockPart(partId, Number(qtyVal));
                root.ui.toast(s.parts.restockedToast, 'success');
                await draw();
              } catch (err) {
                root.ui.toast(err.message || s.errors.generic, 'error');
              }
            });
          });
        });

        // Edit price & alert forms
        container.querySelectorAll('.edit-part-form').forEach(function (form) {
          form.addEventListener('submit', async function (event) {
            event.preventDefault();
            var partId = Number(form.getAttribute('data-id'));
            var priceVal = form.elements.unitPrice.value === '' ? '' : Number(form.elements.unitPrice.value);
            var minVal = form.elements.minQuantity.value === '' ? '' : Number(form.elements.minQuantity.value);
            var errs = {};
            if (!root.utils.isNonNegativeInt(priceVal)) errs.unitPrice = s.errors.invalidWholeNumber;
            if (!root.utils.isNonNegativeInt(minVal)) errs.minQuantity = s.errors.invalidWholeNumber;
            if (Object.keys(errs).length > 0) {
              root.ui.applyFormErrors(form, errs);
              return;
            }
            root.ui.clearFormErrors(form);
            var btn = form.querySelector('button[type="submit"]');
            await root.ui.withBusyButton(btn, 'Saving...', async function () {
              try {
                await root.api.updatePart(partId, {
                  unitPrice: Number(priceVal),
                  minQuantity: Number(minVal),
                });
                root.ui.toast(s.parts.updatedToast, 'success');
                await draw();
              } catch (err) {
                root.ui.toast(err.message || s.errors.generic, 'error');
              }
            });
          });
        });
      } catch (err) {
        if (err.status === 403) {
          container.innerHTML = root.ui.renderOwnerOnly(s.parts.ownerOnlyTitle, err.message || s.parts.ownerOnlyText);
          return;
        }
        container.innerHTML = root.ui.renderError(err.message, 'parts-retry');
        var retryBtn = document.getElementById('parts-retry');
        if (retryBtn) retryBtn.addEventListener('click', draw);
      }
    }

    await draw();
  };

  root.views.renderReport = async function (container) {
    var s = root.strings;
    if (!root.ui.isOwner()) {
      container.innerHTML = root.ui.renderOwnerOnly(s.report.ownerOnlyTitle, s.report.ownerOnlyText);
      return;
    }

    var selectedDate = root.utils.todayISO();
    container.innerHTML = root.ui.renderLoading();

    async function draw() {
      try {
        var report = await root.api.getDailyReport(selectedDate);
        var historyRows =
          report.history.length > 0
            ? '<div class="table-wrap"><table class="data-table">' +
              '<thead><tr>' +
              '<th>' +
              esc(s.report.colDate) +
              '</th>' +
              '<th class="num">' +
              esc(s.report.colJobs) +
              '</th>' +
              '<th class="num">' +
              esc(s.report.colTotal) +
              '</th>' +
              '<th class="num">' +
              esc(s.report.colParts) +
              '</th>' +
              '<th class="num">' +
              esc(s.report.colLabour) +
              '</th>' +
              '</tr></thead>' +
              '<tbody>' +
              report.history
                .map(function (row) {
                  return (
                    '<tr>' +
                    '<td>' +
                    esc(root.utils.formatShortDate(row.date)) +
                    '</td>' +
                    '<td class="num">' +
                    esc(row.jobCount) +
                    '</td>' +
                    '<td class="num"><strong>' +
                    esc(root.utils.formatXAF(row.total)) +
                    '</strong></td>' +
                    '<td class="num">' +
                    esc(root.utils.formatXAF(row.partsTotal)) +
                    '</td>' +
                    '<td class="num">' +
                    esc(root.utils.formatXAF(row.labourTotal)) +
                    '</td>' +
                    '</tr>'
                  );
                })
                .join('') +
              '</tbody></table></div>'
            : root.ui.renderEmpty(s.report.noDataTitle, s.report.noDataText);

        var lowHtml =
          report.lowStockParts.length > 0
            ? '<div class="line-list">' +
              report.lowStockParts
                .map(function (p) {
                  return (
                    '<div class="line-item line-item--unbilled">' +
                    '<div class="line-item__main">' +
                    '<div><div class="line-item__name">' +
                    esc(p.name) +
                    '</div><div class="line-item__sub">Alert at ' +
                    esc(p.minQuantity) +
                    ' ' +
                    esc(p.unit) +
                    '</div></div>' +
                    '<span class="badge badge--low"><span class="badge__dot" aria-hidden="true"></span>' +
                    esc(p.quantity) +
                    ' left</span>' +
                    '</div></div>'
                  );
                })
                .join('') +
              '</div>'
            : '<p class="muted small">' + esc(s.home.noLowStockText) + '</p>';

        container.innerHTML =
          '<div class="page-head">' +
          '<div>' +
          '<h1 class="page-head__title">' +
          esc(s.report.title) +
          '</h1>' +
          '<p class="page-head__sub">' +
          esc(s.report.sub) +
          '</p>' +
          '</div>' +
          '<div class="field" style="min-width:170px;">' +
          '<label class="field__label" for="report-date">' +
          esc(s.report.dateLabel) +
          '</label>' +
          '<input id="report-date" type="date" class="field__input" value="' +
          esc(selectedDate) +
          '" />' +
          '</div>' +
          '</div>' +
          '<div class="stats-grid">' +
          '<div class="stat-card stat-card--accent">' +
          '<span class="stat-card__label">' +
          esc(s.report.revenueToday) +
          '</span>' +
          '<span class="stat-card__value stat-card__value--money">' +
          esc(root.utils.formatXAF(report.total)) +
          '</span>' +
          '</div>' +
          '<div class="stat-card stat-card--primary">' +
          '<span class="stat-card__label">' +
          esc(s.report.partsTotal) +
          '</span>' +
          '<span class="stat-card__value stat-card__value--money">' +
          esc(root.utils.formatXAF(report.partsTotal)) +
          '</span>' +
          '</div>' +
          '<div class="stat-card stat-card--success">' +
          '<span class="stat-card__label">' +
          esc(s.report.labourTotal) +
          '</span>' +
          '<span class="stat-card__value stat-card__value--money">' +
          esc(root.utils.formatXAF(report.labourTotal)) +
          '</span>' +
          '</div>' +
          '<div class="stat-card stat-card--danger">' +
          '<span class="stat-card__label">' +
          esc(s.report.jobsCompleted) +
          '</span>' +
          '<span class="stat-card__value">' +
          esc(report.jobCount) +
          '</span>' +
          '</div>' +
          '</div>' +
          '<div class="dashboard-grid">' +
          '<section class="card">' +
          '<div class="card__header"><h2 class="card__title">' +
          esc(s.report.historyTitle) +
          '</h2></div>' +
          historyRows +
          '</section>' +
          '<section class="card">' +
          '<div class="card__header">' +
          '<h2 class="card__title">' +
          esc(s.report.lowStockTitle) +
          '</h2>' +
          '<a href="#parts" class="btn btn--ghost btn--sm">' +
          esc(s.home.viewAllParts) +
          '</a>' +
          '</div>' +
          lowHtml +
          '</section>' +
          '</div>';

        document.getElementById('report-date').addEventListener('change', function (e) {
          selectedDate = e.target.value || root.utils.todayISO();
          draw();
        });
      } catch (err) {
        if (err.status === 403) {
          container.innerHTML = root.ui.renderOwnerOnly(s.report.ownerOnlyTitle, err.message || s.report.ownerOnlyText);
          return;
        }
        container.innerHTML = root.ui.renderError(err.message, 'report-retry');
        var retryBtn = document.getElementById('report-retry');
        if (retryBtn) retryBtn.addEventListener('click', draw);
      }
    }

    await draw();
  };

  root.views.renderReceipt = async function (container, jobId) {
    var s = root.strings;
    container.innerHTML = root.ui.renderLoading();

    try {
      var job = await root.api.getJob(jobId);
      var partsTotal = root.utils.calculatePartsTotal(job.parts);
      var labourTotal = Math.max(0, Math.round(Number(job.labourCharge) || 0));
      var grandTotal = root.utils.calculateJobTotal(job);
      var unbilled = root.utils.getUnbilledParts(job.parts);

      var rowsHtml = job.parts
        .map(function (line) {
          var amt = Math.round(line.quantity * line.unitPrice);
          return (
            '<tr>' +
            '<td>' +
            esc(line.name) +
            (line.billed ? '' : ' <span class="xs">(unbilled)</span>') +
            '</td>' +
            '<td class="num">' +
            esc(line.quantity) +
            '</td>' +
            '<td class="num">' +
            esc(root.utils.formatXAF(line.unitPrice)) +
            '</td>' +
            '<td class="num">' +
            esc(root.utils.formatXAF(amt)) +
            '</td>' +
            '</tr>'
          );
        })
        .join('');

      var unbilledBanner =
        unbilled.length > 0
          ? '<div class="alert alert--warning" style="margin-bottom:1rem;">' +
            root.ui.icons.alert +
            '<span>' +
            esc(s.receipt.unbilledNote) +
            '</span></div>'
          : '';

      container.innerHTML =
        '<div class="page-head no-print">' +
        '<a href="#jobs/' +
        esc(job.id) +
        '" class="back-link">' +
        root.ui.icons.back +
        '<span>' +
        esc(s.receipt.backToJob) +
        '</span>' +
        '</a>' +
        '<button id="print-receipt-btn" type="button" class="btn btn--primary">' +
        root.ui.icons.printer +
        '<span>' +
        esc(s.receipt.print) +
        '</span>' +
        '</button>' +
        '</div>' +
        '<article class="receipt-sheet">' +
        '<header class="receipt-head">' +
        '<div style="display:flex;justify-content:center;">' +
        root.ui.logoSvg(44) +
        '</div>' +
        '<h1 class="receipt-head__name">' +
        esc(s.workshopName) +
        '</h1>' +
        '<p class="xs muted">' +
        esc(s.workshopAddress) +
        ' · Tel: ' +
        esc(s.workshopPhone) +
        '</p>' +
        '<p class="small" style="font-weight:700;margin-top:6px;">' +
        esc(s.receipt.title) +
        ' — ' +
        esc(job.ref) +
        '</p>' +
        '</header>' +
        unbilledBanner +
        '<div class="receipt-meta">' +
        '<div><strong>' +
        esc(s.receipt.customer) +
        ':</strong><br>' +
        esc(job.customerName) +
        '<br>' +
        esc(job.customerPhone) +
        '</div>' +
        '<div style="text-align:right;"><strong>' +
        esc(s.receipt.vehicle) +
        ':</strong><br>' +
        esc(job.vehicleReg) +
        (job.vehicleModel ? '<br>' + esc(job.vehicleModel) : '') +
        '</div>' +
        '<div><strong>' +
        esc(s.receipt.dateIssued) +
        ':</strong> ' +
        esc(root.utils.formatShortDate(job.updatedAt || job.createdAt)) +
        '</div>' +
        '<div style="text-align:right;"><strong>' +
        esc(s.receipt.status) +
        ':</strong> ' +
        esc(root.utils.statusLabel(job.status, s)) +
        '</div>' +
        '</div>' +
        '<table class="receipt-table">' +
        '<thead><tr>' +
        '<th>' +
        esc(s.receipt.colItem) +
        '</th>' +
        '<th class="num">' +
        esc(s.receipt.colQty) +
        '</th>' +
        '<th class="num">' +
        esc(s.receipt.colUnit) +
        '</th>' +
        '<th class="num">' +
        esc(s.receipt.colAmount) +
        '</th>' +
        '</tr></thead>' +
        '<tbody>' +
        rowsHtml +
        '<tr>' +
        '<td>' +
        esc(s.receipt.labourLine) +
        '</td>' +
        '<td class="num">1</td>' +
        '<td class="num">' +
        esc(root.utils.formatXAF(labourTotal)) +
        '</td>' +
        '<td class="num">' +
        esc(root.utils.formatXAF(labourTotal)) +
        '</td>' +
        '</tr>' +
        '</tbody>' +
        '</table>' +
        '<div class="bill-summary">' +
        '<div class="bill-row"><span>' +
        esc(s.detail.partsSubtotal) +
        '</span><strong>' +
        esc(root.utils.formatXAF(partsTotal)) +
        '</strong></div>' +
        '<div class="bill-row"><span>' +
        esc(s.detail.labourSubtotal) +
        '</span><strong>' +
        esc(root.utils.formatXAF(labourTotal)) +
        '</strong></div>' +
        '<div class="bill-row bill-row--total"><span>' +
        esc(s.receipt.totalLabel) +
        '</span><span>' +
        esc(root.utils.formatXAF(grandTotal)) +
        '</span></div>' +
        '</div>' +
        '<footer class="receipt-footer">' +
        '<p>' +
        esc(s.receipt.thanks) +
        '</p>' +
        '<p style="margin-top:4px;">Mechanic: ' +
        esc(job.mechanicName || s.jobs.unassigned) +
        '</p>' +
        '</footer>' +
        '</article>';

      document.getElementById('print-receipt-btn').addEventListener('click', function () {
        window.print();
      });
    } catch (err) {
      container.innerHTML = root.ui.renderError(err.message, 'receipt-retry');
      var retryBtn = document.getElementById('receipt-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          root.views.renderReceipt(container, jobId);
        });
      }
    }
  };
})();
