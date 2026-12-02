export const API_BASE = 'https://haia-haia.m8wqd85jqz-366.workers.dev';

const API_OVERRIDE_KEY = 'haia_api_override';

function syncQueryOverrides() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has('api')) {
      const raw = (params.get('api') || '').trim();
      if (!raw || raw === 'reset') {
        sessionStorage.removeItem(API_OVERRIDE_KEY);
      } else if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw)) {
        // Only local test servers: never send the family code to an arbitrary site from a crafted link
        sessionStorage.setItem(API_OVERRIDE_KEY, raw.replace(/\/+$/, ''));
      }
    }
  } catch {
    // Ignore storage/URL errors in restricted contexts
  }
}

syncQueryOverrides();

export function getApiBase() {
  try {
    const override = sessionStorage.getItem(API_OVERRIDE_KEY);
    if (override) return override.replace(/\/+$/, '');
  } catch {
    // Ignore sessionStorage errors
  }
  return API_BASE.replace(/\/+$/, '');
}

export function isDemoMode() {
  try {
    return new URLSearchParams(window.location.search).get('demo') === '1';
  } catch {
    return false;
  }
}

export function isPlaceholderApi() {
  return !isDemoMode() && getApiBase().includes('REPLACE.workers.dev');
}
