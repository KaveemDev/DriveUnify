import { useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Video,
  UploadCloud,
  FolderOpen,
  Link2,
  Link2Off,
  HardDrive,
  Film,
  Search,
  Copy,
  Code2,
  Eye,
  Trash2,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { DriveVideoPickerModal } from '../../components/streaming/DriveVideoPickerModal';
import { VideoUploadModal } from '../../components/streaming/VideoUploadModal';
import { GenerateLinkModal } from '../../components/streaming/GenerateLinkModal';
import { VideoDetailDrawer } from '../../components/streaming/VideoDetailDrawer';
import { useVideoStreaming } from '../../hooks/useVideoStreaming';
import { setConnectModalOpen } from '../../store/slices/uiSlice';
import { buildEmbedCode, getVideoFormatInfo } from '../../services/streaming/formats';
import { formatFileSize, formatRelativeDate } from '../../utils/formatters';
import { copyToClipboard } from '../../utils/helpers';

const card = {
  padding: 18,
  borderRadius: 14,
  border: '1px solid var(--color-border)',
  background: 'var(--color-bg-surface)',
};

const StatCard = ({ icon: Icon, title, value, hint }) => (
  <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
      <Icon size={14} />
      <span>{title}</span>
    </div>
    <div style={{ fontSize: '1.65rem', fontWeight: 700, lineHeight: 1.1, color: 'var(--color-text-primary)' }}>
      {value}
    </div>
    {hint && <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>{hint}</div>}
  </div>
);

export default function VideoStreaming() {
  const dispatch = useDispatch();
  const vs = useVideoStreaming();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [generateFor, setGenerateFor] = useState(null);
  const [detailVideo, setDetailVideo] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const existingDriveFileIds = useMemo(
    () => new Set(vs.videos.map((v) => `${v.accountEmail}:${v.driveFileId}`)),
    [vs.videos]
  );

  const filteredVideos = useMemo(() => {
    return vs.videos.filter((v) => {
      if (accountFilter !== 'all' && v.accountEmail !== accountFilter) return false;
      const vLinks = vs.linksByVideoId[v.id] || [];
      const hasActive = vLinks.some((l) => l.status === 'active');
      if (statusFilter === 'active' && !hasActive) return false;
      if (statusFilter === 'none' && hasActive) return false;
      if (search.trim() && !(v.fileName || '').toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [vs.videos, vs.linksByVideoId, accountFilter, statusFilter, search]);

  const handleCopyUrl = async (url) => {
    await copyToClipboard(url);
    toast.success('Streaming URL copied');
  };

  const handleCopyEmbed = async (url, mimeType) => {
    await copyToClipboard(buildEmbedCode(url, mimeType));
    toast.success('HTML5 embed code copied');
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await vs.removeVideo(removeTarget.id);
      if (detailVideo?.id === removeTarget.id) setDetailVideo(null);
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="du-scroll-area scrollbar-thin">
      <div className="du-page" style={{ maxWidth: 1280 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Video size={22} style={{ color: '#3b82f6' }} />
            <span>Video Streaming</span>
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
            Generate branded DriveUnify URLs and HTML5 embed codes for videos stored in your Google Drive.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="sm"
            icon={FolderOpen}
            disabled={vs.googleAccounts.length === 0}
            onClick={() => setPickerOpen(true)}
          >
            Select from Google Drive
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={UploadCloud}
            disabled={vs.googleAccounts.length === 0}
            onClick={() => setUploadOpen(true)}
          >
            Upload Video
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <StatCard icon={Film} title="Total Videos" value={vs.stats.totalVideos} hint="In your streaming library" />
        <StatCard icon={Link2} title="Active Streaming Links" value={vs.stats.activeLinks} hint="Ready for HTML5 embed" />
        <StatCard icon={Link2Off} title="Revoked Links" value={vs.stats.revokedLinks} hint="Disabled links" />
        <StatCard icon={HardDrive} title="Total Stored Size" value={formatFileSize(vs.stats.totalSize)} hint="Hosted on Google Drive" />
      </div>

      {/* No Google Drive Connected State */}
      {vs.googleAccounts.length === 0 ? (
        <div style={{ ...card, textAlign: 'center', padding: '48px 24px' }}>
          <Video size={36} style={{ margin: '0 auto 12px', color: 'var(--color-text-muted)', opacity: 0.6 }} />
          <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Connect a Google Drive account to start streaming
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
            DriveUnify Video Streaming delivers videos directly from your connected Google Drive storage.
          </div>
          <div style={{ marginTop: 16 }}>
            <Button variant="primary" size="sm" icon={Plus} onClick={() => dispatch(setConnectModalOpen(true))}>
              Connect Google Drive
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* Filter Bar */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search videos in library..."
                style={{
                  width: '100%',
                  padding: '8px 10px 8px 32px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.84rem',
                  outline: 'none',
                }}
              />
            </div>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-surface)',
                color: 'var(--color-text-primary)',
                fontSize: '0.84rem',
              }}
            >
              <option value="all">All Google Drive Accounts</option>
              {vs.googleAccounts.map((a) => (
                <option key={a.email} value={a.email}>
                  {a.email}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-surface)',
                color: 'var(--color-text-primary)',
                fontSize: '0.84rem',
              }}
            >
              <option value="all">All Statuses</option>
              <option value="active">Has Active Link</option>
              <option value="none">No Active Link</option>
            </select>
          </div>

          {/* Video Library Table */}
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            {vs.loading ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.88rem' }}>
                Loading your video library...
              </div>
            ) : filteredVideos.length === 0 ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <Film size={30} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
                <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                  No videos in your streaming library
                </div>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Upload a new video or select an existing one from Google Drive.
                </div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)', textAlign: 'left' }}>
                      <th style={{ padding: '12px 14px', fontWeight: 600 }}>Video</th>
                      <th style={{ padding: '12px 14px', fontWeight: 600 }}>Google Drive Account</th>
                      <th style={{ padding: '12px 14px', fontWeight: 600 }}>Format</th>
                      <th style={{ padding: '12px 14px', fontWeight: 600 }}>Size</th>
                      <th style={{ padding: '12px 14px', fontWeight: 600 }}>Added</th>
                      <th style={{ padding: '12px 14px', fontWeight: 600 }}>Link Status</th>
                      <th style={{ padding: '12px 14px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVideos.map((video) => {
                      const fmt = getVideoFormatInfo(video.mimeType, video.fileName);
                      const vLinks = vs.linksByVideoId[video.id] || [];
                      const activeLink = vLinks.find((l) => l.status === 'active' && l.publicUrl);

                      return (
                        <tr key={video.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              {video.thumbnailLink ? (
                                <img
                                  src={video.thumbnailLink}
                                  alt=""
                                  loading="lazy"
                                  style={{ width: 48, height: 32, objectFit: 'cover', borderRadius: 6, background: '#000', flexShrink: 0 }}
                                />
                              ) : (
                                <div
                                  style={{
                                    width: 48,
                                    height: 32,
                                    borderRadius: 6,
                                    background: 'var(--color-bg-elevated)',
                                    border: '1px solid var(--color-border)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  <Film size={14} style={{ color: 'var(--color-text-muted)' }} />
                                </div>
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontWeight: 600,
                                    color: 'var(--color-text-primary)',
                                    maxWidth: 240,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title={video.fileName}
                                >
                                  {video.fileName}
                                </div>
                                {fmt.warning && (
                                  <div
                                    title={fmt.warning}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', color: '#d97706' }}
                                  >
                                    <AlertTriangle size={11} /> Limited browser support
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '12px 14px', color: 'var(--color-text-secondary)' }}>{video.accountEmail}</td>
                          <td style={{ padding: '12px 14px', color: 'var(--color-text-secondary)' }}>{fmt.label}</td>
                          <td style={{ padding: '12px 14px', color: 'var(--color-text-secondary)' }}>{formatFileSize(video.fileSize)}</td>
                          <td style={{ padding: '12px 14px', color: 'var(--color-text-muted)' }}>{formatRelativeDate(video.createdAt)}</td>
                          <td style={{ padding: '12px 14px' }}>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: activeLink ? 'rgba(22, 163, 74, 0.14)' : 'var(--color-bg-elevated)',
                                color: activeLink ? '#16a34a' : 'var(--color-text-muted)',
                              }}
                            >
                              {activeLink ? 'Active' : 'No Active Link'}
                            </span>
                          </td>
                          <td style={{ padding: '12px 14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
                              <Button size="xs" variant="ghost" icon={Eye} onClick={() => setDetailVideo(video)}>
                                Details
                              </Button>
                              {activeLink ? (
                                <>
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    icon={Copy}
                                    onClick={() => handleCopyUrl(activeLink.publicUrl)}
                                  >
                                    Copy URL
                                  </Button>
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    icon={Code2}
                                    onClick={() => handleCopyEmbed(activeLink.publicUrl, video.mimeType)}
                                  >
                                    Embed
                                  </Button>
                                </>
                              ) : (
                                <Button size="xs" variant="primary" icon={Link2} onClick={() => setGenerateFor(video)}>
                                  Generate URL
                                </Button>
                              )}
                              <Button
                                size="xs"
                                variant="ghost"
                                icon={Trash2}
                                title="Remove from Video Streaming library"
                                onClick={() => setRemoveTarget(video)}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {vs.hasMore && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Button size="sm" variant="outline" loading={vs.loadingMore} onClick={vs.loadMore}>
                Load More Videos
              </Button>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <DriveVideoPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        googleAccounts={vs.googleAccounts}
        existingDriveFileIds={existingDriveFileIds}
        onSelectVideo={vs.addVideoFromDrive}
      />

      <VideoUploadModal
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        googleAccounts={vs.googleAccounts}
        onUploadVideo={vs.uploadVideo}
      />

      <GenerateLinkModal
        open={Boolean(generateFor)}
        onOpenChange={(next) => !next && setGenerateFor(null)}
        video={generateFor}
        onGenerate={vs.generateLink}
      />

      <VideoDetailDrawer
        open={Boolean(detailVideo)}
        onOpenChange={(next) => !next && setDetailVideo(null)}
        video={detailVideo}
        links={detailVideo ? vs.linksByVideoId[detailVideo.id] || [] : []}
        onGenerateLinkClick={(v) => setGenerateFor(v)}
        onRevokeLink={vs.revokeLink}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(next) => !next && setRemoveTarget(null)}
        title="Remove from Video Streaming Library?"
        description={`"${removeTarget?.fileName}" will be removed from your Video Streaming library. Your original video file in Google Drive will NOT be deleted.`}
        confirmLabel="Remove from Library"
        confirmVariant="danger"
        loading={removing}
        onConfirm={confirmRemove}
      />
      </div>
    </div>
  );
}
