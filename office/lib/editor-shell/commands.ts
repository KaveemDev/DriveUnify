/**
 * The redesigned shell's toolbar, as calls on the word editor's SDK.
 *
 * Every name here was read off the running v9 API and the vendor's own
 * controllers (web-apps documenteditor app.js), which call the same methods
 * with the same arguments; nothing is private SDK internals. Kept apart from
 * the DOM so it can be exercised with a fake API.
 */

/** AscCommon.align_* */
export const ALIGN = { right: 0, left: 1, center: 2, justify: 3 } as const;
export type Align = keyof typeof ALIGN;

/** Margins in millimetres: top, left, bottom, right (Word's presets). */
export const MARGINS = {
  narrow: [12.7, 12.7, 12.7, 12.7],
  normal: [25.4, 25.4, 25.4, 25.4],
  wide: [25.4, 50.8, 25.4, 50.8],
} as const;
export type MarginPreset = keyof typeof MARGINS;

/** Built-in paragraph style names (the document's own, not localized). */
export const STYLES = {
  normal: 'Normal',
  title: 'Title',
  heading: 'Heading 1',
  subhead: 'Heading 2',
  quote: 'Quote',
} as const;
export type StyleKey = keyof typeof STYLES;

export interface CommentLike {
  asc_putText(text: string): void;
  asc_putTime(time: string): void;
  asc_putUserId(id: string): void;
  asc_putUserName(name: string): void;
  asc_putSolved(solved: boolean): void;
  asc_putQuoteText?(text: string): void;
}

interface SectionPropsLike {
  put_TopMargin(mm: number): void;
  put_LeftMargin(mm: number): void;
  put_BottomMargin(mm: number): void;
  put_RightMargin(mm: number): void;
}

interface HyperlinkLike {
  put_Value(url: string): void;
  put_Text(text: string | null): void;
}

export interface WordApi {
  Undo(): void;
  Redo(): void;
  put_Style(name: string): void;
  put_TextPrBold(on: boolean): void;
  put_TextPrItalic(on: boolean): void;
  put_TextPrUnderline(on: boolean): void;
  put_TextPrStrikeout(on: boolean): void;
  put_ListType(type: number, subtype: number): void;
  put_PrAlign(align: number): void;
  ClearFormating(): void;
  put_Table(cols: number, rows: number): void;
  asc_addImage(): void;
  asc_AddVideo?(): void;
  asc_AddAudio?(): void;
  asc_addChartDrawingObject(type: number | ChartSettingsLike, _?: undefined, placeholder?: boolean): void;
  StartAddShape(preset: string, start: boolean): void;
  add_Hyperlink(props: HyperlinkLike): void;
  asc_GetSelectedText(): string;
  asc_addComment(data: CommentLike): void;
  put_AddPageBreak(): void;
  asc_SetSectionProps(props: SectionPropsLike): void;
  change_PageOrient(portrait: boolean): void;
  asc_SetLocalTrackRevisions(on: boolean): void;
  asc_IsTrackRevisions(): boolean;
  zoom(percent: number): void;
  zoomIn(): void;
  zoomOut(): void;
  asc_Save(): void;
  asc_registerCallback(name: string, fn: (...args: never[]) => void): void;
  asc_unregisterCallback(name: string, fn: (...args: never[]) => void): void;
  startGetDocInfo(): void;
  asc_ShowDocumentOutline(): void;
  asc_GetDocumentOutlineManager(): OutlineManager | null;
  asc_GetCurrentNumberingJson?(): unknown;
  asc_showComment?(id: string, newComment?: boolean): void;
  asc_SetViewRulers?(visible: boolean): void;
  // Presentation editor only (vendor presentationeditor controllers call these).
  AddSlide?(layoutIndex?: number): void;
  DublicateSlide?(): void;
  getCurrentPage?(): number;
  // Spreadsheet editor only (vendor spreadsheeteditor toolbar controller calls these).
  asc_Undo?(): void;
  asc_Redo?(): void;
  asc_setCellBold?(on: boolean): void;
  asc_setCellItalic?(on: boolean): void;
  asc_setCellUnderline?(on: boolean): void;
  asc_setCellStrikeout?(on: boolean): void;
  asc_setCellAlign?(align: number | null): void;
  asc_setCellTextWrap?(on: boolean): void;
  asc_mergeCells?(option: number): void;
  asc_setCellStyle?(name: string): void;
  asc_increaseCellDigitNumbers?(): void;
  asc_decreaseCellDigitNumbers?(): void;
  asc_emptyCells?(option: number): void;
  asc_insertInCell?(name: string, type: number, autoComplete: boolean): void;
  asc_getFormulaLocaleName?(name: string): string;
  asc_sortColFilter?(type: number, cellId: string, _a?: undefined, _b?: undefined, expand?: boolean): void;
  asc_addAutoFilter?(): void;
  asc_startAddShape?(preset: string): void;
  asc_getChartSettings?(recommended: boolean): ChartSettingsLike | null;
  asc_checkDataRange?(dialog: number, range: string, full: boolean, inRows: boolean, type: number): number;
  asc_setZoom?(factor: number): void;
  asc_getZoom?(): number;
  asc_getWorksheetsCount?(): number;
  asc_getActiveWorksheetIndex?(): number;
  // PDF editor only (vendor pdfeditor toolbar and draw controllers call these).
  SetMarkerFormat?(type: number, on: boolean, opacity?: number, r?: number, g?: number, b?: number): void;
  asc_setViewerTargetType?(type: 'select' | 'hand'): void;
  asc_StartDrawInk?(stroke: StrokeLike, penIndex: number): void;
  asc_StartInkEraser?(): void;
  asc_StopInkDrawer?(): void;
  AddFreeTextAnnot?(intent: number): void;
  asc_EditPage?(): void;
  asc_AddPage?(index: number): void;
  asc_RemovePage?(indexes: number[]): void;
  asc_RotatePage?(degrees: number, indexes: number[]): void;
  getCountPages?(): number;
}

