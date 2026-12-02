import { ApiError, fetchState, postSleep, postWake } from './api.js';
import { getApiBase, isDemoMode } from './config.js';
import {
  canPromptInstall,
  disablePush,
  enablePush,
  getCurrentEndpoint,
  getPushState,
  initInstallPrompt,
  registerServiceWorker,
  sendTestPush,
  syncSubscriptionNameIfSubscribed,
  triggerInstallPrompt,
} from './push.js';
import {
  announceToScreenReader,
  closeDialogSmoothly,
  enhanceModalDialog,
  initFeatureFlags,
  renderErrorBanner,
  renderInstallUi,
  renderMainState,
  renderPushUi,
  showToast,
} from './ui.js';

const STORAGE_KEYS = {
  NAME: 'haia_user_name',
  CODE: 'haia_family_code',
  IS_MAMA: 'haia_is_mama',
  LAST_STATE: 'haia_last_state',
  DISMISSED_IOS: 'haia_dismissed_ios',
  DISMISSED_NUDGE: 'haia_dismissed_nudge',
};

const POLL_INTERVAL_MS = 30_000;

const appState = {
  userName: '',
  familyCode: '',
  isMama: false,
  state: null,
  lastSyncedAt: null,
  busy: false,
  pushState: { status: 'unsupported', subscription: null, endpoint: null },
  pollTimerId: null,
  tickTimerId: null,
};

/* ==========================================================================
   Storage helpers
   ========================================================================== */

function readStorage(key, fallback = '') {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore private-mode / quota errors
  }
}

function loadCachedState() {
  const raw = readStorage(STORAGE_KEYS.LAST_STATE, '');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.asleep === 'boolean') {
      return parsed;
    }
  } catch {
    // Ignore corrupted cache
  }
  return null;
}

function saveCachedState(state) {
  if (!state) return;
  writeStorage(STORAGE_KEYS.LAST_STATE, JSON.stringify(state));
}

function isConfigured() {
  return Boolean(appState.userName && appState.familyCode);
}

/* ==========================================================================
   Rendering & Polling
   ========================================================================== */

function renderViewVisibility() {
  const setupView = document.getElementById('setup-view');
  const mainView = document.getElementById('main-view');
  const configured = isConfigured();

  setupView.hidden = configured;
  mainView.hidden = !configured;

  if (configured) {
    renderMainState({
      state: appState.state || { asleep: false, since: null, by: null },
      userName: appState.userName,
      isMama: appState.isMama,
      lastSyncedAt: appState.lastSyncedAt,
      busy: appState.busy,
    });
  }
}

async function refreshPushStatus() {
  appState.pushState = await getPushState();
  renderPushUi(appState.pushState, {
    isConfigured: isConfigured(),
    dismissedIos: readStorage(STORAGE_KEYS.DISMISSED_IOS) === '1',
    dismissedNudge: readStorage(STORAGE_KEYS.DISMISSED_NUDGE) === '1',
    demoMode: isDemoMode(),
  });
}

async function refreshState({ silent = false } = {}) {
  if (!isConfigured()) return;

  try {
    const fresh = await fetchState(appState.familyCode);
    if (fresh && typeof fresh.asleep === 'boolean') {
      appState.state = fresh;
      appState.lastSyncedAt = new Date().toISOString();
      saveCachedState(fresh);
      renderErrorBanner(null);
      renderViewVisibility();
    }
  } catch (err) {
    if (err instanceof ApiError && err.code === 'bad_code') {
      renderErrorBanner(
        'Der Familien-Code stimmt nicht mehr – bitte in den Einstellungen aktualisieren.'
      );
      return;
    }
    if (!silent || !appState.state) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gerade keine Verbindung zum Server. Letzter bekannter Stand wird angezeigt.';
      renderErrorBanner(msg);
    } else {
      renderErrorBanner(
        'Offline oder keine Verbindung – letzter bekannter Stand wird angezeigt.'
      );
    }
  }
}

