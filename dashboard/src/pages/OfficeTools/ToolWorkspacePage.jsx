import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  UploadCloud,
  Cloud,
  Play,
  Loader2,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { TOOL_CATEGORIES, TOOLS_REGISTRY as TOOLS } from '../../tools/catalog';
import { runTool } from '../../tools/engines';
import { resolveToolIcon } from '../../components/tools/ToolCard';
import { CloudFilePickerModal } from '../../components/tools/CloudFilePickerModal';
import { ToolOptionsForm } from '../../components/tools/ToolOptionsForm';
import { ToolResultPreview } from '../../components/tools/ToolResultPreview';
import { subscribeLandingHandoff } from '../../services/officeHandoff';

const buildInitialOptions = (tool) => {
  const opts = {};
  (tool?.optionsSchema || []).forEach((f) => {
    const def = f.defaultValue ?? f.default;
    if (def !== undefined) opts[f.key] = def;
  });
  return opts;
};

export const ToolWorkspacePage = () => {
  const { toolId } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const fileBInputRef = useRef(null);

  const tool = useMemo(() => (TOOLS || []).find((t) => t.id === toolId) || null, [toolId]);
  const category = useMemo(
    () => (TOOL_CATEGORIES || []).find((c) => c.id === tool?.category) || null,
    [tool]
  );

  const [files, setFiles] = useState([]);
  const [fileB, setFileB] = useState(null);
  const [textInput, setTextInput] = useState('');
  const [options, setOptions] = useState(() => buildInitialOptions(tool));
  const [authorized, setAuthorized] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudTargetSlot, setCloudTargetSlot] = useState('primary');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const inputMode = tool?.inputMode || 'single';
  const isFormOnly = inputMode === 'form' || inputMode === 'none';
  const isTwoFiles = inputMode === 'two-files' || inputMode === 'two' || inputMode === 'ab' || inputMode === 'compare';
  const isMultiple = inputMode === 'files' || inputMode === 'multiple';
  const allowsText = inputMode === 'text' || inputMode === 'text-or-file';
  const acceptAttr = Array.isArray(tool?.accept) ? tool.accept.join(',') : tool?.accept || undefined;

  useEffect(() => {
    setFiles([]);
    setFileB(null);
    setTextInput('');
    setOptions(buildInitialOptions(tool));
    setAuthorized(false);
    setError('');
    setResult(null);
    setProgress(0);
    setProgressMsg('');
  }, [toolId, tool]);

  useEffect(() => {
    if (!tool) return undefined;
    return subscribeLandingHandoff(({ files: incomingFiles, buffer, fileName, mimeType }) => {
      const rawList =
        Array.isArray(incomingFiles) && incomingFiles.length > 0
          ? incomingFiles
          : buffer && fileName
            ? [{ buffer, fileName, mimeType }]
            : [];
      const converted = rawList
        .filter((f) => f?.buffer && f?.fileName)
        .map(
          (f) =>
            new File([f.buffer], f.fileName, {
              type: f.mimeType || 'application/octet-stream',
            })
        );
      if (converted.length === 0) return;

      if (isTwoFiles) {
        setFiles([converted[0]]);
        if (converted[1]) {
          setFileB(converted[1]);
        }
      } else if (isMultiple) {
        setFiles((prev) => [...prev, ...converted]);
      } else {
        setFiles([converted[0]]);
      }
    });
  }, [tool, isTwoFiles, isMultiple]);

  if (!tool) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--color-bg-base)', color: 'var(--color-text-primary)', padding: 32 }}>
        <button
          type="button"
          onClick={() => navigate('/office/tools')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-surface)',
            color: 'var(--color-text-primary)',
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={16} /> Back to Document Tools
        </button>
        <div style={{ marginTop: 32, fontSize: '1.1rem', fontWeight: 600 }}>
          Tool &quot;{toolId}&quot; not found.
        </div>
      </div>
    );
  }

  const Icon = resolveToolIcon(tool.icon || category?.icon);
  const accent = category?.color || category?.accent || '#3b82f6';

  const handleLocalFiles = (fileList, slot = 'primary') => {
    const picked = Array.from(fileList || []);
    if (picked.length === 0) return;
    if (slot === 'secondary') {
      setFileB(picked[0]);
      return;
    }
    if (isMultiple) {
      setFiles((prev) => [...prev, ...picked]);
    } else {
      setFiles([picked[0]]);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    handleLocalFiles(e.dataTransfer?.files, 'primary');
  };

  const handleRun = async () => {
    setError('');
    if (tool.requiresAuthorization && !authorized) {
      setError('Please confirm authorization before running this tool.');
      return;
    }
    if (!isFormOnly && !allowsText && files.length === 0) {
      setError('Please select at least one input file.');
      return;
    }
    if (isTwoFiles && (!files[0] || !fileB)) {
      setError('Please select both File A and File B for comparison.');
      return;
    }
    if (allowsText && files.length === 0 && !textInput.trim()) {
      setError('Please provide input text or select a file.');
      return;
    }

    setRunning(true);
    setProgress(5);
    setProgressMsg('Starting...');
    setResult(null);

    try {
      const inputFiles = isTwoFiles ? [files[0], fileB].filter(Boolean) : files;
      const res = await runTool(tool, {
        files: inputFiles,
        text: textInput,
        formData: options,
        options,
        onProgress: (pctOrObj, msg) => {
          if (pctOrObj && typeof pctOrObj === 'object') {
            if (typeof pctOrObj.percent === 'number') setProgress(pctOrObj.percent);
            if (pctOrObj.message) setProgressMsg(pctOrObj.message);
          } else {
            if (typeof pctOrObj === 'number') setProgress(pctOrObj);
            if (msg) setProgressMsg(msg);
          }
        },
      });
      setProgress(100);
      setResult(res);
    } catch (err) {
      setError(err?.message || 'Tool execution failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg-base)', color: 'var(--color-text-primary)' }}>
      {/* Header */}
      <header
        style={{
          background: 'var(--color-bg-surface)',
          borderBottom: '1px solid var(--color-border)',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => navigate('/office/tools')}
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
            All Tools
          </button>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: `${accent}18`,
              color: accent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon size={18} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>{tool.name}</h1>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              {category?.name || tool.category} · {tool.description}
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: '0 auto', padding: '24px 20px 56px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Step 1: Input Source */}
        {!isFormOnly && (
          <section
            style={{
              background: 'var(--color-bg-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 12,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                1. Input {isTwoFiles ? '(File A & File B)' : isMultiple ? 'Files' : 'Source'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCloudTargetSlot('primary');
                  setCloudModalOpen(true);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <Cloud size={15} style={{ color: '#3b82f6' }} />
                Choose from DriveUnify Cloud
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: `2px dashed ${dragActive ? accent : 'var(--color-border)'}`,
                borderRadius: 10,
                padding: '24px 16px',
                textAlign: 'center',
                background: dragActive ? `${accent}10` : 'var(--color-bg-elevated)',
                cursor: 'pointer',
                transition: 'border-color 0.15s ease',
              }}
            >
              <UploadCloud size={26} style={{ margin: '0 auto 8px', color: accent }} />
              <div style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                Drop {isMultiple ? 'files' : 'a file'} here or click to browse
              </div>
              {acceptAttr && (
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
                  Accepted: {acceptAttr}
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                multiple={isMultiple}
                accept={acceptAttr}
                style={{ display: 'none' }}
                onChange={(e) => handleLocalFiles(e.target.files, 'primary')}
              />
            </div>

            {files.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {files.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'var(--color-bg-elevated)',
                      border: '1px solid var(--color-border)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <FileText size={15} style={{ color: accent }} />
                      {isTwoFiles ? `File A: ${f.name}` : f.name} ({(f.size / 1024).toFixed(1)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ background: 'transparent', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {isTwoFiles && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => fileBInputRef.current?.click()}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-bg-elevated)',
                    color: 'var(--color-text-primary)',
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {fileB ? `File B: ${fileB.name}` : 'Select File B (Local)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCloudTargetSlot('secondary');
                    setCloudModalOpen(true);
                  }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-bg-elevated)',
                    color: 'var(--color-text-primary)',
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  Pick File B from Cloud
                </button>
                <input
                  ref={fileBInputRef}
                  type="file"
                  accept={acceptAttr}
                  style={{ display: 'none' }}
                  onChange={(e) => handleLocalFiles(e.target.files, 'secondary')}
                />
              </div>
            )}

            {allowsText && (
              <textarea
                rows={4}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Or paste text / markdown / JSON directly here..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.85rem',
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            )}
          </section>
        )}

        {/* Step 2: Options */}
        <section
          style={{
            background: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 12,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
            {isFormOnly ? '1. Configure Parameters' : '2. Options'}
          </span>
          <ToolOptionsForm
            tool={tool}
            options={options}
            onChange={setOptions}
            authorized={authorized}
            onAuthorizedChange={setAuthorized}
          />
        </section>

        {/* Step 3: Process */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 20px',
              borderRadius: 10,
              border: 'none',
              background: accent,
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: running ? 'wait' : 'pointer',
              opacity: running ? 0.8 : 1,
            }}
          >
            {running ? <Loader2 size={17} className="animate-spin" /> : <Play size={17} />}
            {running ? `Processing (${progress}%)...` : `Run ${tool.name}`}
          </button>
          {running && progressMsg && (
            <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>{progressMsg}</span>
          )}
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#ef4444',
              fontSize: '0.85rem',
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Step 4: Preview & Save */}
        {result && (
          <section
            style={{
              background: 'var(--color-bg-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 12,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>Result</span>
            <ToolResultPreview result={result} />
          </section>
        )}
      </main>

      <CloudFilePickerModal
        open={cloudModalOpen}
        onClose={() => setCloudModalOpen(false)}
        accept={tool.accept}
        onSelectFile={(file) => {
          if (cloudTargetSlot === 'secondary') setFileB(file);
          else if (isMultiple) setFiles((prev) => [...prev, file]);
          else setFiles([file]);
        }}
      />
    </div>
  );
};

export default ToolWorkspacePage;
