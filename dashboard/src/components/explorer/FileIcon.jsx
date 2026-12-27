import {
  Folder, FileImage, FileVideo, FileAudio, FileText,
  FileSpreadsheet, File, Archive, FileCode, FileType2,
  Presentation,
} from 'lucide-react';
import { clsx } from 'clsx';

const ICON_MAP = {
  folder: { Icon: Folder, colorClass: 'text-amber-400' },
  image: { Icon: FileImage, colorClass: 'text-emerald-400' },
  video: { Icon: FileVideo, colorClass: 'text-purple-400' },
  audio: { Icon: FileAudio, colorClass: 'text-pink-400' },
  pdf: { Icon: FileType2, colorClass: 'text-red-400' },
  doc: { Icon: FileText, colorClass: 'text-blue-400' },
  sheet: { Icon: FileSpreadsheet, colorClass: 'text-green-400' },
  slide: { Icon: Presentation, colorClass: 'text-orange-400' },
  code: { Icon: FileCode, colorClass: 'text-cyan-400' },
  archive: { Icon: Archive, colorClass: 'text-slate-400' },
  other: { Icon: File, colorClass: 'text-slate-400' },
};

export const FileIcon = ({ category, size = 24, className }) => {
  const { Icon, colorClass } = ICON_MAP[category] || ICON_MAP.other;
  return <Icon size={size} className={clsx(colorClass, className)} strokeWidth={1.5} />;
};

export const getIconColors = (category) => {
  return ICON_MAP[category]?.colorClass || ICON_MAP.other.colorClass;
};

const BADGE_PALETTE = {
  DIR: { tint: '#fff1cc', ink: '#6b4a00' },
  JPG: { tint: '#e3f4ea', ink: '#0f6b3c' },
  PNG: { tint: '#e3f4ea', ink: '#0f6b3c' },
  IMG: { tint: '#e3f4ea', ink: '#0f6b3c' },
  XLS: { tint: '#e3f4ea', ink: '#0f6b3c' },
  CSV: { tint: '#e3f4ea', ink: '#0f6b3c' },
  MP4: { tint: '#efe7fb', ink: '#5b2ca0' },
  VID: { tint: '#efe7fb', ink: '#5b2ca0' },
  DOC: { tint: '#e5edff', ink: '#1d46b0' },
  PDF: { tint: '#fde8e6', ink: '#a1231b' },
  PPT: { tint: '#ffedd5', ink: '#9a3412' },
  MP3: { tint: '#fce7f3', ink: '#9d174d' },
  AUD: { tint: '#fce7f3', ink: '#9d174d' },
  ZIP: { tint: '#eceef2', ink: '#475569' },
};

const getBadgeLabel = (file, category) => {
  const cat = (category || file?.category || '').toLowerCase();
  const mime = (file?.mimeType || '').toLowerCase();
  if (cat === 'folder' || mime.includes('folder')) return 'DIR';
  const name = file?.name || '';
  const dot = name.lastIndexOf('.');
  if (dot > 0 && dot < name.length - 1) {
    const ext = name.slice(dot + 1).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (ext === 'XLSX' || ext === 'XLSM') return 'XLS';
    if (ext === 'DOCX' || ext === 'DOCM') return 'DOC';
    if (ext === 'PPTX' || ext === 'PPTM') return 'PPT';
    if (ext === 'JPEG') return 'JPG';
    if (ext && ext.length <= 4) return ext;
  }
  if (cat === 'pdf' || mime.includes('pdf')) return 'PDF';
  if (cat === 'doc' || mime.includes('document') || mime.includes('word')) return 'DOC';
  if (cat === 'sheet' || mime.includes('spreadsheet') || mime.includes('excel')) return 'XLS';
  if (cat === 'slide' || mime.includes('presentation') || mime.includes('powerpoint')) return 'PPT';
  if (cat === 'image' || mime.startsWith('image/')) return 'IMG';
  if (cat === 'video' || mime.startsWith('video/')) return 'VID';
  if (cat === 'audio' || mime.startsWith('audio/')) return 'AUD';
  if (cat === 'archive' || mime.includes('zip')) return 'ZIP';
  return 'FILE';
};

export const FileTypeBadge = ({ file, category, size = 'row' }) => {
  const label = getBadgeLabel(file, category);
  const colors = BADGE_PALETTE[label] || {
    tint: 'var(--color-bg-elevated)',
    ink: 'var(--color-text-secondary)',
  };
  const isCard = size === 'card';
  return (
    <span
      aria-hidden="true"
      style={{
        flex: isCard ? '0 0 44px' : '0 0 36px',
        width: isCard ? 44 : 36,
        height: isCard ? 44 : 28,
        borderRadius: isCard ? 6 : 4,
        background: colors.tint,
        color: colors.ink,
        display: 'grid',
        placeItems: 'center',
        fontSize: isCard ? 11 : 10,
        fontWeight: 600,
        letterSpacing: '0.02em',
        lineHeight: 1,
      }}
    >
      {label}
    </span>
  );
};
