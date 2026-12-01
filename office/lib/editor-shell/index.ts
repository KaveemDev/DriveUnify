/**
 * The editor shell for word documents and presentations, in two ribbons the user switches
 * between in place (no reload):
 * - simple: the shell's own top bar, four-tab toolbar, Outline / Comments /
 *   Document panels and status bar around a bare canvas; the vendor chrome is
 *   hidden in the frame and every control drives the SDK through ./commands;
 * - advance: the shell's top bar over the vendor's full ribbon, rails and
 *   status bar, restyled by lib/onlyoffice/brand-skin.ts.
 *
 * Presentations get their own Home / Insert / Review tools, a Present button
 * and a slide count; spreadsheets get Home / Insert / Data tools and keep the
 * vendor's sheet tabs and formula bar in both modes. PDFs get Home (select,
 * hand, text markers, pen, text box, comment) / Edit / Pages tools; the Edit
 * and Pages ones switch the vendor into its edit mode first. Embed mode stays
 * off (integrators build on the vendor UI).
 * The Document panel carries the license and source links the vendor's About
 * panel otherwise does.
 */
import { getOnlyOfficeLang, t } from '@ranuts/shared/i18n';
import { onUnsavedChangesChange } from '../unsaved-guard';
import { parseDocRoute } from '../doc-route';

// /{type}/present/{id}: a bare viewer, no ribbon, slide show runs in the frame.
const isPresentRoute = (): boolean => parseDocRoute(location.pathname)?.mode === 'present';
import {
  type Align,
  type AscNamespace,
  type CellInfoLike,
  type MarginPreset,
  type OutlineItem,
  type PdfTool,
  type StyleKey,
  type WordApi,
  ALIGN,
  PDF_FREE_TEXT,
  STYLES,
  addComment,
  insertLink,
  readMinutes,
  readOutline,
  setMargins,
  setPdfTool,
  toggleList,
} from './commands';
import { ICONS } from './icons';
import './shell.css';

const SOURCE_URL = 'https://github.com/ranuts/document';
const ROOT_CLASS = 'shell-on';
const SHAPES = { rect: 'rect', circle: 'ellipse', arrow: 'rightArrow' } as const;

export type ShellViewMode = 'simple' | 'advance';
/** The DOCUMENT_TYPE_MAP kinds the shell draws tools for. */
export type ShellKind = 'word' | 'slide' | 'cell' | 'pdf';
const isShellKind = (type: string): type is ShellKind =>
  type === 'word' || type === 'slide' || type === 'cell' || type === 'pdf';

/**
 * Resolve whether the editor runs in 'simple' (lightweight redesigned shell)
 * or 'advance' mode (modernized full-featured previous toolbar).
 * `?ui=classic` / `?ui=advance` pick advance for one page load; `?ui=shell` /
 * `?ui=simple` pick simple. Otherwise localStorage `editor-ui` persists the choice.
 * Simple mode is the default for word documents and presentations outside embed mode.
 */
export function getEditorViewMode(documentType: string): ShellViewMode | null {
  if (!isShellKind(documentType)) return null;
  try {
    const searchParams = new URLSearchParams(location.search);
    const param = searchParams.get('ui');
    if (param) return param === 'classic' || param === 'advance' ? 'advance' : 'simple';
    if (searchParams.get('embed') === 'driveunify' || window.parent !== window) {
      return 'simple';
    }
    const stored = localStorage.getItem('editor-ui');
    return stored === 'classic' || stored === 'advance' ? 'advance' : 'simple';
  } catch {
    return 'simple';
  }
}

/**
 * `?ui=classic` / `?ui=advance` or localStorage `editor-ui` = `classic`/`advance`
 * disables the simple shell so advance mode or vendor UI runs instead.
 */
export function isShellEnabled(documentType: string): boolean {
  return getEditorViewMode(documentType) === 'simple';
}

export function isAdvanceModeEnabled(documentType: string): boolean {
  return getEditorViewMode(documentType) === 'advance';
}

/**
 * The editor always mounts with the vendor's full UI; simple mode hides its
 * chrome with one class on the frame, so switching modes is instant and never
 * reloads the document. The vendor title row is hidden in both modes (the
 * shell's top bar replaces it). Called from the frame guards on every tick.
 */
export function prepareShellFrame(doc: Document): void {
  if (!document.documentElement.classList.contains(ROOT_CLASS)) return;
  if (!doc.getElementById('oo-shell-frame-css')) {
    const style = doc.createElement('style');
    style.id = 'oo-shell-frame-css';
    style.textContent = [
      '#app-title, #header-logo, .brand-logo { display: none !important; }',
      'html.oo-shell-simple :is(#toolbar, #left-menu, #right-menu) { display: none !important; }',
      // Spreadsheets keep the vendor status bar: it carries the sheet tabs.
      'html.oo-shell-simple:not(.oo-shell-cell) #statusbar { display: none !important; }',
    ].join('\n');
    (doc.head || doc.documentElement).appendChild(style);
  }
  if (frameDoc !== doc) {
    frameDoc = doc;
    applyFrameMode();
  }
}

/** Show or hide the vendor chrome and rulers for the current mode, then let the canvas re-measure. */
function applyFrameMode(): void {
  const simple = state.mode === 'simple';
  try {
    frameDoc?.documentElement.classList.toggle('oo-shell-simple', simple);
    frameDoc?.documentElement.classList.toggle('oo-shell-cell', kind === 'cell');
    api?.asc_SetViewRulers?.(!simple);
    const win = frameDoc?.defaultView;
    win?.dispatchEvent(new Event('resize'));
    // The PDF app measures its ribbon while it is display:none in simple mode; re-measure once it is shown.
    if (!simple && kind === 'pdf') setTimeout(() => win?.dispatchEvent(new Event('resize')), 150);
  } catch {
    // the frame is being replaced
  }
}

interface CommentEntry {
  id: string;
  text: string;
  quote: string;
  author: string;
  time: string;
}

interface ShellState {
  mode: ShellViewMode;
  presented: boolean;
  tab: string;
  panel: string | null;
  focus: boolean;
  popover: string | null;
  fmt: { bold: boolean; italic: boolean; underline: boolean; strike: boolean };
  align: number;
  style: string;
  list: 'bullet' | 'number' | null;
  wrap: boolean;
  merged: boolean;
  tool: PdfTool;
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  page: number;
  pages: number;
  words: number;
  chars: number;
  portrait: boolean;
  margin: MarginPreset | null;
  track: boolean;
  dirty: boolean;
  outline: OutlineItem[];
  comments: Map<string, CommentEntry>;
  tableHover: [number, number];
}

const freshState = (mode: ShellViewMode = 'simple'): ShellState => ({
  presented: false,
  mode,
  tab: 'home',
  panel: null,
  focus: false,
  popover: null,
  fmt: { bold: false, italic: false, underline: false, strike: false },
  align: ALIGN.left,
  style: STYLES.normal,
  list: null,
  wrap: false,
  merged: false,
  tool: 'select',
  canUndo: false,
  canRedo: false,
  zoom: 100,
  page: 1,
  pages: 1,
  words: 0,
  chars: 0,
  portrait: true,
  margin: null,
  track: false,
  dirty: false,
  outline: [],
  comments: new Map(),
  tableHover: [2, 2],
});

let state = freshState();
let kind: ShellKind = 'word';
let parts: HTMLElement[] = [];
let api: WordApi | null = null;
let Asc: AscNamespace | null = null;
let frameWin: Window | null = null;
let disposers: Array<() => void> = [];
let toastTimer = 0;
let docInfoTimer = 0;
let docInfoBusy = false;
let outlineTimer = 0;
let lastPointerType: 'keyboard' | 'pointer' = 'pointer';
let frameDoc: Document | null = null;
let renderQueued = false;
// What the outline and comment lists were last drawn from; unchanged lists are not rebuilt.
let drawnOutline = '';
let drawnComments = '';

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const iconButton = (cmd: string, icon: string, label: string, extra = ''): string =>
  `<button type="button" class="sh-ib" data-cmd="${cmd}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${icon}</button>`;

