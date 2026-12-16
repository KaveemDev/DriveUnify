/**
 * Firestore repository for DriveUnify Video Streaming.
 *
 * Collections (owner-scoped under users/{uid}):
 *   - users/{uid}/streaming_videos/{videoId}
 *   - users/{uid}/streaming_links/{linkId}  (read-only from client; written by Cloud Functions)
 */

import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
} from 'firebase/firestore';
import { getAccountId } from '../../utils/helpers';

const videosCol = (db, uid) => collection(db, 'users', uid, 'streaming_videos');
const linksCol = (db, uid) => collection(db, 'users', uid, 'streaming_links');

export const listStreamingVideos = async (db, uid, { pageSize = 20, cursor = null } = {}) => {
  if (!db || !uid) return { items: [], nextCursor: null, hasMore: false };

  const constraints = [orderBy('createdAt', 'desc'), limit(pageSize)];
  if (cursor) {
    constraints.splice(1, 0, startAfter(cursor));
  }

  const snap = await getDocs(query(videosCol(db, uid), ...constraints));
  const items = snap.docs.map((d) => d.data());
  const nextCursor = snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null;
  return {
    items,
    nextCursor,
    hasMore: snap.docs.length === pageSize,
  };
};

export const addStreamingVideo = async (db, uid, driveFile, accountEmail) => {
  if (!db || !uid) throw new Error('Sign in to add videos.');
  if (!driveFile?.id) throw new Error('Invalid Google Drive file.');

  const providerAccountId = getAccountId({ provider: 'google_drive', email: accountEmail });
  const existingSnap = await getDocs(
    query(
      videosCol(db, uid),
      where('providerAccountId', '==', providerAccountId),
      where('driveFileId', '==', driveFile.id),
      limit(1)
    )
  );

  const now = Date.now();
  const existing = existingSnap.empty ? null : existingSnap.docs[0].data();
  const id = existing?.id || crypto.randomUUID();

  const record = {
    id,
    userId: uid,
    provider: 'google_drive',
    providerAccountId,
    accountEmail,
    driveFileId: driveFile.id,
    fileName: driveFile.name,
    mimeType: driveFile.mimeType || 'video/mp4',
    fileSize: Number(driveFile.size || 0),
    thumbnailLink: driveFile.thumbnailLink || null,
    webViewLink: driveFile.webViewLink || null,
    modifiedTime: driveFile.modifiedTime || null,
    status: existing?.status || 'ready',
    deliveryMethod: 'direct',
    activeLinkCount: existing?.activeLinkCount || 0,
    revokedLinkCount: existing?.revokedLinkCount || 0,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await setDoc(doc(videosCol(db, uid), id), record, { merge: true });
  return record;
};

/**
 * Removes a video from the DriveUnify Video Streaming library.
 * NEVER deletes the original file in Google Drive.
 */
export const removeStreamingVideo = async (db, uid, videoId) => {
  if (!db || !uid || !videoId) return;
  await deleteDoc(doc(videosCol(db, uid), videoId));
};

export const listStreamingLinksForUser = async (db, uid, { pageSize = 100 } = {}) => {
  if (!db || !uid) return [];
  const snap = await getDocs(query(linksCol(db, uid), orderBy('createdAt', 'desc'), limit(pageSize)));
  return snap.docs.map((d) => d.data());
};

export const listStreamingLinksForVideo = async (db, uid, videoId) => {
  if (!db || !uid || !videoId) return [];
  const snap = await getDocs(
    query(linksCol(db, uid), where('videoId', '==', videoId), orderBy('createdAt', 'desc'), limit(50))
  );
  return snap.docs.map((d) => d.data());
};
