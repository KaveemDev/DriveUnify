import { clsx } from 'clsx';

export { clsx };

// ── Download a file via URL ───────────────────────────────────
// Authenticated content URL for a file (OneDrive's redirects to a pre-signed link).
export const getFileContentUrl = (file) => (file.provider === 'onedrive'
  ? `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(file.id)}/content`
  : `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`);

export const downloadFile = (url, filename, accessToken) => {
  const a = document.createElement('a');
  if (accessToken) {
    fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(res => res.blob())
      .then(blob => {
        const objectUrl = URL.createObjectURL(blob);
        a.href = objectUrl;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(objectUrl);
      });
  } else {
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    a.click();
  }
};

// ── Copy text to clipboard ────────────────────────────────────
export const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  }
};

// ── Open file in Google Drive ─────────────────────────────────
export const openInGoogleDrive = (file) => {
  const url = file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

// ── Get Drive folder link ─────────────────────────────────────
export const getFolderLink = (folderId) =>
  `https://drive.google.com/drive/folders/${folderId}`;

// ── Account identity ──────────────────────────────────────────
export const isDropbox = (accountOrFile) => (accountOrFile?.provider || '').toLowerCase().includes('dropbox');
export const isOneDrive = (accountOrFile) => (accountOrFile?.provider || '').toLowerCase().includes('onedrive');

export const getProviderName = (provider) => {
  const p = { provider };
  if (isDropbox(p)) return 'Dropbox';
  if (isOneDrive(p)) return 'OneDrive';
  return 'Google Drive';
};

// One email can own a Drive, a Dropbox and a OneDrive account, so identity is provider + email.
// Matches the Firestore doc id in users/{uid}/connected_accounts.
export const getAccountId = (account) => {
  const prefix = isDropbox(account) ? 'dropbox_' : isOneDrive(account) ? 'onedrive_' : '';
  return `${prefix}${(account.email || '').replace(/[@.]/g, '_')}`;
};

export const getFileAccountId = (file) =>
  getAccountId({ provider: file.provider, email: file.accountEmail });

export const findAccountById = (accounts, id) =>
  accounts?.find((a) => getAccountId(a) === id);

export const findAccountForFile = (accounts, file) =>
  file ? findAccountById(accounts, getFileAccountId(file)) : undefined;

// ── Group files by account ────────────────────────────────────
export const groupByAccount = (files) => {
  return files.reduce((acc, file) => {
    const id = getFileAccountId(file);
    if (!acc[id]) acc[id] = [];
    acc[id].push(file);
    return acc;
  }, {});
};

// ── Generate unique ID ────────────────────────────────────────
export const generateId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// ── Debounce ──────────────────────────────────────────────────
export const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

// ── Is Google Apps type (no downloadable content) ─────────────
export const isGoogleAppsFile = (mimeType) =>
  mimeType?.startsWith('application/vnd.google-apps.') &&
  mimeType !== 'application/vnd.google-apps.folder';

// ── Is folder ─────────────────────────────────────────────────
export const isFolder = (file) =>
  file?.mimeType === 'application/vnd.google-apps.folder';

// ── Is previewable image ──────────────────────────────────────
export const isPreviewableImage = (mimeType) =>
  ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'].includes(mimeType);

// ── Is previewable video ──────────────────────────────────────
export const isPreviewableVideo = (mimeType) =>
  ['video/mp4', 'video/webm', 'video/ogg'].includes(mimeType);
