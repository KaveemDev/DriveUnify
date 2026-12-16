import { getAccountId } from '../utils/helpers.js';

// Google Drive API Scopes
export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

// File MIME type categories
export const FILE_MIME_TYPES = {
  folder: ['application/vnd.google-apps.folder'],
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp', 'image/tiff'],
  video: [
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',
    'video/x-m4v',
    'video/3gpp',
    'video/webm',
    'video/ogg',
    'application/vnd.google-apps.video',
  ],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/aac', 'application/vnd.google-apps.audio'],
  pdf: ['application/pdf'],
  doc: [
    'application/vnd.google-apps.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  sheet: [
    'application/vnd.google-apps.spreadsheet',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
  ],
  slide: [
    'application/vnd.google-apps.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  code: [
    'text/javascript', 'text/typescript', 'text/html', 'text/css', 'application/json',
    'text/xml', 'application/xml', 'text/x-python', 'text/x-java-source', 'text/x-c',
    'text/x-c++', 'text/x-ruby', 'text/x-go', 'text/x-rust', 'text/plain',
  ],
  archive: [
    'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed',
    'application/x-tar', 'application/gzip', 'application/x-bzip2',
  ],
};

export const getMimeTypeCategory = (mimeType) => {
  for (const [category, types] of Object.entries(FILE_MIME_TYPES)) {
    if (types.includes(mimeType)) return category;
  }
  return 'other';
};

// Upload limits
export const UPLOAD_MAX_SIZE = 5 * 1024 * 1024 * 1024; // 5GB in bytes
export const MULTIPART_UPLOAD_THRESHOLD = 5 * 1024 * 1024; // 5MB

// Pagination
export const ITEMS_PER_PAGE = 50;

// View modes
export const VIEW_MODES = {
  GRID: 'grid',
  LIST: 'list',
};

// Sort options
export const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'modifiedTime', label: 'Date Modified' },
  { value: 'size', label: 'Size' },
  { value: 'mimeType', label: 'Type' },
];

// Google Drive API base URL
export const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
export const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

// Default file fields to fetch from Drive API
export const DEFAULT_FILE_FIELDS =
  'id,name,mimeType,size,md5Checksum,modifiedTime,createdTime,parents,iconLink,thumbnailLink,shared,starred,trashed,capabilities,owners,webViewLink,webContentLink';

// Bounded chunk size for cross-drive streaming (8 MiB = 32 * 256 KiB)
export const TRANSFER_CHUNK_SIZE = 8 * 1024 * 1024;

// Account colors for avatars
export const ACCOUNT_COLORS = [
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#10b981', // emerald
  '#3b82f6', // blue
  '#14b8a6', // teal
];

// Keyed by provider + email so a Drive and a Dropbox on the same email get different colors.
// Accepts an account, a file (accountEmail) or a plain string key.
export const getAccountColor = (account) => {
  const key = typeof account === 'string'
    ? account
    : getAccountId({ provider: account?.provider, email: account?.email ?? account?.accountEmail });
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  return ACCOUNT_COLORS[Math.abs(hash) % ACCOUNT_COLORS.length];
};
