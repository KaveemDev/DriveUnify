/**
 * DriveUnify Document Tools Suite — Engine Dispatcher
 *
 * Uses dynamic import() per engine so heavy document libraries (pdf-lib, pdfjs-dist,
 * xlsx, mammoth, docx, pptxgenjs, jszip, tesseract.js) are code-split by Vite
 * and only downloaded when a user invokes a tool in that engine.
 */

export const SUPPORTED_OPERATIONS = {
  pdf: [
    'merge', 'split', 'compress', 'rotate', 'to-text', 'to-images', 'watermark',
    'page-numbers', 'delete-pages', 'reorder-pages', 'extract-pages', 'to-docx',
    'to-markdown', 'to-html', 'flatten', 'crop', 'reverse', 'header-footer',
    'remove-blank-pages', 'bates-number', 'grayscale', 'repair', 'normalize-size',
    'to-json', 'inspect',
    // Additional aliases
    'to-txt', 'to-jpg', 'to-png', 'to-pptx', 'to-xlsx', 'from-images', 'images-to-pdf',
    'metadata-view', 'metadata-edit', 'page-count', 'remove-watermark', 'protect',
    'unlock', 'sign', 'fill-form', 'annotate', 'compare', 'extract-tables',
    'extract-images', 'redact', 'text-to-pdf',
  ],
  docx: [
    'to-pdf', 'to-markdown', 'to-html', 'to-text', 'merge', 'split', 'word-count',
    'find-replace', 'extract-images', 'extract-tables', 'outline', 'clean-formatting',
    'to-json', 'extract-links', 'extract-comments', 'strip-headers-footers',
    'fill-template', 'watermark', 'to-rtf', 'case-convert', 'compress',
  ],
  excel: [
    'to-csv', 'csv-to-xlsx', 'to-json', 'json-to-xlsx', 'to-pdf', 'merge', 'split',
    'deduplicate', 'clean-empty', 'to-markdown', 'to-html', 'stats', 'sort', 'filter',
    'trim', 'split-column', 'transpose', 'find-replace', 'to-tsv', 'inspect',
    'csv-to-json', 'json-to-csv', 'tsv-to-csv', 'csv-to-tsv',
  ],
  pptx: [
    'to-pdf', 'to-text', 'to-markdown', 'extract-notes', 'extract-images', 'to-json',
    'inspect', 'to-html', 'to-docx', 'extract-links', 'outline', 'merge', 'search',
    'to-csv', 'extract-comments',
  ],
  text: [
    'md-to-html', 'html-to-md', 'md-to-pdf', 'format-json', 'word-count', 'case-convert',
    'dedupe-lines', 'find-replace', 'clean-whitespace', 'csv-to-md', 'html-to-pdf',
    'txt-to-pdf', 'txt-to-docx', 'md-to-docx', 'json-to-yaml', 'yaml-to-json',
    'xml-to-json', 'html-to-text', 'rtf-to-text', 'base64-to-file',
  ],
  image: [
    'to-pdf', 'convert', 'compress', 'resize', 'rotate', 'grayscale', 'watermark',
    'crop', 'to-base64', 'strip-exif', 'svg-to-png',
  ],
  extract: [
    'text', 'emails', 'urls', 'phones', 'tables', 'images', 'headings', 'keywords',
    'dates', 'currency',
  ],
  security: [
    'protect-pdf', 'unlock-pdf', 'redact-pii', 'remove-watermark', 'sanitize-pdf',
    'hash', 'sanitize-html', 'sanitize-csv',
  ],
  organize: [
    'bundle-pdf', 'zip', 'unzip', 'batch-rename', 'split-chunks', 'interleave-pdf',
    'manifest', 'dedupe-pdf-pages',
  ],
  compare: [
    'text-diff', 'docx-diff', 'pdf-diff', 'excel-diff', 'json-diff',
  ],
  generate: [
    'invoice', 'receipt', 'resume', 'certificate', 'nda', 'meeting-notes',
    'cover-letter', 'label-pdf',
  ],
  ocr: [
    'image-to-text', 'pdf-to-text', 'receipt-parse', 'business-card', 'image-to-docx',
  ],
  metadata: [
    'inspect', 'edit-pdf', 'strip-pdf', 'inspect-image', 'batch-export',
  ],
  ai: [
    'summarize', 'action-items', 'rewrite', 'insights', 'qa', 'outline',
    'email-draft', 'flashcards', 'glossary', 'readability',
  ],
};

