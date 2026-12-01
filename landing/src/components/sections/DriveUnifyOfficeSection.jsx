'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Table2,
  Presentation,
  FileCheck,
  ShieldCheck,
  UserCheck,
  CloudUpload,
  ArrowUpRight,
  Play,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { ease, springUI, dur } from '@/lib/motion';
import { RevealHeading, useDashboardUrl } from './shared';

const FORMATS = [
  {
    id: 'word',
    label: 'Word',
    ext: '.docx',
    icon: FileText,
    color: '#2563eb',
    route: '/office/word',
    cta: 'Open Word Editor',
    tagline: 'Rich documents, styles, tables & instant .docx export',
  },
  {
    id: 'excel',
    label: 'Excel',
    ext: '.xlsx',
    icon: Table2,
    color: '#16a34a',
    route: '/office/excel',
    cta: 'Open Spreadsheet',
    tagline: 'Live formulas, multi-sheet workbooks & CSV/XLSX support',
  },
  {
    id: 'powerpoint',
    label: 'PowerPoint',
    ext: '.pptx',
    icon: Presentation,
    color: '#ea580c',
    route: '/office/powerpoint',
    cta: 'Open Slide Deck',
    tagline: 'Slide decks, layouts, speaker notes & presenter mode',
  },
  {
    id: 'pdf',
    label: 'PDF',
    ext: '.pdf',
    icon: FileCheck,
    color: '#dc2626',
    route: '/office/pdf',
    cta: 'Open PDF Studio',
    tagline: 'View, annotate, highlight & export PDFs locally',
  },
];

const VALUE_PROPS = [
  {
    icon: ShieldCheck,
    title: '100% Browser-Based & Private',
    body: 'Zero server uploads. Files are parsed, edited, and exported directly in your browser.',
  },
  {
    icon: UserCheck,
    title: 'No Sign-In Required to Edit',
    body: 'Open any .docx, .xlsx, .pptx, or .pdf immediately—no account wall to start working.',
  },
  {
    icon: CloudUpload,
    title: 'One-Click Cloud Backup',
    body: 'Save straight back to Google Drive, Dropbox, or OneDrive whenever you are ready.',
  },
];

const EXCEL_ROWS = [
  { ref: 'B2', label: 'Cloud Storage', val: '$1,240', formula: '1240' },
  { ref: 'B3', label: 'Team Seats', val: '$860', formula: '860' },
  { ref: 'B4', label: 'Bandwidth', val: '$420', formula: '420' },
  { ref: 'B5', label: 'Subtotal', val: '$2,520', formula: '=SUM(B2:B4)' },
  { ref: 'B6', label: 'Annual Discount', val: '-$378', formula: '=B5*0.15' },
];

