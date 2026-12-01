import { getDocmentObj } from '@ranuts/shared/store';
import { loadXlsxLibrary } from '@ranuts/converter';
import { onCreateNew, openDocumentFromUrl, openLocalFile } from './document';
import { requestSaveDocument, getSavedFileMimeType } from './onlyoffice-editor';
import { onUnsavedChangesChange } from './unsaved-guard';
import { setShellViewMode, startPresentation } from './editor-shell';
import { hideControlPanel } from './ui';

const CHANNEL = 'driveunify-office';

const BRIDGE_MIME_BY_EXT: Record<string, string> = {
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
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  md: 'text/markdown',
  zip: 'application/zip',
};

const SHEETJS_EXPORT_TARGETS = new Set(['tsv', 'html', 'json', 'xml']);

type IncomingMessage =
  | {
      channel: typeof CHANNEL;
      type: 'LOAD_FILE';
      requestId?: string;
      payload: {
        buffer: ArrayBuffer;
        fileName: string;
        mimeType?: string;
        readOnly?: boolean;
        present?: boolean;
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'CREATE_NEW';
      requestId?: string;
      payload: {
        docType: 'docx' | 'xlsx' | 'pptx' | 'pdf';
        fileName?: string;
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'LOAD_URL';
      requestId?: string;
      payload: {
        url: string;
        fileName?: string;
        readOnly?: boolean;
        present?: boolean;
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'REQUEST_SAVE';
      requestId?: string;
      payload?: {
        targetExt?: string;
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'SET_THEME';
      requestId?: string;
      payload: {
        theme: 'light' | 'dark';
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'SET_SHELL_MODE';
      requestId?: string;
      payload: {
        mode: 'simple' | 'advanced';
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'START_PRESENT';
      requestId?: string;
    };

function postToParent(message: Record<string, unknown>, transfer?: Transferable[]): void {
  if (window.parent === window) return;
  try {
    window.parent.postMessage(
      { channel: CHANNEL, ...message },
      window.location.origin,
      transfer,
    );
  } catch {
    window.parent.postMessage({ channel: CHANNEL, ...message }, '*');
  }
}

function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : 'docx';
}

function getDocumentType(ext: string): 'word' | 'cell' | 'slide' | 'pdf' {
  if (['xlsx', 'xls', 'csv', 'ods', 'xltx', 'xlsm', 'tsv'].includes(ext)) return 'cell';
  if (['pptx', 'ppt', 'odp', 'potx', 'ppsx', 'pptm'].includes(ext)) return 'slide';
  if (ext === 'pdf') return 'pdf';
  return 'word';
}

function replaceExtension(fileName: string, newExt: string): string {
  const cleanExt = newExt.trim().toLowerCase().replace(/^\./, '');
  const outputExt = cleanExt === 'pdfa' ? 'pdf' : cleanExt;
  const base = (fileName || 'document').replace(/\.[^/.]+$/, '');
  return `${base}.${outputExt}`;
}

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnIndexToLetter(index: number): string {
  let n = index + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

async function convertXlsxToClientFormat(
  xlsxBuffer: ArrayBuffer,
  baseFileName: string,
  targetExt: string,
): Promise<{ buffer: ArrayBuffer; fileName: string; mimeType: string }> {
  const XLSX = await loadXlsxLibrary();
  const workbook = XLSX.read(new Uint8Array(xlsxBuffer), { type: 'array' });
  const sheetNames: string[] = workbook.SheetNames || [];
  const firstSheet = sheetNames.length > 0 ? workbook.Sheets[sheetNames[0]!] : null;
  const encoder = new TextEncoder();
  const fileName = replaceExtension(baseFileName, targetExt);
  const mimeType = BRIDGE_MIME_BY_EXT[targetExt] || 'application/octet-stream';

  if (targetExt === 'tsv') {
    const tsvText = firstSheet ? XLSX.utils.sheet_to_csv(firstSheet, { FS: '\t' }) : '';
    const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
    const textBytes = encoder.encode(tsvText);
    const merged = new Uint8Array(bom.length + textBytes.length);
    merged.set(bom, 0);
    merged.set(textBytes, bom.length);
    return { buffer: merged.buffer, fileName, mimeType };
  }

  if (targetExt === 'html') {
    const sections = sheetNames
      .map((name) => {
        const ws = workbook.Sheets[name];
        const tableHtml = ws ? XLSX.utils.sheet_to_html(ws, { editable: false }) : '';
        return `<section><h2>${escapeXml(name)}</h2>${tableHtml}</section>`;
      })
      .join('\n');
    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeXml(baseFileName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #111827; }
  h2 { font-size: 1.1rem; margin: 20px 0 8px; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 24px; font-size: 0.9rem; }
  th, td { border: 1px solid #d1d5db; padding: 6px 10px; text-align: left; }
  tr:nth-child(even) td { background: #f9fafb; }
</style>
</head>
<body>
${sections}
</body>
</html>`;
    const bytes = encoder.encode(htmlDoc);
    return { buffer: bytes.buffer, fileName, mimeType };
  }

  if (targetExt === 'json') {
    let payload: unknown;
    if (sheetNames.length <= 1) {
      payload = firstSheet ? XLSX.utils.sheet_to_json(firstSheet, { defval: '' }) : [];
    } else {
      const sheetsObj: Record<string, unknown> = {};
      for (const name of sheetNames) {
        const ws = workbook.Sheets[name];
        sheetsObj[name] = ws ? XLSX.utils.sheet_to_json(ws, { defval: '' }) : [];
      }
      payload = sheetsObj;
    }
    const bytes = encoder.encode(JSON.stringify(payload, null, 2));
    return { buffer: bytes.buffer, fileName, mimeType };
  }

  // XML
  const sheetXml = sheetNames
    .map((name) => {
      const ws = workbook.Sheets[name];
      const rows: unknown[][] = ws ? XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) : [];
      const rowsXml = rows
        .map((row, rowIdx) => {
          const cellsXml = (Array.isArray(row) ? row : [])
            .map((cell, colIdx) => `      <cell col="${columnIndexToLetter(colIdx)}">${escapeXml(cell)}</cell>`)
            .join('\n');
          return `    <row index="${rowIdx + 1}">\n${cellsXml}\n    </row>`;
        })
        .join('\n');
      return `  <sheet name="${escapeXml(name)}">\n${rowsXml}\n  </sheet>`;
    })
    .join('\n');
  const xmlDoc = `<?xml version="1.0" encoding="UTF-8"?>\n<workbook>\n${sheetXml}\n</workbook>\n`;
  const bytes = encoder.encode(xmlDoc);
  return { buffer: bytes.buffer, fileName, mimeType };
}

export function isDriveUnifyEmbed(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get('embed') === 'driveunify' || window.parent !== window;
}

export function initDriveUnifyBridge(): void {
  if (!isDriveUnifyEmbed()) return;

  document.body.classList.add('opening-document', 'driveunify-embed');
  hideControlPanel();

  // Forward dirty state changes to parent
  onUnsavedChangesChange((dirty: boolean) => {
    postToParent({
      type: 'DOCUMENT_DIRTY',
      payload: { dirty },
    });
  });

  window.addEventListener('message', async (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data as IncomingMessage | undefined;
    if (!data || data.channel !== CHANNEL) return;

    const requestId = data.requestId;

    try {
      switch (data.type) {
        case 'LOAD_FILE': {
          const { buffer, fileName, mimeType, readOnly, present } = data.payload;
          const file = new File([buffer], fileName, {
            type: mimeType || 'application/octet-stream',
          });
          await openLocalFile(file, { readonly: Boolean(readOnly) });
          const fileType = getFileExtension(fileName);
          postToParent({
            type: 'DOCUMENT_LOADED',
            requestId,
            payload: {
              fileName,
              fileType,
              documentType: getDocumentType(fileType),
            },
          });
          if (present) startPresentation();
          break;
        }

        case 'CREATE_NEW': {
          const { docType, fileName } = data.payload;
          await onCreateNew(`.${docType}`);
          const resolvedName = fileName || `Untitled.${docType}`;
          postToParent({
            type: 'DOCUMENT_LOADED',
            requestId,
            payload: {
              fileName: resolvedName,
              fileType: docType,
              documentType: getDocumentType(docType),
            },
          });
          break;
        }

        case 'LOAD_URL': {
          const { url, fileName, readOnly, present } = data.payload;
          await openDocumentFromUrl(url, fileName, { readonly: Boolean(readOnly) });
          const resolvedName = fileName || url.split('/').pop()?.split('?')[0] || 'document.docx';
          const fileType = getFileExtension(resolvedName);
          postToParent({
            type: 'DOCUMENT_LOADED',
            requestId,
            payload: {
              fileName: resolvedName,
              fileType,
              documentType: getDocumentType(fileType),
            },
          });
          if (present) startPresentation();
          break;
        }

        case 'REQUEST_SAVE': {
          const activeName = getDocmentObj()?.fileName || 'document.docx';
          const sourceExt = getFileExtension(activeName);
          const sourceDocType = getDocumentType(sourceExt);
          const rawTargetExt = data.payload?.targetExt?.trim().toLowerCase().replace(/^\./, '');
          const requestedExt = rawTargetExt || sourceExt || 'docx';

          // Client-side SheetJS conversions for spreadsheet formats not natively emitted by x2t/OnlyOffice
          if (sourceDocType === 'cell' && SHEETJS_EXPORT_TARGETS.has(requestedExt)) {
            const xlsxFile = await requestSaveDocument('XLSX');
            const xlsxBuffer = await xlsxFile.arrayBuffer();
            const converted = await convertXlsxToClientFormat(xlsxBuffer, activeName, requestedExt);
            postToParent(
              {
                type: 'SAVE_RESULT',
                requestId,
                payload: converted,
              },
              [converted.buffer],
            );
            break;
          }

          const savedFile = await requestSaveDocument(requestedExt.toUpperCase());
          const buffer = await savedFile.arrayBuffer();
          const savedExt = getFileExtension(savedFile.name);
          const isZipBundle =
            savedExt === 'zip' || savedFile.type === 'application/zip' || savedFile.type === 'application/x-zip-compressed';
          const finalExt = isZipBundle ? 'zip' : requestedExt === 'pdfa' ? 'pdf' : requestedExt;
          const finalName = replaceExtension(activeName, finalExt);
          const mimeType =
            BRIDGE_MIME_BY_EXT[finalExt] ||
            (savedFile.type && savedFile.type !== 'application/octet-stream' ? savedFile.type : '') ||
            getSavedFileMimeType(finalName);

          postToParent(
            {
              type: 'SAVE_RESULT',
              requestId,
              payload: {
                buffer,
                fileName: finalName,
                mimeType,
              },
            },
            [buffer],
          );
          break;
        }

        case 'SET_THEME': {
          const { theme } = data.payload;
          try {
            localStorage.setItem('ran-theme', theme);
          } catch {
            // ignore storage errors
          }
          document.documentElement.setAttribute('data-ran-theme', theme);
          document.documentElement.setAttribute('theme', theme);
          break;
        }

        case 'SET_SHELL_MODE': {
          const { mode } = data.payload;
          setShellViewMode(mode);
          postToParent({
            type: 'SHELL_MODE_CHANGED',
            requestId,
            payload: { mode },
          });
          break;
        }

        case 'START_PRESENT': {
          startPresentation();
          break;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      postToParent({
        type: 'ERROR',
        requestId,
        payload: { message },
      });
    }
  });

  postToParent({ type: 'ENGINE_READY' });
}