const textButton = (cmd: string, icon: string, label: string, extra = ''): string =>
  `<button type="button" class="sh-ib sh-ib--text" data-cmd="${cmd}" ${extra}>${icon}<span>${esc(label)}</span></button>`;

const divider = '<span class="sh-div" aria-hidden="true"></span>';

const STYLE_CHIPS: Array<[StyleKey, Parameters<typeof t>[0]]> = [
  ['normal', 'shellStyleNormal'],
  ['title', 'shellStyleTitle'],
  ['heading', 'shellStyleHeading'],
  ['subhead', 'shellStyleSubhead'],
  ['quote', 'shellStyleQuote'],
];

const glyph = (cmd: string, label: Parameters<typeof t>[0], tag: string): string =>
  `<button type="button" class="sh-ib sh-glyph" data-cmd="${cmd}" data-edit aria-pressed="false" aria-label="${esc(t(label))}" title="${esc(t(label))}"><${tag}>${tag.toUpperCase()}</${tag}></button>`;
const formatGlyphs = (): string =>
  glyph('bold', 'shellBold', 'b') +
  glyph('italic', 'shellItalic', 'i') +
  glyph('underline', 'shellUnderline', 'u') +
  glyph('strike', 'shellStrike', 's');

function homeTools(): string {
  return `
    ${iconButton('undo', ICONS.undo, t('shellUndo'), 'data-edit')}
    ${iconButton('redo', ICONS.redo, t('shellRedo'), 'data-edit')}
    ${divider}
    <div class="sh-seg" role="group" aria-label="${esc(t('shellStyleNormal'))}">
      ${STYLE_CHIPS.map(
        ([key, label]) =>
          `<button type="button" class="sh-ib sh-chip sh-chip--${key}" data-cmd="style:${key}" data-edit aria-pressed="false">${esc(t(label))}</button>`,
      ).join('')}
    </div>
    ${divider}
    ${formatGlyphs()}
    ${divider}
    ${iconButton('bullets', ICONS.bullets, t('shellBullets'), 'data-edit aria-pressed="false"')}
    ${iconButton('numbers', ICONS.numbers, t('shellNumbers'), 'data-edit aria-pressed="false"')}
    ${divider}
    ${iconButton('align:left', ICONS.alignLeft, t('shellAlignLeft'), 'data-edit aria-pressed="false"')}
    ${iconButton('align:center', ICONS.alignCenter, t('shellAlignCenter'), 'data-edit aria-pressed="false"')}
    ${iconButton('align:right', ICONS.alignRight, t('shellAlignRight'), 'data-edit aria-pressed="false"')}
    ${divider}
    ${textButton('clear', ICONS.clear, t('shellClear'), 'data-edit')}`;
}

function tablePicker(): string {
  const cells = Array.from({ length: 36 }, (_, i) => {
    const r = Math.floor(i / 6) + 1;
    const c = (i % 6) + 1;
    const label = t('shellTableSize', { rows: r, cols: c });
    return `<button type="button" class="sh-cell" data-cmd="table-pick:${r}:${c}" data-r="${r}" data-c="${c}" aria-label="${esc(label)}"></button>`;
  }).join('');
  return `
    <div class="sh-pop-anchor">
      ${textButton('pop:table', ICONS.table, t('shellTable'), 'data-edit aria-haspopup="true" aria-expanded="false"')}
      <div class="sh-pop" data-pop="table" hidden>
        <div class="sh-grid">${cells}</div>
        <span class="sh-pop-note" data-bind="table-size"></span>
      </div>
    </div>`;
}

const shapePicker = (): string => `
    <div class="sh-pop-anchor">
      ${textButton('pop:shape', ICONS.shape, t('shellShape'), 'data-edit aria-haspopup="true" aria-expanded="false"')}
      <div class="sh-pop sh-pop--row" data-pop="shape" hidden>
        ${iconButton('shape:rect', ICONS.rect, t('shellRectangle'), 'data-edit')}
        ${iconButton('shape:circle', ICONS.circle, t('shellCircle'), 'data-edit')}
        ${iconButton('shape:arrow', ICONS.arrow, t('shellArrow'), 'data-edit')}
      </div>
    </div>`;

function insertTools(): string {
  return `${tablePicker()}
    ${textButton('image', ICONS.image, t('shellImage'), 'data-edit')}
    ${textButton('chart', ICONS.chart, t('shellChart'), 'data-edit')}
    ${shapePicker()}
    ${divider}
    <div class="sh-pop-anchor">
      ${textButton('pop:link', ICONS.link, t('shellLink'), 'data-edit aria-haspopup="true" aria-expanded="false"')}
      <div class="sh-pop sh-pop--form" data-pop="link" hidden>
        <label for="sh-link-url">${esc(t('shellLinkAddress'))}</label>
        <div class="sh-row">
          <input id="sh-link-url" type="url" placeholder="example.com" autocomplete="off" />
          <button type="button" class="sh-cta" data-cmd="link-apply">${esc(t('shellLinkApply'))}</button>
        </div>
        <span class="sh-pop-note">${esc(t('shellLinkHint'))}</span>
      </div>
    </div>
    ${textButton('comment', ICONS.comment, t('shellComment'), 'data-edit')}
    ${textButton('pagebreak', ICONS.pageBreak, t('shellPageBreak'), 'data-edit')}`;
}

function layoutTools(): string {
  const seg = (items: Array<[string, string]>) =>
    items
      .map(
        ([cmd, label]) =>
          `<button type="button" class="sh-ib sh-chip" data-cmd="${cmd}" data-edit aria-pressed="false">${esc(label)}</button>`,
      )
      .join('');
  return `
    <span class="sh-label">${esc(t('shellMargins'))}</span>
    <div class="sh-seg" role="group" aria-label="${esc(t('shellMargins'))}">${seg([
      ['margin:narrow', t('shellMarginNarrow')],
      ['margin:normal', t('shellMarginNormal')],
      ['margin:wide', t('shellMarginWide')],
    ])}</div>
    <span class="sh-label">${esc(t('shellOrientation'))}</span>
    <div class="sh-seg" role="group" aria-label="${esc(t('shellOrientation'))}">${seg([
      ['orient:portrait', t('shellPortrait')],
      ['orient:landscape', t('shellLandscape')],
    ])}</div>`;
}

function reviewTools(): string {
  return `
    ${textButton('track', ICONS.track, t('shellTrackChanges'), 'data-edit aria-pressed="false"')}
    ${textButton('panel:comments', ICONS.comment, t('shellComments'))}
    ${textButton('panel:outline', ICONS.outline, t('shellOutline'))}
    ${divider}
    <span class="sh-muted" data-bind="review-stats"></span>`;
}

function slideHomeTools(): string {
  return `
    ${iconButton('undo', ICONS.undo, t('shellUndo'), 'data-edit')}
    ${iconButton('redo', ICONS.redo, t('shellRedo'), 'data-edit')}
    ${divider}
    ${textButton('new-slide', ICONS.newSlide, t('shellNewSlide'), 'data-edit')}
    ${iconButton('duplicate-slide', ICONS.duplicate, t('shellDuplicateSlide'), 'data-edit')}
    ${divider}
    ${formatGlyphs()}
    ${divider}
    ${iconButton('bullets', ICONS.bullets, t('shellBullets'), 'data-edit aria-pressed="false"')}
    ${iconButton('numbers', ICONS.numbers, t('shellNumbers'), 'data-edit aria-pressed="false"')}
    ${divider}
    ${iconButton('align:left', ICONS.alignLeft, t('shellAlignLeft'), 'data-edit aria-pressed="false"')}
    ${iconButton('align:center', ICONS.alignCenter, t('shellAlignCenter'), 'data-edit aria-pressed="false"')}
    ${iconButton('align:right', ICONS.alignRight, t('shellAlignRight'), 'data-edit aria-pressed="false"')}
    ${divider}
    ${textButton('textbox', ICONS.textBox, t('shellTextBox'), 'data-edit')}
    ${textButton('clear', ICONS.clear, t('shellClear'), 'data-edit')}`;
}