interface ColorLike {
  put_r(v: number): void;
  put_g(v: number): void;
  put_b(v: number): void;
}
export interface StrokeLike {
  put_type(type: number): void;
  put_color(color: ColorLike): void;
  asc_putPrstDash(dash: number): void;
  put_width(mm: number): void;
  put_transparent(alpha: number): void;
}

export interface ChartSettingsLike {
  putType(type: number): void;
  getRange(): string;
  getInRows(): boolean;
  getType(): number;
}

/** What asc_onSelectionChanged hands a spreadsheet: the cell's format lives on its xfs. */
export interface CellInfoLike {
  asc_getXfs?(): CellXfsLike;
  asc_getMerge?(): number;
}
interface CellXfsLike {
  asc_getFontBold?(): boolean;
  asc_getFontItalic?(): boolean;
  asc_getFontUnderline?(): boolean;
  asc_getFontStrikeout?(): boolean;
  asc_getHorAlign?(): number;
  asc_getWrapText?(): boolean;
}

export interface OutlineManager {
  get_ElementsCount(): number;
  get_Text(index: number): string;
  get_Level(index: number): number;
  goto(index: number): void;
  isFirstItemNotHeader(): boolean;
}

/** The constructors the SDK exposes on the frame's `Asc` namespace. */
export interface AscNamespace {
  CDocumentSectionProps: new () => SectionPropsLike;
  CHyperlinkProperty: new () => HyperlinkLike;
  asc_CCommentDataWord?: new (id: null) => CommentLike;
  asc_CCommentData: new (id: null) => CommentLike;
  c_oAscChartTypeSettings: { barNormal: number };
  // Spreadsheet enums.
  c_oAscMergeOptions?: { None: number; MergeCenter: number };
  c_oAscCleanOptions?: { Format: number };
  c_oAscSortOptions?: { Ascending: number; Descending: number };
  c_oAscPopUpSelectorType?: { Func: number };
  c_oAscSelectionDialogType?: { Chart: number };
  c_oAscError?: { ID: { No: number } };
  // PDF ink.
  asc_CStroke?: new () => StrokeLike;
  asc_CColor?: new () => ColorLike;
  c_oAscStrokeType?: { STROKE_COLOR: number };
  c_oDashType?: { solid: number };
}

/** AscPDF.ANNOTATIONS_TYPES and the colour each text marker draws in. */
export const PDF_MARKERS = {
  highlight: { type: 8, rgb: [255, 213, 0] },
  underline: { type: 9, rgb: [30, 136, 229] },
  strike: { type: 11, rgb: [229, 57, 53] },
} as const;
type PdfMarker = keyof typeof PDF_MARKERS;
export type PdfTool = 'select' | 'hand' | PdfMarker | 'pen' | 'eraser';
const isMarker = (tool: PdfTool): tool is PdfMarker => tool in PDF_MARKERS;
/** AscPDF.FREE_TEXT_INTENT_TYPE.freeText */
export const PDF_FREE_TEXT = 0;

/**
 * Switch the pointer tool of the PDF viewer: drop whatever `from` armed
 * (a text marker or the ink drawer), then arm `to`. Markers apply to the next
 * text selection; the pen and eraser take over the pointer until switched off.
 */
