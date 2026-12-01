const WORD_EXTENSIONS = new Set(['docx', 'doc', 'odt', 'rtf', 'txt']);
const CELL_EXTENSIONS = new Set(['xlsx', 'xls', 'ods', 'csv']);
const SLIDE_EXTENSIONS = new Set(['pptx', 'ppt', 'odp']);
const PDF_EXTENSIONS = new Set(['pdf']);

export const GOOGLE_EXPORT_MAP = {
  'application/vnd.google-apps.document': {
    ext: 'docx',
    docType: 'word',
    exportMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  'application/vnd.google-apps.spreadsheet': {
    ext: 'xlsx',
    docType: 'cell',
    exportMimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  'application/vnd.google-apps.presentation': {
    ext: 'pptx',
    docType: 'slide',
    exportMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
};

export const MIME_BY_EXT = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  odt: 'application/vnd.oasis.opendocument.text',
  rtf: 'application/rtf',
  txt: 'text/plain',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  csv: 'text/csv',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppt: 'application/vnd.ms-powerpoint',
  odp: 'application/vnd.oasis.opendocument.presentation',
  pdf: 'application/pdf',
};

export const getOfficeExtension = (file) => {
  if (!file) return '';
  if (typeof file === 'string') {
    const parts = file.toLowerCase().split('.');
    return parts.length > 1 ? parts.pop() : '';
  }
  const googleCfg = GOOGLE_EXPORT_MAP[file.mimeType];
  if (googleCfg) return googleCfg.ext;
  const name = file.name || file.fileName || '';
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
};

export const getGoogleExportConfig = (mimeType) => GOOGLE_EXPORT_MAP[mimeType] || null;

export const getOfficeDocType = (file) => {
  if (!file) return null;
  if (typeof file === 'object' && GOOGLE_EXPORT_MAP[file.mimeType]) {
    return GOOGLE_EXPORT_MAP[file.mimeType].docType;
  }
  const ext = getOfficeExtension(file);
  if (WORD_EXTENSIONS.has(ext)) return 'word';
  if (CELL_EXTENSIONS.has(ext)) return 'cell';
  if (SLIDE_EXTENSIONS.has(ext)) return 'slide';
  if (PDF_EXTENSIONS.has(ext)) return 'pdf';
  return null;
};

export const isOfficeSupportedFile = (file) => getOfficeDocType(file) !== null;
