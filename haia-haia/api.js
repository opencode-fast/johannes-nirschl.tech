import { getApiBase, isDemoMode, isPlaceholderApi } from './config.js';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'unknown' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// Syntactically valid 65-byte uncompressed P-256 public key for ?demo=1 local testing
const DEMO_VAPID_PUBLIC_KEY =
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';

const demoState = (() => {
  let startAsleep = false;
  try {
    startAsleep = new URLSearchParams(window.location.search).get('night') === '1';
  } catch {
    startAsleep = false;
  }
  const now = new Date().toISOString();
  return {
    asleep: startAsleep,
    since: startAsleep ? now : null,
    by: startAsleep ? 'Mama' : null,
    updatedAt: now,
  };
})();

async function handleDemoRequest(method, path, { familyCode, body } = {}) {
  // Tiny realistic pause
  await new Promise((resolve) => setTimeout(resolve, 140));

  if (!familyCode || familyCode.trim().toLowerCase() === 'falsch') {
    throw new ApiError('Falscher Familien-Code! Versuch’s bitte nochmal.', {
      status: 401,
      code: 'bad_code',
    });
  }

  const now = new Date().toISOString();

  if (method === 'GET' && path === '/api/state') {
    return { ...demoState };
  }

  if (method === 'GET' && path === '/api/vapid-public-key') {
    return { key: DEMO_VAPID_PUBLIC_KEY };
  }

  if (method === 'POST' && path === '/api/sleep') {
    if (demoState.asleep) {
      return { state: { ...demoState }, sent: 0, failed: 0 };
    }
    demoState.asleep = true;
    demoState.since = now;
    demoState.by = (body && body.by && body.by.trim()) || 'Mama';
    demoState.updatedAt = now;
    return { state: { ...demoState }, sent: 2, failed: 0 };
  }

  if (method === 'POST' && path === '/api/wake') {
    if (!demoState.asleep) {
      return { state: { ...demoState }, sent: 0, failed: 0 };
    }
    demoState.asleep = false;
    demoState.since = null;
    demoState.by = (body && body.by && body.by.trim()) || null;
    demoState.updatedAt = now;
    return { state: { ...demoState }, sent: 2, failed: 0 };
  }

  if (method === 'POST' && path === '/api/subscribe') {
    return { ok: true, id: 'demo-sub-1' };
  }

  if (method === 'POST' && path === '/api/unsubscribe') {
    return { ok: true };
  }

  if (method === 'POST' && path === '/api/test-push') {
    return { ok: true };
  }

  throw new ApiError('Unbekannter Demo-Endpunkt.', { status: 404, code: 'not_found' });
}

async function apiRequest(method, path, { familyCode, body } = {}) {
  if (isDemoMode()) {
    return handleDemoRequest(method, path, { familyCode, body });
  }

  if (isPlaceholderApi()) {
    throw new ApiError(
      'Server-Adresse ist noch nicht konfiguriert (config.js oder ?api=…). Zum Ausprobieren ?demo=1 nutzen.',
      { status: 0, code: 'unconfigured' }
    );
  }

  const url = `${getApiBase()}${path}`;
  const headers = {
    'X-Family-Code': familyCode || '',
  };
  const init = {
    method,
    headers,
    cache: 'no-store',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  init.signal = controller.signal;

  let response;
  try {
    response = await fetch(url, init);
  } catch {
    clearTimeout(timeoutId);
    throw new ApiError(
      'Gerade keine Verbindung zum Server. Letzter bekannter Stand wird angezeigt.',
      { status: 0, code: 'network' }
    );
  }
  clearTimeout(timeoutId);

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errCode = (data && typeof data.error === 'string' && data.error) || 'http_error';

    if (response.status === 401) {
      throw new ApiError('Falscher Familien-Code! Versuch’s bitte nochmal.', {
        status: 401,
        code: 'bad_code',
      });
    }
    if (response.status === 429) {
      throw new ApiError('Hui, ganz schön oft getippt! Warte kurz ein paar Minuten.', {
        status: 429,
        code: 'rate_limited',
      });
    }
    if (response.status === 409) {
      throw new ApiError('Maximale Anzahl Geräte in dieser Familie erreicht.', {
        status: 409,
        code: 'too_many',
      });
    }
    if (response.status === 400) {
      throw new ApiError('Bitte überprüfe deine Eingaben und versuche es erneut.', {
        status: 400,
        code: errCode,
      });
    }

    throw new ApiError('Der Server hat sich kurz verschluckt. Gleich nochmal versuchen!', {
      status: response.status,
      code: errCode,
    });
  }

  return data;
}

export function fetchState(familyCode) {
  return apiRequest('GET', '/api/state', { familyCode });
}

export function fetchVapidPublicKey(familyCode) {
  return apiRequest('GET', '/api/vapid-public-key', { familyCode });
}

export function postSubscribe(familyCode, { subscription, name }) {
  return apiRequest('POST', '/api/subscribe', {
    familyCode,
    body: { subscription, name },
  });
}

export function postUnsubscribe(familyCode, { endpoint }) {
  return apiRequest('POST', '/api/unsubscribe', {
    familyCode,
    body: { endpoint },
  });
}

export function postSleep(familyCode, { by, endpoint } = {}) {
  const payload = {};
  if (by) payload.by = by;
  if (endpoint) payload.endpoint = endpoint;
  return apiRequest('POST', '/api/sleep', { familyCode, body: payload });
}

export function postWake(familyCode, { by, endpoint } = {}) {
  const payload = {};
  if (by) payload.by = by;
  if (endpoint) payload.endpoint = endpoint;
  return apiRequest('POST', '/api/wake', { familyCode, body: payload });
}

export function postTestPush(familyCode, { endpoint }) {
  return apiRequest('POST', '/api/test-push', {
    familyCode,
    body: { endpoint },
  });
}
