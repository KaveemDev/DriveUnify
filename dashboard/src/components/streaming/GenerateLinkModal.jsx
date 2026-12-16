import React, { useEffect, useState } from 'react';
import { Globe, AlertTriangle, ShieldAlert } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { getVideoFormatInfo, formatStreamingError } from '../../services/streaming/formats';

const EXPIRY_OPTIONS = [
  { value: 'never', label: 'No expiration' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

const computeExpiresAt = (choice) => {
  const now = Date.now();
  if (choice === '24h') return now + 24 * 60 * 60 * 1000;
  if (choice === '7d') return now + 7 * 24 * 60 * 60 * 1000;
  if (choice === '30d') return now + 30 * 24 * 60 * 60 * 1000;
  return null;
};

export const GenerateLinkModal = ({ open, onOpenChange, video, onGenerate }) => {
  const [confirmed, setConfirmed] = useState(false);
  const [expiry, setExpiry] = useState('never');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setConfirmed(false);
      setExpiry('never');
      setError('');
    }
  }, [open, video?.id]);

  if (!video) return null;
  const fmt = getVideoFormatInfo(video.mimeType, video.fileName);

  const handleSubmit = async () => {
    if (!confirmed) return;
    setLoading(true);
    setError('');
    try {
      await onGenerate({
        video,
        confirmPublicSharing: true,
        expiresAt: computeExpiresAt(expiry),
      });
      onOpenChange(false);
    } catch (err) {
      setError(formatStreamingError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!loading) onOpenChange(next);
      }}
      title="Generate Branded Streaming URL"
      description={`Create a direct DriveUnify streaming link for "${video.fileName}".`}
      size="md"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid rgba(59, 130, 246, 0.3)',
            background: 'rgba(59, 130, 246, 0.08)',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
          }}
        >
          <Globe size={18} style={{ color: '#3b82f6', flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--color-text-primary)', display: 'block', marginBottom: 4 }}>
              Public Google Drive sharing is required
            </strong>
            DriveUnify delivers this video directly from Google Drive. Generating a link sets the file permission to{' '}
            <strong>Anyone with the link (Viewer)</strong>. Existing permissions and ownership are preserved.
          </div>
        </div>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-elevated)',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: '0.76rem',
            color: 'var(--color-text-muted)',
            lineHeight: 1.45,
          }}
        >
          <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            The branded URL hides your Google Drive file ID at the entry point, but because this uses a browser redirect,
            viewers can inspect the Google Drive delivery URL in browser developer tools.
          </span>
        </div>

        {fmt.warning && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(217, 119, 6, 0.12)',
              color: '#d97706',
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
              fontSize: '0.78rem',
            }}
          >
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{fmt.warning}</span>
          </div>
        )}

        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6, color: 'var(--color-text-secondary)' }}>
            Link Expiration (Optional)
          </label>
          <select
            value={expiry}
            disabled={loading}
            onChange={(e) => setExpiry(e.target.value)}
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
            {EXPIRY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            cursor: 'pointer',
            fontSize: '0.82rem',
            color: 'var(--color-text-primary)',
          }}
        >
          <input
            type="checkbox"
            checked={confirmed}
            disabled={loading}
            onChange={(e) => setConfirmed(e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>I understand this video will be shared publicly as view-only on Google Drive.</span>
        </label>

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
          <Button variant="outline" size="sm" disabled={loading} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" loading={loading} disabled={!confirmed || loading} onClick={handleSubmit}>
            Generate Streaming URL
          </Button>
        </div>
      </div>
    </Modal>
  );
};
