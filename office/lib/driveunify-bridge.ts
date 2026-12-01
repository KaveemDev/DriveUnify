import { getDocmentObj } from '@ranuts/shared/store';
import { onCreateNew, openDocumentFromUrl, openLocalFile } from './document';
import { requestSaveDocument, getSavedFileMimeType } from './onlyoffice-editor';
import { onUnsavedChangesChange } from './unsaved-guard';
import { hideControlPanel } from './ui';

const CHANNEL = 'driveunify-office';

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
      };
    }
  | {
      channel: typeof CHANNEL;
      type: 'REQUEST_SAVE';
      requestId?: string;
    }
  | {
      channel: typeof CHANNEL;
      type: 'SET_THEME';
      requestId?: string;
      payload: {
        theme: 'light' | 'dark';
      };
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
  if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) return 'cell';
  if (['pptx', 'ppt', 'odp'].includes(ext)) return 'slide';
  if (ext === 'pdf') return 'pdf';
  return 'word';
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
          const { buffer, fileName, mimeType, readOnly } = data.payload;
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
          const { url, fileName, readOnly } = data.payload;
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
          break;
        }

        case 'REQUEST_SAVE': {
          const activeName = getDocmentObj()?.fileName || 'document.docx';
          const targetExt = getFileExtension(activeName).toUpperCase();
          const savedFile = await requestSaveDocument(targetExt);
          const buffer = await savedFile.arrayBuffer();
          const mimeType = savedFile.type || getSavedFileMimeType(savedFile.name);
          postToParent(
            {
              type: 'SAVE_RESULT',
              requestId,
              payload: {
                buffer,
                fileName: savedFile.name,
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
