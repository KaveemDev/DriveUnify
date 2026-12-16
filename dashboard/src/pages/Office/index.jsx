import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Presentation,
  FileType,
  Sparkles,
  Upload,
  Play,
  Wrench,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { useColorMode } from '../../theme';
import { findAccountForFile } from '../../utils/helpers';
import {
  getExportFormatsForFile,
  getOfficeDocType,
  getOfficeExtension,
  replaceFileExtension,
} from '../../utils/officeFiles';
import { LogoMark } from '../../components/common/LogoMark';
import { OfficeEmbed } from '../../components/office/OfficeEmbed';
import { ExportFormatMenu } from '../../components/office/ExportFormatMenu';
import { GuestCloudBackupModal } from '../../components/office/GuestCloudBackupModal';
import { ConnectDriveModal } from '../../components/modals/ConnectDriveModal';
import { setConnectModalOpen } from '../../store/slices/uiSlice';
import { downloadFileBuffer, saveFileBufferToDrive } from '../../services/officeFileService';
import { consumeHandoffFile, subscribeLandingHandoff } from '../../services/officeHandoff';

const DOC_TYPES = [
  { key: 'docx', label: 'Word Document', short: 'Word', ext: 'docx', icon: FileText, color: '#3b82f6' },
  { key: 'xlsx', label: 'Excel Spreadsheet', short: 'Excel', ext: 'xlsx', icon: FileSpreadsheet, color: '#10b981' },
  { key: 'pptx', label: 'PowerPoint Deck', short: 'PowerPoint', ext: 'pptx', icon: Presentation, color: '#f59e0b' },
  { key: 'pdf', label: 'PDF Document', short: 'PDF', ext: 'pdf', icon: FileType, color: '#ef4444' },
];

const ROUTE_TO_DOCTYPE = {
  '/office/word': 'docx',
  '/office/excel': 'xlsx',
  '/office/powerpoint': 'pptx',
  '/office/pdf': 'pdf',
};

