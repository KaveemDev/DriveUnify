import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download,
  CloudUpload,
  ExternalLink,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
} from 'lucide-react';
import { saveFileBufferToDrive } from '../../services/officeFileService';
import { stageHandoffFile } from '../../services/officeHandoff';
import { useAccountsWithStorage } from '../../hooks/useDrive';
import { getAccountId } from '../../utils/helpers';

const OFFICE_EDITABLE_EXTS = new Set([
  'docx', 'doc', 'odt', 'rtf', 'txt',
  'xlsx', 'xls', 'ods', 'csv',
  'pptx', 'ppt', 'odp', 'pdf',
]);

const isImageFile = (file) => {
  const name = (file?.name || '').toLowerCase();
  const mime = (file?.mimeType || '').toLowerCase();
  return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(name);
};

const isOfficeEditable = (fileName) => {
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';
  return OFFICE_EDITABLE_EXTS.has(ext);
};

const toArrayBuffer = async (file) => {
  if (file.buffer instanceof ArrayBuffer) return file.buffer;
  if (file.blob instanceof Blob) return file.blob.arrayBuffer();
  if (file.data instanceof Uint8Array) return file.data.buffer;
  if (typeof file.text === 'string') return new TextEncoder().encode(file.text).buffer;
  return null;
};

