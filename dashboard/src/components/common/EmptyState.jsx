export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        minHeight: 400,
        gap: 20,
        textAlign: 'center',
        padding: '32px 20px',
      }}
    >
      <div
        style={{
          width: 88,
          height: 88,
          borderRadius: '50%',
          background: 'var(--color-accent-soft)',
          border: '1px solid var(--color-accent-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-accent)',
          }}
        >
          {Icon && <Icon size={26} strokeWidth={1.75} />}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 380 }}>
        <h2
          style={{
            margin: 0,
            fontSize: '1.15rem',
            fontWeight: 600,
            letterSpacing: '-0.015em',
            color: 'var(--color-text-primary)',
          }}
        >
          {title}
        </h2>
        {description && (
          <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.55, color: 'var(--color-text-secondary)' }}>
            {description}
          </p>
        )}
      </div>

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className={action.variant === 'danger' ? 'du-btn du-btn-danger du-btn-lg' : 'du-btn du-btn-primary du-btn-lg'}
        >
          {action.icon && <action.icon size={16} />}
          {action.label}
        </button>
      )}
    </div>
  );
};
