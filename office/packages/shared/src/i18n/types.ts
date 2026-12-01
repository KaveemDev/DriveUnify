/**
 * The message table's shape, kept apart from the tables themselves.
 *
 * Every locale file imports this type and nothing else, so adding a language is
 * adding a file rather than editing a thousand-line one, and two changes to two
 * different languages no longer touch the same lines.
 */
export interface I18nMessages {
  editorBackHome: string;

  // UI text
  webOffice: string;
  uploadDocument: string;
  newWord: string;
  newExcel: string;
  newPowerPoint: string;
  themeLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;

  // Messages
  fileSavedSuccess: string;
  documentLoaded: string;

  // Error messages
  failedToLoadEditor: string;
  unsupportedFileType: string;
  invalidFileObject: string;
  documentOperationFailed: string;
  openUrlTimeout: string;
  openUrlTooLarge: string;
  openUrlFailed: string;
  openUrlUnreachable: string;
  editorErrorToast: string;
  editorErrorFormatMismatch: string;
  editorErrorOpenFailed: string;
  editorErrorOutOfMemory: string;
  editorOpenRetrying: string;

  /** Optional native loopback service, used as the writing backend. */
  /** Explicit opt-in to the experimental browser-local writing route. */
  /** `{memory}` is an estimated GPU memory requirement, not download size. */

  // Local history: autosave and the history page
  autosaveStopped: string;
  autosaveExportStopped: string;
  historyChip: string;
  historyTitle: string;
  historyIntro: string;
  historyColDocument: string;
  historyColEdited: string;
  historyColSize: string;
  historyColExpires: string;
  historyNotBackup: string;
  historySearchPlaceholder: string;
  historyEmptyTitle: string;
  historyEmpty: string;
  historyEmptySearchTitle: string;
  historyEmptySearch: string;
  historyClearSearch: string;
  historyOpen: string;
  historyDelete: string;
  historyCancel: string;
  historyDeleteTitle: string;
  historyClearTitle: string;
  /** `{title}` is the file name. */
  historyDeleteConfirm: string;
  historyClearAll: string;
  historyClearConfirm: string;
  historyUnsaved: string;
  /** `{size}` is a human-readable byte size. */
  historyUsage: string;
  /** `{count}` is the number of documents currently stored. */
  historyCount: string;
  /** `{page}` and `{pages}` are 1-based page numbers. */
  historyPageInfo: string;
  historyPrev: string;
  historyNext: string;
  historyBack: string;
  historyAutosaveLabel: string;
  historyAutosaveOff: string;
  historyRetention: string;
  /** `{days}` is a whole number of days, always 2 or more (see historyExpiresInOne). */
  historyExpiresIn: string;
  historyExpiresInOne: string;
  historyExpiresToday: string;
  /** Row action: write this snapshot straight to disk, without opening it. */
  historyDownload: string;
  historyDownloadFailed: string;
  /** Toolbar filter: only the documents that were never exported to disk. */
  historyOnlyUnsaved: string;
  historyOpenFile: string;
  historyRailSettings: string;
  historyRailRetention: string;
  shellToolbar: string;
  shellTabHome: string;
  shellTabInsert: string;
  shellTabLayout: string;
  shellTabReview: string;
  shellUndo: string;
  shellRedo: string;
  shellStyleNormal: string;
  shellStyleTitle: string;
  shellStyleHeading: string;
  shellStyleSubhead: string;
  shellStyleQuote: string;
  shellBold: string;
  shellItalic: string;
  shellUnderline: string;
  shellStrike: string;
  shellBullets: string;
  shellNumbers: string;
  shellAlignLeft: string;
  shellAlignCenter: string;
  shellAlignRight: string;
  shellClear: string;
  shellTable: string;
  shellTableSize: string;
  shellImage: string;
  shellVideo: string;
  shellAudio: string;
  mediaPlay: string;
  mediaPause: string;
  mediaMute: string;
  mediaSeek: string;
  shellChart: string;
  shellShape: string;
  shellRectangle: string;
  shellCircle: string;
  shellArrow: string;
  shellShapeHint: string;
  shellLink: string;
  shellLinkAddress: string;
  shellLinkApply: string;
  shellLinkHint: string;
  shellComment: string;
  shellPageBreak: string;
  shellMargins: string;
  shellMarginNarrow: string;
  shellMarginNormal: string;
  shellMarginWide: string;
  shellOrientation: string;
  shellPortrait: string;
  shellLandscape: string;
  shellTrackChanges: string;
  shellComments: string;
  shellOutline: string;
  shellDocumentInfo: string;
  shellWords: string;
  shellCharacters: string;
  shellReadTime: string;
  shellWordsLabel: string;
  shellCharactersLabel: string;
  shellPagesLabel: string;
  shellPageOf: string;
  shellZoomIn: string;
  shellZoomOut: string;
  shellZoomReset: string;
  shellSaved: string;
  shellUnsaved: string;
  shellDownload: string;
  shellToggleTheme: string;
  shellFocusMode: string;
  shellPanels: string;
  shellClosePanel: string;
  shellOutlineEmpty: string;
  shellNewComment: string;
  shellCommentPlaceholder: string;
  shellPost: string;
  shellCommentsEmpty: string;
  shellCommentNeedsSelection: string;
  shellYou: string;
  shellClassicView: string;
  shellLicense: string;
  shellNotice: string;
  shellSource: string;
  shellSimpleMode: string;
  shellNewSlide: string;
  shellDuplicateSlide: string;
  shellTextBox: string;
  shellPresent: string;
  shellSlideOf: string;
  shellSlidesLabel: string;
  shellTabData: string;
  shellWrapText: string;
  shellMerge: string;
  shellCurrency: string;
  shellPercent: string;
  shellComma: string;
  shellDecimalsMore: string;
  shellDecimalsLess: string;
  shellAutoSum: string;
  shellSortAsc: string;
  shellSortDesc: string;
  shellFilter: string;
  shellSheetsLabel: string;
  shellChartNeedsData: string;
  shellTabEdit: string;
  shellTabPages: string;
  shellSelectTool: string;
  shellHandTool: string;
  shellHighlight: string;
  shellDraw: string;
  shellEraser: string;
  shellEditText: string;
  shellAddPage: string;
  shellDeletePage: string;
  shellRotatePage: string;
  shellEditorLoading: string;
  shellAdvanceMode: string;
  shellViewMode: string;
  shellPoweredBy: string;
}
