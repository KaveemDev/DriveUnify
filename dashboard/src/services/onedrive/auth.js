/**
 * services/onedrive/auth.js
 *
 * OneDrive OAuth 2.0 (Microsoft identity platform, Authorization Code + PKCE).
 * The app is a "Web" registration, so the code is always redeemed by the
 * exchangeOneDriveCode Cloud Function with the client secret; the refresh
 * token never reaches the browser.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import app from '../../config/firebase';
import { getDropboxRedirectUri as getOneDriveRedirectUri } from '../dropbox/auth';

const ONEDRIVE_CLIENT_ID = import.meta.env.VITE_ONEDRIVE_CLIENT_ID || '';
const AUTHORIZE_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
const SCOPES = 'offline_access Files.ReadWrite.All User.Read openid profile email';

let _functions = null;
const getFns = () => {
  if (!_functions && app) _functions = getFunctions(app, 'us-central1');
  return _functions;
};

const callFn = (name, data) => {
  const fns = getFns();
  if (!fns) throw new Error('Firebase is not configured, so OneDrive cannot be connected.');
  return httpsCallable(fns, name)(data).then((r) => r.data);
};

const randomString = (length) => {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  return Array.from(window.crypto.getRandomValues(new Uint8Array(length)), (v) => charset[v % charset.length]).join('');
};

const codeChallengeFor = async (verifier) => {
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const openOneDrivePopup = async () => {
  if (!ONEDRIVE_CLIENT_ID) {
    throw new Error('OneDrive Client ID is missing. Set VITE_ONEDRIVE_CLIENT_ID in dashboard/.env.');
  }
  const codeVerifier = randomString(64);
  const nonce = randomString(16);
  const params = new URLSearchParams({
    client_id: ONEDRIVE_CLIENT_ID,
    response_type: 'code',
    redirect_uri: getOneDriveRedirectUri(),
    response_mode: 'query',
    scope: SCOPES,
    prompt: 'select_account',
    code_challenge: await codeChallengeFor(codeVerifier),
    code_challenge_method: 'S256',
    state: JSON.stringify({ provider: 'onedrive', nonce }),
  });

  const width = 520;
  const height = 680;
  const popup = window.open(
    `${AUTHORIZE_URL}?${params}`,
    'DriveUnify OneDrive OAuth',
    `width=${width},height=${height},left=${window.screenX + (window.outerWidth - width) / 2},top=${window.screenY + (window.outerHeight - height) / 2},scrollbars=yes,resizable=yes`
  );
  if (!popup || popup.closed) {
    throw new Error('Popup was blocked by your browser. Please allow popups for DriveUnify.');
  }

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearInterval(pollClosed);
      try { popup.close(); } catch { /* ignore */ }
    };
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || !event.data?.type?.startsWith('OAUTH_')) return;
      if (event.data.type === 'OAUTH_CODE') {
        let state = null;
        try { state = JSON.parse(event.data.state); } catch { /* checked below */ }
        if (state?.nonce !== nonce) return; // another provider's popup, or a forged message
        cleanup();
        resolve({ code: event.data.code, codeVerifier });
      } else {
        cleanup();
        reject(new Error(event.data.error || 'OneDrive sign-in failed'));
      }
    };
    const pollClosed = setInterval(() => {
      try {
        if (popup.closed) {
          cleanup();
          reject(new Error('OAuth popup was closed by user'));
        }
      } catch { /* COOP while the popup is on login.microsoftonline.com */ }
    }, 1000);
    window.addEventListener('message', onMessage);
  });
};

export const requestOneDriveAccess = async () => {
  const { code, codeVerifier } = await openOneDrivePopup();
  const data = await callFn('exchangeOneDriveCode', { code, codeVerifier, redirectUri: getOneDriveRedirectUri() });
  return { ...data, provider: 'onedrive', refreshToken: null, clientId: null };
};

const _inFlight = new Map();

/** Resolves to the refreshed account; needsReconnect when Microsoft revoked the grant. Throws on temporary failure. */
export const refreshOneDriveToken = (account) => {
  if (_inFlight.has(account.email)) return _inFlight.get(account.email);
  const p = callFn('refreshOneDriveToken', { email: account.email })
    .then((data) => ({ ...account, accessToken: data.accessToken, expiryDate: data.expiryDate, needsReconnect: false, expired: false }))
    .catch((err) => {
      if (err.code === 'functions/unauthenticated' || err.code === 'functions/not-found') {
        return { ...account, accessToken: null, needsReconnect: true, expired: true };
      }
      throw err;
    })
    .finally(() => _inFlight.delete(account.email));
  _inFlight.set(account.email, p);
  return p;
};

export const silentRefreshOneDriveAccount = (account) =>
  refreshOneDriveToken(account).catch(() => ({ ...account, accessToken: null }));

export const checkAndRefreshOneDriveToken = (account) => {
  const fresh = account.accessToken && account.expiryDate && account.expiryDate - Date.now() > 5 * 60 * 1000;
  return fresh ? account : refreshOneDriveToken(account);
};

export const revokeOneDriveAccess = (email) => callFn('revokeOneDriveToken', { email }).catch(() => {});
