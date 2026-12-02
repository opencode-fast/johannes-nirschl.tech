/* ==========================================================================
   Haia-Haia UI Helpers — Safe DOM updates, Dialogs, Toasts & Formatting
   ========================================================================== */

const DAY_THEME_COLOR = '#62bfff';
const NIGHT_THEME_COLOR = '#0b1230';

const timeFormatter = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
});

let supportsDisplayTransitionCache;
const pendingToasts = [];
let activeToastCleanup = null;

export function initFeatureFlags() {
  if (!('switch' in HTMLInputElement.prototype)) {
    document.documentElement.classList.add('no-native-switch');
  }
}

function canTransitionDisplay() {
  if (supportsDisplayTransitionCache !== undefined) {
    return supportsDisplayTransitionCache;
  }
  if (
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText =
    'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransitionCache;
}

function supportsTopLayerExit() {
  return Boolean(
    window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay()
  );
}

export async function closeDialogSmoothly(dialog, returnValue) {
  if (!dialog || !dialog.open) return;

  if (!supportsTopLayerExit()) {
    if (dialog.hasAttribute('data-closing')) return;
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }

  if (dialog.open) {
    if (returnValue !== undefined) {
      dialog.close(returnValue);
    } else {
      dialog.close();
    }
  }
}

export function enhanceModalDialog(dialog) {
  if (!dialog) return;

  // Fallback light-dismiss when native `closedby` is unsupported (e.g. Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (event) => {
      const inner = dialog.querySelector('.dialog-inner') || dialog;
      const rect = inner.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener('pointerup', (event) => {
      if (pressedOutside && isOutside(event)) {
        pressedOutside = false;
        closeDialogSmoothly(dialog, '');
      }
    });
  }

  // Smooth exit animation on Esc / cancel when top-layer discrete exit is unsupported
  dialog.addEventListener('cancel', (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeDialogSmoothly(dialog, '');
    }
  });

  // Flush queued toasts after modal closes
  dialog.addEventListener('close', () => {
    dialog.removeAttribute('data-closing');
    setTimeout(flushQueuedToasts, 80);
  });
}

export function applyThemeMode(asleep) {
  const mode = asleep ? 'night' : 'day';
  document.documentElement.dataset.mode = mode;

  const meta = document.getElementById('theme-color-meta');
  if (meta) {
    meta.setAttribute('content', asleep ? NIGHT_THEME_COLOR : DAY_THEME_COLOR);
  }
}

export function formatClockTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return timeFormatter.format(date);
}

export function formatRelativeMinutes(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 45_000) return 'gerade eben';

  const totalMin = Math.floor(diffMs / 60_000);
  if (totalMin < 60) {
    return `vor ${totalMin} Min.`;
  }
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (mins === 0) {
    return `vor ${hours} Std.`;
  }
  return `vor ${hours} Std. ${mins} Min.`;
}

export function renderMainState({ state, userName, isMama, lastSyncedAt, busy }) {
  const asleep = Boolean(state && state.asleep);
  applyThemeMode(asleep);

  const titleEl = document.getElementById('status-title');
  const metaEl = document.getElementById('status-meta');
  const subEl = document.getElementById('status-sub');
  const btnEl = document.getElementById('btn-main-action');
  const labelEl = document.getElementById('main-action-label');
  const syncEl = document.getElementById('sync-status');

  if (asleep) {
    titleEl.textContent = 'Pssst… Mama schläft 🌙';

    const parts = [];
    const clock = formatClockTime(state.since);
    const rel = formatRelativeMinutes(state.since);
    if (clock) {
      parts.push(rel ? `seit ${clock} (${rel})` : `seit ${clock}`);
    }
    if (state.by && String(state.by).trim()) {
      parts.push(`von ${String(state.by).trim()}`);
    }

    if (parts.length > 0) {
      metaEl.textContent = parts.join(' · ');
      metaEl.hidden = false;
    } else {
      metaEl.textContent = '';
      metaEl.hidden = true;
    }

    subEl.textContent = 'Bitte schön leise sein – Haia-Haia-Zeit.';
    btnEl.classList.remove('squish-sleep');
    btnEl.classList.add('squish-wake');
    labelEl.textContent = isMama ? 'Ich bin wach ☀️' : 'Mama ist wach ☀️';
  } else {
    titleEl.textContent = 'Mama ist wach! ☀️';
    metaEl.textContent = '';
    metaEl.hidden = true;
    subEl.textContent = 'Alles munter – ihr könnt ganz normal laut sein.';
    btnEl.classList.remove('squish-wake');
    btnEl.classList.add('squish-sleep');
    labelEl.textContent = isMama
      ? 'Ich gehe schlafen 😴'
      : 'Mama geht schlafen 😴';
  }

  btnEl.disabled = Boolean(busy);

  const syncParts = [];
  if (userName) syncParts.push(`Hallo, ${userName}`);
  if (lastSyncedAt) {
    const syncClock = formatClockTime(lastSyncedAt);
    if (syncClock) syncParts.push(`Stand ${syncClock}`);
  }
  syncEl.textContent = syncParts.join(' · ');
}

export function renderErrorBanner(message) {
  const banner = document.getElementById('error-banner');
  const textEl = document.getElementById('error-banner-text');
  if (!message) {
    banner.hidden = true;
    textEl.textContent = '';
    return;
  }
  textEl.textContent = message;
  banner.hidden = false;
}

