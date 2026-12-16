import React, { useState } from 'react';
import { Copy, Check, Link2, Code2, Trash2, AlertTriangle, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { buildEmbedCode, getVideoFormatInfo } from '../../services/streaming/formats';
import { copyToClipboard } from '../../utils/helpers';
import { formatFileSize, formatDateTime } from '../../utils/formatters';

const WIDTH_OPTIONS = ['100%', '640px', '800px', '1280px'];

export const VideoDetailDrawer = ({
  open,
  onOpenChange,
  video,
  links = [],
  onGenerateLinkClick,
  onRevokeLink,
}) => {
  const [embedWidth, setEmbedWidth] = useState('100%');
  const [responsive, setResponsive] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [playbackError, setPlaybackError] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);

  if (!video) return null;

  const fmt = getVideoFormatInfo(video.mimeType, video.fileName);
  const activeLink = links.find((l) => l.status === 'active' && l.publicUrl);
  const embedCode = activeLink
    ? buildEmbedCode(activeLink.publicUrl, video.mimeType, { width: embedWidth, responsive })
    : '';

  const handleCopy = async (text, key, label) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await onRevokeLink(revokeTarget.id);
      setRevokeTarget(null);
    } finally {
      setRevoking(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onOpenChange={(next) => {
          setPlaybackError(false);
          onOpenChange(next);
        }}
        title={video.fileName}
        description={`${fmt.label} • ${formatFileSize(video.fileSize)} • ${video.accountEmail}`}
        size="xl"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Video Preview */}
          <div
            style={{
              borderRadius: 12,
              overflow: 'hidden',
              background: '#000',
              border: '1px solid var(--color-border)',
              minHeight: 220,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {activeLink ? (
              playbackError ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#f87171', maxWidth: 460 }}>
                  <AlertTriangle size={24} style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Browser playback failed</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
                    Your browser could not play this video directly ({video.mimeType}). MP4 (H.264/AAC) has the best
                    HTML5 compatibility.
                  </div>
                </div>
              ) : (
                <video
                  key={activeLink.publicUrl}
                  controls
                  preload="metadata"
                  crossOrigin="anonymous"
                  style={{ width: '100%', maxHeight: 340 }}
                  onError={() => setPlaybackError(true)}
                >
                  <source src={activeLink.publicUrl} type={video.mimeType || 'video/mp4'} />
                  Your browser does not support HTML5 video.
                </video>
              )
            ) : (
              <div style={{ padding: 28, textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <div style={{ fontSize: '0.88rem', marginBottom: 10 }}>
                  Generate a streaming URL to preview direct HTML5 playback and get embed code.
                </div>
                <Button size="sm" variant="primary" icon={Link2} onClick={() => onGenerateLinkClick(video)}>
                  Generate Streaming URL
                </Button>
              </div>
            )}
          </div>

          {/* Metadata Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 10,
              padding: 14,
              borderRadius: 10,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              fontSize: '0.78rem',
            }}
          >
            <div>
              <div style={{ color: 'var(--color-text-muted)' }}>MIME Type</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>{video.mimeType}</div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted)' }}>File Size</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>{formatFileSize(video.fileSize)}</div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted)' }}>Google Drive Account</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>{video.accountEmail}</div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted)' }}>Modified</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>{formatDateTime(video.modifiedTime)}</div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted)' }}>Added to Library</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>{formatDateTime(video.createdAt)}</div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted)' }}>Delivery Method</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>Direct (Google Drive)</div>
            </div>
          </div>

          {/* HTML5 Embed Code */}
          {activeLink && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-elevated)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: '0.85rem' }}>
                  <Code2 size={16} />
                  <span>HTML5 Embed Code</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <select
                    value={embedWidth}
                    onChange={(e) => setEmbedWidth(e.target.value)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 6,
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-bg-surface)',
                      color: 'var(--color-text-primary)',
                      fontSize: '0.76rem',
                    }}
                  >
                    {WIDTH_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        Width: {w}
                      </option>
                    ))}
                  </select>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={responsive} onChange={(e) => setResponsive(e.target.checked)} />
                    <span>Responsive 16:9</span>
                  </label>
                  <Button
                    size="xs"
                    variant="secondary"
                    icon={copiedKey === 'embed' ? Check : Copy}
                    onClick={() => handleCopy(embedCode, 'embed', 'Embed code')}
                  >
                    {copiedKey === 'embed' ? 'Copied' : 'Copy Embed'}
                  </Button>
                </div>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 12,
                  borderRadius: 8,
                  background: 'var(--color-bg-surface)',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.74rem',
                  overflowX: 'auto',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {embedCode}
              </pre>
            </div>
          )}

          {/* Streaming Links List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Streaming URLs ({links.length})</span>
              <Button size="xs" variant="primary" icon={Link2} onClick={() => onGenerateLinkClick(video)}>
                New URL
              </Button>
            </div>

            {links.length === 0 ? (
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', padding: '8px 0' }}>
                No streaming URLs generated yet.
              </div>
            ) : (
              links.map((link) => {
                const isActive = link.status === 'active';
                return (
                  <div
                    key={link.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-bg-elevated)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: isActive ? 'rgba(22, 163, 74, 0.14)' : 'rgba(220, 38, 38, 0.14)',
                            color: isActive ? '#16a34a' : '#dc2626',
                          }}
                        >
                          {isActive ? 'Active' : 'Revoked'}
                        </span>
                        <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                          {isActive ? link.publicUrl : `Revoked (${link.tokenPreview || 'link'})`}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: 3 }}>
                        Created {formatDateTime(link.createdAt)}
                        {link.expiresAt ? ` • Expires ${formatDateTime(link.expiresAt)}` : ''}
                        {link.revokedAt ? ` • Revoked ${formatDateTime(link.revokedAt)}` : ''}
                      </div>
                    </div>

                    {isActive && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button
                          size="xs"
                          variant="outline"
                          icon={copiedKey === link.id ? Check : Copy}
                          onClick={() => handleCopy(link.publicUrl, link.id, 'Streaming URL')}
                        >
                          {copiedKey === link.id ? 'Copied' : 'Copy'}
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={ExternalLink}
                          onClick={() => window.open(link.publicUrl, '_blank', 'noopener,noreferrer')}
                        >
                          Open
                        </Button>
                        <Button size="xs" variant="danger" icon={Trash2} onClick={() => setRevokeTarget(link)}>
                          Revoke
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(next) => !next && setRevokeTarget(null)}
        title="Revoke Streaming URL?"
        description={
          revokeTarget?.preExistingPublicPermission
            ? 'This will disable the DriveUnify streaming URL. Your original Google Drive file will NOT be deleted. Because public sharing was already enabled before DriveUnify created this link, DriveUnify will leave that pre-existing permission untouched.'
            : 'This will disable the DriveUnify streaming URL and remove the public Google Drive permission created by DriveUnify. Your original Google Drive file and other permissions will NOT be affected.'
        }
        confirmLabel="Revoke URL"
        confirmVariant="danger"
        loading={revoking}
        onConfirm={confirmRevoke}
      />
    </>
  );
};
