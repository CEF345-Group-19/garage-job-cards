(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  root.views = root.views || {};

  root.views.renderParts = function (container) {
    container.innerHTML = root.ui.renderEmpty(
      'Parts & stock',
      'Coming in Stage 4 (frontend-stock-report-ofe).'
    );
  };

  root.views.renderReport = function (container) {
    container.innerHTML = root.ui.renderEmpty(
      'Daily report',
      'Coming in Stage 4 (frontend-stock-report-ofe).'
    );
  };

  root.views.renderReceipt = function (container) {
    container.innerHTML = root.ui.renderEmpty(
      'Receipt view',
      'Coming in Stage 4 (frontend-stock-report-ofe).'
    );
  };
})();
