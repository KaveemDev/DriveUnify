import React, { useEffect, useState, useCallback } from 'react';
import { Search, Film, Loader2, Check, Plus, AlertTriangle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useDrive } from '../../hooks/useDrive';
import { listDriveVideoFiles } from '../../services/streaming/streamingService';
import { getVideoFormatInfo, formatStreamingError } from '../../services/streaming/formats';
import { formatFileSize, formatAbsoluteDate } from '../../utils/formatters';
import { getAccountId } from '../../utils/helpers';

export const DriveVideoPickerModal = ({
  open,
  onOpenChange,
  googleAccounts = [],
  existingDriveFileIds = new Set(),
  onSelectVideo,
}) => {
  const { getFreshAccount } = useDrive();
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [files, setFiles] = useState([]);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && googleAccounts.length > 0 && !selectedAccountId) {
      setSelectedAccountId(getAccountId(googleAccounts[0]));
    }
  }, [open, googleAccounts, selectedAccountId]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const activeAccount = googleAccounts.find((a) => getAccountId(a) === selectedAccountId) || googleAccounts[0];

  const fetchVideos = useCallback(
    async (pageToken = null, append = false) => {
      if (!open || !activeAccount) return;
      setLoading(true);
      setError('');
      try {
        const fresh = await getFreshAccount(activeAccount);
        if (!fresh?.accessToken) {
          throw new Error(`Google Drive account (${activeAccount.email}) is disconnected. Please reconnect it.`);
        }
        const res = await listDriveVideoFiles(fresh.accessToken, {
          accountEmail: fresh.email,
          pageToken,
          pageSize: 25,
          search: debouncedSearch,
        });
        setFiles((prev) => (append ? [...prev, ...res.files] : res.files));
        setNextPageToken(res.nextPageToken);
      } catch (err) {
        setError(formatStreamingError(err));
      } finally {
        setLoading(false);
      }
    },
    [open, activeAccount, debouncedSearch, getFreshAccount]
  );

  useEffect(() => {
    if (open && activeAccount) {
      fetchVideos(null, false);
    }
  }, [open, activeAccount, debouncedSearch, fetchVideos]);

  const handleAdd = async (file) => {
    if (!activeAccount) return;
    setAddingId(file.id);
    setError('');
    try {
      await onSelectVideo(file, activeAccount.email);
    } catch (err) {
      setError(formatStreamingError(err));
    } finally {
      setAddingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Select Video from Google Drive"
      description="Browse videos in your connected Google Drive accounts without downloading them."
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Account & Search Controls */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
              minWidth: 210,
            }}
          >
            {googleAccounts.map((acc) => {
              const id = getAccountId(acc);
              return (
                <option key={id} value={id}>
                  {acc.email} {acc.needsReconnect ? '(Reconnect needed)' : ''}
                </option>
              );
            })}
          </select>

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
              placeholder="Search videos by filename..."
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
        </div>

        {error && (
          <div
            style={{
              padding: '10px 12px',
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

        {/* Video List */}
        <div style={{ maxHeight: 380, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {loading && files.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)' }}>
              <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontSize: '0.85rem' }}>Loading videos from Google Drive...</div>
            </div>
          ) : files.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)' }}>
              <Film size={28} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
              <div style={{ fontSize: '0.875rem' }}>No videos found in this Google Drive account.</div>
            </div>
          ) : (
            files.map((file) => {
              const fmt = getVideoFormatInfo(file.mimeType, file.name);
              const alreadyAdded = existingDriveFileIds.has(`${activeAccount?.email}:${file.id}`);
              const isAdding = addingId === file.id;

              return (
                <div
                  key={file.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-bg-elevated)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    {file.thumbnailLink ? (
                      <img
                        src={file.thumbnailLink}
                        alt=""
                        loading="lazy"
                        style={{ width: 52, height: 34, objectFit: 'cover', borderRadius: 6, flexShrink: 0, background: '#000' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 52,
                          height: 34,
                          borderRadius: 6,
                          background: 'var(--color-bg-surface)',
                          border: '1px solid var(--color-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Film size={16} style={{ color: 'var(--color-text-muted)' }} />
                      </div>
                    )}

                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          color: 'var(--color-text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={file.name}
                      >
                        {file.name}
                      </div>
                      <div
                        style={{
                          fontSize: '0.73rem',
                          color: 'var(--color-text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                          marginTop: 2,
                        }}
                      >
                        <span>{fmt.label} ({file.mimeType})</span>
                        <span>•</span>
                        <span>{formatFileSize(file.size)}</span>
                        <span>•</span>
                        <span>{formatAbsoluteDate(file.modifiedTime)}</span>
                        {fmt.warning && (
                          <span
                            title={fmt.warning}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#d97706' }}
                          >
                            <AlertTriangle size={12} /> Limited browser support
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <Button
                    size="xs"
                    variant={alreadyAdded ? 'secondary' : 'primary'}
                    icon={alreadyAdded ? Check : Plus}
                    loading={isAdding}
                    disabled={alreadyAdded || Boolean(addingId)}
                    onClick={() => handleAdd(file)}
                  >
                    {alreadyAdded ? 'Added' : 'Add'}
                  </Button>
                </div>
              );
            })
          )}
        </div>

        {nextPageToken && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button size="sm" variant="outline" loading={loading} onClick={() => fetchVideos(nextPageToken, true)}>
              Load More Videos
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
