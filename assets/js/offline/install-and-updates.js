export function startPwa({ document, window, navigator, getComputedStyle, MutationObserver, isBusy }) {
  // Install and update UI is separate from timing and never starts/restarts a solve.
  const installButton = document.getElementById('installBTime');
  const installHint = document.getElementById('installHint');
  const offlineStatus = document.getElementById('offlineStatus');
  const updateNotice = document.getElementById('pwaUpdateNotice');
  const updateButton = document.getElementById('refreshBTime');
  let installPrompt = null;
  let registration = null;
  let requestedUpdate = false;
  let reloadAvailable = false;
  let reloading = false;
  let checkingForUpdate = false;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Match the browser/status-bar canvas to the selected palette.
  function syncChromeColor() {
    const background = getComputedStyle(document.body).getPropertyValue('--bg').trim();
    document.documentElement.style.setProperty('--page-background', background);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }
  new MutationObserver(syncChromeColor).observe(document.body, {
    attributes: true, attributeFilter: ['data-palette'],
  });
  syncChromeColor();

  if (isIOS && standalone()) document.documentElement.classList.add('ios-standalone');

  function showInstallOptions() {
    installButton.hidden = standalone() || (!installPrompt && !isIOS);
    installHint.hidden = standalone();
    installHint.textContent = isIOS ? 'On iPhone/iPad: Share > Add to Home Screen.'
      : installPrompt ? 'Install BTime for a standalone window and offline use.'
        : 'To install, use your browser’s install option when available.';
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    showInstallOptions();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    showInstallOptions();
  });
  installButton.addEventListener('click', async () => {
    if (isBusy()) return;
    if (!installPrompt) {
      installHint.hidden = false;
      return;
    }
    const prompt = installPrompt;
    installPrompt = null;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { installHint.textContent = 'Use your browser menu to install BTime.'; }
    showInstallOptions();
  });

  function showWaitingUpdate() {
    updateNotice.hidden = !registration?.waiting && !reloadAvailable;
    updateButton.disabled = isBusy() || requestedUpdate;
    updateButton.textContent = reloadAvailable ? 'Refresh to finish updating' : 'Update available, tap to refresh';
  }
  updateButton.addEventListener('click', () => {
    if (isBusy() || requestedUpdate) return;
    if (reloadAvailable) {
      window.location.reload();
      return;
    }
    if (!registration?.waiting) return;
    requestedUpdate = true;
    updateButton.disabled = true;
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  });

  async function checkForUpdate() {
    showWaitingUpdate();
    if (!registration?.active || registration.installing || registration.waiting ||
        checkingForUpdate || navigator.onLine === false) return;
    checkingForUpdate = true;
    try {
      await registration.update();
    } catch {
      // A temporarily unavailable network leaves the installed release usable.
    } finally {
      checkingForUpdate = false;
      showWaitingUpdate();
    }
  }

  if ('serviceWorker' in navigator && window.isSecureContext) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (requestedUpdate && !reloading) {
        reloading = true;
        window.location.reload();
      } else if (hadController) {
        reloadAvailable = true;
        showWaitingUpdate();
      }
      hadController = Boolean(navigator.serviceWorker.controller);
    });
    async function registerServiceWorker() {
      try {
        registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
        function watchInstallation() {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed') showWaitingUpdate();
            if (worker.state === 'redundant' && !registration.active) {
              offlineStatus.textContent = 'Offline setup failed. Reopen BTime online to retry.';
            }
          });
        }
        registration.addEventListener('updatefound', watchInstallation);
        watchInstallation();
        showWaitingUpdate();
        await navigator.serviceWorker.ready;
        offlineStatus.textContent = 'Offline ready. Scrambles and drawings are saved on this device.';
      } catch {
        offlineStatus.textContent = 'Offline setup unavailable. Reload when online to retry.';
      }
    }
    if (document.readyState === 'complete') registerServiceWorker();
    else window.addEventListener('load', registerServiceWorker, { once: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    });
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) checkForUpdate();
    });
    window.addEventListener('online', checkForUpdate);
  } else {
    offlineStatus.textContent = 'Offline installation requires HTTPS or localhost and service worker support.';
  }
  showInstallOptions();
  return { refreshUpdateAvailability: showWaitingUpdate };
}
