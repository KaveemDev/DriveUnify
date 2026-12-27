import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, Folder, Clock, Star, Users, Trash2,
  Plus, PanelLeftClose, Sun, Moon,
  LogOut, Layers, ArrowLeftRight, FileSpreadsheet, Wrench, Video, Upload
} from 'lucide-react';
import { LogoMark } from '../common/LogoMark';
import { AccountItem } from './AccountItem';
import { getAccountId } from '../../utils/helpers';
import { setSidebarOpen, setConnectModalOpen, setActiveNav } from '../../store/slices/uiSlice';
import { setSelectedAccount, setCurrentFolder } from '../../store/slices/driveSlice';
import { useDrive, useAccountsWithStorage } from '../../hooks/useDrive';
import { useColorMode } from '../../theme';
import { useAuth } from '../../hooks/useAuth';

const FILE_NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home, to: '/dashboard' },
  { id: 'files', label: 'My files', icon: Folder, to: '/dashboard' },
  { id: 'recent', label: 'Recent', icon: Clock, to: '/dashboard' },
  { id: 'starred', label: 'Starred', icon: Star, to: '/dashboard' },
  { id: 'shared', label: 'Shared', icon: Users, to: '/dashboard' },
  { id: 'trash', label: 'Trash', icon: Trash2, to: '/dashboard' },
];

const WORKSPACE_NAV_ITEMS = [
  { id: 'unified', label: 'Unified storage', icon: Layers, to: '/unified' },
  { id: 'transfer', label: 'Transfer between drives', icon: ArrowLeftRight, to: '/transfer' },
  { id: 'video-streaming', label: 'Video streaming', icon: Video, to: '/video-streaming' },
  { id: 'office', label: 'Office suite', icon: FileSpreadsheet, to: '/office' },
  { id: 'office-tools', label: 'Document tools', icon: Wrench, to: '/office/tools' },
];

const sectionLabelStyle = {
  padding: '4px 10px',
  fontSize: '0.8125rem',
  fontWeight: 500,
  color: 'var(--color-text-secondary)',
};

