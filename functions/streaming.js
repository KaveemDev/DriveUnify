/**
 * DriveUnify Video Streaming – Cloud Functions helpers & handlers
 *
 * Free-plan direct delivery architecture:
 *   - No video bytes ever pass through DriveUnify.
 *   - createStreamingLink: validates ownership, sets Google Drive `anyone` (`reader`)
 *     permission, stores SHA-256 token hash, returns branded URL.
 *   - revokeStreamingLink: marks link revoked and removes only the DriveUnify-created
 *     permission if no other active link uses it.
 *   - resolveStreamVideo: validates token, checks status/expiry, and issues a 302
 *     redirect to Google Drive's direct download URL (`drive.usercontent.google.com`).
 */

const crypto = require('node:crypto');
const { HttpsError } = require('firebase-functions/v2/https');

const TOKEN_REGEX = /^[A-Za-z0-9_-]{16,64}$/;
const DEFAULT_STREAM_BASE_URL = 'https://us-central1-drivehub-dddd8.cloudfunctions.net/resolveStreamVideo';

const generatePublicToken = () => crypto.randomBytes(18).toString('base64url');

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const maskToken = (token) => {
  if (!token || token.length < 8) return '****';
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
};

const buildDirectDeliveryUrl = (driveFileId) =>
  `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveFileId)}&export=download&confirm=t`;

const buildBrandedStreamUrl = (token, baseUrl) => {
  const base = (baseUrl || process.env.STREAM_BASE_URL || DEFAULT_STREAM_BASE_URL).replace(/\/+$/, '');
  return `${base}/video/${token}`;
};

const extractTokenFromRequest = (req) => {
  if (req?.query?.token && typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  const rawPath = (req?.path || req?.url || '').split('?')[0];
  const segments = rawPath.split('/').filter(Boolean);
  if (segments.length === 0) return null;
  if (segments[0] === 'video' && segments[1]) return segments[1].trim();
  return segments[segments.length - 1].trim();
};

const classifyDrivePermissionError = (err) => {
  const status = err?.code || err?.response?.status;
  const reason = err?.response?.data?.error?.errors?.[0]?.reason || '';
  const msg = `${err?.response?.data?.error?.message || err?.message || ''}`.toLowerCase();

  if (status === 404 || reason === 'notFound') {
    return new HttpsError('not-found', 'The source video was not found in Google Drive. It may have been deleted.');
  }
  if (status === 401 || reason === 'authError' || msg.includes('invalid_grant')) {
    return new HttpsError('unauthenticated', 'Google Drive authorization expired or was revoked. Please reconnect your account.');
  }
  if (status === 429 || reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
    return new HttpsError('resource-exhausted', 'Google Drive API rate limit reached. Please wait a moment and try again.');
  }
  if (
    status === 403 &&
    (reason === 'domainPolicy' ||
      reason === 'cannotShareOutsideDomain' ||
      msg.includes('domain policy') ||
      msg.includes('cannot share') ||
      msg.includes('publicly'))
  ) {
    return new HttpsError(
      'permission-denied',
      'Public sharing is disabled by your Google Workspace administrator or Shared Drive policy.'
    );
  }
  if (status === 403 || reason === 'insufficientFilePermissions' || reason === 'forbidden') {
    return new HttpsError(
      'permission-denied',
      'You do not have permission to share this video publicly on Google Drive.'
    );
  }
  return new HttpsError('internal', err?.message || 'Failed to configure Google Drive public sharing.');
};

const createResolveStreamHandler = ({ db, now = () => Date.now() }) => async (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  });

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'method_not_allowed', message: 'Only GET and HEAD are supported.' });
    return;
  }

  const token = extractTokenFromRequest(req);
  if (!token || !TOKEN_REGEX.test(token)) {
    res.status(404).json({ error: 'not_found', message: 'Streaming link not found.' });
    return;
  }

  try {
    const tokenHash = hashToken(token);
    const snap = await db.doc(`streaming_links/${tokenHash}`).get();

    if (!snap.exists) {
      res.status(404).json({ error: 'not_found', message: 'Streaming link not found.' });
      return;
    }

    const data = snap.data();
    if (data.status !== 'active') {
      res.status(410).json({ error: 'revoked', message: 'This streaming link has been revoked.' });
      return;
    }

    if (data.expiresAt && Number(data.expiresAt) <= now()) {
      res.status(410).json({ error: 'expired', message: 'This streaming link has expired.' });
      return;
    }

    const deliveryUrl = buildDirectDeliveryUrl(data.driveFileId);
    res.set({
      'Cache-Control': 'private, no-store, max-age=0',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      Location: deliveryUrl,
    });
    res.status(302).send('');
  } catch (err) {
    console.error('[resolveStreamVideo] Error:', err?.message || err);
    res.status(500).json({ error: 'internal_error', message: 'Unable to resolve streaming link.' });
  }
};