/** Insert for slides: the word set minus the page break, plus a text box. */
function slideInsertTools(): string {
  return insertTools()
    .replace(textButton('pagebreak', ICONS.pageBreak, t('shellPageBreak'), 'data-edit'), '')
    .replace(
      textButton('image', ICONS.image, t('shellImage'), 'data-edit'),
      `${textButton('textbox', ICONS.textBox, t('shellTextBox'), 'data-edit')}${textButton('image', ICONS.image, t('shellImage'), 'data-edit')}${textButton('video', ICONS.video, t('shellVideo'), 'data-edit')}${textButton('audio', ICONS.audio, t('shellAudio'), 'data-edit')}`,
    );
}

function slideReviewTools(): string {
  return `
    ${textButton('panel:comments', ICONS.comment, t('shellComments'))}
    ${textButton('comment', ICONS.comment, t('shellComment'), 'data-edit')}
    ${divider}
    ${textButton('present', ICONS.play, t('shellPresent'))}`;
}

function cellHomeTools(): string {
  return `
    ${iconButton('undo', ICONS.undo, t('shellUndo'), 'data-edit')}
    ${iconButton('redo', ICONS.redo, t('shellRedo'), 'data-edit')}
    ${divider}
    ${formatGlyphs()}
    ${divider}
    ${iconButton('align:left', ICONS.alignLeft, t('shellAlignLeft'), 'data-edit aria-pressed="false"')}
    ${iconButton('align:center', ICONS.alignCenter, t('shellAlignCenter'), 'data-edit aria-pressed="false"')}
    ${iconButton('align:right', ICONS.alignRight, t('shellAlignRight'), 'data-edit aria-pressed="false"')}
    ${iconButton('wrap', ICONS.wrap, t('shellWrapText'), 'data-edit aria-pressed="false"')}
    ${iconButton('merge', ICONS.merge, t('shellMerge'), 'data-edit aria-pressed="false"')}
    ${divider}
    <button type="button" class="sh-ib sh-glyph" data-cmd="cell-style:Currency" data-edit aria-label="${esc(t('shellCurrency'))}" title="${esc(t('shellCurrency'))}">$</button>
    <button type="button" class="sh-ib sh-glyph" data-cmd="cell-style:Percent" data-edit aria-label="${esc(t('shellPercent'))}" title="${esc(t('shellPercent'))}">%</button>
    <button type="button" class="sh-ib sh-glyph" data-cmd="cell-style:Comma" data-edit aria-label="${esc(t('shellComma'))}" title="${esc(t('shellComma'))}">,</button>
    <button type="button" class="sh-ib sh-glyph sh-small" data-cmd="decimals:less" data-edit aria-label="${esc(t('shellDecimalsLess'))}" title="${esc(t('shellDecimalsLess'))}">.0</button>
    <button type="button" class="sh-ib sh-glyph sh-small" data-cmd="decimals:more" data-edit aria-label="${esc(t('shellDecimalsMore'))}" title="${esc(t('shellDecimalsMore'))}">.00</button>
    ${divider}
    ${textButton('sum', ICONS.sum, t('shellAutoSum'), 'data-edit')}
    ${textButton('clear', ICONS.clear, t('shellClear'), 'data-edit')}`;
}

/** Insert for sheets: the word set minus the table and page break. */
function cellInsertTools(): string {
  return insertTools()
    .replace(textButton('pagebreak', ICONS.pageBreak, t('shellPageBreak'), 'data-edit'), '')
    .replace(tablePicker(), '');
}

function cellDataTools(): string {
  return `
    ${textButton('sort:asc', ICONS.sortAsc, t('shellSortAsc'), 'data-edit')}
    ${textButton('sort:desc', ICONS.sortDesc, t('shellSortDesc'), 'data-edit')}
    ${textButton('filter', ICONS.filter, t('shellFilter'), 'data-edit')}
    ${divider}
    ${textButton('panel:comments', ICONS.comment, t('shellComments'))}`;
}

const PDF_TOOLS: Array<[PdfTool, string, Parameters<typeof t>[0]]> = [
  ['select', ICONS.cursor, 'shellSelectTool'],
  ['hand', ICONS.hand, 'shellHandTool'],
  ['highlight', ICONS.highlight, 'shellHighlight'],
  ['underline', '<u>U</u>', 'shellUnderline'],
  ['strike', '<s>S</s>', 'shellStrike'],
  ['pen', ICONS.pen, 'shellDraw'],
  ['eraser', ICONS.eraser, 'shellEraser'],
];
const pdfTool = ([id, icon, label]: (typeof PDF_TOOLS)[number]): string =>
  `<button type="button" class="sh-ib${icon.startsWith('<svg') ? '' : ' sh-glyph'}" data-cmd="tool:${id}" ${id === 'select' || id === 'hand' ? '' : 'data-edit '}aria-pressed="false" aria-label="${esc(t(label))}" title="${esc(t(label))}">${icon}</button>`;

function pdfHomeTools(): string {
  return `
    ${iconButton('undo', ICONS.undo, t('shellUndo'), 'data-edit')}
    ${iconButton('redo', ICONS.redo, t('shellRedo'), 'data-edit')}
    ${divider}
    ${PDF_TOOLS.slice(0, 2).map(pdfTool).join('')}
    ${divider}
    ${PDF_TOOLS.slice(2, 5).map(pdfTool).join('')}
    ${divider}
    ${PDF_TOOLS.slice(5).map(pdfTool).join('')}
    ${divider}
    ${textButton('freetext', ICONS.textBox, t('shellTextBox'), 'data-edit')}
    ${textButton('comment', ICONS.comment, t('shellComment'), 'data-edit')}`;
}

/** Edit for PDFs: change the page content itself (the vendor's edit mode). */
function pdfEditTools(): string {
  return `
    ${textButton('edit-text', ICONS.editText, t('shellEditText'), 'data-edit')}
    ${divider}
    ${textButton('textbox', ICONS.textBox, t('shellTextBox'), 'data-edit')}
    ${textButton('image', ICONS.image, t('shellImage'), 'data-edit')}
    ${shapePicker()}`;
}

function pdfPageTools(): string {
  return `
    ${textButton('page-add', ICONS.pageAdd, t('shellAddPage'), 'data-edit')}
    ${textButton('page-delete', ICONS.pageDelete, t('shellDeletePage'), 'data-edit')}
    ${textButton('page-rotate', ICONS.rotate, t('shellRotatePage'), 'data-edit')}`;
}

type Tab = [string, Parameters<typeof t>[0], () => string];
const TABS: Record<ShellKind, Tab[]> = {
  word: [
    ['home', 'shellTabHome', homeTools],
    ['insert', 'shellTabInsert', insertTools],
    ['layout', 'shellTabLayout', layoutTools],
    ['review', 'shellTabReview', reviewTools],
  ],
  slide: [
    ['home', 'shellTabHome', slideHomeTools],
    ['insert', 'shellTabInsert', slideInsertTools],
    ['review', 'shellTabReview', slideReviewTools],
  ],
  cell: [
    ['home', 'shellTabHome', cellHomeTools],
    ['insert', 'shellTabInsert', cellInsertTools],
    ['data', 'shellTabData', cellDataTools],
  ],
  pdf: [
    ['home', 'shellTabHome', pdfHomeTools],
    ['edit', 'shellTabEdit', pdfEditTools],
    ['pages', 'shellTabPages', pdfPageTools],
  ],
};
const tabs = (): Tab[] => TABS[kind];

const modeSwitch = (current: ShellViewMode): string => `
  <div class="sh-mode-switch" role="group" aria-label="${esc(t('shellViewMode'))}">
    <button type="button" class="sh-mode-btn ${current === 'simple' ? 'is-active' : ''}" data-cmd="mode:simple" aria-pressed="${current === 'simple'}" title="${esc(t('shellSimpleMode'))}">
      ${esc(t('shellSimpleMode'))}
    </button>
    <button type="button" class="sh-mode-btn ${current === 'advance' ? 'is-active' : ''}" data-cmd="mode:advance" aria-pressed="${current === 'advance'}" title="${esc(t('shellAdvanceMode'))}">
      ${esc(t('shellAdvanceMode'))}
    </button>
  </div>`;

