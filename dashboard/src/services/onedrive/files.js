/**
 * services/onedrive/files.js
 *
 * Listing, storage quota and uploads for connected OneDrive accounts.
 * Token freshness is handled by the caller (useDrive's getFreshAccount).
 */

import {
  listAllOneDriveItems,
  listOneDriveChildren,
  getOneDriveQuota,
  uploadOneDriveFile as uploadItem,
  normalizeOneDriveFile,
} from '../../api/onedriveApi';

export const fetchAllOneDriveFilesForAccount = async ({ accessToken, email }) =>
  accessToken ? (await listAllOneDriveItems(accessToken)).map((item) => normalizeOneDriveFile(item, email)) : [];

export const fetchOneDriveFilesInFolder = async ({ accessToken, email }, folderId) =>
  accessToken ? (await listOneDriveChildren(accessToken, folderId)).map((item) => normalizeOneDriveFile(item, email)) : [];

export const fetchOneDriveStorageInfo = ({ accessToken }) =>
  accessToken ? getOneDriveQuota(accessToken) : { used: 0, limit: 0, usedPercent: 0 };

/** Same signature as the Drive/Dropbox upload functions used by useUpload. */
export const uploadOneDriveFile = async (accessToken, file, { folderId = 'root', accountEmail = '', signal = null, onProgress = null } = {}) => {
  if (signal?.aborted) throw new DOMException('Upload cancelled', 'AbortError');
  onProgress?.(5);
  const item = await uploadItem(accessToken, file, folderId, file.name, { signal, onProgress });
  return normalizeOneDriveFile(item, accountEmail);
};