export function setPdfTool(api: WordApi, Asc: AscNamespace, from: PdfTool, to: PdfTool): void {
  if (isMarker(from)) api.SetMarkerFormat?.(PDF_MARKERS[from].type, false);
  api.asc_StopInkDrawer?.();
  api.asc_setViewerTargetType?.(to === 'hand' ? 'hand' : 'select');
  if (isMarker(to)) {
    const [r, g, b] = PDF_MARKERS[to].rgb;
    api.SetMarkerFormat?.(PDF_MARKERS[to].type, true, 100, r, g, b);
  } else if (to === 'pen' && Asc.asc_CStroke && Asc.asc_CColor && Asc.c_oAscStrokeType && Asc.c_oDashType) {
    // As the vendor's Draw tab: a solid 1 mm stroke, fully opaque (alpha 0-255).
    const color = new Asc.asc_CColor();
    color.put_r(30);
    color.put_g(90);
    color.put_b(220);
    const stroke = new Asc.asc_CStroke();
    stroke.put_type(Asc.c_oAscStrokeType.STROKE_COLOR);
    stroke.put_color(color);
    stroke.asc_putPrstDash(Asc.c_oDashType.solid);
    stroke.put_width(1);
    stroke.put_transparent(255);
    api.asc_StartDrawInk?.(stroke, 0);
  } else if (to === 'eraser') {
    api.asc_StartInkEraser?.();
  }
}

/** Bullet / numbered list: the deprecated (type, subtype) pair the SDK still maps. */
export function toggleList(api: WordApi, kind: 'bullet' | 'number', active: boolean): void {
  // subtype -1 removes the list; 0 is the first preset of the kind.
  api.put_ListType(kind === 'bullet' ? 0 : 1, active ? -1 : 0);
}

export function setMargins(api: WordApi, Asc: AscNamespace, preset: MarginPreset): void {
  const [top, left, bottom, right] = MARGINS[preset];
  const props = new Asc.CDocumentSectionProps();
  props.put_TopMargin(top);
  props.put_LeftMargin(left);
  props.put_BottomMargin(bottom);
  props.put_RightMargin(right);
  api.asc_SetSectionProps(props);
}

/**
 * Anything without an http(s) or mailto scheme gets https://, so a typed
 * `javascript:` or `data:` address never becomes a live link.
 */
export function normalizeLinkUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  return /^(https?:\/\/|mailto:)/i.test(url) ? url : `https://${url}`;
}

export function insertLink(api: WordApi, Asc: AscNamespace, raw: string): boolean {
  const url = normalizeLinkUrl(raw);
  if (!url) return false;
  const props = new Asc.CHyperlinkProperty();
  props.put_Value(url);
  // null keeps the selected text; with nothing selected the SDK writes the URL.
  props.put_Text(api.asc_GetSelectedText() ? null : url);
  api.add_Hyperlink(props);
  return true;
}

/**
 * Adds a comment on the current selection; false when nothing is selected.
 * Slides comment on the slide itself, so they pass needsQuote = false.
 */
export function addComment(
  api: WordApi,
  Asc: AscNamespace,
  text: string,
  userName: string,
  needsQuote = true,
): boolean {
  const quote = api.asc_GetSelectedText();
  if ((needsQuote && !quote) || !text.trim()) return false;
  const Data = Asc.asc_CCommentDataWord ?? Asc.asc_CCommentData;
  const data = new Data(null);
  data.asc_putText(text.trim());
  data.asc_putTime(String(Date.now()));
  data.asc_putUserId('local-user');
  data.asc_putUserName(userName);
  data.asc_putSolved(false);
  if (quote) data.asc_putQuoteText?.(quote);
  api.asc_addComment(data);
  return true;
}

export interface OutlineItem {
  text: string;
  level: number;
  index: number;
}

/** Headings from the SDK's outline manager (index 0 may be a non-heading lead-in). */
export function readOutline(manager: OutlineManager | null): OutlineItem[] {
  if (!manager) return [];
  const items: OutlineItem[] = [];
  const start = manager.isFirstItemNotHeader() ? 1 : 0;
  for (let i = start; i < manager.get_ElementsCount(); i++) {
    const text = (manager.get_Text(i) || '').trim();
    if (text) items.push({ text, level: manager.get_Level(i), index: i });
  }
  return items;
}

/** About 220 words a minute, never "0 min". */
export function readMinutes(words: number): number {
  return Math.max(1, Math.round(words / 220));
}