export function renderPushUi(
  pushState,
  { isConfigured, dismissedIos, dismissedNudge, demoMode }
) {
  const dot = document.getElementById('push-dot');
  const pill = document.getElementById('push-status-pill');
  const desc = document.getElementById('push-status-desc');
  const iosSettingsGuide = document.getElementById('settings-ios-guide');
  const unblockGuide = document.getElementById('settings-unblock-guide');
  const btnEnable = document.getElementById('btn-push-enable');
  const btnTest = document.getElementById('btn-push-test');
  const btnDisable = document.getElementById('btn-push-disable');
  const iosTopCard = document.getElementById('ios-install-card');
  const nudgeBanner = document.getElementById('push-nudge');

  const status = pushState ? pushState.status : 'unsupported';
  dot.dataset.state = status;

  iosSettingsGuide.hidden = true;
  unblockGuide.hidden = true;
  btnEnable.hidden = true;
  btnTest.hidden = true;
  btnDisable.hidden = true;
  iosTopCard.hidden = true;
  nudgeBanner.hidden = true;

  if (status === 'ios-browser') {
    pill.textContent = 'Home-Bildschirm nötig';
    pill.dataset.tone = 'warn';
    desc.textContent =
      'Auf dem iPhone funktionieren Push-Benachrichtigungen erst, wenn Haia-Haia über den Home-Bildschirm geöffnet wird (ab iOS 16.4).';
    iosSettingsGuide.hidden = false;
    if (!dismissedIos) {
      iosTopCard.hidden = false;
    }
    return;
  }

  if (status === 'unsupported') {
    pill.textContent = 'Nicht unterstützt';
    pill.dataset.tone = '';
    desc.textContent =
      'Dieser Browser unterstützt leider keine Web-Push-Benachrichtigungen. Du siehst den Status aber jederzeit direkt hier in der App.';
    return;
  }

  if (status === 'denied') {
    pill.textContent = 'Blockiert';
    pill.dataset.tone = 'danger';
    desc.textContent =
      'Benachrichtigungen wurden blockiert. Du kannst sie in den Browser- oder Geräte-Einstellungen wieder freigeben.';
    unblockGuide.hidden = false;
    return;
  }

  if (status === 'enabled') {
    pill.textContent = 'Aktiv ✓';
    pill.dataset.tone = 'ok';
    desc.textContent = demoMode
      ? 'Push-Benachrichtigungen sind im Demo-Modus aktiv.'
      : 'Alles bereit! Dein Gerät bekommt Bescheid, sobald Mama schläft oder wieder wach ist.';
    btnTest.hidden = false;
    btnDisable.hidden = false;
    return;
  }

  // Default: 'prompt' (supported & ready to ask on user tap)
  pill.textContent = 'Aus';
  pill.dataset.tone = 'warn';
  desc.textContent =
    'Tippe auf den Knopf, um Benachrichtigungen für dieses Gerät einzuschalten.';
  btnEnable.hidden = false;

  if (isConfigured && !dismissedNudge && !demoMode) {
    nudgeBanner.hidden = false;
  }
}

export function renderInstallUi({ available }) {
  const installBtn = document.getElementById('btn-install-top');
  const settingsSection = document.getElementById('settings-install-section');
  if (installBtn) installBtn.hidden = !available;
  if (settingsSection) settingsSection.hidden = !available;
}

export function announceToScreenReader(message) {
  if (!message) return;
  if (typeof document.ariaNotify === 'function') {
    try {
      document.ariaNotify(message);
      return;
    } catch {
      // Fall through to live region
    }
  }
  const live = document.getElementById('sr-live');
  if (live) {
    live.textContent = '';
    requestAnimationFrame(() => {
      live.textContent = message;
    });
  }
}

function isAnyModalOpen() {
  return Boolean(document.querySelector('dialog[open]'));
}

function flushQueuedToasts() {
  if (isAnyModalOpen() || pendingToasts.length === 0) return;
  const next = pendingToasts.shift();
  showToast(next.message, next.options);
}

export function showToast(message, options = {}) {
  const { tone = 'default', duration = 4500 } = options;
  if (!message) return;

  // Per guidance: never surface toasts behind an open modal dialog
  if (isAnyModalOpen()) {
    pendingToasts.push({ message, options });
    announceToScreenReader(message);
    return;
  }

  if (activeToastCleanup) {
    activeToastCleanup();
    activeToastCleanup = null;
  }

  const region = document.getElementById('toast-region');
  if (!region) return;

  const toast = document.createElement('div');
  toast.className = 'toast-item';
  toast.dataset.tone = tone;

  const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');
  if (supportsPopover) {
    toast.setAttribute('popover', 'manual');
  }

  const textSpan = document.createElement('span');
  textSpan.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Hinweis schließen');
  closeBtn.textContent = '×';

  toast.append(textSpan, closeBtn);
  region.appendChild(toast);

  if (supportsPopover) {
    try {
      toast.showPopover();
    } catch {
      // Fallback inline positioning
    }
  }

  announceToScreenReader(message);

  let timerId = null;
  let removed = false;

  const dismiss = () => {
    if (removed) return;
    removed = true;
    clearTimeout(timerId);
    if (supportsPopover) {
      try {
        toast.hidePopover();
      } catch {
        // Ignore
      }
    }
    toast.remove();
    if (activeToastCleanup === dismiss) {
      activeToastCleanup = null;
    }
    if (pendingToasts.length > 0 && !isAnyModalOpen()) {
      flushQueuedToasts();
    }
  };

  const scheduleDismiss = () => {
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      if (toast.contains(document.activeElement)) {
        // Pause dismissal while focused inside toast
        return;
      }
      dismiss();
    }, duration);
  };

  closeBtn.addEventListener('click', dismiss);
  toast.addEventListener('focusin', () => clearTimeout(timerId));
  toast.addEventListener('focusout', () => scheduleDismiss());

  activeToastCleanup = dismiss;
  scheduleDismiss();
}
