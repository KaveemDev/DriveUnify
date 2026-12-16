/**
 * DriveUnify Video Streaming – Cloud Functions & Google Drive operations
 *
 * - Never downloads full video files into browser memory.
 * - Uses Google Drive resumable upload (5 MiB chunks via file.slice) for all video uploads.
 * - Calls Cloud Functions for link creation and revocation.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase';
import {
  listFiles,
  getFile,
  initiateResumableUpload,
  uploadResumableChunk,
  cancelResumableUpload,
} from '../../api/googleDriveApi';
import { normalizeFile } from '../google-drive/files';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MiB (multiple of 256 KiB)

const getFns = () => {
  if (!functions) throw new Error('Firebase Functions is not configured.');
  return functions;
};

export const createStreamingLinkCall = async ({
  videoId,
  driveFileId,
  accountEmail,
  confirmPublicSharing,
  expiresAt = null,
}) => {
  const fn = httpsCallable(getFns(), 'createStreamingLink');
  const res = await fn({
    videoId,
    driveFileId,
    accountEmail,
    confirmPublicSharing,
    expiresAt,
  });
  return res.data;
};

export const revokeStreamingLinkCall = async ({ linkId }) => {
  const fn = httpsCallable(getFns(), 'revokeStreamingLink');
  const res = await fn({ linkId });
  return res.data;
};

export const listDriveVideoFiles = async (
  accessToken,
  { accountEmail, pageToken = null, pageSize = 25, search = '' } = {}
) => {
  const parts = [`mimeType contains 'video/'`];
  if (search && search.trim()) {
    const escaped = search.trim().replace(/'/g, "\\'");
    parts.push(`name contains '${escaped}'`);
  }

  const res = await listFiles(
    accessToken,
    {
      folderId: null,
      pageToken,
      pageSize,
      orderBy: 'modifiedTime desc',
      query: parts.join(' and '),
    },
    accountEmail
  );

  return {
    files: (res?.files || []).map((f) => normalizeFile(f, accountEmail)),
    nextPageToken: res?.nextPageToken || null,
  };
};

/**
 * Uploads a video file to Google Drive using resumable upload (5 MiB chunks via File.slice).
 * Avoids reading the entire file into memory.
 */
export const uploadVideoToGoogleDrive = async (
  accessToken,
  file,
  { folderId = 'root', accountEmail = '', onProgress = () => {}, signal = null } = {}
) => {
  const mimeType = file.type || 'video/mp4';
  const metadata = {
    name: file.name,
    mimeType,
    ...(folderId ? { parents: [folderId] } : {}),
  };

  const uploadUrl = await initiateResumableUpload(
    accessToken,
    metadata,
    mimeType,
    file.size,
    signal,
    accountEmail
  );

  let offset = 0;
  let uploadedRaw = null;

  try {
    while (offset < file.size) {
      if (signal?.aborted) {
        throw new DOMException('Upload cancelled', 'AbortError');
      }

      const endExclusive = Math.min(offset + CHUNK_SIZE, file.size);
      const chunk = file.slice(offset, endExclusive);
      const result = await uploadResumableChunk(
        uploadUrl,
        chunk,
        offset,
        endExclusive - 1,
        file.size,
        signal
      );

      if (result.complete) {
        uploadedRaw = result.data;
        onProgress(100);
        break;
      }

      offset = result.nextOffset;
      onProgress(Math.min(99, Math.round((offset / file.size) * 100)));
    }
  } catch (err) {
    if (err?.name === 'AbortError' || signal?.aborted) {
      await cancelResumableUpload(uploadUrl);
      throw new Error('Upload cancelled', { cause: err });
    }
    throw err;
  }

  if (!uploadedRaw?.id) {
    throw new Error('Upload completed but Google Drive did not return a file ID.');
  }

  const fullMeta = await getFile(accessToken, uploadedRaw.id, accountEmail).catch(() => uploadedRaw);
  return normalizeFile(fullMeta, accountEmail);
};
