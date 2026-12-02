import {
  fetchVapidPublicKey,
  postSubscribe,
  postTestPush,
  postUnsubscribe,
} from './api.js';

let swRegistration = null;
let deferredInstallPrompt = null;
const installListeners = new Set();

export function isIos() {
  const ua = navigator.userAgent || '';
  const isClassicIos = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  return isClassicIos || isIpadOs;
}

export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function needsIosHomeScreen() {
  return isIos() && !isStandalone();
}

export function isPushSupported() {
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function urlBase64ToUint8Array(base64String) {
  const cleaned = String(base64String || '').trim();
  const padding = '='.repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    swRegistration = await navigator.serviceWorker.register('./sw.js', {
      scope: './',
    });
    return swRegistration;
  } catch (err) {
    console.warn('[Haia-Haia] Service Worker Registrierung fehlgeschlagen:', err);
    return null;
  }
}

async function getReadyRegistration() {
  if (!('serviceWorker' in navigator)) return null;
  if (!swRegistration) {
    await registerServiceWorker();
  }
  try {
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => setTimeout(() => resolve(swRegistration), 3000)),
    ]);
    return ready || swRegistration;
  } catch {
    return swRegistration;
  }
}

export async function getCurrentSubscription() {
  if (!isPushSupported()) return null;
  const reg = await getReadyRegistration();
  if (!reg || !reg.pushManager) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function getCurrentEndpoint() {
  const sub = await getCurrentSubscription();
  return sub ? sub.endpoint : null;
}

export async function getPushState() {
  if (needsIosHomeScreen()) {
    return { status: 'ios-browser', subscription: null, endpoint: null };
  }

  if (!isPushSupported()) {
    return { status: 'unsupported', subscription: null, endpoint: null };
  }

  if (Notification.permission === 'denied') {
    return { status: 'denied', subscription: null, endpoint: null };
  }

  const subscription = await getCurrentSubscription();
  if (Notification.permission === 'granted' && subscription) {
    return {
      status: 'enabled',
      subscription,
      endpoint: subscription.endpoint,
    };
  }

  return { status: 'prompt', subscription: null, endpoint: null };
}

/**
 * Must ONLY be called directly inside a user tap/click handler.
 */
export async function enablePush({ familyCode, name }) {
  if (needsIosHomeScreen()) {
    return { status: 'ios-browser', endpoint: null };
  }
  if (!isPushSupported()) {
    return { status: 'unsupported', endpoint: null };
  }

  const permission = await Notification.requestPermission();
  if (permission === 'denied') {
    return { status: 'denied', endpoint: null };
  }
  if (permission !== 'granted') {
    return { status: 'prompt', endpoint: null };
  }

  const reg = await getReadyRegistration();
  if (!reg || !reg.pushManager) {
    throw new Error('Service Worker noch nicht bereit. Bitte Seite kurz neu laden.');
  }

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    const keyRes = await fetchVapidPublicKey(familyCode);
    if (!keyRes || typeof keyRes.key !== 'string' || !keyRes.key.trim()) {
      throw new Error('VAPID-Schlüssel konnte nicht geladen werden.');
    }
    const applicationServerKey = urlBase64ToUint8Array(keyRes.key);
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  await postSubscribe(familyCode, {
    subscription: subscription.toJSON(),
    name,
  });

  return {
    status: 'enabled',
    subscription,
    endpoint: subscription.endpoint,
  };
}

export async function disablePush({ familyCode }) {
  const subscription = await getCurrentSubscription();
  if (!subscription) {
    return { status: 'prompt', serverNotified: true };
  }

  const endpoint = subscription.endpoint;
  let serverNotified = true;

  try {
    await postUnsubscribe(familyCode, { endpoint });
  } catch {
    serverNotified = false;
  }

  try {
    await subscription.unsubscribe();
  } catch {
    // Ignore local unsubscribe error
  }

  return { status: 'prompt', serverNotified };
}

export async function sendTestPush({ familyCode }) {
  const endpoint = await getCurrentEndpoint();
  if (!endpoint) {
    throw new Error('Keine aktive Push-Anmeldung gefunden.');
  }
  return postTestPush(familyCode, { endpoint });
}

export async function syncSubscriptionNameIfSubscribed({ familyCode, name }) {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  const subscription = await getCurrentSubscription();
  if (!subscription) return false;
  try {
    await postSubscribe(familyCode, {
      subscription: subscription.toJSON(),
      name,
    });
    return true;
  } catch {
    return false;
  }
}

/* ==========================================================================
   Android / Chrome PWA Install Prompt
   ========================================================================== */

export function initInstallPrompt(onChange) {
  if (typeof onChange === 'function') {
    installListeners.add(onChange);
  }

  if (initInstallPrompt._bound) return;
  initInstallPrompt._bound = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    for (const cb of installListeners) {
      cb({ available: true, installed: false });
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    for (const cb of installListeners) {
      cb({ available: false, installed: true });
    }
  });
}

export function canPromptInstall() {
  return Boolean(deferredInstallPrompt);
}

export async function triggerInstallPrompt() {
  if (!deferredInstallPrompt) return { outcome: 'unavailable' };
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  for (const cb of installListeners) {
    cb({ available: false, installed: false });
  }
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  return choice || { outcome: 'dismissed' };
}
