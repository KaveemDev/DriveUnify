import React, { useState, useRef, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Search, FolderUp, FileUp, FolderPlus, RefreshCw, ChevronDown, Menu, PanelLeftOpen, FileText, FileSpreadsheet, Presentation } from 'lucide-react';
import { setSidebarOpen } from '../../store/slices/uiSlice';

const menuItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  height: 36,
  padding: '0 10px',
  borderRadius: 7,
  border: 'none',
  cursor: 'pointer',
  color: 'var(--color-text-primary)',
  fontSize: '0.8125rem',
  textAlign: 'left',
};

export const DashboardHeader = ({
  loading,
  onRefresh,
  onUploadFiles,
  onUploadFolder,
  onCreateFolder,
  onTransferFiles,
  onOpenCommandPalette,
}) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { sidebarOpen } = useSelector((s) => s.ui);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const newMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target)) setNewMenuOpen(false);
    };
    const handleEscape = (e) => e.key === 'Escape' && setNewMenuOpen(false);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const runMenuAction = (action) => {
    setNewMenuOpen(false);
    action?.();
  };

  return (
    <header
      style={{
        padding: '16px 32px 0',
        background: 'var(--color-bg-base)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
        flexShrink: 0,
      }}
      className="du-topbar"
    >
      <button
        onClick={() => dispatch(setSidebarOpen(!sidebarOpen))}
        aria-label="Toggle navigation menu"
        title={sidebarOpen ? 'Close navigation' : 'Open navigation'}
        className={sidebarOpen ? 'du-icon-btn du-icon-btn-outline lg:hidden' : 'du-icon-btn du-icon-btn-outline'}
        style={{ width: 44, height: 44, borderRadius: 6 }}
      >
        <span className="lg:hidden" style={{ display: 'inline-flex' }}><Menu size={17} /></span>
        <span className="hidden lg:inline-flex"><PanelLeftOpen size={17} /></span>
      </button>

      <button
        onClick={onOpenCommandPalette}
        title="Search all your drives"
        style={{
          flex: '1 1 280px',
          minWidth: 0,
          height: 44,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 14px',
          borderRadius: 6,
          border: '1px solid var(--color-border-strong)',
          background: 'var(--color-bg-surface)',
          color: 'var(--color-text-secondary)',
          cursor: 'pointer',
          textAlign: 'left',
          fontSize: '0.875rem',
        }}
      >
        <Search size={16} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          Search all your drives ({/mac|iphone|ipad/i.test(navigator.platform) ? '⌘K' : 'Ctrl+K'})
        </span>
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          onClick={onRefresh}
          disabled={loading}
          aria-busy={loading}
          aria-label="Sync now"
          title="Sync now"
          className="du-btn du-btn-lg"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span className="hidden sm:inline">Sync now</span>
        </button>

        <div style={{ position: 'relative' }} ref={newMenuRef}>
          <button
            onClick={() => setNewMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={newMenuOpen}
            className="du-btn du-btn-lg"
          >
            <span>New folder or document</span>
            <ChevronDown size={14} />
          </button>

          {newMenuOpen && (
            <div
              role="menu"
              style={{
                position: 'absolute',
                right: 0,
                top: 'calc(100% + 6px)',
                width: 220,
                borderRadius: 8,
                background: 'var(--color-bg-surface)',
                border: '1px solid var(--color-border)',
                boxShadow: 'var(--shadow-popup)',
                padding: 4,
                zIndex: 60,
              }}
            >
              {onCreateFolder && (
                <button role="menuitem" style={menuItemStyle} className="hover:bg-[var(--color-bg-overlay)]" onClick={() => runMenuAction(onCreateFolder)}>
                  <FolderPlus size={15} style={{ color: 'var(--color-text-secondary)' }} />
                  New folder
                </button>
              )}
              <button role="menuitem" style={menuItemStyle} className="hover:bg-[var(--color-bg-overlay)]" onClick={() => runMenuAction(onUploadFiles)}>
                <FileUp size={15} style={{ color: 'var(--color-text-secondary)' }} />
                Upload files
              </button>
              <button role="menuitem" style={menuItemStyle} className="hover:bg-[var(--color-bg-overlay)]" onClick={() => runMenuAction(onUploadFolder)}>
                <FolderUp size={15} style={{ color: 'var(--color-text-secondary)' }} />
                Upload folder
              </button>
              <div style={{ height: 1, margin: '4px 6px', background: 'var(--color-border)' }} />
              <button role="menuitem" style={menuItemStyle} className="hover:bg-[var(--color-bg-overlay)]" onClick={() => runMenuAction(() => navigate('/office/word?new=1'))}>
                <FileText size={15} style={{ color: '#2455d6' }} />
                New Word document
              </button>
              <button role="menuitem" style={menuItemStyle} className="hover:bg-[var(--color-bg-overlay)]" onClick={() => runMenuAction(() => navigate('/office/excel?new=1'))}>
                <FileSpreadsheet size={15} style={{ color: '#188a52' }} />
                New Excel spreadsheet
              </button>
              <button role="menuitem" style={menuItemStyle} className="hover:bg-[var(--color-bg-overlay)]" onClick={() => runMenuAction(() => navigate('/office/powerpoint?new=1'))}>
                <Presentation size={15} style={{ color: '#d97706' }} />
                New PowerPoint deck
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
