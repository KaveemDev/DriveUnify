/**
 * Supported video formats, browser compatibility metadata, HTML5 embed builder,
 * and actionable error formatting for DriveUnify Video Streaming.
 */

export const SUPPORTED_VIDEO_FORMATS = [
  {
    ext: 'mp4',
    mimeType: 'video/mp4',
    label: 'MP4',
    compatibility: 'high',
    warning: null,
  },
  {
    ext: 'webm',
    mimeType: 'video/webm',
    label: 'WebM',
    compatibility: 'high',
    warning: null,
  },
  {
    ext: 'm4v',
    mimeType: 'video/x-m4v',
    label: 'M4V',
    compatibility: 'medium',
    warning: 'M4V playback varies across browsers. MP4 (H.264/AAC) is recommended for widest compatibility.',
  },
  {
    ext: 'ogv',
    mimeType: 'video/ogg',
    label: 'OGV',
    compatibility: 'medium',
    warning: 'OGV is not supported in Safari or iOS browsers. MP4 (H.264/AAC) is recommended.',
  },
  {
    ext: 'mov',
    mimeType: 'video/quicktime',
    label: 'MOV',
    compatibility: 'limited',
    warning: 'MOV has limited browser support outside Safari unless encoded with H.264/AAC.',
  },
  {
    ext: 'mkv',
    mimeType: 'video/x-matroska',
    label: 'MKV',
    compatibility: 'limited',
    warning: 'MKV has limited native HTML5 <video> support. MP4 (H.264/AAC) is recommended.',
  },
  {
    ext: 'avi',
    mimeType: 'video/x-msvideo',
    label: 'AVI',
    compatibility: 'limited',
    warning: 'Most modern browsers cannot play AVI files natively in HTML5 <video>.',
  },
  {
    ext: '3gp',
    mimeType: 'video/3gpp',
    label: '3GP',
    compatibility: 'limited',
    warning: '3GP has limited desktop browser playback support.',
  },
];

export const VIDEO_FILE_ACCEPT = SUPPORTED_VIDEO_FORMATS.map((f) => `.${f.ext},${f.mimeType}`).join(',');

const BY_MIME = new Map(SUPPORTED_VIDEO_FORMATS.map((f) => [f.mimeType, f]));
const BY_EXT = new Map(SUPPORTED_VIDEO_FORMATS.map((f) => [f.ext, f]));

export const getVideoFormatInfo = (mimeType = '', fileName = '') => {
  const normalizedMime = String(mimeType).toLowerCase().trim();
  const ext = String(fileName).split('.').pop()?.toLowerCase() || '';

  const match = BY_MIME.get(normalizedMime) || BY_EXT.get(ext);
  if (match) {
    return {
      supported: true,
      ext: match.ext,
      mimeType: normalizedMime || match.mimeType,
      label: match.label,
      compatibility: match.compatibility,
      warning: match.warning,
    };
  }

  return {
    supported: false,
    ext: ext || 'unknown',
    mimeType: normalizedMime || 'application/octet-stream',
    label: ext ? ext.toUpperCase() : 'Video',
    compatibility: 'limited',
    warning: 'This format is not in the supported HTML5 video list and may not play in browsers.',
  };
};

export const isSupportedVideoFile = (file) => {
  if (!file) return false;
  return getVideoFormatInfo(file.type || file.mimeType, file.name).supported;
};

const escapeHtmlAttr = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export const buildEmbedCode = (streamUrl, mimeType = 'video/mp4', { width = '100%', responsive = false } = {}) => {
  const safeUrl = escapeHtmlAttr(streamUrl);
  const safeMime = escapeHtmlAttr(mimeType || 'video/mp4');
  const safeWidth = escapeHtmlAttr(width || '100%');

  const videoTag = `<video controls width="${safeWidth}" preload="metadata" crossorigin="anonymous">
  <source
    src="${safeUrl}"
    type="${safeMime}"
  />
  Your browser does not support HTML5 video.
</video>`;

  if (!responsive) return videoTag;

  return `<div style="position: relative; width: 100%; max-width: ${safeWidth}; aspect-ratio: 16 / 9; background: #000;">
  <video controls preload="metadata" crossorigin="anonymous" style="width: 100%; height: 100%; object-fit: contain;">
    <source
      src="${safeUrl}"
      type="${safeMime}"
    />
    Your browser does not support HTML5 video.
  </video>
</div>`;
};

export const DEFAULT_STREAM_RESOLVER_BASE =
  'https://us-central1-drivehub-dddd8.cloudfunctions.net/resolveStreamVideo';

export const normalizeStreamUrl = (url, configuredBase) => {
  if (!url) return url;
  const base = (configuredBase || DEFAULT_STREAM_RESOLVER_BASE).replace(/\/+$/, '');
  const prefix = 'https://stream.driveunify.com';
  if (url.startsWith(`${prefix}/`) && base !== prefix) {
    return `${base}${url.slice(prefix.length)}`;
  }
  return url;
};

export const formatStreamingError = (err) => {
  const code = err?.code || '';
  const msg = err?.message || 'An unexpected error occurred.';

  if (code === 'functions/unauthenticated' || msg.toLowerCase().includes('reconnect')) {
    return 'Google Drive account is disconnected or authorization expired. Please reconnect your account.';
  }
  if (code === 'functions/not-found') {
    return msg;
  }
  if (code === 'functions/permission-denied') {
    return msg;
  }
  if (code === 'functions/resource-exhausted') {
    return 'Google Drive API rate limit reached. Please wait a moment and try again.';
  }
  if (code === 'functions/failed-precondition') {
    return msg;
  }
  return msg;
};
