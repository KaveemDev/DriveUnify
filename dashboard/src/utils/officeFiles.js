const WORD_EXTENSIONS = new Set(['docx', 'doc', 'dotx', 'docm', 'odt', 'rtf', 'txt']);
const CELL_EXTENSIONS = new Set(['xlsx', 'xls', 'xltx', 'xlsm', 'ods', 'csv', 'tsv']);
const SLIDE_EXTENSIONS = new Set(['pptx', 'ppt', 'potx', 'ppsx', 'pptm', 'odp']);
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
  dotx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.template',
  docm: 'application/vnd.ms-word.document.macroEnabled.12',
  odt: 'application/vnd.oasis.opendocument.text',
  rtf: 'application/rtf',
  txt: 'text/plain',
  html: 'text/html',
  epub: 'application/epub+zip',
  fb2: 'application/x-fictionbook+xml',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppt: 'application/vnd.ms-powerpoint',
  potx: 'application/vnd.openxmlformats-officedocument.presentationml.template',
  ppsx: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
  pptm: 'application/vnd.ms-powerpoint.presentation.macroEnabled.12',
  odp: 'application/vnd.oasis.opendocument.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  xltx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.template',
  xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  xml: 'application/xml',
  pdf: 'application/pdf',
  pdfa: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  md: 'text/markdown',
  zip: 'application/zip',
};

export const EXPORT_FORMATS_BY_DOCTYPE = {
  word: [
    { ext: 'docx', label: 'Word Document', description: 'Modern editable Word format (.docx)', badge: 'Default' },
    { ext: 'pdf', label: 'PDF Document', description: 'Portable print-ready document (.pdf)', badge: 'Popular' },
    { ext: 'pdfa', label: 'PDF/A Archival', description: 'Long-term ISO archival PDF (.pdf)' },
    { ext: 'odt', label: 'OpenDocument Text', description: 'Open-source LibreOffice format (.odt)' },
    { ext: 'rtf', label: 'Rich Text Format', description: 'Cross-platform formatted text (.rtf)' },
    { ext: 'txt', label: 'Plain Text', description: 'Unformatted UTF-8 text (.txt)' },
    { ext: 'html', label: 'Web Page', description: 'HTML document for browsers (.html)' },
    { ext: 'epub', label: 'EPUB eBook', description: 'Standard e-reader publication (.epub)' },
    { ext: 'dotx', label: 'Word Template', description: 'Reusable Word template (.dotx)' },
    { ext: 'docm', label: 'Word Macro-Enabled', description: 'Macro-enabled Word document (.docm)' },
    { ext: 'fb2', label: 'FictionBook', description: 'XML-based eBook format (.fb2)' },
  ],
  slide: [
    { ext: 'pptx', label: 'PowerPoint Deck', description: 'Modern editable presentation (.pptx)', badge: 'Default' },
    { ext: 'pdf', label: 'PDF Document', description: 'Fixed-layout slide handout (.pdf)', badge: 'Popular' },
    { ext: 'pdfa', label: 'PDF/A Archival', description: 'Long-term ISO archival PDF (.pdf)' },
    { ext: 'odp', label: 'OpenDocument Deck', description: 'Open-source Impress format (.odp)' },
    { ext: 'potx', label: 'PowerPoint Template', description: 'Reusable slide theme template (.potx)' },
    { ext: 'pptm', label: 'Macro-Enabled Deck', description: 'Macro-enabled presentation (.pptm)' },
    { ext: 'png', label: 'PNG Images', description: 'Lossless slide images (.png / .zip)' },
    { ext: 'jpg', label: 'JPEG Images', description: 'Compressed slide images (.jpg / .zip)' },
  ],
  cell: [
    { ext: 'xlsx', label: 'Excel Workbook', description: 'Modern editable spreadsheet (.xlsx)', badge: 'Default' },
    { ext: 'pdf', label: 'PDF Document', description: 'Print-ready spreadsheet report (.pdf)', badge: 'Popular' },
    { ext: 'pdfa', label: 'PDF/A Archival', description: 'Long-term ISO archival PDF (.pdf)' },
    { ext: 'ods', label: 'OpenDocument Sheet', description: 'Open-source Calc format (.ods)' },
    { ext: 'csv', label: 'CSV (Comma-Separated)', description: 'Universal tabular data (.csv)', badge: 'Data' },
    { ext: 'tsv', label: 'TSV (Tab-Separated)', description: 'Tab-delimited tabular data (.tsv)' },
    { ext: 'xltx', label: 'Excel Template', description: 'Reusable workbook template (.xltx)' },
    { ext: 'xlsm', label: 'Macro-Enabled Sheet', description: 'Macro-enabled workbook (.xlsm)' },
    { ext: 'html', label: 'HTML Table', description: 'Styled web table document (.html)' },
    { ext: 'json', label: 'JSON Data', description: 'Structured rows as JSON (.json)' },
    { ext: 'xml', label: 'XML Data', description: 'Structured workbook XML (.xml)' },
  ],
  pdf: [
    { ext: 'pdf', label: 'PDF Document', description: 'Standard portable PDF (.pdf)', badge: 'Default' },
    { ext: 'docx', label: 'Word Document', description: 'Convert to editable Word (.docx)', badge: 'Editable' },
    { ext: 'txt', label: 'Plain Text', description: 'Extract text content (.txt)' },
    { ext: 'html', label: 'Web Page', description: 'Convert to HTML markup (.html)' },
    { ext: 'png', label: 'PNG Images', description: 'Export pages as PNG (.png / .zip)' },
    { ext: 'jpg', label: 'JPEG Images', description: 'Export pages as JPEG (.jpg / .zip)' },
  ],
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

export const getExportFormatsForFile = (fileOrDocType) => {
  if (typeof fileOrDocType === 'string' && EXPORT_FORMATS_BY_DOCTYPE[fileOrDocType]) {
    return EXPORT_FORMATS_BY_DOCTYPE[fileOrDocType];
  }
  const docType = getOfficeDocType(fileOrDocType);
  return EXPORT_FORMATS_BY_DOCTYPE[docType] || EXPORT_FORMATS_BY_DOCTYPE.word;
};

export const replaceFileExtension = (fileName, newExt) => {
  const cleanExt = String(newExt || '')
    .trim()
    .toLowerCase()
    .replace(/^\./, '');
  const outputExt = cleanExt === 'pdfa' ? 'pdf' : cleanExt;
  const base = (fileName || 'document').replace(/\.[^/.]+$/, '');
  return outputExt ? `${base}.${outputExt}` : base;
};
