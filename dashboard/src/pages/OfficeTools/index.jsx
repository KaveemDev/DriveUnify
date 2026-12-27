import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  Sparkles,
  FileSpreadsheet,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { TOOL_CATEGORIES, TOOLS_REGISTRY as TOOLS } from '../../tools/catalog';
import { ToolCard } from '../../components/tools/ToolCard';

const FIDELITY_FILTERS = [
  { id: 'all', label: 'All Engines' },
  { id: 'high', label: 'High Fidelity' },
  { id: 'extraction', label: 'Content Extraction' },
  { id: 'ai', label: 'Browser AI' },
];

export const OfficeToolsPage = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [fidelityFilter, setFidelityFilter] = useState('all');

  const categoryMap = useMemo(() => {
    const map = {};
    (TOOL_CATEGORIES || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = {};
    (TOOLS || []).forEach((t) => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });
    return counts;
  }, []);

  const popularTools = useMemo(() => {
    const marked = (TOOLS || []).filter((t) => t.popular);
    return (marked.length > 0 ? marked : TOOLS || []).slice(0, 6);
  }, []);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (TOOLS || []).filter((tool) => {
      if (selectedCategory !== 'all' && tool.category !== selectedCategory) return false;
      if (fidelityFilter !== 'all') {
        const effFidelity = (tool.engine === 'ai' || tool.fidelity === 'client-ai') ? 'ai' : tool.fidelity || 'high';
        if (effFidelity !== fidelityFilter) return false;
      }
      if (!q) return true;
      const haystack = [
        tool.name,
        tool.description,
        ...(Array.isArray(tool.tags) ? tool.tags : []),
        ...(Array.isArray(tool.searchIntent) ? tool.searchIntent : tool.searchIntent ? [tool.searchIntent] : []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [search, selectedCategory, fidelityFilter]);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--color-bg-base)',
        color: 'var(--color-text-primary)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          background: 'var(--color-bg-surface)',
          borderBottom: '1px solid var(--color-border)',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-secondary)',
              fontSize: '0.8125rem',
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} />
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => navigate('/office')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-secondary)',
              fontSize: '0.8125rem',
              cursor: 'pointer',
            }}
          >
            <FileSpreadsheet size={15} />
            Office Editor
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 700, letterSpacing: '-0.01em' }}>
              DriveUnify Document Tools
            </h1>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              {(TOOL_CATEGORIES || []).length} categories · {(TOOLS || []).length} browser-native tools
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: 420 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
            }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tools (e.g. merge pdf, docx to md, ocr, qr)..."
            style={{
              width: '100%',
              padding: '9px 34px 9px 36px',
              borderRadius: 10,
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-elevated)',
              color: 'var(--color-text-primary)',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{
                position: 'absolute',
                right: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
                padding: 4,
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </header>

      <main style={{ maxWidth: 1320, width: '100%', margin: '0 auto', padding: '24px 24px 48px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Popular Tools Strip */}
        {!search && selectedCategory === 'all' && fidelityFilter === 'all' && popularTools.length > 0 && (
          <section>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
              <Sparkles size={15} style={{ color: '#f59e0b' }} />
              Popular Tools
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: 10,
              }}
            >
              {popularTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} category={categoryMap[tool.category]} compact />
              ))}
            </div>
          </section>
        )}

        {/* Filters */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: `1px solid ${selectedCategory === 'all' ? 'var(--color-text-primary)' : 'var(--color-border)'}`,
                  background: selectedCategory === 'all' ? 'var(--color-text-primary)' : 'var(--color-bg-surface)',
                  color: selectedCategory === 'all' ? 'var(--color-bg-base)' : 'var(--color-text-primary)',
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                All ({(TOOLS || []).length})
              </button>
              {(TOOL_CATEGORIES || []).map((cat) => {
                const active = selectedCategory === cat.id;
                const count = categoryCounts[cat.id] || 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 6,
                      border: `1px solid ${active ? 'var(--color-text-primary)' : 'var(--color-border)'}`,
                      background: active ? 'var(--color-text-primary)' : 'var(--color-bg-surface)',
                      color: active ? 'var(--color-bg-base)' : 'var(--color-text-primary)',
                      fontSize: '0.8125rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {cat.shortName || cat.name} ({count})
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <SlidersHorizontal size={14} style={{ color: 'var(--color-text-muted)' }} />
              <select
                value={fidelityFilter}
                onChange={(e) => setFidelityFilter(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.8rem',
                }}
              >
                {FIDELITY_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Tools Grid */}
        <section>
          <div style={{ marginBottom: 12, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            Showing {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}
          </div>
          {filteredTools.length === 0 ? (
            <div
              style={{
                padding: 48,
                textAlign: 'center',
                borderRadius: 12,
                border: '1px dashed var(--color-border)',
                color: 'var(--color-text-muted)',
              }}
            >
              No tools matched your search or filters.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
                gap: 14,
              }}
            >
              {filteredTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} category={categoryMap[tool.category]} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default OfficeToolsPage;