export function hasToolHandler(tool) {
  if (!tool || !tool.engine || !tool.operation) return false;
  const ops = SUPPORTED_OPERATIONS[String(tool.engine).toLowerCase()];
  return Array.isArray(ops) && ops.includes(String(tool.operation).toLowerCase());
}

/**
 * Execute any tool from TOOLS_REGISTRY in the browser.
 *
 * @param {object} tool - Tool descriptor with `{ engine, operation, ... }`
 * @param {object} payload - `{ files, text, formData, options, onProgress }`
 * @returns {Promise<{
 *   kind: 'file' | 'files' | 'text' | 'json' | 'report' | 'diff',
 *   files?: Array<{ name: string, blob: Blob, mimeType: string, size: number }>,
 *   text?: string,
 *   html?: string,
 *   json?: any,
 *   diff?: Array<{ type: 'equal'|'add'|'remove', value: string }>,
 *   summary?: string,
 *   stats?: Record<string, string|number>,
 *   warnings?: string[]
 * }>}
 */
export async function runTool(tool, payload = {}) {
  if (!tool || !tool.engine || !tool.operation) {
    throw new Error('Invalid tool descriptor: missing engine or operation.');
  }

  const engine = String(tool.engine).toLowerCase();
  const operation = String(tool.operation).toLowerCase();
  const ctx = {
    files: Array.isArray(payload.files) ? payload.files : [],
    text: payload.text ?? '',
    formData: payload.formData || {},
    options: payload.options || {},
    onProgress: payload.onProgress,
  };

  switch (engine) {
    case 'pdf': {
      const { runPdfEngine } = await import('./pdfEngine.js');
      return await runPdfEngine(operation, ctx);
    }
    case 'docx': {
      const { runDocxEngine } = await import('./docxEngine.js');
      return await runDocxEngine(operation, ctx);
    }
    case 'excel': {
      const { runExcelEngine } = await import('./excelEngine.js');
      return await runExcelEngine(operation, ctx);
    }
    case 'pptx': {
      const { runPptxEngine } = await import('./pptxEngine.js');
      return await runPptxEngine(operation, ctx);
    }
    case 'text': {
      const { runTextEngine } = await import('./textImageEngine.js');
      return await runTextEngine(operation, ctx);
    }
    case 'image': {
      const { runImageEngine } = await import('./textImageEngine.js');
      return await runImageEngine(operation, ctx);
    }
    case 'extract': {
      const { runExtractEngine } = await import('./utilityEngine.js');
      return await runExtractEngine(operation, ctx);
    }
    case 'security': {
      const { runSecurityEngine } = await import('./utilityEngine.js');
      return await runSecurityEngine(operation, ctx);
    }
    case 'organize': {
      const { runOrganizeEngine } = await import('./utilityEngine.js');
      return await runOrganizeEngine(operation, ctx);
    }
    case 'compare': {
      const { runCompareEngine } = await import('./utilityEngine.js');
      return await runCompareEngine(operation, ctx);
    }
    case 'generate': {
      const { runGenerateEngine } = await import('./utilityEngine.js');
      return await runGenerateEngine(operation, ctx);
    }
    case 'metadata': {
      const { runMetadataEngine } = await import('./utilityEngine.js');
      return await runMetadataEngine(operation, ctx);
    }
    case 'ocr': {
      const { runOcrEngine } = await import('./ocrAiEngine.js');
      return await runOcrEngine(operation, ctx);
    }
    case 'ai': {
      const { runAiEngine } = await import('./ocrAiEngine.js');
      return await runAiEngine(operation, ctx);
    }
    default:
      throw new Error(`Unknown document tool engine: ${engine}`);
  }
}

export default runTool;