function buildParts(fileName: string, mode: ShellViewMode): HTMLElement[] {
  const slide = kind === 'slide';
  const cell = kind === 'cell';
  const make = (tag: string, cls: string, html: string): HTMLElement => {
    const el = document.createElement(tag);
    el.className = cls;
    el.innerHTML = html;
    return el;
  };

  const ribbon = make(
    'div',
    'sh-ribbon',
    `<div class="sh-bar">
       <a class="sh-logo" href="/" aria-label="${esc(t('editorBackHome'))}" title="${esc(t('editorBackHome'))}">${slide ? ICONS.slides : cell ? ICONS.sheet : kind === 'pdf' ? ICONS.pdf : ICONS.doc}</a>
       <div class="sh-title">
         <span class="sh-name"></span>
         <span class="sh-status" aria-live="polite"><span class="sh-dot" aria-hidden="true"></span><span data-bind="save-status"></span></span>
       </div>
       <div class="sh-tabs" role="tablist" aria-label="${esc(t('shellToolbar'))}">
         ${tabs()
           .map(
             ([id, label]) =>
               `<button type="button" class="sh-tab" role="tab" id="sh-tab-${id}" aria-controls="sh-panel-${id}" aria-selected="false" data-cmd="tab:${id}">${esc(t(label))}</button>`,
           )
           .join('')}
         <span class="sh-ind" aria-hidden="true"><span></span></span>
       </div>
       <span class="sh-spacer"></span>
       ${modeSwitch(mode)}
       <div class="sh-actions">
         <button type="button" class="sh-ib sh-ib--round" data-cmd="theme" aria-label="${esc(t('shellToggleTheme'))}" title="${esc(t('shellToggleTheme'))}"><span class="sh-sun">${ICONS.sun}</span><span class="sh-moon">${ICONS.moon}</span></button>
         <button type="button" class="sh-ib sh-ib--round" data-cmd="focus" aria-pressed="false" aria-label="${esc(t('shellFocusMode'))}" title="${esc(t('shellFocusMode'))}">${ICONS.focus}</button>
         ${slide ? `<button type="button" class="sh-ib sh-ib--text sh-present" data-cmd="present">${ICONS.play}<span>${esc(t('shellPresent'))}</span></button>` : ''}
         <button type="button" class="sh-cta sh-cta--top" data-cmd="save">${ICONS.save}<span>${esc(t('shellDownload'))}</span></button>
       </div>
     </div>
     <div class="sh-tools">
       ${tabs()
         .map(
           ([id, , tools]) =>
             `<div class="sh-toolset" role="tabpanel" id="sh-panel-${id}" aria-labelledby="sh-tab-${id}" data-toolset="${id}" hidden>${tools()}</div>`,
         )
         .join('')}
     </div>`,
  );

  const rail = make(
    'nav',
    'sh-rail',
    `${kind !== 'word' ? '' : iconButton('panel:outline', ICONS.outline, t('shellOutline'), 'aria-pressed="false"')}
     ${iconButton('panel:comments', ICONS.comment, t('shellComments'), 'aria-pressed="false"')}
     ${iconButton('panel:info', ICONS.info, t('shellDocumentInfo'), 'aria-pressed="false"')}
     <span class="sh-rail-gap"></span>`,
  );
  rail.setAttribute('aria-label', t('shellPanels'));

  const side = make(
    'aside',
    'sh-side',
    `<div class="sh-side-inner">
       <div class="sh-side-head">
         <span class="sh-side-title" data-bind="panel-title"></span>
         ${iconButton('close-panel', ICONS.close, t('shellClosePanel'))}
       </div>
       <div class="sh-section" data-section="outline">
         <div class="sh-outline" data-bind="outline"></div>
         <p class="sh-muted sh-empty" data-bind="outline-empty">${esc(t('shellOutlineEmpty'))}</p>
       </div>
       <div class="sh-section" data-section="comments">
         <label for="sh-new-comment" class="sh-strong">${esc(t('shellNewComment'))}</label>
         <textarea id="sh-new-comment" rows="3" placeholder="${esc(t('shellCommentPlaceholder'))}"></textarea>
         <button type="button" class="sh-cta sh-cta--end" data-cmd="post-comment" data-edit>${esc(t('shellPost'))}</button>
         <div class="sh-comments" data-bind="comments"></div>
         <p class="sh-muted sh-empty" data-bind="comments-empty">${esc(t('shellCommentsEmpty'))}</p>
       </div>
       <div class="sh-section" data-section="info">
         <dl class="sh-dl">
           ${
             kind !== 'word'
               ? `<dt>${esc(t(slide ? 'shellSlidesLabel' : cell ? 'shellSheetsLabel' : 'shellPagesLabel'))}</dt><dd data-bind="info-pages"></dd>`
               : `<dt>${esc(t('shellWordsLabel'))}</dt><dd data-bind="info-words"></dd>
           <dt>${esc(t('shellCharactersLabel'))}</dt><dd data-bind="info-chars"></dd>
           <dt>${esc(t('shellPagesLabel'))}</dt><dd data-bind="info-pages"></dd>`
           }
         </dl>
         <p class="sh-muted sh-small">${esc(t('shellPoweredBy'))}</p>
         <nav class="sh-links">
           <a href="/LICENSE" target="_blank" rel="noopener">${esc(t('shellLicense'))}</a>
           <a href="/NOTICE" target="_blank" rel="noopener">${esc(t('shellNotice'))}</a>
           <a href="${SOURCE_URL}" target="_blank" rel="noopener">${esc(t('shellSource'))}</a>
           <button type="button" class="sh-linkbtn" data-cmd="mode:advance">${esc(t('shellClassicView'))}</button>
         </nav>
       </div>
     </div>`,
  );
  side.setAttribute('aria-label', t('shellPanels'));

  const status = make(
    'footer',
    'sh-statusbar',
    `<span data-bind="page"></span>
     ${kind === 'word' || cell ? '<span data-bind="words"></span>' : ''}
     <span class="sh-spacer"></span>
     <span data-bind="lang"></span>
     <span class="sh-zoom">
       ${iconButton('zoom-out', ICONS.minus, t('shellZoomOut'))}
       <button type="button" class="sh-ib sh-zoom-val" data-cmd="zoom-reset" aria-label="${esc(t('shellZoomReset'))}" title="${esc(t('shellZoomReset'))}" data-bind="zoom"></button>
       ${iconButton('zoom-in', ICONS.plus, t('shellZoomIn'))}
     </span>`,
  );

  const toast = make('div', 'sh-toast-wrap', '<div class="sh-toast" role="status" data-bind="toast"></div>');
  (ribbon.querySelector('.sh-name') as HTMLElement).textContent = fileName;
  return [ribbon, rail, side, status, toast];
}

const $ = <T extends Element = HTMLElement>(sel: string): T | null => {
  for (const part of parts) {
    const hit = part.matches(sel) ? part : part.querySelector(sel);
    if (hit) return hit as unknown as T;
  }
  return null;
};
const $$ = (sel: string): HTMLElement[] => parts.flatMap((p) => Array.from(p.querySelectorAll<HTMLElement>(sel)));
const bind = (name: string, text: string): void => {
  const el = $(`[data-bind="${name}"]`);
  if (el) el.textContent = text;
};
const press = (cmd: string, on: boolean): void => {
  for (const el of $$(`[data-cmd="${cmd}"]`)) el.setAttribute('aria-pressed', String(on));
};

/**
 * SDK callbacks arrive in bursts (one keystroke fires bold, italic, align,
 * style, focus...); collect them into one render after the current task.
 */
function scheduleRender(): void {
  if (renderQueued) return;
  renderQueued = true;
  queueMicrotask(() => {
    renderQueued = false;
    render();
  });
}

