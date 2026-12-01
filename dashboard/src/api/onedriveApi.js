/**
 * onedriveApi.js
 *
 * REST client for OneDrive via Microsoft Graph v1.0 (/me/drive).
 * Items are addressed by id; "root" is a valid item id for the drive root.
 */

import { getMimeTypeCategory } from '../config/constants.js';
import { getMimeTypeFromFilename } from './dropboxApi.js';

export const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';
// Upload-session chunks must be a multiple of 320 KiB; 10 MiB = 32 × 320 KiB.
export const ONEDRIVE_CHUNK_SIZE = 32 * 320 * 1024;
const SIMPLE_UPLOAD_MAX = 4 * 1024 * 1024;
const ITEM_FIELDS = 'id,name,size,file,folder,parentReference,createdDateTime,lastModifiedDateTime,webUrl,deleted,root,shared';

const itemPath = (id) => `/me/drive/items/${!id || id === 'root' ? 'root' : encodeURIComponent(id)}`;

async function graph(path, accessToken, { method = 'GET', body, signal, absolute = false } = {}) {
  const res = await fetch(absolute ? path : `${GRAPH_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let msg = `OneDrive API error: HTTP ${res.status}`;
    try { msg = JSON.parse(text)?.error?.message || msg; } catch { /* not JSON */ }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}

const listAll = async (url, accessToken, signal) => {
  const items = [];
  let next = url;
  let absolute = false;
  while (next) {
    const page = await graph(next, accessToken, { signal, absolute });
    items.push(...(page?.value || []));
    next = page?.['@odata.nextLink'] || null;
    absolute = true;
  }
  return items;
};

/** Normalize a Graph driveItem to DriveUnify's unified file model. */
export const normalizeOneDriveFile = (item, accountEmail) => {
  const isFolder = !!item.folder;
  const mimeType = isFolder
    ? 'application/vnd.google-apps.folder'
    : item.file?.mimeType || getMimeTypeFromFilename(item.name);
  // Children of the drive root report the root's real id; the app uses 'root' for top level.
  const parentPath = item.parentReference?.path || '';
  const parent = !item.parentReference?.id || /\/root:?$/.test(parentPath) ? 'root' : item.parentReference.id;

  return {
    id: item.id,
    name: item.name,
    mimeType,
    category: isFolder ? 'folder' : getMimeTypeCategory(mimeType),
    size: isFolder ? 0 : item.size || 0,
    modifiedTime: item.lastModifiedDateTime || new Date().toISOString(),
    createdTime: item.createdDateTime || item.lastModifiedDateTime || new Date().toISOString(),
    provider: 'onedrive',
    accountEmail,
    parents: [parent],
    isFolder,
    shared: !!item.shared,
    starred: false,
    trashed: false,
    capabilities: { canEdit: true, canDelete: true, canShare: true, canDownload: !isFolder },
    webViewLink: item.webUrl || 'https://onedrive.live.com/',
    webContentLink: null,
  };
};

export const getOneDriveProfile = (accessToken) =>
  graph('/me?$select=displayName,mail,userPrincipalName,id', accessToken);

export const getOneDriveQuota = async (accessToken, signal) => {
  const drive = await graph('/me/drive?$select=quota', accessToken, { signal });
  const used = drive?.quota?.used || 0;
  const limit = drive?.quota?.total || 0;
  return {
    used,
    limit,
    usedPercent: limit > 0 ? Math.round((used / limit) * 100) : 0,
    usedInDriveTrash: drive?.quota?.deleted || 0, // same field name as Drive so analytics shows it
  };
};

export const listOneDriveChildren = (accessToken, folderId = 'root', signal) =>
  listAll(`${itemPath(folderId)}/children?$top=999&$select=${ITEM_FIELDS}`, accessToken, signal);

/** Every item in the drive at any depth (delta from root lists the whole drive flat). */
export const listAllOneDriveItems = async (accessToken, signal) => {
  const items = await listAll(`/me/drive/root/delta?$select=${ITEM_FIELDS}`, accessToken, signal);
  const rootId = items.find((item) => item.root)?.id;
  // Delta omits parentReference.path, so tag root children with it for normalizeOneDriveFile.
  return items
    .filter((item) => !item.deleted && !item.root)
    .map((item) => (item.parentReference?.id === rootId
      ? { ...item, parentReference: { ...item.parentReference, path: '/drive/root:' } }
      : item));
};

export const listOneDriveFolders = async (accessToken, folderId = 'root') =>
  (await listOneDriveChildren(accessToken, folderId)).filter((item) => item.folder);

/** Short-lived, pre-authenticated URL for the file's bytes (usable in <img>/<video> and downloads). */
export const getOneDriveDownloadUrl = async (accessToken, itemId) =>
  (await graph(`${itemPath(itemId)}?$select=id,@microsoft.graph.downloadUrl`, accessToken))?.['@microsoft.graph.downloadUrl'] || null;

export const createOneDriveFolder = (accessToken, parentId, name, signal) =>
  graph(`${itemPath(parentId)}/children`, accessToken, {
    method: 'POST',
    body: { name, folder: {}, '@microsoft.graph.conflictBehavior': 'rename' },
    signal,
  });

export const renameOneDriveItem = (accessToken, itemId, name) =>
  graph(itemPath(itemId), accessToken, { method: 'PATCH', body: { name } });

/** Moves the item to the OneDrive recycle bin. */
export const deleteOneDriveItem = (accessToken, itemId) =>
  graph(itemPath(itemId), accessToken, { method: 'DELETE' });

/**
 * Upload a File/Blob into a folder. Small files go in one PUT; larger ones use an upload session.
 * Name conflicts get renamed by OneDrive rather than overwriting.
 */
export const uploadOneDriveFile = async (accessToken, blob, parentId, fileName, { signal, onProgress } = {}) => {
  const target = `${itemPath(parentId)}:/${encodeURIComponent(fileName)}:`;

  if (blob.size <= SIMPLE_UPLOAD_MAX) {
    const res = await fetch(`${GRAPH_BASE}${target}/content?@microsoft.graph.conflictBehavior=rename`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': blob.type || 'application/octet-stream' },
      body: blob,
      signal,
    });
    if (!res.ok) throw new Error(`OneDrive upload failed: HTTP ${res.status} ${await res.text().catch(() => '')}`);
    onProgress?.(100);
    return res.json();
  }

  const session = await graph(`${target}/createUploadSession`, accessToken, {
    method: 'POST',
    body: { item: { '@microsoft.graph.conflictBehavior': 'rename' } },
    signal,
  });

  try {
    for (let offset = 0; offset < blob.size; offset += ONEDRIVE_CHUNK_SIZE) {
      const end = Math.min(offset + ONEDRIVE_CHUNK_SIZE, blob.size);
      // The upload URL is pre-authenticated; sending Authorization to it is rejected.
      const res = await fetch(session.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Range': `bytes ${offset}-${end - 1}/${blob.size}` },
        body: blob.slice(offset, end),
        signal,
      });
      if (!res.ok) throw new Error(`OneDrive upload failed at byte ${offset}: HTTP ${res.status}`);
      onProgress?.(Math.round((end / blob.size) * 100));
      if (end === blob.size) return res.json();
    }
  } catch (err) {
    fetch(session.uploadUrl, { method: 'DELETE' }).catch(() => {});
    throw err;
  }
  throw new Error('OneDrive upload ended without a completed item.');
};