function startPolling() {
  stopPolling();
  if (!isConfigured() || document.visibilityState !== 'visible') return;

  appState.pollTimerId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      refreshState({ silent: true });
    }
  }, POLL_INTERVAL_MS);

  // Update relative time ("vor 5 Min.") smoothly every 30s while sleeping
  appState.tickTimerId = window.setInterval(() => {
    if (appState.state && appState.state.asleep) {
      renderViewVisibility();
    }
  }, 30_000);
}

function stopPolling() {
  if (appState.pollTimerId !== null) {
    clearInterval(appState.pollTimerId);
    appState.pollTimerId = null;
  }
  if (appState.tickTimerId !== null) {
    clearInterval(appState.tickTimerId);
    appState.tickTimerId = null;
  }
}

/* ==========================================================================
   Sleep & Wake Actions
   ========================================================================== */

function formatSentFeedback(action, sent) {
  const count = Number(sent) || 0;
  if (count === 1) return '1 Person benachrichtigt 🔔';
  if (count > 1) return `${count} Leute benachrichtigt 🔔`;
  if (action === 'sleep') return 'Gute Nacht! 🌙';
  return 'Guten Morgen! ☀️';
}

async function performSleep() {
  if (appState.busy) return;
  appState.busy = true;
  renderViewVisibility();

  try {
    const endpoint = await getCurrentEndpoint();
    const res = await postSleep(appState.familyCode, {
      by: appState.userName,
      endpoint: endpoint || undefined,
    });
    if (res && res.state) {
      appState.state = res.state;
      appState.lastSyncedAt = new Date().toISOString();
      saveCachedState(res.state);
    }
    renderErrorBanner(null);
    showToast(formatSentFeedback('sleep', res ? res.sent : 0), {
      tone: 'success',
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Konnte Schlafenszeit nicht senden.';
    renderErrorBanner(msg);
    showToast(msg, { tone: 'error' });
  } finally {
    appState.busy = false;
    renderViewVisibility();
  }
}

async function performWake() {
  if (appState.busy) return;
  appState.busy = true;
  renderViewVisibility();

  try {
    const endpoint = await getCurrentEndpoint();
    const res = await postWake(appState.familyCode, {
      by: appState.userName,
      endpoint: endpoint || undefined,
    });
    if (res && res.state) {
      appState.state = res.state;
      appState.lastSyncedAt = new Date().toISOString();
      saveCachedState(res.state);
    }
    renderErrorBanner(null);
    showToast(formatSentFeedback('wake', res ? res.sent : 0), {
      tone: 'success',
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Konnte Wach-Status nicht senden.';
    renderErrorBanner(msg);
    showToast(msg, { tone: 'error' });
  } finally {
    appState.busy = false;
    renderViewVisibility();
  }
}

/* ==========================================================================
   Event Wiring
   ========================================================================== */

function setupPasswordToggles() {
  document.querySelectorAll('.toggle-vis-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(isPassword));
      btn.setAttribute(
        'aria-label',
        isPassword ? 'Code verbergen' : 'Code anzeigen'
      );
      btn.textContent = isPassword ? '🙈' : '👁️';
    });
  });
}

function setupFirstRunForm() {
  const form = document.getElementById('setup-form');
  const nameInput = document.getElementById('setup-name');
  const codeInput = document.getElementById('setup-code');
  const errorEl = document.getElementById('setup-error');
  const submitBtn = document.getElementById('btn-setup-submit');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.hidden = true;
    errorEl.textContent = '';

    const name = nameInput.value.trim();
    const code = codeInput.value.trim();

    if (name.length < 1 || name.length > 30) {
      errorEl.textContent = 'Bitte gib deinen Namen ein (1–30 Zeichen).';
      errorEl.hidden = false;
      nameInput.focus();
      return;
    }

    if (!code) {
      errorEl.textContent = 'Bitte gib den Familien-Code ein.';
      errorEl.hidden = false;
      codeInput.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      const initialState = await fetchState(code);

      appState.userName = name;
      appState.familyCode = code;
      appState.state =
        initialState && typeof initialState.asleep === 'boolean'
          ? initialState
          : { asleep: false, since: null, by: null };
      appState.lastSyncedAt = new Date().toISOString();

      writeStorage(STORAGE_KEYS.NAME, name);
      writeStorage(STORAGE_KEYS.CODE, code);
      saveCachedState(appState.state);

      renderErrorBanner(null);
      renderViewVisibility();
      await refreshPushStatus();
      startPolling();
      showToast(`Hallo ${name}! Alles bereit ✨`, { tone: 'success' });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Anmeldung hat gerade nicht geklappt.';
      errorEl.textContent = msg;
      errorEl.hidden = false;
      if (err instanceof ApiError && err.code === 'bad_code') {
        codeInput.focus();
        codeInput.select();
      }
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function setupMainInteractions() {
  const mainBtn = document.getElementById('btn-main-action');
  const confirmDialog = document.getElementById('confirm-sleep-dialog');
  enhanceModalDialog(confirmDialog);

  confirmDialog.addEventListener('close', () => {
    const choice = confirmDialog.returnValue;
    confirmDialog.returnValue = '';
    if (choice === 'confirm') {
      performSleep();
    }
  });

  mainBtn.addEventListener('click', () => {
    if (appState.busy) return;
    const isAsleep = Boolean(appState.state && appState.state.asleep);
    if (isAsleep) {
      performWake();
    } else {
      const desc = document.getElementById('confirm-sleep-desc');
      desc.textContent = appState.isMama
        ? 'Alle anderen in der Familie bekommen jetzt eine Push-Benachrichtigung, damit du in Ruhe schlafen kannst.'
        : 'Alle anderen in der Familie bekommen jetzt eine Push-Benachrichtigung, damit es schön leise wird.';
      confirmDialog.showModal();
    }
  });

  document.getElementById('btn-retry').addEventListener('click', () => {
    refreshState({ silent: false });
  });

  document.getElementById('btn-dismiss-ios').addEventListener('click', () => {
    writeStorage(STORAGE_KEYS.DISMISSED_IOS, '1');
    document.getElementById('ios-install-card').hidden = true;
  });

  document.getElementById('btn-nudge-dismiss').addEventListener('click', () => {
    writeStorage(STORAGE_KEYS.DISMISSED_NUDGE, '1');
    document.getElementById('push-nudge').hidden = true;
  });

  document
    .getElementById('btn-nudge-enable')
    .addEventListener('click', () => handleEnablePush({ fromBanner: true }));
}

async function handleEnablePush({ fromBanner = false } = {}) {
  if (!isConfigured()) {
    showToast('Bitte melde dich zuerst mit Name und Code an.');
    return;
  }

  const btnEnable = document.getElementById('btn-push-enable');
  const btnNudge = document.getElementById('btn-nudge-enable');
  const desc = document.getElementById('push-status-desc');
  btnEnable.disabled = true;
  btnNudge.disabled = true;

  try {
    const res = await enablePush({
      familyCode: appState.familyCode,
      name: appState.userName,
    });
    await refreshPushStatus();

    if (res.status === 'enabled') {
      if (fromBanner) {
        showToast('Benachrichtigungen eingeschaltet! 🔔', { tone: 'success' });
      } else {
        desc.textContent =
          'Benachrichtigungen sind jetzt eingeschaltet! Probier gern die Test-Benachrichtigung aus.';
        announceToScreenReader('Benachrichtigungen eingeschaltet.');
      }
    } else if (res.status === 'denied') {
      if (fromBanner) {
        showToast('Benachrichtigungen wurden blockiert.', { tone: 'error' });
      } else {
        announceToScreenReader('Benachrichtigungen wurden blockiert.');
      }
    }
  } catch (err) {
    const msg =
      err instanceof Error && err.message
        ? err.message
        : 'Push konnte gerade nicht aktiviert werden.';
    if (fromBanner) {
      showToast(msg, { tone: 'error' });
    } else {
      desc.textContent = msg;
      announceToScreenReader(msg);
    }
  } finally {
    btnEnable.disabled = false;
    btnNudge.disabled = false;
  }
}

function setupSettingsSheet() {
  const settingsDialog = document.getElementById('settings-dialog');
  enhanceModalDialog(settingsDialog);

  const openSettings = async ({ focusPush = false } = {}) => {
    document.getElementById('settings-name').value = appState.userName;
    document.getElementById('settings-code').value = appState.familyCode;
    document.getElementById('toggle-is-mama').checked = appState.isMama;
    const errEl = document.getElementById('settings-profile-error');
    errEl.hidden = true;
    errEl.textContent = '';

    const footnote = document.getElementById('settings-meta-info');
    footnote.textContent = isDemoMode()
      ? 'Demo-Modus aktiv (?demo=1) – lokale Simulation ohne Backend.'
      : `Verbunden mit ${getApiBase()}`;

    await refreshPushStatus();
    renderInstallUi({ available: canPromptInstall() });

    if (!settingsDialog.open) {
      settingsDialog.showModal();
    }

    if (focusPush) {
      document
        .getElementById('settings-push-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  document
    .getElementById('btn-settings')
    .addEventListener('click', () => openSettings({ focusPush: false }));

  document
    .getElementById('btn-push-quick')
    .addEventListener('click', () => openSettings({ focusPush: true }));

  document
    .getElementById('btn-close-settings')
    .addEventListener('click', () => closeDialogSmoothly(settingsDialog, ''));

  // Profile & Family Code form inside Settings
  const profileForm = document.getElementById('settings-profile-form');
  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const nameInput = document.getElementById('settings-name');
    const codeInput = document.getElementById('settings-code');
    const errEl = document.getElementById('settings-profile-error');
    const saveBtn = document.getElementById('btn-save-profile');

    errEl.hidden = true;
    errEl.textContent = '';

    const nextName = nameInput.value.trim();
    const nextCode = codeInput.value.trim();

    if (nextName.length < 1 || nextName.length > 30) {
      errEl.textContent = 'Dein Name muss zwischen 1 und 30 Zeichen lang sein.';
      errEl.hidden = false;
      nameInput.focus();
      return;
    }

    if (!nextCode) {
      errEl.textContent = 'Bitte gib den Familien-Code ein.';
      errEl.hidden = false;
      codeInput.focus();
      return;
    }

    saveBtn.disabled = true;
    try {
      const freshState = await fetchState(nextCode);

      const nameChanged = nextName !== appState.userName;
      appState.userName = nextName;
      appState.familyCode = nextCode;
      if (freshState && typeof freshState.asleep === 'boolean') {
        appState.state = freshState;
        appState.lastSyncedAt = new Date().toISOString();
        saveCachedState(freshState);
      }

      writeStorage(STORAGE_KEYS.NAME, nextName);
      writeStorage(STORAGE_KEYS.CODE, nextCode);

      if (nameChanged) {
        syncSubscriptionNameIfSubscribed({
          familyCode: nextCode,
          name: nextName,
        });
      }

      renderErrorBanner(null);
      renderViewVisibility();
      startPolling();
      await closeDialogSmoothly(settingsDialog, 'saved');
      showToast('Einstellungen gespeichert! ✨', { tone: 'success' });
    } catch (err) {
      errEl.textContent =
        err instanceof Error && err.message
          ? err.message
          : 'Konnte Code gerade nicht prüfen.';
      errEl.hidden = false;
    } finally {
      saveBtn.disabled = false;
    }
  });

  // "Ich bin Mama" toggle
  const mamaToggle = document.getElementById('toggle-is-mama');
  mamaToggle.addEventListener('change', () => {
    appState.isMama = Boolean(mamaToggle.checked);
    writeStorage(STORAGE_KEYS.IS_MAMA, appState.isMama ? '1' : '0');
    renderViewVisibility();
  });

  // Push controls inside Settings
  document
    .getElementById('btn-push-enable')
    .addEventListener('click', () => handleEnablePush({ fromBanner: false }));

  document
    .getElementById('btn-push-test')
    .addEventListener('click', async () => {
      const btn = document.getElementById('btn-push-test');
      const desc = document.getElementById('push-status-desc');
      btn.disabled = true;
      try {
        await sendTestPush({ familyCode: appState.familyCode });
        desc.textContent =
          'Test-Benachrichtigung wurde abgeschickt! Sie sollte gleich klingeln 🔔';
        announceToScreenReader('Test-Benachrichtigung gesendet.');
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Test-Benachrichtigung konnte nicht gesendet werden.';
        desc.textContent = msg;
        announceToScreenReader(msg);
      } finally {
        btn.disabled = false;
      }
    });

  document
    .getElementById('btn-push-disable')
    .addEventListener('click', async () => {
      const btn = document.getElementById('btn-push-disable');
      const desc = document.getElementById('push-status-desc');
      btn.disabled = true;
      try {
        await disablePush({ familyCode: appState.familyCode });
        await refreshPushStatus();
        desc.textContent = 'Benachrichtigungen wurden ausgeschaltet.';
        announceToScreenReader('Benachrichtigungen ausgeschaltet.');
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Konnte Benachrichtigungen nicht ausschalten.';
        desc.textContent = msg;
        announceToScreenReader(msg);
      } finally {
        btn.disabled = false;
      }
    });

  // Install PWA buttons (top bar & settings)
  const handleInstallClick = async () => {
    const res = await triggerInstallPrompt();
    if (res.outcome === 'accepted') {
      await closeDialogSmoothly(settingsDialog, '');
      showToast('Haia-Haia wird installiert! 🎉', { tone: 'success' });
    }
  };
  document
    .getElementById('btn-install-top')
    .addEventListener('click', handleInstallClick);
  document
    .getElementById('btn-install-settings')
    .addEventListener('click', handleInstallClick);
}

function setupLifecycleListeners() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshState({ silent: true });
      refreshPushStatus();
      startPolling();
    } else {
      stopPolling();
    }
  });

  window.addEventListener('online', () => {
    refreshState({ silent: false });
  });

  window.addEventListener('offline', () => {
    renderErrorBanner(
      'Du bist gerade offline – letzter bekannter Stand wird angezeigt.'
    );
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'state-changed') {
        refreshState({ silent: true });
      }
    });
  }
}

/* ==========================================================================
   Boot
   ========================================================================== */

async function boot() {
  initFeatureFlags();

  if (isDemoMode()) {
    document.getElementById('demo-badge').hidden = false;
  }

  // Load persisted settings & cached last state
  appState.userName = readStorage(STORAGE_KEYS.NAME, '').trim();
  appState.familyCode = readStorage(STORAGE_KEYS.CODE, '').trim();
  appState.isMama = readStorage(STORAGE_KEYS.IS_MAMA, '0') === '1';
  appState.state = loadCachedState();

  setupPasswordToggles();
  setupFirstRunForm();
  setupMainInteractions();
  setupSettingsSheet();
  setupLifecycleListeners();

  initInstallPrompt(({ available, installed }) => {
    renderInstallUi({ available });
    if (installed) {
      showToast('Haia-Haia wurde installiert! 🎉', { tone: 'success' });
    }
  });

  renderViewVisibility();

  // Register Service Worker with scope './'
  await registerServiceWorker();
  await refreshPushStatus();

  if (isConfigured()) {
    await refreshState({ silent: false });
    startPolling();
  }
}

boot();