export default function OfficePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { mode } = useColorMode();
  const { connectedAccounts } = useSelector((s) => s.drive);
  const { connectModalOpen } = useSelector((s) => s.ui);

  const embedRef = useRef(null);
  const fileInputRef = useRef(null);

  const [activeDriveFile, setActiveDriveFile] = useState(location.state?.driveFile || null);
  const [docTitle, setDocTitle] = useState(location.state?.driveFile?.name || 'Untitled');
  const [isDirty, setIsDirty] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [loadingCloudFile, setLoadingCloudFile] = useState(false);
  const [downloadingLocal, setDownloadingLocal] = useState(false);
  const [downloadingExt, setDownloadingExt] = useState(null);
  const [savingCloud, setSavingCloud] = useState(false);
  const [savingCloudExt, setSavingCloudExt] = useState(null);
  const [pendingCloudTargetExt, setPendingCloudTargetExt] = useState(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [shellMode, setShellMode] = useState('simple');
  const [activeDocType, setActiveDocType] = useState(() =>
    location.state?.driveFile ? getOfficeDocType(location.state.driveFile) : null
  );

  const currentExt = useMemo(() => getOfficeExtension(docTitle), [docTitle]);
  const exportFormats = useMemo(
    () => getExportFormatsForFile(activeDocType || docTitle),
    [activeDocType, docTitle]
  );

  const routeDocType = ROUTE_TO_DOCTYPE[location.pathname] || null;
  const newParam = searchParams.get('new');
  const srcParam = searchParams.get('src');
  const nameParam = searchParams.get('name');
  const handoffParam = searchParams.get('handoff');
  const readOnlyParam = Boolean(location.state?.readOnly || searchParams.get('readonly') === '1');
  const presentParam = Boolean(location.state?.present || searchParams.get('present') === '1');

  const activeAccount = useMemo(
    () => (activeDriveFile ? findAccountForFile(connectedAccounts, activeDriveFile) : null),
    [connectedAccounts, activeDriveFile]
  );

  const openLocalFile = useCallback(async (file) => {
    if (!file) return;
    const buffer = await file.arrayBuffer();
    setActiveDriveFile(null);
    setDocTitle(file.name);
    setIsDirty(false);
    setEditorOpen(true);
    setTimeout(() => {
      embedRef.current?.loadFile({
        buffer,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
      });
    }, 50);
  }, []);

  const createNewDoc = useCallback((docType) => {
    const meta = DOC_TYPES.find((d) => d.key === docType) || DOC_TYPES[0];
    const fileName = `Untitled.${meta.ext}`;
    setActiveDriveFile(null);
    setDocTitle(fileName);
    setIsDirty(false);
    setNewMenuOpen(false);
    setEditorOpen(true);
    setTimeout(() => {
      embedRef.current?.createNew({ docType: meta.key, fileName });
    }, 50);
  }, []);

  // Handle initial route / query / state / handoff loading
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      if (location.state?.driveFile) {
        const driveFile = location.state.driveFile;
        const account = findAccountForFile(connectedAccounts, driveFile);
        if (!account) {
          toast.error('Please connect the cloud account for this file first.');
          return;
        }
        setLoadingCloudFile(true);
        setEditorOpen(true);
        setActiveDriveFile(driveFile);
        setDocTitle(driveFile.name);
        try {
          const { buffer, fileName, mimeType } = await downloadFileBuffer(driveFile, account);
          if (cancelled) return;
          setDocTitle(fileName);
          setActiveDocType(getOfficeDocType(fileName));
          await embedRef.current?.loadFile({
            buffer,
            fileName,
            mimeType,
            readOnly: readOnlyParam,
            present: presentParam,
          });
        } catch (err) {
          if (!cancelled) toast.error(err.message || 'Failed to open cloud file');
        } finally {
          if (!cancelled) setLoadingCloudFile(false);
        }
        return;
      }

      if (handoffParam) {
        const handoff = await consumeHandoffFile(handoffParam);
        if (!cancelled && handoff) {
          setActiveDriveFile(null);
          setDocTitle(handoff.fileName);
          setEditorOpen(true);
          setTimeout(() => {
            embedRef.current?.loadFile(handoff);
          }, 50);
        }
        return;
      }

      if (srcParam) {
        const fileName = nameParam || srcParam.split('/').pop()?.split('?')[0] || 'document.docx';
        setActiveDriveFile(null);
        setDocTitle(fileName);
        setEditorOpen(true);
        setTimeout(() => {
          embedRef.current?.loadUrl({
            url: srcParam,
            fileName,
            readOnly: readOnlyParam,
            present: presentParam,
          });
        }, 50);
        return;
      }

      if (newParam) {
        const normalized = newParam === '1' && routeDocType ? routeDocType : newParam;
        createNewDoc(normalized);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [location.state, handoffParam, srcParam, nameParam, newParam, routeDocType, readOnlyParam, presentParam, connectedAccounts, createNewDoc]);

  // Listen for cross-origin landing page postMessage handoff
  useEffect(() => {
    return subscribeLandingHandoff(({ buffer, fileName, mimeType, files, present, readOnly }) => {
      const first = files?.[0];
      const resolvedBuffer = buffer || first?.buffer;
      const resolvedName = fileName || first?.fileName;
      const resolvedMime = mimeType || first?.mimeType || 'application/octet-stream';
      if (!resolvedBuffer || !resolvedName) return;

      setActiveDriveFile(null);
      setDocTitle(resolvedName);
      setActiveDocType(getOfficeDocType(resolvedName));
      setEditorOpen(true);
      setTimeout(() => {
        embedRef.current?.loadFile({
          buffer: resolvedBuffer,
          fileName: resolvedName,
          mimeType: resolvedMime,
          readOnly: readOnlyParam || Boolean(readOnly),
          present: presentParam || Boolean(present),
        });
      }, 50);
    });
  }, [readOnlyParam, presentParam]);

  const handleDownloadLocal = async (targetExt) => {
    setDownloadingLocal(true);
    setDownloadingExt(targetExt || currentExt || null);
    try {
      const result = await embedRef.current?.requestSave(targetExt ? { targetExt } : {});
      if (!result?.buffer) return;
      const fallbackName = targetExt
        ? replaceFileExtension(docTitle || 'document', targetExt)
        : docTitle || 'document.docx';
      const downloadName = result.fileName || fallbackName;
      const blob = new Blob([result.buffer], { type: result.mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${downloadName}`);
    } catch (err) {
      toast.error(err.message || 'Failed to export document');
    } finally {
      setDownloadingLocal(false);
      setDownloadingExt(null);
    }
  };

  const handleSaveToCloud = async (targetExt) => {
    if (!user) {
      setPendingCloudTargetExt(targetExt || null);
      setBackupModalOpen(true);
      return;
    }
    if (activeDriveFile && activeAccount) {
      setSavingCloud(true);
      setSavingCloudExt(targetExt || currentExt || null);
      try {
        const result = await embedRef.current?.requestSave(targetExt ? { targetExt } : {});
        const fallbackName = targetExt
          ? replaceFileExtension(docTitle || 'document', targetExt)
          : docTitle || 'document.docx';
        const finalFileName = result.fileName || fallbackName;
        const isFormatExport = Boolean(
          targetExt &&
            getOfficeExtension(finalFileName) &&
            getOfficeExtension(activeDriveFile) &&
            getOfficeExtension(finalFileName) !== getOfficeExtension(activeDriveFile)
        );
        await saveFileBufferToDrive({
          buffer: result.buffer,
          fileName: finalFileName,
          mimeType: result.mimeType,
          file: activeDriveFile,
          account: activeAccount,
        });
        if (!isFormatExport) {
          setIsDirty(false);
        }
        toast.success(
          isFormatExport
            ? `Saved new copy ${finalFileName} to ${activeAccount.provider}`
            : `Saved ${finalFileName} to ${activeAccount.provider}`
        );
      } catch (err) {
        toast.error(err.message || 'Failed to save to cloud');
      } finally {
        setSavingCloud(false);
        setSavingCloudExt(null);
      }
      return;
    }
    setPendingCloudTargetExt(targetExt || null);
    setBackupModalOpen(true);
  };

  const handleBackupToAccount = async (account) => {
    setSavingCloud(true);
    setSavingCloudExt(pendingCloudTargetExt || currentExt || null);
    try {
      const result = await embedRef.current?.requestSave(
        pendingCloudTargetExt ? { targetExt: pendingCloudTargetExt } : {}
      );
      const fallbackName = pendingCloudTargetExt
        ? replaceFileExtension(docTitle || 'document', pendingCloudTargetExt)
        : docTitle || 'document.docx';
      const finalFileName = result.fileName || fallbackName;
      await saveFileBufferToDrive({
        buffer: result.buffer,
        fileName: finalFileName,
        mimeType: result.mimeType,
        file: null,
        account,
      });
      if (!pendingCloudTargetExt) {
        setIsDirty(false);
      }
      setPendingCloudTargetExt(null);
      setBackupModalOpen(false);
      toast.success(`Backed up ${finalFileName} to ${account.email}`);
    } catch (err) {
      toast.error(err.message || 'Cloud backup failed');
    } finally {
      setSavingCloud(false);
      setSavingCloudExt(null);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100%',
        background: 'var(--color-bg-base, #0b0f17)',
        color: 'var(--color-text-primary, #f8fafc)',
      }}
    >
      {/* ── Ultra-Compact Top Bar ── */}
      <header
        style={{
          height: 40,
          padding: '0 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--color-border, #1e293b)',
          background: 'var(--color-bg-sidebar, #0f172a)',
          flexShrink: 0,
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          {user ? (
            <button
              onClick={() => navigate('/dashboard')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                borderRadius: 7,
                border: '1px solid var(--color-border, #334155)',
                background: 'transparent',
                color: 'var(--color-text-secondary, #cbd5e1)',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={14} /> Dashboard
            </button>
          ) : (
            <button
              onClick={() => navigate('/login')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                borderRadius: 7,
                border: '1px solid var(--color-border, #334155)',
                background: 'transparent',
                color: 'var(--color-text-secondary, #cbd5e1)',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              <Sparkles size={14} /> Explore DriveUnify
            </button>
          )}

          <div
            onClick={() => setEditorOpen(false)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          >
            <LogoMark size={24} />
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>DriveUnify Office</span>
          </div>

          {editorOpen && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span style={{ color: 'var(--color-text-muted, #64748b)' }}>/</span>
              <span
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: 260,
                }}
              >
                {docTitle}
              </span>
              {isDirty && (
                <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 500 }}>
                  • Unsaved
                </span>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.doc,.dotx,.docm,.odt,.rtf,.txt,.xlsx,.xls,.xltx,.xlsm,.ods,.csv,.pptx,.ppt,.potx,.ppsx,.pptm,.odp,.pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) openLocalFile(f);
              e.target.value = '';
            }}
          />

          <button
            onClick={() => navigate('/office/tools')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 11px',
              borderRadius: 7,
              border: '1px solid var(--color-border, #334155)',
              background: 'transparent',
              color: 'var(--color-text-primary, #f8fafc)',
              fontSize: '0.8rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <Wrench size={14} /> Tools
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 11px',
              borderRadius: 7,
              border: '1px solid var(--color-border, #334155)',
              background: 'transparent',
              color: 'var(--color-text-primary, #f8fafc)',
              fontSize: '0.8rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <FolderOpen size={14} /> Open File
          </button>

          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setNewMenuOpen((o) => !o)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 11px',
                borderRadius: 7,
                border: '1px solid var(--color-border, #334155)',
                background: 'transparent',
                color: 'var(--color-text-primary, #f8fafc)',
                fontSize: '0.8rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} /> New <ChevronDown size={13} />
            </button>
            {newMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  marginTop: 6,
                  width: 190,
                  borderRadius: 9,
                  background: 'var(--color-bg-elevated, #1e293b)',
                  border: '1px solid var(--color-border, #334155)',
                  boxShadow: '0 12px 24px rgba(0,0,0,0.35)',
                  padding: 6,
                  zIndex: 40,
                }}
              >
                {DOC_TYPES.map((dt) => {
                  const Icon = dt.icon;
                  return (
                    <button
                      key={dt.key}
                      onClick={() => createNewDoc(dt.key)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 10px',
                        borderRadius: 6,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--color-text-primary, #f8fafc)',
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <Icon size={15} style={{ color: dt.color }} />
                      {dt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {editorOpen && (
            <>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: 2,
                  borderRadius: 7,
                  border: '1px solid var(--color-border, #334155)',
                  background: 'var(--color-bg-base, #0b0f17)',
                }}
              >
                {['simple', 'advanced'].map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      setShellMode(m);
                      embedRef.current?.setShellMode(m);
                    }}
                    style={{
                      padding: '2px 8px',
                      borderRadius: 5,
                      border: 'none',
                      background: shellMode === m ? '#4f46e5' : 'transparent',
                      color: shellMode === m ? '#fff' : 'var(--color-text-muted, #94a3b8)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      textTransform: 'capitalize',
                      cursor: 'pointer',
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {(activeDocType === 'slide' || getOfficeDocType(docTitle) === 'slide') && (
                <button
                  onClick={() => embedRef.current?.startPresent()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: '1px solid rgba(245, 158, 11, 0.4)',
                    background: 'rgba(245, 158, 11, 0.12)',
                    color: '#fbbf24',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Play size={12} /> Present
                </button>
              )}

              <ExportFormatMenu
                variant="download"
                primaryLabel="Download"
                menuTitle="Download as…"
                formats={exportFormats}
                currentExt={currentExt}
                loading={downloadingLocal}
                loadingExt={downloadingExt}
                onSelectFormat={handleDownloadLocal}
              />

              <ExportFormatMenu
                variant="cloud"
                primaryLabel={activeDriveFile ? 'Save to Drive' : 'Save to Cloud'}
                menuTitle={activeDriveFile ? 'Save to Drive as…' : 'Save to Cloud as…'}
                formats={exportFormats}
                currentExt={currentExt}
                loading={savingCloud}
                loadingExt={savingCloudExt}
                onSelectFormat={handleSaveToCloud}
              />
            </>
          )}
        </div>
      </header>

      {/* ── Main Area ── */}
      <main style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {editorOpen ? (
          <>
            {loadingCloudFile && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 20,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  background: 'rgba(11, 15, 23, 0.75)',
                }}
              >
                <Loader2 size={22} className="animate-spin" />
                <span>Downloading {docTitle} from cloud…</span>
              </div>
            )}
            <OfficeEmbed
              ref={embedRef}
              theme={mode === 'dark' ? 'dark' : 'light'}
              onDocumentLoaded={(info) => {
                if (info?.fileName) setDocTitle(info.fileName);
                if (info?.documentType) setActiveDocType(info.documentType);
                else if (info?.fileName) setActiveDocType(getOfficeDocType(info.fileName));
                setIsDirty(false);
              }}
              onDirtyChange={setIsDirty}
              onShellModeChange={(m) => setShellMode(m)}
              onError={(err) => toast.error(err.message)}
            />
          </>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) openLocalFile(f);
            }}
            style={{
              height: '100%',
              overflowY: 'auto',
              padding: '48px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 32,
            }}
          >
            <div style={{ textAlign: 'center', maxWidth: 560 }}>
              <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: 8 }}>
                DriveUnify Office
              </h1>
              <p style={{ fontSize: '0.92rem', color: 'var(--color-text-muted, #94a3b8)' }}>
                Create, edit, and convert Word, Excel, PowerPoint, and PDF files right in your browser — no sign-in required.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: 14,
                width: '100%',
                maxWidth: 760,
              }}
            >
              {DOC_TYPES.map((dt) => {
                const Icon = dt.icon;
                const highlighted = routeDocType === dt.key;
                return (
                  <button
                    key={dt.key}
                    onClick={() => createNewDoc(dt.key)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: 18,
                      borderRadius: 12,
                      border: highlighted
                        ? `1px solid ${dt.color}`
                        : '1px solid var(--color-border, #1e293b)',
                      background: 'var(--color-bg-elevated, #111827)',
                      color: 'var(--color-text-primary, #f8fafc)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <Icon size={24} style={{ color: dt.color }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>New {dt.short}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted, #94a3b8)' }}>
                        .{dt.ext}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                width: '100%',
                maxWidth: 760,
                padding: '36px 24px',
                borderRadius: 14,
                border: dragOver
                  ? '2px dashed #6366f1'
                  : '1px dashed var(--color-border, #334155)',
                background: dragOver ? 'rgba(99, 102, 241, 0.08)' : 'var(--color-bg-sidebar, #0f172a)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
              }}
            >
              <Upload size={24} style={{ color: '#818cf8' }} />
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                Drop a document here or click to open
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #94a3b8)' }}>
                Supports .docx, .xlsx, .pptx, .pdf, .odt, .ods, .odp, .csv, .rtf, .txt
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/office/tools')}
              style={{
                width: '100%',
                maxWidth: 760,
                padding: '16px 20px',
                borderRadius: 12,
                border: '1px solid var(--color-border, #1e293b)',
                background: 'var(--color-bg-elevated, #111827)',
                color: 'var(--color-text-primary, #f8fafc)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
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
                    flexShrink: 0,
                  }}
                >
                  <Wrench size={18} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    Document &amp; PDF Tools
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #94a3b8)' }}>
                    Merge, split, convert, compress, and transform files locally in your browser
                  </div>
                </div>
              </div>
              <ArrowRight size={16} style={{ color: 'var(--color-text-muted, #94a3b8)', flexShrink: 0 }} />
            </button>
          </div>
        )}
      </main>

      <GuestCloudBackupModal
        open={backupModalOpen}
        onClose={() => {
          setBackupModalOpen(false);
          setPendingCloudTargetExt(null);
        }}
        fileName={
          pendingCloudTargetExt ? replaceFileExtension(docTitle, pendingCloudTargetExt) : docTitle
        }
        onSelectAccount={handleBackupToAccount}
        saving={savingCloud}
      />

      {user && (
        <ConnectDriveModal
          open={connectModalOpen}
          onOpenChange={(v) => dispatch(setConnectModalOpen(v))}
        />
      )}
    </div>
  );
}
