(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var esc = root.utils.escapeHtml;

  root.views = root.views || {};

  /**
   * Renders the Parts Used list, Add Part form, Labour charge editor,
   * and live Bill Summary inside the Job Card detail screen.
   */
  root.views.renderJobPartsAndBill = async function (slot, job, reloadJob) {
    var s = root.strings;
    var isClosed = job.status === 'collected';
    slot.innerHTML = root.ui.renderLoading('Loading parts...');

    try {
      var partsCatalog = await root.api.listParts(false);
      var partsTotal = root.utils.calculatePartsTotal(job.parts);
      var labourTotal = Math.max(0, Math.round(Number(job.labourCharge) || 0));
      var grandTotal = root.utils.calculateJobTotal(job);
      var unbilledParts = root.utils.getUnbilledParts(job.parts);

      var partsRowsHtml =
        job.parts.length > 0
          ? '<div class="line-list">' +
            job.parts
              .map(function (line) {
                var lineAmount = Math.round(line.quantity * line.unitPrice);
                var statusCls = line.billed ? 'badge--billed' : 'badge--unbilled';
                var statusText = line.billed ? s.detail.billedLabel : s.detail.unbilledLabel;
                var toggleLabel = line.billed ? s.detail.markUnbilled : s.detail.markBilled;
                var actionsHtml = isClosed
                  ? ''
                  : '<div class="line-item__actions">' +
                    '<button type="button" class="btn btn--secondary btn--sm" data-toggle-line="' +
                    esc(line.id) +
                    '" data-next-billed="' +
                    (line.billed ? 'false' : 'true') +
                    '">' +
                    esc(toggleLabel) +
                    '</button>' +
                    '<button type="button" class="btn btn--ghost btn--sm" style="color: var(--color-danger);" data-remove-line="' +
                    esc(line.id) +
                    '">' +
                    esc(s.detail.removePart) +
                    '</button>' +
                    '</div>';

                return (
                  '<div class="line-item' +
                  (line.billed ? '' : ' line-item--unbilled') +
                  '">' +
                  '<div class="line-item__main">' +
                  '<div>' +
                  '<div class="line-item__name">' +
                  esc(line.name) +
                  ' <span class="badge ' +
                  statusCls +
                  '" style="margin-left:4px;">' +
                  esc(statusText) +
                  '</span>' +
                  '</div>' +
                  '<div class="line-item__sub">' +
                  esc(line.quantity) +
                  ' ' +
                  esc(line.unit || '') +
                  ' × ' +
                  esc(root.utils.formatXAF(line.unitPrice)) +
                  '</div>' +
                  '</div>' +
                  '<span class="line-item__price">' +
                  esc(root.utils.formatXAF(lineAmount)) +
                  '</span>' +
                  '</div>' +
                  actionsHtml +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
          : '<p class="muted small">' + esc(s.detail.noPartsText) + '</p>';

      var addPartFormHtml = '';
      if (!isClosed) {
        var optionsHtml = partsCatalog
          .map(function (p) {
            return (
              '<option value="' +
              esc(p.id) +
              '" data-stock="' +
              esc(p.quantity) +
              '" data-price="' +
              esc(p.unitPrice) +
              '">' +
              esc(p.name) +
              ' — ' +
              esc(root.utils.formatXAF(p.unitPrice)) +
              ' (' +
              esc(p.quantity) +
              ' ' +
              esc(s.detail.stockLeft) +
              ')' +
              '</option>'
            );
          })
          .join('');

        addPartFormHtml =
          '<form id="add-part-form" class="form-stack" style="margin-top:1rem;padding-top:1rem;border-top:1px solid var(--color-border);" novalidate>' +
          '<h3 style="font-size:var(--text-base);font-weight:700;color:var(--color-primary);">' +
          esc(s.detail.addPartTitle) +
          '</h3>' +
          '<div id="add-part-alert" class="alert alert--error" role="alert" hidden></div>' +
          '<div class="field">' +
          '<label class="field__label" for="ap-part">' +
          esc(s.detail.partSelectLabel) +
          '</label>' +
          '<select id="ap-part" name="partId" class="field__select" required>' +
          '<option value="">' +
          esc(s.detail.partSelectPlaceholder) +
          '</option>' +
          optionsHtml +
          '</select>' +
          '</div>' +
          '<div class="field">' +
          '<label class="field__label" for="ap-qty">' +
          esc(s.detail.quantityLabel) +
          '</label>' +
          '<input id="ap-qty" name="quantity" type="number" min="1" step="1" inputmode="numeric" class="field__input" value="1" required />' +
          '</div>' +
          '<label class="checkbox-row">' +
          '<input id="ap-billed" name="billed" type="checkbox" checked />' +
          '<span>' +
          esc(s.detail.billedCheckbox) +
          '</span>' +
          '</label>' +
          '<button id="ap-submit" type="submit" class="btn btn--primary btn--block">' +
          root.ui.icons.plus +
          '<span>' +
          esc(s.detail.addPartButton) +
          '</span>' +
          '</button>' +
          '</form>';
      }

      var labourFormHtml = isClosed
        ? ''
        : '<form id="labour-form" class="form-stack" style="margin-bottom:0.75rem;" novalidate>' +
          '<div class="field">' +
          '<label class="field__label" for="jc-labour-edit">' +
          esc(s.detail.labourLabel) +
          '</label>' +
          '<div style="display:flex;gap:8px;">' +
          '<input id="jc-labour-edit" name="labourCharge" type="number" min="0" step="1" inputmode="numeric" class="field__input" value="' +
          esc(labourTotal) +
          '" />' +
          '<button id="labour-save-btn" type="submit" class="btn btn--secondary">' +
          esc(s.detail.updateLabour) +
          '</button>' +
          '</div>' +
          '</div>' +
          '</form>';

      var unbilledNoticeHtml =
        unbilledParts.length > 0
          ? '<div class="alert alert--warning" role="alert" style="margin-bottom:0.75rem;">' +
            root.ui.icons.alert +
            '<span>' +
            esc(unbilledParts.length) +
            ' unbilled part(s). Mark all parts billed before completing or collecting this job.</span></div>'
          : '';

      slot.innerHTML =
        '<section class="card">' +
        '<div class="card__header">' +
        '<h2 class="card__title">' +
        esc(s.detail.partsSection) +
        '</h2>' +
        '<span class="xs muted">' +
        job.parts.length +
        ' item(s)</span>' +
        '</div>' +
        unbilledNoticeHtml +
        partsRowsHtml +
        addPartFormHtml +
        '</section>' +
        '<section class="card">' +
        '<div class="card__header"><h2 class="card__title">' +
        esc(s.detail.billSection) +
        '</h2></div>' +
        labourFormHtml +
        '<div class="bill-summary">' +
        '<div class="bill-row"><span class="muted">' +
        esc(s.detail.partsSubtotal) +
        '</span><strong id="bill-parts-val">' +
        esc(root.utils.formatXAF(partsTotal)) +
        '</strong></div>' +
        '<div class="bill-row"><span class="muted">' +
        esc(s.detail.labourSubtotal) +
        '</span><strong id="bill-labour-val">' +
        esc(root.utils.formatXAF(labourTotal)) +
        '</strong></div>' +
        '<div class="bill-row bill-row--total"><span>' +
        esc(s.detail.grandTotal) +
        '</span><span id="bill-grand-val">' +
        esc(root.utils.formatXAF(grandTotal)) +
        '</span></div>' +
        '</div>' +
        '<a href="#jobs/' +
        esc(job.id) +
        '/receipt" class="btn btn--secondary btn--block" style="margin-top:0.75rem;">' +
        root.ui.icons.printer +
        '<span>' +
        esc(s.detail.viewReceipt) +
        '</span>' +
        '</a>' +
        '</section>';

      // Toggle billed / unbilled
      slot.querySelectorAll('[data-toggle-line]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var lineId = Number(btn.getAttribute('data-toggle-line'));
          var nextBilled = btn.getAttribute('data-next-billed') === 'true';
          await root.ui.withBusyButton(btn, 'Saving...', async function () {
            try {
              await root.api.setJobPartBilled(job.id, lineId, nextBilled);
              root.ui.toast(s.detail.billingUpdatedToast, 'success');
              await reloadJob();
            } catch (err) {
              root.ui.toast(err.message || s.errors.generic, 'error');
            }
          });
        });
      });

      // Remove part
      slot.querySelectorAll('[data-remove-line]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var lineId = Number(btn.getAttribute('data-remove-line'));
          var confirmed = await root.ui.confirmDialog({
            title: s.detail.removePartConfirmTitle,
            body: s.detail.removePartConfirmBody,
            confirmLabel: s.detail.removePart,
            danger: true,
          });
          if (!confirmed) return;

          await root.ui.withBusyButton(btn, 'Removing...', async function () {
            try {
              await root.api.removeJobPart(job.id, lineId);
              root.ui.toast(s.detail.partRemovedToast, 'success');
              await reloadJob();
            } catch (err) {
              root.ui.toast(err.message || s.errors.generic, 'error');
            }
          });
        });
      });

      // Add part form
      var addForm = document.getElementById('add-part-form');
      if (addForm) {
        var addAlert = document.getElementById('add-part-alert');
        var addSubmit = document.getElementById('ap-submit');

        addForm.addEventListener('submit', async function (event) {
          event.preventDefault();
          addAlert.hidden = true;
          var selectedOpt = addForm.elements.partId.options[addForm.elements.partId.selectedIndex];
          var stockQty =
            selectedOpt && selectedOpt.getAttribute('data-stock') !== null
              ? Number(selectedOpt.getAttribute('data-stock'))
              : undefined;
          var payload = {
            partId: addForm.elements.partId.value ? Number(addForm.elements.partId.value) : '',
            quantity: addForm.elements.quantity.value === '' ? '' : Number(addForm.elements.quantity.value),
            billed: addForm.elements.billed.checked,
          };

          var check = root.utils.validateAddPart(payload, stockQty);
          if (!check.valid) {
            root.ui.applyFormErrors(addForm, check.errors);
            return;
          }
          root.ui.clearFormErrors(addForm);

          await root.ui.withBusyButton(addSubmit, s.detail.addingPart, async function () {
            try {
              await root.api.addJobPart(job.id, payload);
              root.ui.toast(s.detail.partAddedToast, 'success');
              await reloadJob();
            } catch (err) {
              addAlert.innerHTML = root.ui.icons.alert + '<span>' + esc(err.message || s.errors.generic) + '</span>';
              addAlert.hidden = false;
            }
          });
        });
      }

      // Live labour preview + save
      var labourForm = document.getElementById('labour-form');
      if (labourForm) {
        var labourInput = document.getElementById('jc-labour-edit');
        var labourSaveBtn = document.getElementById('labour-save-btn');
        var labourValEl = document.getElementById('bill-labour-val');
        var grandValEl = document.getElementById('bill-grand-val');

        labourInput.addEventListener('input', function () {
          var liveVal = Math.max(0, Math.round(Number(labourInput.value) || 0));
          labourValEl.textContent = root.utils.formatXAF(liveVal);
          grandValEl.textContent = root.utils.formatXAF(partsTotal + liveVal);
        });

        labourForm.addEventListener('submit', async function (event) {
          event.preventDefault();
          var val = labourInput.value === '' ? '' : Number(labourInput.value);
          var check = root.utils.validateLabour(val);
          var fieldEl = labourInput.closest('.field');
          if (!check.valid) {
            root.ui.setFieldError(fieldEl, check.message);
            labourInput.focus();
            return;
          }
          root.ui.setFieldError(fieldEl, '');

          await root.ui.withBusyButton(labourSaveBtn, 'Saving...', async function () {
            try {
              await root.api.updateJobLabour(job.id, Number(val));
              root.ui.toast(s.detail.labourUpdatedToast, 'success');
              await reloadJob();
            } catch (err) {
              root.ui.toast(err.message || s.errors.generic, 'error');
            }
          });
        });
      }
    } catch (err) {
      slot.innerHTML = root.ui.renderError(err.message, 'parts-slot-retry');
      var retryBtn = document.getElementById('parts-slot-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          root.views.renderJobPartsAndBill(slot, job, reloadJob);
        });
      }
    }
  };
})();