function render(): void {
  if (!parts.length) return;
  const root = document.documentElement;
  root.toggleAttribute('data-shell-focus', state.focus);
  root.dataset.shellPanel = state.focus || !state.panel ? '' : state.panel;

  tabs().forEach(([id], i) => {
    const tab = $(`#sh-tab-${id}`);
    tab?.setAttribute('aria-selected', String(state.tab === id));
    tab?.setAttribute('tabindex', state.tab === id ? '0' : '-1');
    const set = $(`#sh-panel-${id}`);
    if (set) set.hidden = state.tab !== id;
    if (state.tab === id) $('.sh-ind')?.style.setProperty('--sh-ind-x', String(i));
  });

  for (const pop of $$('[data-pop]')) {
    const open = state.popover === pop.dataset.pop;
    pop.hidden = !open;
    $(`[data-cmd="pop:${pop.dataset.pop}"]`)?.setAttribute('aria-expanded', String(open));
    $(`[data-cmd="pop:${pop.dataset.pop}"]`)?.setAttribute('aria-pressed', String(open));
  }
  const [hr, hc] = state.tableHover;
  for (const cell of $$('.sh-cell')) {
    cell.classList.toggle('on', Number(cell.dataset.r) <= hr && Number(cell.dataset.c) <= hc);
  }
  bind('table-size', `${hr} × ${hc}`);

  press('bold', state.fmt.bold);
  press('italic', state.fmt.italic);
  press('underline', state.fmt.underline);
  press('strike', state.fmt.strike);
  press('bullets', state.list === 'bullet');
  press('numbers', state.list === 'number');
  (Object.keys(ALIGN) as Align[]).forEach((a) => press(`align:${a}`, state.align === ALIGN[a]));
  (Object.keys(STYLES) as StyleKey[]).forEach((k) => press(`style:${k}`, state.style === STYLES[k]));
  (['narrow', 'normal', 'wide'] as MarginPreset[]).forEach((m) => press(`margin:${m}`, state.margin === m));
  press('orient:portrait', state.portrait);
  press('orient:landscape', !state.portrait);
  press('track', state.track);
  press('wrap', state.wrap);
  press('merge', state.merged);
  for (const [tool] of PDF_TOOLS) press(`tool:${tool}`, state.tool === tool);
  press('focus', state.focus);
  for (const p of ['outline', 'comments', 'info']) press(`panel:${p}`, !state.focus && state.panel === p);
  const undo = $<HTMLButtonElement>('[data-cmd="undo"]');
  if (undo) undo.disabled = !state.canUndo;
  const redo = $<HTMLButtonElement>('[data-cmd="redo"]');
  if (redo) redo.disabled = !state.canRedo;

  const titles: Record<string, Parameters<typeof t>[0]> = {
    outline: 'shellOutline',
    comments: 'shellComments',
    info: 'shellDocumentInfo',
  };
  bind('panel-title', state.panel ? t(titles[state.panel]) : '');
  for (const section of $$('[data-section]')) section.hidden = section.dataset.section !== state.panel;

  bind('save-status', state.dirty ? t('shellUnsaved') : t('shellSaved'));
  $('.sh-status')?.classList.toggle('dirty', state.dirty);
  press('mode:simple', state.mode === 'simple');
  press('mode:advance', state.mode === 'advance');
  $('[data-cmd="mode:simple"]')?.classList.toggle('is-active', state.mode === 'simple');
  $('[data-cmd="mode:advance"]')?.classList.toggle('is-active', state.mode === 'advance');

  bind('page', t(kind === 'slide' ? 'shellSlideOf' : 'shellPageOf', { page: state.page, pages: state.pages }));
  bind('words', t('shellWords', { n: state.words }));
  bind('zoom', `${state.zoom}%`);
  bind('info-words', String(state.words));
  bind('info-chars', String(state.chars));
  bind('info-pages', String(state.pages));
  bind(
    'review-stats',
    `${t('shellWords', { n: state.words })} · ${t('shellCharacters', { n: state.chars })} · ${t('shellReadTime', { n: readMinutes(state.words) })}`,
  );
  renderOutline();
  renderComments();
}

function renderOutline(): void {
  const host = $('[data-bind="outline"]');
  const key = JSON.stringify(state.outline);
  if (!host || key === drawnOutline) return;
  drawnOutline = key;
  host.replaceChildren(
    ...state.outline.map((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sh-ib sh-outline-item';
      b.dataset.cmd = `goto:${item.index}`;
      b.style.setProperty('--sh-level', String(item.level));
      b.textContent = item.text;
      return b;
    }),
  );
  const empty = $('[data-bind="outline-empty"]');
  if (empty) empty.hidden = state.outline.length > 0;
}

function renderComments(): void {
  const host = $('[data-bind="comments"]');
  const key = JSON.stringify([...state.comments.values()]);
  if (!host || key === drawnComments) return;
  drawnComments = key;
  host.replaceChildren(
    ...[...state.comments.values()].reverse().map((c) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'sh-comment';
      card.dataset.cmd = `show-comment:${c.id}`;
      const head = document.createElement('span');
      head.className = 'sh-comment-head';
      const who = document.createElement('strong');
      who.textContent = c.author || t('shellYou');
      const when = document.createElement('span');
      when.textContent = c.time;
      head.append(who, when);
      card.append(head);
      if (c.quote) {
        const q = document.createElement('span');
        q.className = 'sh-comment-quote';
        q.textContent = `“${c.quote}”`;
        card.append(q);
      }
      const body = document.createElement('span');
      body.className = 'sh-comment-text';
      body.textContent = c.text;
      card.append(body);
      return card;
    }),
  );
  const empty = $('[data-bind="comments-empty"]');
  if (empty) empty.hidden = state.comments.size > 0;
}

function toast(message: string): void {
  const el = $('[data-bind="toast"]');
  if (!el) return;
  el.textContent = message;
  el.parentElement?.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.parentElement?.classList.remove('show'), 2800);
}

/** Give typing back to the document after a toolbar click. */
function refocusEditor(): void {
  // Keyboard users who tabbed into the shell keep their place in it.
  if (lastPointerType === 'keyboard') return;
  try {
    (api as unknown as { asc_enableKeyEvents?: (on: boolean) => void })?.asc_enableKeyEvents?.(true);
    frameWin?.focus();
  } catch {
    // the frame is being replaced
  }
}

function setSiteTheme(dark: boolean): void {
  const mode = dark ? 'dark' : 'light';
  document.documentElement.setAttribute('data-ran-theme', mode);
  document.documentElement.setAttribute('theme', mode);
  try {
    localStorage.setItem('ran-theme', mode);
  } catch {
    // storage blocked: the switch still applies to this page
  }
}

