import React, { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { X, Search, Cloud, FileText, Loader2, FolderOpen } from 'lucide-react';
import { downloadFileBuffer } from '../../services/officeFileService';
import { useAccountsWithStorage } from '../../hooks/useDrive';
import { getAccountId } from '../../utils/helpers';

const normalizeExtensions = (accept) => {
  if (!accept) return [];
  const raw = Array.isArray(accept) ? accept : String(accept).split(',');
  return raw
    .map((s) => s.trim().toLowerCase().replace(/^\./, ''))
    .filter((s) => s && s !== '*');
};

export const CloudFilePickerModal = ({ open, onClose, onSelectFile, accept }) => {
  const connectedAccounts = useAccountsWithStorage();
  const { files = [] } = useSelector((s) => s.drive);
  const [search, setSearch] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('all');
  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState('');

  const allowedExts = useMemo(() => normalizeExtensions(accept), [accept]);

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      if (file.isFolder || file.mimeType === 'application/vnd.google-apps.folder') return false;
      if (selectedAccountId !== 'all') {
        const fileAccId = file.accountId || file.driveAccountId;
        if (fileAccId && fileAccId !== selectedAccountId) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!(file.name || '').toLowerCase().includes(q)) return false;
      }
      if (allowedExts.length > 0) {
        const ext = (file.name || '').split('.').pop()?.toLowerCase() || '';
        const isGoogleDoc = (file.mimeType || '').startsWith('application/vnd.google-apps.');
        if (!isGoogleDoc && !allowedExts.includes(ext)) return false;
      }
      return true;
    });
  }, [files, selectedAccountId, search, allowedExts]);

  if (!open) return null;

  const handlePick = async (file) => {
    setError('');
    setDownloadingId(file.id);
    try {
      const account =
        connectedAccounts.find((a) => getAccountId(a) === (file.accountId || file.driveAccountId)) ||
        connectedAccounts.find((a) => a.provider === file.provider) ||
        connectedAccounts[0];

      if (!account) {
        throw new Error('No connected cloud account found for this file.');
      }

      const { buffer, fileName, mimeType } = await downloadFileBuffer(file, account);
      const browserFile = new File([buffer], fileName, { type: mimeType || 'application/octet-stream' });
      onSelectFile(browserFile, { cloudFile: file, account });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to download file from cloud.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 640,
          maxHeight: '82vh',
          background: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 14,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.35)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Cloud size={18} style={{ color: 'var(--color-accent-primary, #3b82f6)' }} />
            <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text-primary)' }}>
              Choose from DriveUnify Cloud
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-text-muted)',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 6,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-text-muted)',
              }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cloud files..."
              style={{
                width: '100%',
                padding: '8px 10px 8px 32px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-elevated)',
                color: 'var(--color-text-primary)',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
          </div>

          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
              outline: 'none',
            }}
          >
            <option value="all">All Connected Drives ({connectedAccounts.length})</option>
            {connectedAccounts.map((acc) => {
              const id = getAccountId(acc);
              return (
                <option key={id} value={id}>
                  {acc.email || acc.name || acc.provider} ({acc.provider})
                </option>
              );
            })}
          </select>
        </div>

        {error && (
          <div
            style={{
              margin: '10px 18px 0',
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#ef4444',
              fontSize: '0.8125rem',
            }}
          >
            {error}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 18px 16px' }}>
          {connectedAccounts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--color-text-muted)' }}>
              <FolderOpen size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
              <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                No cloud accounts connected
              </div>
              <div style={{ fontSize: '0.8rem', marginTop: 4 }}>
                Connect Google Drive, OneDrive, or Dropbox from the Dashboard to pick cloud files here.
              </div>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              No matching files found{allowedExts.length ? ` for ${allowedExts.join(', ')}` : ''}.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredFiles.map((file) => {
                const isDownloading = downloadingId === file.id;
                return (
                  <button
                    key={`${file.provider || 'drive'}-${file.id}`}
                    type="button"
                    disabled={Boolean(downloadingId)}
                    onClick={() => handlePick(file)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-bg-elevated)',
                      color: 'var(--color-text-primary)',
                      cursor: downloadingId ? 'wait' : 'pointer',
                      textAlign: 'left',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <FileText size={16} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.85rem',
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {file.name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                          {(file.provider || 'cloud').toUpperCase()}
                          {file.size ? ` · ${(file.size / 1024).toFixed(1)} KB` : ''}
                        </div>
                      </div>
                    </div>
                    {isDownloading ? (
                      <Loader2 size={16} className="animate-spin" style={{ color: '#3b82f6', flexShrink: 0 }} />
                    ) : (
                      <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#3b82f6', flexShrink: 0 }}>
                        Select
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CloudFilePickerModal;
