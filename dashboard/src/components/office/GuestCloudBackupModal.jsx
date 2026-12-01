import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { X, CloudUpload, HardDrive, Plus, Check, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { setConnectModalOpen } from '../../store/slices/uiSlice';
import { GoogleDriveIcon, DropboxIcon, OneDriveIcon } from '../common/ProviderBadge';

const ProviderIcon = ({ provider }) => {
  if (provider === 'dropbox') return <DropboxIcon size={18} />;
  if (provider === 'onedrive') return <OneDriveIcon size={18} />;
  return <GoogleDriveIcon size={18} />;
};

export const GuestCloudBackupModal = ({
  open,
  onClose,
  fileName,
  onSelectAccount,
  saving = false,
}) => {
  const dispatch = useDispatch();
  const { user, signIn } = useAuth();
  const { connectedAccounts } = useSelector((s) => s.drive);
  const [signingIn, setSigningIn] = useState(false);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(4px)',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          borderRadius: 14,
          background: 'var(--color-bg-elevated, #111827)',
          border: '1px solid var(--color-border, #1f2937)',
          boxShadow: '0 24px 48px rgba(0,0,0,0.4)',
          padding: 24,
          color: 'var(--color-text-primary, #f8fafc)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
                background: 'rgba(99, 102, 241, 0.14)',
                color: '#818cf8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CloudUpload size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>
                {user ? 'Save to Cloud Drive' : 'Back up to DriveUnify'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-muted, #94a3b8)' }}>
                {fileName || 'Untitled document'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-text-muted, #94a3b8)',
              cursor: 'pointer',
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {!user ? (
          <div>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--color-text-secondary, #cbd5e1)', marginBottom: 18 }}>
              Sign in to back up this document directly to Google Drive, Dropbox, or OneDrive and manage all your cloud storage in DriveUnify.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '10px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#4f46e5',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  cursor: signingIn ? 'wait' : 'pointer',
                }}
              >
                {signingIn ? <Loader2 size={16} className="animate-spin" /> : <GoogleDriveIcon size={16} />}
                {signingIn ? 'Signing in…' : 'Sign in with Google'}
              </button>
              <button
                onClick={onClose}
                style={{
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border, #334155)',
                  background: 'transparent',
                  color: 'var(--color-text-secondary, #cbd5e1)',
                  fontWeight: 500,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                Keep working locally
              </button>
            </div>
          </div>
        ) : (
          <div>
            {connectedAccounts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <HardDrive size={28} style={{ margin: '0 auto 8px', opacity: 0.6 }} />
                <p style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary, #cbd5e1)', marginBottom: 14 }}>
                  No cloud drives connected yet. Connect Google Drive, Dropbox, or OneDrive to save this file.
                </p>
                <button
                  onClick={() => {
                    onClose();
                    dispatch(setConnectModalOpen(true));
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '9px 16px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#4f46e5',
                    color: '#fff',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={15} /> Connect a Drive
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #94a3b8)', marginBottom: 4 }}>
                  Choose a connected account to save this document:
                </div>
                {connectedAccounts.map((acc) => (
                  <button
                    key={`${acc.provider}-${acc.email}`}
                    disabled={saving}
                    onClick={() => onSelectAccount?.(acc)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 9,
                      border: '1px solid var(--color-border, #334155)',
                      background: 'var(--color-bg-base, #0b0f17)',
                      color: 'var(--color-text-primary, #f8fafc)',
                      cursor: saving ? 'wait' : 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <ProviderIcon provider={acc.provider} />
                      <div>
                        <div style={{ fontSize: '0.84rem', fontWeight: 500 }}>{acc.email}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted, #94a3b8)', textTransform: 'capitalize' }}>
                          {acc.provider}
                        </div>
                      </div>
                    </div>
                    {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} style={{ opacity: 0.5 }} />}
                  </button>
                ))}
                <button
                  onClick={() => {
                    onClose();
                    dispatch(setConnectModalOpen(true));
                  }}
                  style={{
                    marginTop: 6,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px dashed var(--color-border, #334155)',
                    background: 'transparent',
                    color: 'var(--color-text-secondary, #cbd5e1)',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} /> Connect another drive
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