function isSiteDark(): boolean {
  const attr = document.documentElement.getAttribute('data-ran-theme');
  if (attr) return attr === 'dark';
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

/** Switch between the simple shell and the full ribbon in place: no reload, nothing lost. */
function setMode(target: ShellViewMode): void {
  state.mode = target;
  state.popover = null;
  state.focus = false;
  document.documentElement.setAttribute('data-shell-mode', target);
  try {
    localStorage.setItem('editor-ui', target);
    // A ?ui= in the address would override the stored choice on the next load.
    const url = new URL(location.href);
    if (url.searchParams.has('ui')) {
      url.searchParams.set('ui', target);
      history.replaceState(history.state, '', url.href);
    }
  } catch {
    // storage or history blocked: the switch still applies to this page
  }
  applyFrameMode();
  render();
}

export function setShellViewMode(mode: 'simple' | 'advanced'): void {
  setMode(mode === 'advanced' ? 'advance' : 'simple');
}

export function startPresentation(): void {
  startSlideShow();
}

function run(cmd: string): void {
  const [name, a, b] = cmd.split(':');
  // Shell-only commands work before the document is ready.
  // Each one hands the keyboard back to the document afterwards: otherwise the
  // next Enter would press the focused shell button again instead of typing.
  switch (name) {
    case 'mode':
      if ((a === 'simple' || a === 'advance') && a !== state.mode) setMode(a);
      return refocusEditor();
    case 'tab':
      if (state.focus) state.focus = false;
      state.tab = a;
      state.popover = null;
      render();
      return refocusEditor();
    case 'panel':
      state.focus = false;
      state.panel = state.panel === a ? null : a;
      render();
      return refocusEditor();
    case 'close-panel':
      state.panel = null;
      render();
      return refocusEditor();
    case 'focus':
      state.focus = !state.focus;
      state.popover = null;
      render();
      return refocusEditor();
    case 'theme':
      setSiteTheme(!isSiteDark());
      return refocusEditor();
    case 'pop':
      state.popover = state.popover === a ? null : a;
      render();
      if (state.popover === 'link') ($('#sh-link-url') as HTMLInputElement | null)?.focus();
      return;
  }
  if (!api || !Asc) return;
  const editing = !document.documentElement.classList.contains('doc-readonly');
  const fmt = state.fmt;
  switch (name) {
    case 'save':
      api.asc_Save();
      return refocusEditor();
    case 'zoom-in':
      api.zoomIn();
      return refocusEditor();
    case 'zoom-out':
      api.zoomOut();
      return refocusEditor();
    case 'zoom-reset':
      api.zoom(100);
      return refocusEditor();
    case 'goto':
      api.asc_GetDocumentOutlineManager()?.goto(Number(a));
      return refocusEditor();
    case 'show-comment':
      api.asc_showComment?.(a, false);
      return;
    case 'present':
      startSlideShow();
      return;
  }
  if (!editing) return;
  if (kind === 'cell' && runCell(name, a)) return refocusEditor();
  if (kind === 'pdf' && runPdf(name, a)) return refocusEditor();
  switch (name) {
    case 'undo':
      api.Undo();
      break;
    case 'redo':
      api.Redo();
      break;
    case 'style':
      api.put_Style(STYLES[a as StyleKey]);
      break;
    case 'bold':
      api.put_TextPrBold(!fmt.bold);
      break;
    case 'italic':
      api.put_TextPrItalic(!fmt.italic);
      break;
    case 'underline':
      api.put_TextPrUnderline(!fmt.underline);
      break;
    case 'strike':
      api.put_TextPrStrikeout(!fmt.strike);
      break;
    case 'bullets':
      toggleList(api, 'bullet', state.list === 'bullet');
      break;
    case 'numbers':
      toggleList(api, 'number', state.list === 'number');
      break;
    case 'align':
      api.put_PrAlign(ALIGN[a as Align]);
      break;
    case 'clear':
      api.ClearFormating();
      break;
    case 'table-pick':
      api.put_Table(Number(b), Number(a));
      state.popover = null;
      render();
      break;
    case 'image':
      // Opens the editor's own file picker; the serverless image pipeline handles the bytes.
      api.asc_addImage();
      return;
    case 'video':
      // Defined by the media guard (lib/onlyoffice/guards/media.ts); the web SDK has none.
      api.asc_AddVideo?.();
      return;
    case 'audio':
      api.asc_AddAudio?.();
      return;
    case 'chart':
      api.asc_addChartDrawingObject(Asc.c_oAscChartTypeSettings.barNormal, undefined, true);
      break;
    case 'shape':
      api.StartAddShape(SHAPES[a as keyof typeof SHAPES], true);
      state.popover = null;
      render();
      toast(t('shellShapeHint'));
      break;
    case 'link-apply': {
      const input = $('#sh-link-url') as HTMLInputElement | null;
      if (input && insertLink(api, Asc, input.value)) {
        input.value = '';
        state.popover = null;
        render();
      }
      break;
    }
    case 'comment':
      if (kind === 'word' && !api.asc_GetSelectedText()) {
        toast(t('shellCommentNeedsSelection'));
        return;
      }
      state.panel = 'comments';
      state.focus = false;
      render();
      ($('#sh-new-comment') as HTMLTextAreaElement | null)?.focus();
      return;
    case 'post-comment': {
      const box = $('#sh-new-comment') as HTMLTextAreaElement | null;
      if (!box?.value.trim()) return;
      if (!addComment(api, Asc, box.value, t('shellYou'), kind === 'word')) {
        toast(t('shellCommentNeedsSelection'));
        return;
      }
      box.value = '';
      break;
    }
    case 'pagebreak':
      api.put_AddPageBreak();
      break;
    case 'new-slide':
      api.AddSlide?.();
      break;
    case 'duplicate-slide':
      api.DublicateSlide?.();
      break;
    case 'textbox':
      api.StartAddShape('textRect', true);
      toast(t('shellShapeHint'));
      break;
    case 'margin':
      setMargins(api, Asc, a as MarginPreset);
      state.margin = a as MarginPreset;
      render();
      break;
    case 'orient':
      api.change_PageOrient(a === 'portrait');
      break;
    case 'track':
      api.asc_SetLocalTrackRevisions(!state.track);
      state.track = api.asc_IsTrackRevisions();
      render();
      break;
    default:
      return;
  }
  refocusEditor();
}

/** Spreadsheet commands; true when handled. The vendor toolbar controller makes the same calls. */
function runCell(name: string, a: string): boolean {
  if (!api || !Asc) return false;
  const fmt = state.fmt;
  switch (name) {
    case 'undo':
      api.asc_Undo?.();
      return true;
    case 'redo':
      api.asc_Redo?.();
      return true;
    case 'bold':
      api.asc_setCellBold?.(!fmt.bold);
      return true;
    case 'italic':
      api.asc_setCellItalic?.(!fmt.italic);
      return true;
    case 'underline':
      api.asc_setCellUnderline?.(!fmt.underline);
      return true;
    case 'strike':
      api.asc_setCellStrikeout?.(!fmt.strike);
      return true;
    case 'align':
      api.asc_setCellAlign?.(ALIGN[a as Align]);
      return true;
    case 'wrap':
      api.asc_setCellTextWrap?.(!state.wrap);
      return true;
    case 'merge':
      if (Asc.c_oAscMergeOptions)
        api.asc_mergeCells?.(state.merged ? Asc.c_oAscMergeOptions.None : Asc.c_oAscMergeOptions.MergeCenter);
      return true;
    case 'cell-style':
      api.asc_setCellStyle?.(a);
      return true;
    case 'decimals':
      if (a === 'more') api.asc_increaseCellDigitNumbers?.();
      else api.asc_decreaseCellDigitNumbers?.();
      return true;
    case 'sum':
      if (Asc.c_oAscPopUpSelectorType)
        api.asc_insertInCell?.(api.asc_getFormulaLocaleName?.('SUM') ?? 'SUM', Asc.c_oAscPopUpSelectorType.Func, true);
      return true;
    case 'clear':
      if (Asc.c_oAscCleanOptions) api.asc_emptyCells?.(Asc.c_oAscCleanOptions.Format);
      return true;
    case 'sort':
      if (Asc.c_oAscSortOptions)
        api.asc_sortColFilter?.(
          a === 'desc' ? Asc.c_oAscSortOptions.Descending : Asc.c_oAscSortOptions.Ascending,
          '',
          undefined,
          undefined,
          true,
        );
      return true;
    case 'filter':
      api.asc_addAutoFilter?.();
      return true;
    case 'shape':
      api.asc_startAddShape?.(SHAPES[a as keyof typeof SHAPES]);
      state.popover = null;
      render();
      toast(t('shellShapeHint'));
      return true;
    case 'chart': {
      // As the vendor's Insert > Chart: chart the selection, if it is a usable range.
      const chart = api.asc_getChartSettings?.(true);
      if (!chart || !Asc.c_oAscSelectionDialogType || !Asc.c_oAscError) return true;
      chart.putType(Asc.c_oAscChartTypeSettings.barNormal);
      const range = chart.getRange();
      const error = range
        ? api.asc_checkDataRange?.(Asc.c_oAscSelectionDialogType.Chart, range, true, chart.getInRows(), chart.getType())
        : -1;
      if (error === Asc.c_oAscError.ID.No) api.asc_addChartDrawingObject(chart);
      else toast(t('shellChartNeedsData'));
      return true;
    }
  }
  return false;
}

type PdfFrame = Window & {
  PDFE?: { getController(name: string): { appOptions?: { isPDFEdit?: boolean } } | undefined };
  Common?: { NotificationCenter?: { trigger(...args: unknown[]): void } };
};

/**
 * Run `then` in the vendor's PDF edit mode, switching to it first as its own
 * Edit PDF button does (that also asks for the edit password when the file has one).
 */
function inPdfEditMode(then: () => void): void {
  const win = frameWin as PdfFrame | null;
  if (win?.PDFE?.getController('Main')?.appOptions?.isPDFEdit) return then();
  const apply = () => win?.Common?.NotificationCenter?.trigger('pdf:mode-apply', 'edit', undefined, then);
  try {
    apply();
  } catch {
    // shortcut: the vendor builds its edit-mode views lazily, so a switch in the first
    // seconds after open throws; one retry covers it. Upgrade if the vendor exposes a ready event.
    window.setTimeout(() => {
      try {
        apply();
      } catch {
        toast(t('shellEditorLoading'));
      }
    }, 1000);
  }
}

/** PDF commands; true when handled. The vendor pdfeditor toolbar controller makes the same calls. */
function runPdf(name: string, a: string): boolean {
  if (!api || !Asc) return false;
  const live = api;
  const page = () => live.getCurrentPage?.() ?? 0;
  switch (name) {
    case 'tool': {
      // Pressing the armed tool again puts the pointer back to select.
      const next = (a === state.tool ? 'select' : a) as PdfTool;
      setPdfTool(live, Asc, state.tool, next);
      state.tool = next;
      render();
      return true;
    }
    case 'freetext':
      live.AddFreeTextAnnot?.(PDF_FREE_TEXT);
      return true;
    case 'edit-text':
      inPdfEditMode(() => live.asc_EditPage?.());
      return true;
    case 'textbox':
      inPdfEditMode(() => live.StartAddShape('textRect', true));
      toast(t('shellShapeHint'));
      return true;
    case 'image':
      inPdfEditMode(() => live.asc_addImage());
      return true;
    case 'shape':
      inPdfEditMode(() => live.StartAddShape(SHAPES[a as keyof typeof SHAPES], true));
      state.popover = null;
      render();
      toast(t('shellShapeHint'));
      return true;
    case 'page-add':
      inPdfEditMode(() => live.asc_AddPage?.(page() + 1));
      return true;
    case 'page-delete':
      // A PDF needs at least one page.
      if ((live.getCountPages?.() ?? state.pages) > 1) inPdfEditMode(() => live.asc_RemovePage?.([page()]));
      return true;
    case 'page-rotate':
      inPdfEditMode(() => live.asc_RotatePage?.(90, [page()]));
      return true;
  }
  return false;
}

/**
 * The vendor's own slide show, from the current slide (its Preview button does
 * the same). Full screen is requested here, on the frame element, while this
 * click still counts as a user gesture: the vendor's own request runs inside
 * the frame, which never gets the activation, and fails with "Permissions
 * check failed" -- an error the editor reports as a document error.
 */
function startSlideShow(fullscreen = true): void {
  try {
    const win = frameWin as
      (Window & { Common?: { NotificationCenter?: { trigger(...args: unknown[]): void } } }) | null;
    if (fullscreen)
      win?.frameElement?.requestFullscreen?.().catch(() => {
        // no full screen (blocked or unsupported): the show still runs in the frame
      });
    // (index, presenter view, skip the vendor's full screen, start from the current slide)
    win?.Common?.NotificationCenter?.trigger('preview:start', api?.getCurrentPage?.() ?? 0, false, true, true);
  } catch {
    // the frame is being replaced
  }
}

function onClick(event: MouseEvent): void {
  // detail 0 = activated from the keyboard (Enter / Space), not a pointer.
  lastPointerType = event.detail === 0 ? 'keyboard' : 'pointer';
  const target = (event.target as Element | null)?.closest<HTMLElement>('[data-cmd]');
  if (target && !(target as HTMLButtonElement).disabled) {
    run(target.dataset.cmd as string);
    return;
  }
  // A click outside any open popover closes it.
  if (state.popover && !(event.target as Element | null)?.closest('.sh-pop')) {
    state.popover = null;
    render();
  }
}

function onKeyDown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement;
  if (event.key === 'Escape') {
    if (state.popover) {
      state.popover = null;
      render();
      return;
    }
    if (state.focus) {
      state.focus = false;
      render();
      refocusEditor();
      return;
    }
  }
  if (target.id === 'sh-link-url' && event.key === 'Enter') {
    event.preventDefault();
    run('link-apply');
  }
  // Arrow keys move between tabs, per the WAI-ARIA tabs pattern.
  if (target.getAttribute('role') === 'tab' && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    const ids = tabs().map(([id]) => id);
    const next = ids[(ids.indexOf(state.tab) + (event.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    run(`tab:${next}`);
    $(`#sh-tab-${next}`)?.focus();
  }
}

function onHover(event: MouseEvent): void {
  const cell = (event.target as Element | null)?.closest<HTMLElement>('.sh-cell');
  if (!cell) return;
  const next: [number, number] = [Number(cell.dataset.r), Number(cell.dataset.c)];
  if (next[0] !== state.tableHover[0] || next[1] !== state.tableHover[1]) {
    state.tableHover = next;
    render();
  }
}

/** Draw the shell around #iframe before the editor mounts. */
export function mountShell(fileName?: string, mode: ShellViewMode = 'simple', documentType: string = 'word'): void {
  unmountShell();
  const host = document.getElementById('app');
  const frameHost = document.getElementById('iframe');
  if (!host || !frameHost) return;
  kind = isShellKind(documentType) ? documentType : 'word';
  state = freshState(mode);
  parts = buildParts(fileName ?? '', mode);
  document.documentElement.classList.add(ROOT_CLASS, 'shell-busy');
  document.documentElement.classList.toggle('present-route', isPresentRoute());
  document.documentElement.setAttribute('data-shell-mode', mode);
  document.documentElement.setAttribute('data-shell-kind', kind);
  const [ribbon, rail, side, status, toastWrap] = parts;
  // Siblings only: moving #iframe itself would reload the editor frame.
  host.insertBefore(ribbon, frameHost);
  host.insertBefore(rail, frameHost);
  host.insertBefore(side, frameHost);
  host.append(status, toastWrap);
  for (const part of parts) {
    part.addEventListener('click', onClick);
    part.addEventListener('keydown', onKeyDown);
    part.addEventListener('mouseover', onHover);
  }
  const outside = (event: MouseEvent) => {
    if (state.popover && !parts.some((p) => p.contains(event.target as Node))) {
      state.popover = null;
      render();
    }
  };
  document.addEventListener('mousedown', outside);
  disposers.push(() => document.removeEventListener('mousedown', outside));
  const onGlobalKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      if (state.popover) {
        state.popover = null;
        render();
        return;
      }
      if (state.focus) {
        state.focus = false;
        render();
        refocusEditor();
      }
    }
  };
  document.addEventListener('keydown', onGlobalKey);
  disposers.push(() => document.removeEventListener('keydown', onGlobalKey));
  disposers.push(
    onUnsavedChangesChange((dirty) => {
      state.dirty = dirty;
      scheduleRender();
    }),
  );
  let lang = getOnlyOfficeLang();
  try {
    lang = new Intl.DisplayNames([lang], { type: 'language' }).of(lang) ?? lang;
  } catch {
    // unknown tag: show the code
  }
  bind('lang', lang);
  render();
}

export function unmountShell(): void {
  for (const dispose of disposers.splice(0)) dispose();
  for (const part of parts) part.remove();
  parts = [];
  api = null;
  Asc = null;
  frameWin = null;
  frameDoc = null;
  drawnOutline = '';
  drawnComments = '';
  window.clearTimeout(docInfoTimer);
  window.clearTimeout(outlineTimer);
  docInfoBusy = false;
  document.documentElement.classList.remove(ROOT_CLASS, 'shell-busy', 'present-route');
  document.documentElement.removeAttribute('data-shell-focus');
  document.documentElement.removeAttribute('data-shell-mode');
  document.documentElement.removeAttribute('data-shell-kind');
  delete document.documentElement.dataset.shellPanel;
}

function findWordFrame(): { win: Window; api: WordApi; Asc: AscNamespace } | null {
  for (let i = 0; i < window.frames.length; i++) {
    try {
      const win = window.frames[i] as Window & { Asc?: AscNamespace & { editor?: WordApi } };
      const ed = win.Asc?.editor;
      if (win.Asc && ed && (typeof ed.put_TextPrBold === 'function' || typeof ed.asc_setCellBold === 'function')) {
        return { win, api: ed, Asc: win.Asc };
      }
    } catch {
      // cross-origin frame: not the editor
    }
  }
  return null;
}

function scheduleDocInfo(): void {
  window.clearTimeout(docInfoTimer);
  docInfoTimer = window.setTimeout(() => {
    if (!api || docInfoBusy) return;
    docInfoBusy = true;
    api.startGetDocInfo();
  }, 900);
}

function scheduleOutline(): void {
  window.clearTimeout(outlineTimer);
  outlineTimer = window.setTimeout(() => {
    if (!api) return;
    state.outline = readOutline(api.asc_GetDocumentOutlineManager());
    scheduleRender();
  }, 250);
}

interface DocInfoLike {
  get_WordsCount?(): number;
  get_SymbolsWSCount?(): number;
  get_PageCount?(): number;
}

interface CommentDataLike {
  asc_getText?(): string;
  asc_getQuoteText?(): string;
  asc_getUserName?(): string;
  asc_getTime?(): string;
}

function toEntry(id: string, data: CommentDataLike): CommentEntry {
  const raw = Number(data.asc_getTime?.());
  const time =
    Number.isFinite(raw) && raw > 0 ? new Date(raw).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '';
  return {
    id,
    text: data.asc_getText?.() ?? '',
    quote: (data.asc_getQuoteText?.() ?? '').trim(),
    author: data.asc_getUserName?.() ?? '',
    time,
  };
}

/** Hook the shell to the loaded document; safe to call more than once. */
export function connectShell(): boolean {
  if (!parts.length) return false;
  if (api) return true;
  const found = findWordFrame();
  if (!found) return false;
  ({ api, Asc } = found);
  frameWin = found.win;
  try {
    const onFrameKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && state.focus) {
        state.focus = false;
        scheduleRender();
      }
    };
    frameWin.addEventListener('keydown', onFrameKey);
    disposers.push(() => {
      try {
        frameWin?.removeEventListener('keydown', onFrameKey);
      } catch {
        // frame already unloaded
      }
    });
  } catch {
    // cross-origin frame or security error
  }
  const on = (name: string, fn: (...args: never[]) => void) => {
    const live = api as WordApi;
    live.asc_registerCallback(name, fn);
    disposers.push(() => {
      try {
        live.asc_unregisterCallback(name, fn);
      } catch {
        // editor already destroyed
      }
    });
  };
  const flag = (key: keyof ShellState['fmt']) => (value: boolean) => {
    state.fmt[key] = !!value;
    scheduleRender();
  };
  on('asc_onBold', flag('bold'));
  on('asc_onItalic', flag('italic'));
  on('asc_onUnderline', flag('underline'));
  on('asc_onStrikeout', flag('strike'));
  on('asc_onPrAlign', (align: number) => {
    state.align = align;
    scheduleRender();
  });
  on('asc_onParaStyleName', (name: string) => {
    state.style = name;
    scheduleRender();
  });
  on('asc_onCanUndo', (can: boolean) => {
    state.canUndo = !!can;
    scheduleRender();
  });
  on('asc_onCanRedo', (can: boolean) => {
    state.canRedo = !!can;
    scheduleRender();
  });
  on('asc_onZoomChange', (percent: number) => {
    state.zoom = Math.round(percent);
    scheduleRender();
  });
  on('asc_onCountPages', (count: number) => {
    if (kind === 'slide' && count > 0 && !state.presented && isPresentRoute()) {
      state.presented = true;
      startSlideShow(false);
    }
    state.pages = count;
    scheduleRender();
  });
  on('asc_onCurrentPage', (index: number) => {
    state.page = index + 1;
    scheduleRender();
  });
  on('asc_onPageOrient', (portrait: boolean) => {
    state.portrait = !!portrait;
    scheduleRender();
  });
  on('asc_onOnTrackRevisionsChange', () => {
    state.track = !!api?.asc_IsTrackRevisions();
    scheduleRender();
  });
  on('asc_onFocusObject', () => {
    if (kind === 'slide' || kind === 'pdf') return;
    const numbering = api?.asc_GetCurrentNumberingJson?.() as { lvl?: Array<{ format?: string }> } | null | undefined;
    const format = numbering?.lvl?.[0]?.format;
    state.list = !numbering ? null : format === 'bullet' ? 'bullet' : 'number';
    scheduleRender();
    if (kind === 'word') scheduleDocInfo();
  });
  // Spreadsheets report the selected cell's format in one object.
  on('asc_onSelectionChanged', (info: CellInfoLike) => {
    const xfs = info?.asc_getXfs?.();
    if (!xfs) return;
    state.fmt = {
      bold: !!xfs.asc_getFontBold?.(),
      italic: !!xfs.asc_getFontItalic?.(),
      underline: !!xfs.asc_getFontUnderline?.(),
      strike: !!xfs.asc_getFontStrikeout?.(),
    };
    state.align = xfs.asc_getHorAlign?.() ?? -1;
    state.wrap = !!xfs.asc_getWrapText?.();
    // c_oAscMergeOptions: Disabled -1 (single cell), None 0, Merge / MergeCenter / MergeAcross above 0.
    state.merged = (info.asc_getMerge?.() ?? 0) > 0;
    scheduleRender();
  });
  on('asc_onCanUndoChanged', (can: boolean) => {
    state.canUndo = !!can;
    scheduleRender();
  });
  on('asc_onCanRedoChanged', (can: boolean) => {
    state.canRedo = !!can;
    scheduleRender();
  });
  on('asc_onSheetsChanged', () => {
    state.pages = api?.asc_getWorksheetsCount?.() ?? state.pages;
    scheduleRender();
  });
  on('asc_onEndDemonstration', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  });
  // Presentations report lists here instead of through the numbering JSON.
  on('asc_onListType', (info: { get_ListType?(): number }) => {
    const type = info?.get_ListType?.() ?? -1;
    state.list = type === 0 ? 'bullet' : type === 1 ? 'number' : null;
    scheduleRender();
  });
  on('asc_onDocInfo', (info: DocInfoLike) => {
    state.words = info.get_WordsCount?.() ?? state.words;
    state.chars = info.get_SymbolsWSCount?.() ?? state.chars;
  });
  const infoDone = () => {
    docInfoBusy = false;
    scheduleRender();
  };
  on('asc_onGetDocInfoEnd', infoDone);
  on('asc_onGetDocInfoStop', infoDone);
  for (const ev of [
    'asc_onDocumentOutlineUpdate',
    'asc_onDocumentOutlineUpdateAdd',
    'asc_onDocumentOutlineUpdateChange',
    'asc_onDocumentOutlineUpdateRemove',
  ]) {
    on(ev, scheduleOutline);
  }
  on('asc_onAddComment', (id: string, data: CommentDataLike) => {
    state.comments.set(id, toEntry(id, data));
    scheduleRender();
  });
  // Comments already in an opened file arrive as one batch of { Id, Data }.
  on('asc_onAddComments', (list: Array<{ Id?: string; Data?: CommentDataLike }>) => {
    for (const item of list ?? []) {
      if (item?.Id && item.Data) state.comments.set(String(item.Id), toEntry(String(item.Id), item.Data));
    }
    scheduleRender();
  });
  on('asc_onChangeCommentData', (id: string, data: CommentDataLike) => {
    state.comments.set(id, toEntry(id, data));
    scheduleRender();
  });
  on('asc_onRemoveComment', (id: string) => {
    state.comments.delete(id);
    scheduleRender();
  });

  document.documentElement.classList.remove('shell-busy');
  applyFrameMode();
  if (kind === 'word') {
    try {
      api.asc_ShowDocumentOutline();
    } catch {
      // older builds keep the outline manager on without this
    }
    state.track = !!api.asc_IsTrackRevisions?.();
    scheduleOutline();
    scheduleDocInfo();
  } else if (kind === 'cell') {
    state.pages = api.asc_getWorksheetsCount?.() ?? state.pages;
  } else {
    // Slides already counted before the shell connected; ask instead of waiting for a change.
    state.pages = (api as unknown as { getCountPages?(): number }).getCountPages?.() ?? state.pages;
    state.page = (api.getCurrentPage?.() ?? 0) + 1;
  }
  render();
  return true;
}