export const Sidebar = ({ onSelectView }) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { selectedAccount } = useSelector((s) => s.drive);
  const connectedAccounts = useAccountsWithStorage();
  const { activeNav } = useSelector((s) => s.ui);
  const { disconnectAccount, refreshAccount, reconnectAccount } = useDrive();
  const { mode, toggleColorMode } = useColorMode();
  const { user, signOut } = useAuth();

  const isSettings = location.pathname === '/settings';
  const isSupport = location.pathname === '/support';

  const handleNavClick = (itemId) => {
    dispatch(setSelectedAccount(null));
    dispatch(setCurrentFolder(null));
    dispatch(setActiveNav(itemId));
    if (window.innerWidth < 1024) dispatch(setSidebarOpen(false));
    onSelectView?.(itemId);
  };

  const handleUploadClick = () => {
    if (window.innerWidth < 1024) dispatch(setSidebarOpen(false));
    if (location.pathname === '/dashboard') {
      window.dispatchEvent(new CustomEvent('du:trigger-upload'));
    } else {
      navigate('/dashboard?upload=1');
    }
  };

  const handleAnalyticsClick = () => {
    if (window.innerWidth < 1024) dispatch(setSidebarOpen(false));
    if (location.pathname === '/dashboard') {
      window.dispatchEvent(new CustomEvent('du:open-analytics'));
    } else {
      navigate('/dashboard?analytics=1');
    }
  };

  return (
    <aside
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: 'var(--sidebar-width)',
        minWidth: 'var(--sidebar-width)',
        background: 'var(--color-bg-sidebar)',
        borderRight: '1px solid var(--color-border)',
        userSelect: 'none',
      }}
    >
      {/* ── Top: Brand + Collapse ── */}
      <div
        style={{
          padding: '18px 14px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <Link
          to="/dashboard"
          onClick={() => handleNavClick('home')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            textDecoration: 'none',
            color: 'inherit',
            paddingLeft: 4,
          }}
        >
          <LogoMark size={24} />
          <span style={{ fontSize: '1.125rem', fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--color-text-primary)' }}>
            DriveUnify
          </span>
        </Link>

        <button
          onClick={() => dispatch(setSidebarOpen(false))}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          className="du-icon-btn"
          style={{ width: 28, height: 28, borderRadius: 6 }}
        >
          <PanelLeftClose size={15} />
        </button>
      </div>

      {/* ── Primary Upload CTA ── */}
      <div style={{ padding: '0 12px 16px', flexShrink: 0 }}>
        <button
          type="button"
          onClick={handleUploadClick}
          className="du-btn du-btn-primary du-btn-lg"
          style={{ width: '100%' }}
        >
          <Upload size={15} />
          Upload files
        </button>
      </div>

      {/* ── Primary Navigation ── */}
      <div style={{ padding: '0 12px 8px', display: 'flex', flexDirection: 'column', gap: 2, flexShrink: 0 }}>
        {FILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === '/dashboard' && !selectedAccount && activeNav === item.id;

          return (
            <Link
              key={item.id}
              to={item.to}
              onClick={() => handleNavClick(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                minHeight: 36,
                padding: '0 10px',
                borderRadius: 6,
                background: isActive ? 'var(--color-accent-soft)' : 'transparent',
                color: 'var(--color-text-primary)',
                fontSize: '0.875rem',
                fontWeight: isActive ? 600 : 400,
                textDecoration: 'none',
                cursor: 'pointer',
                transition: 'background var(--transition-fast)',
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.background = 'var(--color-bg-overlay)';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.background = 'transparent';
              }}
            >
              <Icon
                size={15}
                style={{
                  flexShrink: 0,
                  color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                }}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div style={{ margin: '10px 0 8px', height: 1, background: 'var(--color-border)' }} />
        <div style={sectionLabelStyle}>Tools</div>
        {WORKSPACE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.to === '/office'
            ? location.pathname === '/office' || (location.pathname.startsWith('/office/') && !location.pathname.startsWith('/office/tools'))
            : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);

          return (
            <Link
              key={item.id}
              to={item.to}
              onClick={() => { if (window.innerWidth < 1024) dispatch(setSidebarOpen(false)); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                minHeight: 36,
                padding: '0 10px',
                borderRadius: 6,
                background: isActive ? 'var(--color-accent-soft)' : 'transparent',
                color: 'var(--color-text-primary)',
                fontSize: '0.875rem',
                fontWeight: isActive ? 600 : 400,
                textDecoration: 'none',
                cursor: 'pointer',
                transition: 'background var(--transition-fast)',
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.background = 'var(--color-bg-overlay)';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.background = 'transparent';
              }}
            >
              <Icon
                size={15}
                style={{
                  flexShrink: 0,
                  color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                }}
              />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* ── Connected Storage Section ── */}
      <div
        style={{
          flex: 1,
          padding: '12px 16px 12px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
        className="scrollbar-thin"
      >
        <div
          style={{
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>Storage</span>
          {connectedAccounts.length > 0 && (
            <button
              type="button"
              onClick={handleAnalyticsClick}
              style={{
                border: 0,
                background: 'transparent',
                padding: 0,
                fontSize: '0.75rem',
                color: 'var(--color-accent)',
                cursor: 'pointer',
              }}
            >
              Analytics
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {connectedAccounts.map((account) => (
            <AccountItem
              key={getAccountId(account)}
              account={account}
              onDisconnect={disconnectAccount}
              onRefresh={refreshAccount}
              onReconnect={reconnectAccount}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => dispatch(setConnectModalOpen(true))}
          className="du-btn"
          style={{ width: '100%', flexShrink: 0 }}
        >
          <Plus size={14} />
          Connect a drive
        </button>
      </div>

      {/* ── Bottom Section: Profile, Settings, Help ── */}
      <div
        style={{
          borderTop: '1px solid var(--color-border)',
          padding: '12px 16px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--color-text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {user?.displayName || user?.email?.split('@')[0] || 'My Account'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 2, fontSize: '0.8125rem' }}>
            <Link
              to="/settings"
              style={{
                color: 'var(--color-accent)',
                fontWeight: isSettings ? 600 : 400,
                textDecoration: 'none',
              }}
            >
              Settings
            </Link>
            <Link
              to="/support"
              style={{
                color: 'var(--color-accent)',
                fontWeight: isSupport ? 600 : 400,
                textDecoration: 'none',
              }}
            >
              Help
            </Link>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            onClick={toggleColorMode}
            title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="du-icon-btn du-icon-btn-outline"
            style={{ width: 32, height: 32, borderRadius: 6 }}
          >
            {mode === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            onClick={() => signOut()}
            title="Sign out"
            aria-label="Sign out"
            className="du-icon-btn"
            style={{ width: 32, height: 32, borderRadius: 6 }}
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
};
