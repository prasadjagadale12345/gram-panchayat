/* App behaviour: service worker, "Install app" button, bottom tab bar highlight, offline notice. */
(function () {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'))
    navigator.serviceWorker.register('/sw.js').catch(() => {});

  const bar = document.getElementById('installBar'), btn = document.getElementById('installBtn'), txt = document.getElementById('installTxt');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let deferred = null;
  const hide = () => { bar.hidden = true; try { localStorage.gp_install_dismissed = '1'; } catch (e) {} };
  const dismissed = () => { try { return localStorage.gp_install_dismissed === '1'; } catch (e) { return false; } };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (!standalone && !dismissed()) bar.hidden = false; });
  btn.onclick = async () => { if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; } hide(); };
  document.getElementById('installX').onclick = hide;
  window.addEventListener('appinstalled', () => { bar.hidden = true; });
  // iPhone/iPad Safari has no install prompt -> show how to add manually
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone && !dismissed()) { txt.textContent = 'iPhone: Share (⬆) दाबा → "Add to Home Screen"'; btn.hidden = true; bar.hidden = false; }

  const tabs = [...document.querySelectorAll('.tabbar a')];
  const mark = () => { const h = location.hash || '#/home'; tabs.forEach(a => a.classList.toggle('on', a.getAttribute('href') === h || (a.dataset.also || '').split(' ').includes(h))); };
  window.addEventListener('hashchange', mark); mark();
  document.getElementById('tabMore').onclick = e => { e.preventDefault(); document.getElementById('menuBtn').click(); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const net = () => { document.body.classList.toggle('offline', !navigator.onLine); };
  window.addEventListener('online', net); window.addEventListener('offline', net); net();
})();