function ExcelPreview() {
  const [selected, setSelected] = useState('B5');
  const active = EXCEL_ROWS.find((r) => r.ref === selected) || EXCEL_ROWS[3];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded bg-emerald-600/15 px-2 py-0.5 font-mono font-semibold text-emerald-700">
            {active.ref}
          </span>
          <span className="font-mono text-slate-300">{active.formula}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {['XLSX', 'CSV', 'AutoSum'].map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-400"
            >
              {chip}
            </span>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900">
        <div className="grid grid-cols-[44px_1fr_110px] border-b border-slate-700 bg-slate-800/80 text-[11px] font-semibold text-slate-400">
          <div className="px-2.5 py-2 text-center">#</div>
          <div className="border-l border-slate-700 px-3 py-2">A · Line Item</div>
          <div className="border-l border-slate-700 px-3 py-2 text-right">B · Amount</div>
        </div>
        {EXCEL_ROWS.map((row, idx) => {
          const isSelected = row.ref === selected;
          const isTotal = row.ref === 'B5';
          return (
            <button
              key={row.ref}
              type="button"
              onClick={() => setSelected(row.ref)}
              className={`grid w-full grid-cols-[44px_1fr_110px] border-b border-slate-700/70 text-left text-xs transition-colors last:border-b-0 ${
                isSelected ? 'bg-emerald-500/10' : 'hover:bg-slate-800/50'
              }`}
            >
              <div className="px-2.5 py-2.5 text-center font-mono text-[11px] text-slate-400">
                {idx + 2}
              </div>
              <div
                className={`border-l border-slate-700/70 px-3 py-2.5 ${
                  isTotal ? 'font-semibold text-white' : 'text-slate-300'
                }`}
              >
                {row.label}
              </div>
              <div
                className={`border-l border-slate-700/70 px-3 py-2.5 text-right font-mono ${
                  isSelected
                    ? 'font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/60'
                    : isTotal
                    ? 'font-semibold text-white'
                    : 'text-slate-300'
                }`}
              >
                {row.val}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SLIDES = [
  {
    id: 1,
    title: 'Q4 Unified Storage',
    subtitle: 'All 3 cloud drives, 1 workspace',
    stat: '99.9% Local',
  },
  {
    id: 2,
    title: 'Zero-Upload Privacy',
    subtitle: 'Documents stay in browser memory',
    stat: '0 Server Bytes',
  },
  {
    id: 3,
    title: 'One-Click Sync',
    subtitle: 'Backup to Drive, Dropbox & OneDrive',
    stat: '3 Providers',
  },
];

function PowerPointPreview() {
  const [slideIdx, setSlideIdx] = useState(0);
  const current = SLIDES[slideIdx];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs">
        <span className="font-medium text-slate-300">
          Slide {slideIdx + 1} of {SLIDES.length}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
          <Play size={11} className="fill-current" />
          Present
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-[110px_1fr]">
        <div className="flex gap-2 sm:flex-col">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlideIdx(i)}
              className={`flex-1 rounded-lg border p-2 text-left transition-all ${
                i === slideIdx
                  ? 'border-orange-500 bg-orange-500/10'
                  : 'border-slate-700 bg-slate-900 hover:border-slate-600'
              }`}
            >
              <div className="text-[10px] font-semibold text-slate-400">0{s.id}</div>
              <div className="mt-0.5 truncate text-[11px] font-medium text-white">{s.title}</div>
            </button>
          ))}
        </div>

        <div className="flex min-h-[170px] flex-col justify-between rounded-xl border border-slate-700 bg-slate-900 p-5">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
            <Sparkles size={11} />
            {current.stat}
          </div>
          <div>
            <h4 className="text-lg font-semibold tracking-tight text-white">{current.title}</h4>
            <p className="mt-1 text-xs text-slate-400">{current.subtitle}</p>
          </div>
          <div className="h-1.5 w-16 rounded-full bg-orange-500/60" />
        </div>
      </div>
    </div>
  );
}

function WordPreview() {
  const [mode, setMode] = useState('advanced');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2">
        <div className="flex items-center gap-1">
          {['B', 'I', 'U', 'H1', 'List'].map((pill) => (
            <span
              key={pill}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-300"
            >
              {pill}
            </span>
          ))}
        </div>
        <div className="inline-flex rounded-full border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
          {['simple', 'advanced'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full px-2.5 py-0.5 font-medium capitalize transition-colors ${
                mode === m ? 'bg-blue-500 text-[#fff]' : 'text-slate-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-blue-500">
          Project Brief.docx
        </div>
        <h4 className="mt-1.5 text-base font-semibold text-white">
          Q4 Product Launch Checklist
        </h4>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Edit formatted headings, tables, and checklists directly in your browser with zero
          cloud round-trips.
        </p>
        {mode === 'advanced' && (
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-700 bg-slate-800/60 p-2.5 text-[11px] text-slate-300">
            <div>
              <span className="font-semibold text-white">Styles:</span> Heading 1, Body
            </div>
            <div>
              <span className="font-semibold text-white">Words:</span> 1,284 · Ready
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PdfPreview() {
  const [page, setPage] = useState(1);
  const pages = [
    { title: 'Executive Summary', note: 'Highlighted: 100% client-side PDF rendering' },
    { title: 'Security Architecture', note: 'Annotation: Zero server-side file retention' },
    { title: 'Cloud Export', note: 'Ready to backup to Drive, Dropbox, or OneDrive' },
  ];
  const current = pages[page - 1];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous page"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="px-2 font-mono text-slate-300">{page} / 3</span>
          <button
            type="button"
            aria-label="Next page"
            onClick={() => setPage((p) => Math.min(3, p + 1))}
            className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white"
          >
            <ChevronRight size={14} />
          </button>
        </div>
        <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
          Annotate &amp; Export
        </span>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>DriveUnify-Whitepaper.pdf</span>
          <span>Page {page}</span>
        </div>
        <h4 className="mt-2 text-base font-semibold text-white">{current.title}</h4>
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
          {current.note}
        </div>
      </div>
    </div>
  );
}

const PREVIEW_MAP = {
  excel: ExcelPreview,
  powerpoint: PowerPointPreview,
  word: WordPreview,
  pdf: PdfPreview,
};

export function DriveUnifyOfficeSection() {
  const [activeId, setActiveId] = useState('excel');
  const dashUrl = useDashboardUrl();
  const activeFormat = FORMATS.find((f) => f.id === activeId) || FORMATS[1];
  const PreviewComponent = PREVIEW_MAP[activeId];

  return (
    <section id="office" aria-labelledby="office-heading" className="px-6 py-28 md:py-36">
      <div className="mx-auto max-w-[1184px]">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="du-kicker text-xs font-semibold uppercase tracking-[0.14em] text-blue-500">
              DriveUnify Office
            </p>
            <RevealHeading
              id="office-heading"
              lines={['Edit Word, Excel, PowerPoint & PDF.', 'Right in your browser.']}
              className="mt-3 max-w-[20ch]"
            />
          </div>
          <a
            href={`${dashUrl}/office`}
            className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-500 px-5 py-3 text-sm font-medium text-[#fff] transition-colors hover:bg-blue-400"
          >
            Launch DriveUnify Office
            <ArrowUpRight size={16} />
          </a>
        </div>

        {/* Interactive Format Switcher + Live Preview */}
        <div className="mt-12 grid gap-6 lg:grid-cols-[1.05fr_1.35fr]">
          <div className="flex flex-col gap-3">
            {FORMATS.map((fmt) => {
              const Icon = fmt.icon;
              const isActive = fmt.id === activeId;
              return (
                <div
                  key={fmt.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    isActive
                      ? 'border-blue-500/50 bg-slate-900 shadow-sm'
                      : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveId(fmt.id)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                        style={{ backgroundColor: `${fmt.color}18`, color: fmt.color }}
                      >
                        <Icon size={20} />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-semibold text-white">{fmt.label}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-400">
                            {fmt.ext}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">{fmt.tagline}</p>
                      </div>
                    </button>

                    <a
                      href={`${dashUrl}${fmt.route}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-blue-500 hover:text-blue-500"
                    >
                      Open
                      <ArrowUpRight size={13} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activeFormat.color }}
                  />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Interactive {activeFormat.label} Preview
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">Try clicking inside</span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeId}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: dur.micro, ease }}
                >
                  <PreviewComponent />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700 pt-4">
              <span className="text-xs text-slate-400">
                Runs locally in your browser · No account needed
              </span>
              <a
                href={`${dashUrl}${activeFormat.route}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500 px-4 py-2 text-xs font-medium text-[#fff] transition-colors hover:bg-blue-400"
              >
                {activeFormat.cta}
                <ArrowUpRight size={14} />
              </a>
            </div>
          </div>
        </div>

        {/* Value Prop Callouts */}
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {VALUE_PROPS.map((vp) => {
            const Icon = vp.icon;
            return (
              <div
                key={vp.title}
                className="rounded-2xl border border-slate-700 bg-slate-900 p-5"
              >
                <div className="flex items-center gap-2.5">
                  <Icon size={18} className="text-blue-500" />
                  <h3 className="text-sm font-semibold text-white">{vp.title}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{vp.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
