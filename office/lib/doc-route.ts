/**
 * Document URLs: `/{type}/{mode}/{id}` — `/docx/editor/mhr2001425` edits,
 * `/docx/present/mhr2001425` opens the same document read-only. The reserved id
 * `new` (editor only) starts a blank document and is replaced by a real id.
 */
export type DocType = 'docx' | 'xlsx' | 'pptx' | 'pdf';
export type DocMode = 'editor' | 'present';

export const NEW_DOC_ID = 'new';
export const DOC_ROUTE_PATTERN = /^\/(docx|xlsx|pptx|pdf)\/(editor|present)\/([^/]+)\/?$/;

const EXT_TYPE: Record<string, DocType> = {
  docx: 'docx',
  doc: 'docx',
  odt: 'docx',
  rtf: 'docx',
  txt: 'docx',
  xlsx: 'xlsx',
  xls: 'xlsx',
  ods: 'xlsx',
  csv: 'xlsx',
  pptx: 'pptx',
  ppt: 'pptx',
  odp: 'pptx',
  pdf: 'pdf',
};

export function parseDocRoute(pathname: string): { type: DocType; mode: DocMode; id: string } | null {
  const m = DOC_ROUTE_PATTERN.exec(pathname);
  if (!m) return null;
  try {
    return { type: m[1] as DocType, mode: m[2] as DocMode, id: decodeURIComponent(m[3]) };
  } catch {
    return null;
  }
}

export const docRoute = (type: DocType, mode: DocMode, id: string): string =>
  `/${type}/${mode}/${encodeURIComponent(id)}`;

/** Editor type for a file name or bare extension, `undefined` when unknown. */
export const docTypeFromName = (name: string): DocType | undefined => EXT_TYPE[name.split('.').pop()!.toLowerCase()];
