import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Loader2 } from 'lucide-react';

const CHANNEL = 'driveunify-office';

export const OfficeEmbed = forwardRef(
  ({ onReady, onDocumentLoaded, onDirtyChange, onShellModeChange, onError, theme = 'light' }, ref) => {
    const iframeRef = useRef(null);
    const [engineReady, setEngineReady] = useState(false);
    const engineReadyRef = useRef(false);
    const pendingQueueRef = useRef([]);
    const pendingRequestsRef = useRef(new Map());
    const reqCounterRef = useRef(0);

    const nextRequestId = () => {
      reqCounterRef.current += 1;
      return `req_${Date.now()}_${reqCounterRef.current}`;
    };

    const postToEngine = useCallback((message, transfer = []) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return false;
      win.postMessage({ channel: CHANNEL, ...message }, window.location.origin, transfer);
      return true;
    }, []);

    const flushQueue = useCallback(() => {
      if (!pendingQueueRef.current.length) return;
      const items = [...pendingQueueRef.current];
      pendingQueueRef.current = [];
      items.forEach(({ message, transfer }) => {
        postToEngine(message, transfer);
      });
    }, [postToEngine]);

    const sendOrQueue = useCallback(
      (message, transfer = []) => {
        if (engineReadyRef.current) {
          postToEngine(message, transfer);
        } else {
          pendingQueueRef.current.push({ message, transfer });
        }
      },
      [postToEngine]
    );

    useEffect(() => {
      if (engineReady) {
        postToEngine({ type: 'SET_THEME', payload: { theme } });
      }
    }, [theme, engineReady, postToEngine]);

    useEffect(() => {
      const handleMessage = (event) => {
        if (event.origin !== window.location.origin) return;
        const data = event.data;
        if (!data || data.channel !== CHANNEL) return;

        switch (data.type) {
          case 'ENGINE_READY': {
            engineReadyRef.current = true;
            setEngineReady(true);
            flushQueue();
            onReady?.();
            break;
          }
          case 'DOCUMENT_LOADED': {
            const pending = data.requestId ? pendingRequestsRef.current.get(data.requestId) : null;
            if (pending) {
              pendingRequestsRef.current.delete(data.requestId);
              pending.resolve(data.payload);
            }
            onDocumentLoaded?.(data.payload);
            break;
          }
          case 'DOCUMENT_DIRTY': {
            onDirtyChange?.(Boolean(data.payload?.dirty));
            break;
          }
          case 'SHELL_MODE_CHANGED': {
            if (data.payload?.mode) onShellModeChange?.(data.payload.mode);
            break;
          }
          case 'SAVE_RESULT': {
            const pending = data.requestId ? pendingRequestsRef.current.get(data.requestId) : null;
            if (pending) {
              pendingRequestsRef.current.delete(data.requestId);
              pending.resolve(data.payload);
            }
            break;
          }
          case 'ERROR': {
            const err = new Error(data.payload?.message || 'DriveUnify Office engine error');
            const pending = data.requestId ? pendingRequestsRef.current.get(data.requestId) : null;
            if (pending) {
              pendingRequestsRef.current.delete(data.requestId);
              pending.reject(err);
            }
            onError?.(err);
            break;
          }
          default:
            break;
        }
      };

      window.addEventListener('message', handleMessage);
      return () => window.removeEventListener('message', handleMessage);
    }, [flushQueue, onReady, onDocumentLoaded, onDirtyChange, onShellModeChange, onError]);

    useImperativeHandle(
      ref,
      () => ({
        isReady: () => engineReadyRef.current,
        loadFile: ({ buffer, fileName, mimeType, readOnly = false, present = false }) =>
          new Promise((resolve, reject) => {
            const requestId = nextRequestId();
            pendingRequestsRef.current.set(requestId, { resolve, reject });
            sendOrQueue({
              type: 'LOAD_FILE',
              requestId,
              payload: { buffer, fileName, mimeType, readOnly, present },
            });
          }),
        createNew: ({ docType, fileName }) =>
          new Promise((resolve, reject) => {
            const requestId = nextRequestId();
            pendingRequestsRef.current.set(requestId, { resolve, reject });
            sendOrQueue({
              type: 'CREATE_NEW',
              requestId,
              payload: { docType, fileName },
            });
          }),
        loadUrl: ({ url, fileName, readOnly = false, present = false }) =>
          new Promise((resolve, reject) => {
            const requestId = nextRequestId();
            pendingRequestsRef.current.set(requestId, { resolve, reject });
            sendOrQueue({
              type: 'LOAD_URL',
              requestId,
              payload: { url, fileName, readOnly, present },
            });
          }),
        setShellMode: (mode) => {
          sendOrQueue({
            type: 'SET_SHELL_MODE',
            payload: { mode },
          });
        },
        startPresent: () => {
          sendOrQueue({
            type: 'START_PRESENT',
          });
        },
        requestSave: (options = {}) =>
          new Promise((resolve, reject) => {
            const requestId = nextRequestId();
            const targetExt = options?.targetExt;
            pendingRequestsRef.current.set(requestId, { resolve, reject });
            sendOrQueue({
              type: 'REQUEST_SAVE',
              requestId,
              ...(targetExt ? { payload: { targetExt } } : {}),
            });
          }),
      }),
      [sendOrQueue]
    );

    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
        {!engineReady && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              background: 'var(--color-bg-base, #0b0f17)',
              color: 'var(--color-text-primary, #f8fafc)',
            }}
          >
            <Loader2 size={28} className="animate-spin" style={{ color: 'var(--color-accent, #6366f1)' }} />
            <div style={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Starting DriveUnify Office engine…
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted, #94a3b8)' }}>
              Running locally in your browser — no upload required
            </div>
          </div>
        )}
        <iframe
          ref={iframeRef}
          src="/office-engine/editor.html?embed=driveunify"
          title="DriveUnify Office Editor"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
            background: '#ffffff',
          }}
          allow="clipboard-read; clipboard-write"
        />
      </div>
    );
  }
);

OfficeEmbed.displayName = 'OfficeEmbed';
