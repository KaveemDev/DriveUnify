import React from 'react';
import { useNavigate } from 'react-router-dom';
import * as LucideIcons from 'lucide-react';
import { ArrowRight, Sparkles, ShieldCheck, Cpu } from 'lucide-react';

const FIDELITY_BADGES = {
  high: {
    label: 'High Fidelity',
    bg: 'rgba(16, 185, 129, 0.12)',
    color: '#10b981',
    border: 'rgba(16, 185, 129, 0.25)',
    icon: ShieldCheck,
  },
  extraction: {
    label: 'Content Extraction',
    bg: 'rgba(245, 158, 11, 0.12)',
    color: '#f59e0b',
    border: 'rgba(245, 158, 11, 0.25)',
    icon: Cpu,
  },
  ai: {
    label: 'Browser AI',
    bg: 'rgba(139, 92, 246, 0.12)',
    color: '#8b5cf6',
    border: 'rgba(139, 92, 246, 0.25)',
    icon: Sparkles,
  },
};

export const resolveToolIcon = (iconName) => {
  if (!iconName) return LucideIcons.Wrench;
  return LucideIcons[iconName] || LucideIcons.Wrench;
};

export const ToolCard = ({ tool, category, compact = false }) => {
  const navigate = useNavigate();
  const Icon = resolveToolIcon(tool.icon || category?.icon);
  const accent = category?.color || category?.accent || '#3b82f6';
  const fidelityKey = (tool.engine === 'ai' || tool.fidelity === 'client-ai') ? 'ai' : tool.fidelity || 'high';
  const badge = FIDELITY_BADGES[fidelityKey] || FIDELITY_BADGES.high;
  const BadgeIcon = badge.icon;

  return (
    <button
      type="button"
      onClick={() => navigate(`/office/tools/${tool.id}`)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
        width: '100%',
        padding: compact ? '12px 14px' : '16px',
        borderRadius: 12,
        background: 'var(--color-bg-surface)',
        border: '1px solid var(--color-border)',
        cursor: 'pointer',
        transition: 'transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
        position: 'relative',
        gap: compact ? 8 : 10,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = accent;
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.12)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border)';
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 }}>
        <div
          style={{
            width: compact ? 32 : 36,
            height: compact ? 32 : 36,
            borderRadius: 9,
            background: `${accent}18`,
            color: accent,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={compact ? 16 : 18} />
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: '0.6875rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: 999,
            background: badge.bg,
            color: badge.color,
            border: `1px solid ${badge.border}`,
            whiteSpace: 'nowrap',
          }}
        >
          <BadgeIcon size={11} />
          {badge.label}
        </span>
      </div>

      <div style={{ width: '100%' }}>
        <div
          style={{
            fontSize: compact ? '0.875rem' : '0.9375rem',
            fontWeight: 600,
            color: 'var(--color-text-primary)',
            marginBottom: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {tool.name}
          </span>
          <ArrowRight size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
        </div>
        {!compact && (
          <p
            style={{
              margin: 0,
              fontSize: '0.8125rem',
              lineHeight: 1.45,
              color: 'var(--color-text-secondary)',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {tool.description}
          </p>
        )}
      </div>

      {!compact && category && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
          <span
            style={{
              fontSize: '0.6875rem',
              fontWeight: 500,
              color: 'var(--color-text-muted)',
              background: 'var(--color-bg-elevated)',
              padding: '2px 7px',
              borderRadius: 5,
              border: '1px solid var(--color-border)',
            }}
          >
            {category.shortName || category.name}
          </span>
          {tool.accept && (
            <span style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>
              {Array.isArray(tool.accept) ? tool.accept.slice(0, 3).join(', ') : tool.accept}
            </span>
          )}
        </div>
      )}
    </button>
  );
};

export default ToolCard;
