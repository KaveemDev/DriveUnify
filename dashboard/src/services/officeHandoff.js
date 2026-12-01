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

export const subscribeLandingHandoff = (onFile) => {
  const handler = (event) => {
    const data = event.data;
    if (!data || data.channel !== 'driveunify-landing-handoff') return;
    if (!data.buffer || !data.fileName) return;
    onFile({
      buffer: data.buffer,
      fileName: data.fileName,
      mimeType: data.mimeType || 'application/octet-stream',
    });
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
};
