import { useEffect, useRef, useState } from 'react';
import { ChevronDown, CloudUpload, Download, Loader2 } from 'lucide-react';

export function ExportFormatMenu({
  variant = 'download',
  primaryLabel = 'Download',
  menuTitle = 'Download as…',
  formats = [],
  currentExt = '',
  loading = false,
  loadingExt = null,
  onSelectFormat,
}) {
  const [open, setOpen] = useState(false);
  const [hoveredExt, setHoveredExt] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const isCloud = variant === 'cloud';
  const Icon = isCloud ? CloudUpload : Download;
  const normalizedCurrentExt = (currentExt || '').toLowerCase();

  const handlePrimaryClick = () => {
    if (loading) return;
    setOpen(false);
    onSelectFormat?.(undefined);
  };

  const handleFormatClick = (ext) => {
    if (loading) return;
    setOpen(false);
    onSelectFormat?.(ext);
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'stretch',
          borderRadius: 7,
          overflow: 'hidden',
          border: isCloud ? '1px solid #4f46e5' : '1px solid var(--color-border, #334155)',
          background: isCloud ? '#4f46e5' : 'transparent',
        }}
      >
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={loading}
          title={primaryLabel}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 10px',
            border: 'none',
            background: 'transparent',
            color: isCloud ? '#ffffff' : 'var(--color-text-primary, #f8fafc)',
            fontSize: '0.8rem',
            fontWeight: isCloud ? 600 : 500,
            cursor: loading ? 'wait' : 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />}
          <span>{primaryLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => !loading && setOpen((v) => !v)}
          disabled={loading}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={menuTitle}
          title={menuTitle}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '5px 6px',
            border: 'none',
            borderLeft: isCloud
              ? '1px solid rgba(255, 255, 255, 0.22)'
              : '1px solid var(--color-border, #334155)',
            background: open
              ? isCloud
                ? 'rgba(0, 0, 0, 0.18)'
                : 'rgba(148, 163, 184, 0.12)'
              : 'transparent',
            color: isCloud ? '#ffffff' : 'var(--color-text-secondary, #cbd5e1)',
            cursor: loading ? 'wait' : 'pointer',
          }}
        >
          <ChevronDown
            size={13}
            style={{
              transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 120ms ease',
            }}
          />
        </button>
      </div>

      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            right: 0,
            top: '100%',
            marginTop: 6,
            width: 280,
            maxHeight: 360,
            overflowY: 'auto',
            borderRadius: 10,
            background: 'var(--color-bg-elevated, #1e293b)',
            border: '1px solid var(--color-border, #334155)',
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.42)',
            padding: 6,
            zIndex: 50,
          }}
        >
          <div
            style={{
              padding: '6px 10px 7px',
              fontSize: '0.7rem',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--color-text-muted, #94a3b8)',
              borderBottom: '1px solid var(--color-border, #334155)',
              marginBottom: 4,
            }}
          >
            {menuTitle}
          </div>

          {formats.map((fmt) => {
            const isCurrent = fmt.ext === normalizedCurrentExt;
            const isRowLoading = loading && loadingExt === fmt.ext;
            const isHovered = hoveredExt === fmt.ext;
            const badgeText = isCurrent ? 'Current' : fmt.badge;

            return (
              <button
                key={fmt.ext}
                type="button"
                role="menuitem"
                disabled={loading}
                onMouseEnter={() => setHoveredExt(fmt.ext)}
                onMouseLeave={() => setHoveredExt(null)}
                onClick={() => handleFormatClick(fmt.ext)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '7px 9px',
                  borderRadius: 7,
                  border: 'none',
                  background: isHovered ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                  color: 'var(--color-text-primary, #f8fafc)',
                  cursor: loading ? 'wait' : 'pointer',
                  textAlign: 'left',
                  transition: 'background 100ms ease',
                }}
              >
                <span
                  style={{
                    minWidth: 42,
                    padding: '2px 5px',
                    borderRadius: 5,
                    background: isCurrent
                      ? 'rgba(99, 102, 241, 0.22)'
                      : 'rgba(148, 163, 184, 0.14)',
                    color: isCurrent ? '#a5b4fc' : 'var(--color-text-secondary, #cbd5e1)',
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    textAlign: 'center',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                    flexShrink: 0,
                  }}
                >
                  {fmt.ext === 'pdfa' ? 'PDF/A' : fmt.ext.toUpperCase()}
                </span>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.8rem',
                      fontWeight: 500,
                      lineHeight: 1.25,
                    }}
                  >
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {fmt.label}
                    </span>
                    {badgeText && (
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontWeight: 600,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: isCurrent
                            ? 'rgba(16, 185, 129, 0.18)'
                            : 'rgba(99, 102, 241, 0.18)',
                          color: isCurrent ? '#6ee7b7' : '#a5b4fc',
                          flexShrink: 0,
                        }}
                      >
                        {badgeText}
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      color: 'var(--color-text-muted, #94a3b8)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      marginTop: 1,
                    }}
                  >
                    {fmt.description}
                  </div>
                </div>

                {isRowLoading && (
                  <Loader2 size={13} className="animate-spin" style={{ flexShrink: 0 }} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
