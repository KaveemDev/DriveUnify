import React, { useState } from 'react';
import { FileTypeBadge } from '../explorer/FileIcon';
import { formatRelativeDate } from '../../utils/formatters';
import { isFolder } from '../../utils/helpers';

const RecentCard = ({ file, onFileClick, onContextMenu }) => {
  const [imgError, setImgError] = useState(false);
  const showThumb = file.thumbnailLink && !imgError && (file.category === 'image' || file.category === 'video');
  const driveName = { dropbox: 'Dropbox', onedrive: 'OneDrive' }[file.provider] || 'Google Drive';

  return (
    <button
      className="du-card-interactive"
      onClick={() => onFileClick?.(file)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(e, file);
      }}
      title={file.name}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        textAlign: 'left',
        padding: 12,
        minWidth: 0,
        cursor: 'pointer',
        color: 'inherit',
        font: 'inherit',
      }}
    >
      {showThumb ? (
        <img
          src={file.thumbnailLink}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          style={{
            flex: '0 0 44px',
            width: 44,
            height: 44,
            borderRadius: 6,
            objectFit: 'cover',
            background: 'var(--color-bg-elevated)',
          }}
        />
      ) : (
        <FileTypeBadge file={file} category={file.category} size="card" />
      )}
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {file.name}
        </span>
        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
          {formatRelativeDate(file.modifiedTime)} in {driveName}
        </span>
      </span>
    </button>
  );
};

export const RecentFiles = ({ files = [], onFileClick, onContextMenu, onViewAllRecent }) => {
  const recentFiles = [...files]
    .filter((f) => !f.trashed && !isFolder(f))
    .sort((a, b) => new Date(b.modifiedTime || 0) - new Date(a.modifiedTime || 0))
    .slice(0, 4);

  if (recentFiles.length === 0) return null;

  return (
    <section aria-labelledby="recent-heading" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 id="recent-heading" className="du-section-title">Continue where you left off</h2>
        {onViewAllRecent && (
          <button className="du-link-btn" onClick={onViewAllRecent}>View all</button>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {recentFiles.map((file) => (
          <RecentCard
            key={file.id + (file.accountEmail || '')}
            file={file}
            onFileClick={onFileClick}
            onContextMenu={onContextMenu}
          />
        ))}
      </div>
    </section>
  );
};
