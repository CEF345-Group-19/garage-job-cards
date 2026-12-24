(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var esc = root.utils.escapeHtml;

  function navItemsForRole(role) {
    var s = root.strings.nav;
    var items = [
      { key: 'home', hash: '#home', label: s.home, icon: root.ui.icons.home },
      { key: 'jobs', hash: '#jobs', label: s.jobs, icon: root.ui.icons.jobs },
      { key: 'newJob', hash: '#jobs/new', label: s.newJob, icon: root.ui.icons.plus },
    ];
    if (role === 'owner') {
      items.push({ key: 'parts', hash: '#parts', label: s.parts, icon: root.ui.icons.parts });
      items.push({ key: 'report', hash: '#report', label: s.report, icon: root.ui.icons.report });
    }
    return items;
  }

  function renderNav(activeKey, user) {
    var sideNav = document.getElementById('side-nav');
    var bottomNav = document.getElementById('bottom-nav');
    var items = navItemsForRole(user.role);
    var html = items
      .map(function (item) {
        var active = item.key === activeKey;
        return (
          '<a href="' +
          item.hash +
          '" class="nav-item' +
          (active ? ' nav-item--active' : '') +
          '"' +
          (active ? ' aria-current="page"' : '') +
          '>' +
          item.icon +
          '<span>' +
          esc(item.label) +
          '</span></a>'
        );
      })
      .join('');
    sideNav.innerHTML = html;
    bottomNav.innerHTML = html;
  }

  function updateShellChrome(showChrome, activeKey) {
    var header = document.getElementById('app-header');
    var sideNav = document.getElementById('side-nav');
    var bottomNav = document.getElementById('bottom-nav');
    var layout = document.querySelector('.app-layout');
    var main = document.getElementById('main-content');
    var user = root.api.getUser();

    if (!showChrome || !user) {
      header.hidden = true;
      sideNav.hidden = true;
      bottomNav.hidden = true;
      layout.classList.remove('app-layout--authed');
      main.classList.add('main-content--auth');
      return;
    }

    header.hidden = false;
    sideNav.hidden = false;
    bottomNav.hidden = false;
    layout.classList.add('app-layout--authed');
    main.classList.remove('main-content--auth');

    document.getElementById('header-user-name').textContent = user.name;
    document.getElementById('header-user-role').textContent = root.strings.roles[user.role] || user.role;
    document.getElementById('mock-pill').hidden = !root.api.USE_MOCK;
    renderNav(activeKey, user);
  }

  function parseRoute(rawHash) {
    var hash = (rawHash || '').replace(/^#/, '').trim();
    if (!hash || hash === '/') return { name: 'home', nav: 'home' };
    if (hash === 'login') return { name: 'login', nav: '' };
    if (hash === 'home') return { name: 'home', nav: 'home' };
    if (hash === 'jobs') return { name: 'jobs', nav: 'jobs' };
    if (hash === 'jobs/new') return { name: 'newJob', nav: 'newJob' };
    if (hash === 'parts') return { name: 'parts', nav: 'parts' };
    if (hash === 'report') return { name: 'report', nav: 'report' };

    var receiptMatch = hash.match(/^jobs\/(\d+)\/receipt$/);
    if (receiptMatch) {
      return { name: 'receipt', nav: 'jobs', id: Number(receiptMatch[1]) };
    }
    var detailMatch = hash.match(/^jobs\/(\d+)$/);
    if (detailMatch) {
      return { name: 'jobDetail', nav: 'jobs', id: Number(detailMatch[1]) };
    }
    return { name: 'home', nav: 'home' };
  }

  function renderCurrentRoute() {
    var main = document.getElementById('main-content');
    var user = root.api.getUser();
    var route = parseRoute(window.location.hash);

    if (!user && route.name !== 'login') {
      updateShellChrome(false, '');
      if (window.location.hash !== '#login') {
        window.history.replaceState(null, '', '#login');
      }
      root.views.renderLogin(main);
      return;
    }

    if (user && route.name === 'login') {
      window.location.hash = '#home';
      return;
    }

    if (route.name === 'login') {
      updateShellChrome(false, '');
      root.views.renderLogin(main);
      return;
    }

    updateShellChrome(true, route.nav);
    window.scrollTo(0, 0);

    if (route.name === 'home') root.views.renderHome(main);
    else if (route.name === 'jobs') root.views.renderJobsList(main);
    else if (route.name === 'newJob') root.views.renderNewJob(main);
    else if (route.name === 'jobDetail') root.views.renderJobDetail(main, route.id);
    else if (route.name === 'receipt') root.views.renderReceipt(main, route.id);
    else if (route.name === 'parts') root.views.renderParts(main);
    else if (route.name === 'report') root.views.renderReport(main);
  }

  root.navigate = function (hash) {
    if (window.location.hash === hash) {
      renderCurrentRoute();
    } else {
      window.location.hash = hash;
    }
  };

  root.onUnauthorized = function () {
    root.ui.toast(root.strings.login.sessionExpired, 'error');
    root.navigate('#login');
  };

  function setupOfflineBanner() {
    var banner = document.getElementById('offline-banner');
    function sync() {
      if (navigator.onLine) {
        banner.hidden = true;
      } else {
        banner.textContent = root.strings.offlineBanner;
        banner.hidden = false;
      }
    }
    window.addEventListener('offline', sync);
    window.addEventListener('online', function () {
      sync();
      root.ui.toast(root.strings.onlineAgain, 'success');
    });
    sync();
  }

  function boot() {
    var logoutBtn = document.getElementById('btn-logout');
    logoutBtn.addEventListener('click', async function () {
      try {
        await root.api.logout();
      } catch {
        // Ignore network errors while signing out locally.
      }
      root.api.clearSession();
      root.navigate('#login');
    });

    setupOfflineBanner();
    window.addEventListener('hashchange', renderCurrentRoute);
    renderCurrentRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
