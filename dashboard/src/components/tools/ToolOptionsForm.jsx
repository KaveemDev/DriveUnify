import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Key, ShieldAlert } from 'lucide-react';

const AI_KEY_STORAGE = 'driveunify_ai_api_key';

export const ToolOptionsForm = ({
  tool,
  options,
  onChange,
  authorized,
  onAuthorizedChange,
}) => {
  const [aiOpen, setAiOpen] = useState(false);
  const [apiKey, setApiKey] = useState(() => {
    try {
      return localStorage.getItem(AI_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });

  const schema = Array.isArray(tool?.optionsSchema) ? tool.optionsSchema : [];

  const handleFieldChange = (key, value) => {
    onChange({ ...options, [key]: value });
  };

  const handleApiKeyChange = (val) => {
    setApiKey(val);
    try {
      if (val) localStorage.setItem(AI_KEY_STORAGE, val);
      else localStorage.removeItem(AI_KEY_STORAGE);
    } catch {
      // ignore storage errors
    }
  };

  if (schema.length === 0 && !tool?.requiresAuthorization && tool?.engine !== 'ai') {
    return (
      <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
        No extra options required for this tool. Click Run to process.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {schema.map((field) => {
        const value = options[field.key] ?? field.defaultValue ?? field.default ?? '';
        const label = field.label || field.key;

        if (field.type === 'toggle' || field.type === 'checkbox' || field.type === 'boolean') {
          return (
            <label
              key={field.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.85rem',
                color: 'var(--color-text-primary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) => handleFieldChange(field.key, e.target.checked)}
              />
              <span>{label}</span>
            </label>
          );
        }

        if (field.type === 'select') {
          return (
            <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                {label}
              </label>
              <select
                value={value}
                onChange={(e) => handleFieldChange(field.key, e.target.value)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.85rem',
                  outline: 'none',
                }}
              >
                {(field.options || []).map((opt) => {
                  const optVal = typeof opt === 'object' ? opt.value : opt;
                  const optLabel = typeof opt === 'object' ? opt.label : opt;
                  return (
                    <option key={optVal} value={optVal}>
                      {optLabel}
                    </option>
                  );
                })}
              </select>
            </div>
          );
        }

        if (field.type === 'textarea') {
          return (
            <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                {label}
              </label>
              <textarea
                rows={field.rows || 3}
                value={value}
                placeholder={field.placeholder || ''}
                onChange={(e) => handleFieldChange(field.key, e.target.value)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.85rem',
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>
          );
        }

        return (
          <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              {label}
            </label>
            <input
              type={field.type === 'number' ? 'number' : field.type === 'color' ? 'color' : 'text'}
              value={value}
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.placeholder || ''}
              onChange={(e) =>
                handleFieldChange(
                  field.key,
                  field.type === 'number' ? Number(e.target.value) : e.target.value
                )
              }
              style={{
                padding: field.type === 'color' ? '2px 4px' : '8px 10px',
                height: field.type === 'color' ? 36 : 'auto',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-elevated)',
                color: 'var(--color-text-primary)',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
          </div>
        );
      })}

      {tool?.requiresAuthorization && (
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 8,
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: 'var(--color-text-primary)',
            fontSize: '0.8125rem',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={Boolean(authorized)}
            onChange={(e) => onAuthorizedChange(e.target.checked)}
            style={{ marginTop: 2 }}
          />
          <span>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ShieldAlert size={14} style={{ color: '#f59e0b' }} /> Authorization Required:
            </strong>{' '}
            I confirm I am authorized to modify or unlock this document.
          </span>
        </label>
      )}

      {tool?.engine === 'ai' && (
        <div
          style={{
            borderRadius: 8,
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-elevated)',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            onClick={() => setAiOpen((v) => !v)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '9px 12px',
              background: 'transparent',
              border: 'none',
              color: 'var(--color-text-secondary)',
              fontSize: '0.8125rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Key size={14} /> Optional AI API Key (Local browser mode works without any key)
            </span>
            {aiOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>
          {aiOpen && (
            <div style={{ padding: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => handleApiKeyChange(e.target.value)}
                placeholder="sk-... (optional, stored locally in your browser)"
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.82rem',
                  outline: 'none',
                }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Leave blank to use DriveUnify&apos;s built-in offline browser NLP/extractive mode.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ToolOptionsForm;
