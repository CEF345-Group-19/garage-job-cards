(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  root.views = root.views || {};

  root.views.renderJobsList = function (container) {
    container.innerHTML = root.ui.renderEmpty(
      'Job cards list',
      'Coming in Stage 2 (frontend-jobcards-ofe).'
    );
  };

  root.views.renderNewJob = function (container) {
    container.innerHTML = root.ui.renderEmpty(
      'New job card',
      'Coming in Stage 2 (frontend-jobcards-ofe).'
    );
  };

  root.views.renderJobDetail = function (container) {
    container.innerHTML = root.ui.renderEmpty(
      'Job card detail',
      'Coming in Stage 2 (frontend-jobcards-ofe).'
    );
  };
})();