const triggerDownload = (file) => {
  const url = file.url || (file.blob ? URL.createObjectURL(file.blob) : null);
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name || 'output';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (!file.url) setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export const ToolResultPreview = ({ result }) => {
  const navigate = useNavigate();
  const connectedAccounts = useAccountsWithStorage();
  const [selectedAccountId, setSelectedAccountId] = useState(() =>
    connectedAccounts[0] ? getAccountId(connectedAccounts[0]) : ''
  );
  const [savingToCloud, setSavingToCloud] = useState(false);
  const [cloudSavedMsg, setCloudSavedMsg] = useState('');
  const [cloudError, setCloudError] = useState('');
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  const outputFiles = useMemo(() => {
    if (!result) return [];
    if (Array.isArray(result.files) && result.files.length > 0) return result.files;
    if (result.file) return [result.file];
    if (result.buffer && result.fileName) {
      const blob = new Blob([result.buffer], { type: result.mimeType || 'application/octet-stream' });
      return [{ name: result.fileName, blob, buffer: result.buffer, mimeType: result.mimeType }];
    }
    return [];
  }, [result]);

  const previewUrls = useMemo(() => {
    return outputFiles.map((f) => {
      if (f.url) return f.url;
      if (f.blob instanceof Blob) return URL.createObjectURL(f.blob);
      if (f.buffer) return URL.createObjectURL(new Blob([f.buffer], { type: f.mimeType || 'application/octet-stream' }));
      return null;
    });
  }, [outputFiles]);

  useEffect(() => {
    return () => {
      previewUrls.forEach((u, idx) => {
        if (u && !outputFiles[idx]?.url) URL.revokeObjectURL(u);
      });
    };
  }, [previewUrls, outputFiles]);

  if (!result) return null;

  const primaryFile = outputFiles[0] || null;
  const primaryUrl = previewUrls[0] || null;
  const warnings = Array.isArray(result.warnings) ? result.warnings : [];
  const textOutput = result.text || result.markdown || (result.json ? JSON.stringify(result.json, null, 2) : '');

  const handleCopyText = async () => {
    if (!textOutput) return;
    await navigator.clipboard.writeText(textOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadAllZip = async () => {
    if (outputFiles.length <= 1) return;
    setZipping(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const f of outputFiles) {
        const buf = await toArrayBuffer(f);
        if (buf) zip.file(f.name || 'file', buf);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerDownload({ name: 'driveunify-tools-output.zip', blob: zipBlob });
    } catch {
      outputFiles.forEach((f) => triggerDownload(f));
    } finally {
      setZipping(false);
    }
  };

  const handleSaveToCloud = async () => {
    if (!primaryFile) return;
    setCloudError('');
    setCloudSavedMsg('');
    const account =
      connectedAccounts.find((a) => getAccountId(a) === selectedAccountId) || connectedAccounts[0];
    if (!account) {
      setCloudError('Connect a cloud drive account first to save directly to cloud.');
      return;
    }
    setSavingToCloud(true);
    try {
      const buffer = await toArrayBuffer(primaryFile);
      if (!buffer) throw new Error('Output file has no binary buffer to upload.');
      await saveFileBufferToDrive({
        buffer,
        fileName: primaryFile.name || 'output',
        mimeType: primaryFile.mimeType || 'application/octet-stream',
        account,
      });
      setCloudSavedMsg(`Saved "${primaryFile.name}" to ${account.email || account.provider}`);
    } catch (err) {
      setCloudError(err.message || 'Failed to save to cloud.');
    } finally {
      setSavingToCloud(false);
    }
  };

  const handleOpenInOffice = async () => {
    if (!primaryFile) return;
    const buf = await toArrayBuffer(primaryFile);
    if (!buf) return;
    const handoffFile = new File([buf], primaryFile.name || 'document', {
      type: primaryFile.mimeType || 'application/octet-stream',
    });
    const id = await stageHandoffFile(handoffFile);
    navigate(`/office?handoff=${encodeURIComponent(id)}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {result.summary && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.25)',
            color: 'var(--color-text-primary)',
            fontSize: '0.85rem',
          }}
        >
          {result.summary}
        </div>
      )}

      {warnings.length > 0 && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: '#f59e0b',
            fontSize: '0.8125rem',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {warnings.map((w, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Action Bar */}
      {outputFiles.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {primaryFile && (
            <button
              type="button"
              onClick={() => triggerDownload(primaryFile)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                background: '#3b82f6',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <Download size={15} />
              Download {outputFiles.length > 1 ? primaryFile.name : 'Locally'}
            </button>
          )}

          {outputFiles.length > 1 && (
            <button
              type="button"
              onClick={handleDownloadAllZip}
              disabled={zipping}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-elevated)',
                color: 'var(--color-text-primary)',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              {zipping ? <Loader2 size={15} className="animate-spin" /> : <Archive size={15} />}
              Download All (ZIP)
            </button>
          )}

          {primaryFile && isOfficeEditable(primaryFile.name) && (
            <button
              type="button"
              onClick={handleOpenInOffice}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-elevated)',
                color: 'var(--color-text-primary)',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <ExternalLink size={15} />
              Open in Office Editor
            </button>
          )}

          {primaryFile && connectedAccounts.length > 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.8rem',
                }}
              >
                {connectedAccounts.map((acc) => {
                  const id = getAccountId(acc);
                  return (
                    <option key={id} value={id}>
                      {acc.email || acc.name || acc.provider}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={handleSaveToCloud}
                disabled={savingToCloud}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: '#10b981',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: savingToCloud ? 'wait' : 'pointer',
                }}
              >
                {savingToCloud ? <Loader2 size={15} className="animate-spin" /> : <CloudUpload size={15} />}
                Save to Cloud
              </button>
            </div>
          )}
        </div>
      )}

      {cloudSavedMsg && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(16, 185, 129, 0.12)',
            color: '#10b981',
            fontSize: '0.8125rem',
          }}
        >
          <CheckCircle2 size={15} />
          {cloudSavedMsg}
        </div>
      )}

      {cloudError && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(239, 68, 68, 0.12)',
            color: '#ef4444',
            fontSize: '0.8125rem',
          }}
        >
          {cloudError}
        </div>
      )}

      {/* Multi-file / Image Thumbnails */}
      {outputFiles.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: 10,
          }}
        >
          {outputFiles.map((f, idx) => {
            const url = previewUrls[idx];
            const isImg = isImageFile(f);
            return (
              <div
                key={`${f.name}-${idx}`}
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: 10,
                  padding: 10,
                  background: 'var(--color-bg-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                {isImg && url && (
                  <img
                    src={url}
                    alt={f.name}
                    style={{
                      width: '100%',
                      height: 120,
                      objectFit: 'contain',
                      borderRadius: 6,
                      background: 'var(--color-bg-surface)',
                    }}
                  />
                )}
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    color: 'var(--color-text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {f.name}
                </div>
                <button
                  type="button"
                  onClick={() => triggerDownload(f)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    padding: '5px 8px',
                    borderRadius: 6,
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-bg-surface)',
                    color: 'var(--color-text-secondary)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={12} /> Download
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Stats / Metadata Table */}
      {result.stats && typeof result.stats === 'object' && (
        <div
          style={{
            border: '1px solid var(--color-border)',
            borderRadius: 10,
            overflow: 'hidden',
            background: 'var(--color-bg-elevated)',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <tbody>
              {Object.entries(result.stats).map(([k, v]) => (
                <tr key={k} style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--color-text-secondary)', width: '38%' }}>
                    {k}
                  </td>
                  <td style={{ padding: '8px 12px', color: 'var(--color-text-primary)' }}>
                    {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Diff Viewer */}
      {result.diff && (
        <pre
          style={{
            margin: 0,
            padding: 12,
            borderRadius: 10,
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-elevated)',
            color: 'var(--color-text-primary)',
            fontSize: '0.8rem',
            lineHeight: 1.5,
            overflowX: 'auto',
            maxHeight: 360,
          }}
        >
          {Array.isArray(result.diff)
            ? result.diff.map((d, i) => {
                const prefix = d.type === 'add' ? '+ ' : d.type === 'remove' ? '- ' : '  ';
                const color =
                  d.type === 'add' ? '#10b981' : d.type === 'remove' ? '#ef4444' : 'var(--color-text-secondary)';
                return (
                  <div key={i} style={{ color }}>
                    {prefix}
                    {d.value}
                  </div>
                );
              })
            : typeof result.diff === 'string'
              ? result.diff
              : result.diff.unified || JSON.stringify(result.diff, null, 2)}
        </pre>
      )}

      {/* HTML Preview */}
      {result.html && (
        <iframe
          title="Tool HTML Preview"
          srcDoc={result.html}
          sandbox="allow-same-origin"
          style={{
            width: '100%',
            height: 320,
            borderRadius: 10,
            border: '1px solid var(--color-border)',
            background: '#fff',
          }}
        />
      )}

      {/* Text / Markdown / JSON Preview */}
      {textOutput && (
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={handleCopyText}
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 8px',
              borderRadius: 6,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-surface)',
              color: 'var(--color-text-secondary)',
              fontSize: '0.75rem',
              cursor: 'pointer',
            }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <pre
            style={{
              margin: 0,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-primary)',
              fontSize: '0.8125rem',
              lineHeight: 1.55,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: 380,
              overflowY: 'auto',
            }}
          >
            {textOutput}
          </pre>
        </div>
      )}
    </div>
  );
};

export default ToolResultPreview;