const createStreamingLinkHandler = ({
  db,
  admin,
  google,
  getOAuth2Client,
  sanitizeEmail,
  requireAuth,
  now = () => Date.now(),
}) => async (request) => {
  const uid = requireAuth(request);
  const { videoId, driveFileId, accountEmail, confirmPublicSharing, expiresAt = null } = request.data || {};

  if (!videoId || !driveFileId || !accountEmail) {
    throw new HttpsError('invalid-argument', 'videoId, driveFileId, and accountEmail are required.');
  }
  if (confirmPublicSharing !== true) {
    throw new HttpsError(
      'failed-precondition',
      'Explicit confirmation is required to enable public Google Drive sharing.'
    );
  }

  const nowMs = now();
  if (expiresAt !== null && expiresAt !== undefined) {
    const exp = Number(expiresAt);
    if (!Number.isFinite(exp) || exp <= nowMs) {
      throw new HttpsError('invalid-argument', 'expiresAt must be a valid future timestamp.');
    }
  }

  const emailId = sanitizeEmail(accountEmail);
  const tokenSnap = await db.doc(`drive_tokens/${uid}/accounts/${emailId}`).get();
  if (!tokenSnap.exists || !tokenSnap.data()?.refreshToken || tokenSnap.data()?.invalid) {
    throw new HttpsError(
      'failed-precondition',
      'Google Drive account is disconnected. Please reconnect it and try again.'
    );
  }

  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: tokenSnap.data().refreshToken });
  const drive = google.drive({ version: 'v3', auth: oauth2Client });

  let fileData;
  try {
    const fileRes = await drive.files.get({
      fileId: driveFileId,
      fields: 'id,name,mimeType,size,trashed,capabilities,webViewLink,webContentLink,thumbnailLink,modifiedTime',
      supportsAllDrives: true,
    });
    fileData = fileRes.data;
  } catch (err) {
    throw classifyDrivePermissionError(err);
  }

  if (!fileData || fileData.trashed) {
    throw new HttpsError('not-found', 'The source video was deleted or moved to trash in Google Drive.');
  }
  if (fileData.capabilities && fileData.capabilities.canShare === false) {
    throw new HttpsError(
      'permission-denied',
      'You do not have permission to share this file publicly. It may be restricted by Google Workspace or Shared Drive policies.'
    );
  }

  let googlePermissionId = null;
  let preExistingPublicPermission = false;
  try {
    const permList = await drive.permissions.list({
      fileId: driveFileId,
      fields: 'permissions(id,type,role)',
      supportsAllDrives: true,
    });
    const existingAnyone = (permList.data?.permissions || []).find((p) => p.type === 'anyone');
    if (existingAnyone) {
      preExistingPublicPermission = true;
    } else {
      const created = await drive.permissions.create({
        fileId: driveFileId,
        supportsAllDrives: true,
        fields: 'id,type,role',
        requestBody: { type: 'anyone', role: 'reader' },
      });
      googlePermissionId = created.data?.id || null;
    }
  } catch (err) {
    throw classifyDrivePermissionError(err);
  }

  const token = generatePublicToken();
  const tokenHash = hashToken(token);
  const linkId = crypto.randomUUID();
  const publicUrl = buildBrandedStreamUrl(token);
  const tokenPreview = maskToken(token);
  const normalizedExpiry = expiresAt ? Number(expiresAt) : null;

  const batch = db.batch();
  batch.set(db.doc(`streaming_links/${tokenHash}`), {
    linkId,
    videoId,
    userId: uid,
    driveFileId,
    mimeType: fileData.mimeType || 'video/mp4',
    deliveryMethod: 'direct',
    status: 'active',
    expiresAt: normalizedExpiry,
    createdAt: nowMs,
    revokedAt: null,
  });

  batch.set(db.doc(`users/${uid}/streaming_links/${linkId}`), {
    id: linkId,
    videoId,
    userId: uid,
    provider: 'google_drive',
    providerAccountId: emailId,
    accountEmail,
    driveFileId,
    publicTokenHash: tokenHash,
    publicUrl,
    tokenPreview,
    deliveryMethod: 'direct',
    status: 'active',
    googlePermissionId,
    preExistingPublicPermission,
    expiresAt: normalizedExpiry,
    createdAt: nowMs,
    revokedAt: null,
  });

  const videoRef = db.doc(`users/${uid}/streaming_videos/${videoId}`);
  const videoSnap = await videoRef.get();
  if (videoSnap.exists) {
    batch.set(
      videoRef,
      {
        status: 'active',
        activeLinkCount: admin.firestore.FieldValue.increment(1),
        updatedAt: nowMs,
      },
      { merge: true }
    );
  }

  await batch.commit();

  return {
    linkId,
    publicUrl,
    tokenPreview,
    status: 'active',
    deliveryMethod: 'direct',
    preExistingPublicPermission,
    expiresAt: normalizedExpiry,
    createdAt: nowMs,
  };
};

