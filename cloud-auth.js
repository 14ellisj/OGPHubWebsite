// Locally the API has its own loopback port. Hosted builds use the site's /api proxy.
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const api = local ? 'http://127.0.0.1:8011' : '/api';
const sessionKey = 'ogp.cloud.session.v1';
let restoring;

export async function request(path, body, access) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (access) headers.Authorization = 'Bearer ' + access;
  let response;
  try {
    response = await fetch(api + '/auth/' + path, {
      method: body ? 'POST' : 'GET', headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit', cache: 'no-store', redirect: 'error',
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error('Could not reach the account service. Please try again.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const detail = data.detail;
    const message = response.status === 409 ? 'This email already has an account. Choose Sign in.' :
      response.status === 401 ? 'Check your email address and password, then try again.' :
      response.status === 422 ? 'Check the email address and password requirements.' :
      typeof detail === 'string' ? detail : detail?.message || 'The account service could not complete this request.';
    throw Object.assign(new Error(message), {status: response.status, code: detail?.code});
  }
  return response.status === 204 || response.status === 202 ? null : response.json();
}

function session() {
  return JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
}

export function currentUser() {
  const active = session();
  return active && active.expires > Date.now() ? active.user : null;
}

export async function startSession(tokens) {
  const user = await request('me', null, tokens.access_token);
  if (!user.email_verified_at) throw new Error('Verify your email before signing in.');
  sessionStorage.setItem(sessionKey, JSON.stringify({
    user, access: tokens.access_token, refresh: tokens.refresh_token,
    expires: Date.now() + tokens.expires_in * 1000
  }));
  return user;
}

export function restoreSession() {
  if (restoring) return restoring;
  restoring = restore().finally(() => { restoring = null; });
  return restoring;
}

async function restore() {
  const active = session();
  if (!active) return;
  try {
    if (active.expires > Date.now() + 30000) {
      try {
        await request('me', null, active.access);
        return;
      } catch (error) {
        if (error.status !== 401) throw error;
      }
    }
    const tokens = await request('refresh', {refresh_token: active.refresh});
    await startSession(tokens);
  } catch (error) {
    if (error.status !== 401) throw error;
    sessionStorage.removeItem(sessionKey);
  }
}

export async function logout() {
  const active = session();
  try {
    if (active) await request('logout', {refresh_token: active.refresh});
  } finally {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem('ogp.octopus.last-check');
  }
}
