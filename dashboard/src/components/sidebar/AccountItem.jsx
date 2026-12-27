import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { X, RefreshCw } from 'lucide-react';
import { setSelectedAccount } from '../../store/slices/driveSlice';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { GoogleDriveIcon, CloudProviderIcon } from '../common/ProviderBadge';
import { formatFileSize } from '../../utils/formatters';
import { getAccountColor } from '../../config/constants';
import { getInitials } from '../../utils/formatters';
import { getAccountId } from '../../utils/helpers';

export const AccountItem = ({ account, onDisconnect, onRefresh, onReconnect }) => {
  const dispatch = useDispatch();
  const { selectedAccount } = useSelector((s) => s.drive);
  const [showConfirm, setShowConfirm] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [hovered, setHovered] = useState(false);

  const isExpired = account.needsReconnect || account.expired;
  const accountId = getAccountId(account);
  const isSelected = selectedAccount === accountId;
  const storage = account.storage;
  const usedPct = storage ? Math.min(100, storage.usedPercent) : 0;

  const handleSelect = () => dispatch(setSelectedAccount(isSelected ? null : accountId));

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await onDisconnect(accountId);
    } finally {
      setDisconnecting(false);
      setShowConfirm(false);
    }
  };

  const handleReconnect = async (e) => {
    e.stopPropagation();
    setReconnecting(true);
    try {
      await onReconnect?.(accountId);
    } finally {
      setReconnecting(false);
    }
  };

  return (
    <>
      <div
        onClick={handleSelect}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          padding: '6px 8px',
          margin: '0 -8px',
          borderRadius: 6,
          cursor: 'pointer',
          background: isSelected
            ? 'var(--color-accent-soft)'
            : hovered
            ? 'var(--color-bg-overlay)'
            : 'transparent',
          transition: 'background var(--transition-fast)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <div
            style={{
              fontSize: '0.875rem',
              fontWeight: isSelected ? 600 : 400,
              color: 'var(--color-text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              minWidth: 0,
            }}
            title={account.email}
          >
            {({ dropbox: 'Dropbox', onedrive: 'OneDrive' }[account.provider] || 'Google Drive')}
          </div>

          {isExpired ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
              <button
                onClick={handleReconnect}
                disabled={reconnecting}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  padding: '2px 7px',
                  borderRadius: 4,
                  border: '1px solid var(--color-warning-border)',
                  background: 'var(--color-warning-bg)',
                  color: 'var(--color-warning)',
                  fontSize: '0.7rem',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                <RefreshCw size={10} className={reconnecting ? 'animate-spin' : ''} />
                {reconnecting ? 'Connecting…' : 'Reconnect'}
              </button>
            </div>
          ) : hovered ? (
            <div style={{ display: 'flex', gap: 2, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRefresh?.(accountId);
                }}
                title="Refresh"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 4,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RefreshCw size={11} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowConfirm(true);
                }}
                title="Disconnect"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 4,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-danger)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={11} />
              </button>
            </div>
          ) : null}
        </div>

        <div
          style={{
            height: 6,
            borderRadius: 3,
            background: 'var(--color-bg-overlay)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${usedPct}%`,
              minWidth: usedPct > 0 ? 4 : 0,
              height: 6,
              borderRadius: 3,
              background: getAccountColor(account),
              transition: 'width 0.4s ease',
            }}
          />
        </div>

        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
          {storage
            ? `${formatFileSize(storage.used)} of ${formatFileSize(storage.limit)} used`
            : account.email}
        </div>
      </div>

      <ConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Disconnect account?"
        description={`This will remove ${account.email} and all its files from DriveUnify. The files in Google Drive are not affected.`}
        confirmLabel="Disconnect"
        confirmVariant="danger"
        loading={disconnecting}
        onConfirm={handleDisconnect}
      />
    </>
  );
};