const revokeStreamingLinkHandler = ({
  db,
  admin,
  google,
  getOAuth2Client,
  sanitizeEmail,
  requireAuth,
  now = () => Date.now(),
}) => async (request) => {
  const uid = requireAuth(request);
  const { linkId } = request.data || {};
  if (!linkId) {
    throw new HttpsError('invalid-argument', 'linkId is required.');
  }

  const linkRef = db.doc(`users/${uid}/streaming_links/${linkId}`);
  const linkSnap = await linkRef.get();
  if (!linkSnap.exists) {
    throw new HttpsError('not-found', 'Streaming link not found.');
  }

  const link = linkSnap.data();
  if (link.status === 'revoked') {
    return {
      revoked: true,
      alreadyRevoked: true,
      permissionRemoved: false,
      preExistingPublicPermission: Boolean(link.preExistingPublicPermission),
      warning: null,
    };
  }

  const nowMs = now();
  const batch = db.batch();
  batch.update(linkRef, {
    status: 'revoked',
    revokedAt: nowMs,
    publicUrl: null,
  });

  if (link.publicTokenHash) {
    batch.set(
      db.doc(`streaming_links/${link.publicTokenHash}`),
      { status: 'revoked', revokedAt: nowMs },
      { merge: true }
    );
  }

  if (link.videoId) {
    const videoRef = db.doc(`users/${uid}/streaming_videos/${link.videoId}`);
    const videoSnap = await videoRef.get();
    if (videoSnap.exists) {
      batch.set(
        videoRef,
        {
          activeLinkCount: admin.firestore.FieldValue.increment(-1),
          revokedLinkCount: admin.firestore.FieldValue.increment(1),
          updatedAt: nowMs,
        },
        { merge: true }
      );
    }
  }

  await batch.commit();

  let permissionRemoved = false;
  let warning = null;

  if (link.googlePermissionId && !link.preExistingPublicPermission) {
    try {
      const otherActive = await db
        .collection(`users/${uid}/streaming_links`)
        .where('driveFileId', '==', link.driveFileId)
        .where('status', '==', 'active')
        .limit(1)
        .get();

      if (otherActive.empty) {
        const emailId = link.providerAccountId || sanitizeEmail(link.accountEmail || '');
        const tokenSnap = emailId ? await db.doc(`drive_tokens/${uid}/accounts/${emailId}`).get() : null;
        if (tokenSnap?.exists && tokenSnap.data()?.refreshToken && !tokenSnap.data()?.invalid) {
          const oauth2Client = getOAuth2Client();
          oauth2Client.setCredentials({ refresh_token: tokenSnap.data().refreshToken });
          const drive = google.drive({ version: 'v3', auth: oauth2Client });
          await drive.permissions.delete({
            fileId: link.driveFileId,
            permissionId: link.googlePermissionId,
            supportsAllDrives: true,
          });
          permissionRemoved = true;
        } else {
          warning = 'Link revoked, but Google Drive account is disconnected so the public permission could not be removed automatically.';
        }
      }
    } catch (err) {
      if (err?.code === 404 || err?.response?.status === 404) {
        permissionRemoved = true;
      } else {
        warning = 'Link revoked, but DriveUnify could not remove the Google Drive public permission automatically.';
      }
    }
  }

  return {
    revoked: true,
    alreadyRevoked: false,
    permissionRemoved,
    preExistingPublicPermission: Boolean(link.preExistingPublicPermission),
    warning,
  };
};

module.exports = {
  TOKEN_REGEX,
  generatePublicToken,
  hashToken,
  maskToken,
  buildDirectDeliveryUrl,
  buildBrandedStreamUrl,
  extractTokenFromRequest,
  classifyDrivePermissionError,
  createResolveStreamHandler,
  createStreamingLinkHandler,
  revokeStreamingLinkHandler,
};
