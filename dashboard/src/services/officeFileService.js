import { getDropboxTemporaryLink } from '../api/dropboxApi';
import { getOneDriveDownloadUrl } from '../api/onedriveApi';
import { getGoogleExportConfig, getOfficeExtension, MIME_BY_EXT } from '../utils/officeFiles';

const ensureExportedFileName = (name, ext) => {
  if (!name) return `document.${ext}`;
  const lower = name.toLowerCase();
  if (lower.endsWith(`.${ext}`)) return name;
  return `${name}.${ext}`;
};

export const downloadFileBuffer = async (file, account) => {
  if (!file) throw new Error('No file provided');
  const token = account?.accessToken;
  if (!token) throw new Error('Account access token is missing. Please reconnect your drive.');

  const provider = file.provider || account?.provider || 'google';
  let downloadUrl;
  let headers = {};
  let fileName = file.name || 'document';
  let mimeType = file.mimeType || 'application/octet-stream';

  if (provider === 'dropbox') {
    downloadUrl = await getDropboxTemporaryLink(token, file.pathLower || file.id);
  } else if (provider === 'onedrive') {
    downloadUrl = await getOneDriveDownloadUrl(token, file.id);
  } else {
    const googleCfg = getGoogleExportConfig(file.mimeType);
    if (googleCfg) {
      downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(googleCfg.exportMimeType)}`;
      fileName = ensureExportedFileName(fileName, googleCfg.ext);
      mimeType = googleCfg.exportMimeType;
    } else {
      downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
    }
    headers = { Authorization: `Bearer ${token}` };
  }

  const res = await fetch(downloadUrl, { headers });
  if (!res.ok) {
    throw new Error(`Failed to download file (${res.status} ${res.statusText})`);
  }

  const buffer = await res.arrayBuffer();
  const ext = getOfficeExtension({ name: fileName, mimeType });
  if (!mimeType || mimeType === 'application/octet-stream') {
    mimeType = MIME_BY_EXT[ext] || mimeType;
  }

  return { buffer, fileName, mimeType };
};

export const saveFileBufferToDrive = async ({ buffer, fileName, mimeType, file, account }) => {
  if (!buffer) throw new Error('No document buffer to save');
  const token = account?.accessToken;
  if (!token) throw new Error('Account access token is missing. Please reconnect your drive.');

  const provider = account?.provider || file?.provider || 'google';
  const ext = getOfficeExtension(fileName);
  const originalExt = file ? getOfficeExtension(file) : '';
  const isFormatChange = Boolean(file && originalExt && ext && originalExt !== ext);
  const resolvedMime = mimeType || MIME_BY_EXT[ext] || 'application/octet-stream';
  const isGoogleApp = Boolean(file?.mimeType && getGoogleExportConfig(file.mimeType));

  // Update existing Google Drive binary file in-place (only when saving in the same format)
  if (file?.id && provider === 'google' && !isGoogleApp && !isFormatChange) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(file.id)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': resolvedMime,
        },
        body: buffer,
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Google Drive save failed (${res.status}): ${errText || res.statusText}`);
    }
    return res.json();
  }

  if (provider === 'dropbox') {
    const overwriteExisting = Boolean(file?.pathLower && !isFormatChange);
    let targetPath = `/${fileName}`;
    if (overwriteExisting) {
      targetPath = file.pathLower;
    } else if (file?.pathLower && isFormatChange) {
      const lastSlash = file.pathLower.lastIndexOf('/');
      const parentDir = lastSlash > 0 ? file.pathLower.slice(0, lastSlash) : '';
      targetPath = `${parentDir}/${fileName}`;
    }
    const res = await fetch('https://content.dropboxapi.com/2/files/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': JSON.stringify({
          path: targetPath,
          mode: overwriteExisting ? 'overwrite' : 'add',
          autorename: !overwriteExisting,
          mute: false,
        }),
      },
      body: buffer,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Dropbox save failed (${res.status}): ${errText || res.statusText}`);
    }
    return res.json();
  }

  if (provider === 'onedrive') {
    const overwriteExisting = Boolean(file?.id && !isFormatChange);
    let targetUrl;
    if (overwriteExisting) {
      targetUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(file.id)}/content`;
    } else if (isFormatChange && file?.parentReference?.id) {
      targetUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(file.parentReference.id)}:/${encodeURIComponent(fileName)}:/content`;
    } else {
      targetUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(fileName)}:/content`;
    }
    const res = await fetch(targetUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': resolvedMime,
      },
      body: buffer,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OneDrive save failed (${res.status}): ${errText || res.statusText}`);
    }
    return res.json();
  }

  // New upload to Google Drive via multipart
  const boundary = `driveunify_office_${Date.now()}`;
  const metadataObj = { name: fileName, mimeType: resolvedMime };
  if (isFormatChange && Array.isArray(file?.parents) && file.parents.length > 0) {
    metadataObj.parents = [file.parents[0]];
  }
  const metadata = JSON.stringify(metadataObj);
  const encoder = new TextEncoder();
  const part1 = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${resolvedMime}\r\n\r\n`
  );
  const part2 = encoder.encode(`\r\n--${boundary}--`);
  const body = new Blob([part1, buffer, part2], { type: `multipart/related; boundary=${boundary}` });

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive upload failed (${res.status}): ${errText || res.statusText}`);
  }
  return res.json();
};
