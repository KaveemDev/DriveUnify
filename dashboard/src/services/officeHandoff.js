const DB_NAME = 'driveunify_office_handoff';
const STORE_NAME = 'pending_files';
const DB_VERSION = 1;

const openHandoffDb = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export const stageHandoffFile = async (file) => {
  const buffer = await file.arrayBuffer();
  const id = `handoff_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const db = await openHandoffDb();

  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      id,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      buffer,
      createdAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return id;
};

export const consumeHandoffFile = async (handoffId) => {
  if (!handoffId) return null;
  const db = await openHandoffDb();

  const record = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(handoffId);
    getReq.onsuccess = () => {
      const val = getReq.result;
      if (val) store.delete(handoffId);
      resolve(val || null);
    };
    getReq.onerror = () => reject(getReq.error);
  });

  if (!record) return null;
  return {
    buffer: record.buffer,
    fileName: record.fileName,
    mimeType: record.mimeType,
  };
};

const HANDOFF_CHANNEL = 'driveunify-landing-handoff';

export const isAllowedHandoffOrigin = (origin) => {
  if (!origin || typeof origin !== 'string') return false;
  if (origin === window.location.origin) return true;
  try {
    const url = new URL(origin);
    if (
      url.protocol === 'https:' &&
      (url.hostname === 'driveunify.com' || url.hostname.endsWith('.driveunify.com'))
    ) {
      return true;
    }
    if (
      url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

export const subscribeLandingHandoff = (onPayload) => {
  const seenHandoffIds = new Set();

  if (window.opener && !window.opener.closed) {
    try {
      window.opener.postMessage({ channel: HANDOFF_CHANNEL, type: 'READY' }, '*');
    } catch {
      // ignore cross-origin opener errors
    }
  }

  const handler = (event) => {
    if (!isAllowedHandoffOrigin(event.origin)) return;
    const data = event.data;
    if (!data || data.channel !== HANDOFF_CHANNEL) return;

    const replyTarget = event.origin || '*';

    if (data.type === 'PING') {
      try {
        event.source?.postMessage({ channel: HANDOFF_CHANNEL, type: 'READY' }, replyTarget);
      } catch {
        // ignore
      }
      return;
    }

    const rawFiles =
      Array.isArray(data.files) && data.files.length > 0
        ? data.files
        : data.buffer && data.fileName
          ? [{ buffer: data.buffer, fileName: data.fileName, mimeType: data.mimeType }]
          : [];

    const files = rawFiles
      .filter((f) => f && f.buffer && f.fileName)
      .map((f) => ({
        buffer: f.buffer,
        fileName: f.fileName,
        mimeType: f.mimeType || 'application/octet-stream',
      }));

    if (files.length === 0) return;

    if (data.handoffId) {
      if (seenHandoffIds.has(data.handoffId)) {
        try {
          event.source?.postMessage(
            { channel: HANDOFF_CHANNEL, type: 'ACK', handoffId: data.handoffId },
            replyTarget
          );
        } catch {
          // ignore
        }
        return;
      }
      seenHandoffIds.add(data.handoffId);
    }

    try {
      event.source?.postMessage(
        { channel: HANDOFF_CHANNEL, type: 'ACK', handoffId: data.handoffId },
        replyTarget
      );
    } catch {
      // ignore
    }

    const primary = files[0];
    onPayload({
      files,
      buffer: primary.buffer,
      fileName: primary.fileName,
      mimeType: primary.mimeType,
      present: Boolean(data.present),
      readOnly: Boolean(data.readOnly),
      toolId: data.toolId,
    });
  };

  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
};
