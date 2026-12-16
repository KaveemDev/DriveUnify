import React, { useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, Film, AlertTriangle, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import {
  VIDEO_FILE_ACCEPT,
  getVideoFormatInfo,
  isSupportedVideoFile,
  formatStreamingError,
} from '../../services/streaming/formats';
import { formatFileSize } from '../../utils/formatters';
import { getAccountId } from '../../utils/helpers';

export const VideoUploadModal = ({ open, onOpenChange, googleAccounts = [], onUploadVideo }) => {
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  useEffect(() => {
    if (open && googleAccounts.length > 0 && !selectedAccountId) {
      setSelectedAccountId(getAccountId(googleAccounts[0]));
    }
    if (!open && !uploading) {
      setSelectedFile(null);
      setProgress(0);
      setError('');
    }
  }, [open, googleAccounts, selectedAccountId, uploading]);

  const onDrop = (accepted) => {
    const file = accepted?.[0];
    if (!file) return;
    setError('');
    if (!isSupportedVideoFile(file)) {
      setError('Unsupported video format. Please choose MP4, WebM, MOV, MKV, AVI, M4V, 3GP, or OGV.');
      return;
    }
    setSelectedFile(file);
    setProgress(0);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    disabled: uploading,
    accept: { 'video/*': ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.3gp', '.ogv'] },
  });

  const activeAccount = googleAccounts.find((a) => getAccountId(a) === selectedAccountId) || googleAccounts[0];
  const formatInfo = selectedFile ? getVideoFormatInfo(selectedFile.type, selectedFile.name) : null;

  const handleUpload = async () => {
    if (!selectedFile || !activeAccount) return;
    setUploading(true);
    setError('');
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await onUploadVideo(selectedFile, activeAccount, {
        onProgress: setProgress,
        signal: controller.signal,
      });
      setSelectedFile(null);
      setProgress(0);
      onOpenChange(false);
    } catch (err) {
      setError(formatStreamingError(err));
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (uploading && abortRef.current) {
      abortRef.current.abort();
    } else {
      onOpenChange(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!uploading) onOpenChange(next);
      }}
      title="Upload Video to Google Drive"
      description="Videos are uploaded directly to your Google Drive via resumable chunked upload."
      size="md"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6, color: 'var(--color-text-secondary)' }}>
            Destination Google Drive Account
          </label>
          <select
            value={selectedAccountId}
            disabled={uploading}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
            }}
          >
            {googleAccounts.map((acc) => {
              const id = getAccountId(acc);
              return (
                <option key={id} value={id}>
                  {acc.email}
                </option>
              );
            })}
          </select>
        </div>

        <div
          {...getRootProps()}
          style={{
            border: `2px dashed ${isDragActive ? '#3b82f6' : 'var(--color-border)'}`,
            borderRadius: 12,
            padding: '28px 18px',
            textAlign: 'center',
            cursor: uploading ? 'not-allowed' : 'pointer',
            background: isDragActive ? 'rgba(59, 130, 246, 0.06)' : 'var(--color-bg-elevated)',
            transition: 'border-color 0.15s ease, background 0.15s ease',
          }}
        >
          <input {...getInputProps()} accept={VIDEO_FILE_ACCEPT} />
          <UploadCloud size={28} style={{ margin: '0 auto 8px', color: 'var(--color-text-muted)' }} />
          <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
            {isDragActive ? 'Drop video here' : 'Drag & drop a video file, or click to browse'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
            Supports MP4 (recommended), WebM, MOV, MKV, AVI, M4V, 3GP, OGV
          </div>
        </div>

        {selectedFile && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <Film size={18} style={{ color: '#3b82f6', flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {selectedFile.name}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--color-text-muted)' }}>
                    {formatInfo?.label} • {formatFileSize(selectedFile.size)}
                  </div>
                </div>
              </div>
              {!uploading && (
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {formatInfo?.warning && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(217, 119, 6, 0.12)',
                  color: '#d97706',
                  fontSize: '0.75rem',
                }}
              >
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{formatInfo.warning}</span>
              </div>
            )}

            {uploading && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', marginBottom: 4, color: 'var(--color-text-secondary)' }}>
                  <span>Uploading to Google Drive...</span>
                  <span>{progress}%</span>
                </div>
                <div style={{ height: 6, borderRadius: 3, background: 'var(--color-bg-surface)', overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: '#3b82f6', transition: 'width 0.2s ease' }} />
                </div>
              </div>
            )}
          </div>
        )}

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

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
          <Button variant="outline" size="sm" onClick={handleCancel}>
            {uploading ? 'Cancel Upload' : 'Close'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={uploading}
            disabled={!selectedFile || !activeAccount || uploading}
            onClick={handleUpload}
          >
            Upload to Drive
          </Button>
        </div>
      </div>
    </Modal>
  );
};
