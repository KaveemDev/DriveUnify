/**
 * Shared helpers for DriveUnify browser-side document processing engines.
 * Works in both browser (Vite) and Node.js (node:test) environments.
 */

export const MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppt: 'application/vnd.ms-powerpoint',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  rtf: 'application/rtf',
  epub: 'application/epub+zip',
  csv: 'text/csv;charset=utf-8',
  tsv: 'text/tab-separated-values;charset=utf-8',
  txt: 'text/plain;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  html: 'text/html;charset=utf-8',
  htm: 'text/html;charset=utf-8',
  xml: 'application/xml;charset=utf-8',
  json: 'application/json;charset=utf-8',
  yaml: 'application/x-yaml;charset=utf-8',
  yml: 'application/x-yaml;charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  zip: 'application/zip',
};

export function getExt(fileName = '') {
  const clean = String(fileName).split(/[\\/]/).pop() || '';
  const idx = clean.lastIndexOf('.');
  return idx > 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

export function getBaseName(fileName = 'document') {
  const clean = String(fileName).split(/[\\/]/).pop() || 'document';
  const idx = clean.lastIndexOf('.');
  return idx > 0 ? clean.slice(0, idx) : clean;
}

export function replaceExt(fileName = 'document', newExt = 'txt') {
  const ext = String(newExt).replace(/^\./, '').toLowerCase();
  return `${getBaseName(fileName)}.${ext}`;
}

export function getMimeForExt(ext = '') {
  return MIME_TYPES[String(ext).replace(/^\./, '').toLowerCase()] || 'application/octet-stream';
}

export function reportProgress(onProgress, percent, message = '') {
  if (typeof onProgress === 'function') {
    try {
      onProgress({ percent: Math.max(0, Math.min(100, Math.round(percent))), message });
    } catch {
      // Ignore UI callback errors
    }
  }
}

export async function readAsArrayBuffer(file) {
  if (!file) throw new Error('No input file provided.');
  if (file instanceof ArrayBuffer) return file;
  if (ArrayBuffer.isView(file)) {
    return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  }
  if (typeof file.arrayBuffer === 'function') {
    return await file.arrayBuffer();
  }
  if (file.blob && typeof file.blob.arrayBuffer === 'function') {
    return await file.blob.arrayBuffer();
  }
  throw new Error('Unsupported file input object.');
}

export async function readAsUint8Array(file) {
  const buf = await readAsArrayBuffer(file);
  return new Uint8Array(buf);
}

export async function readAsText(file) {
  if (!file) return '';
  if (typeof file === 'string') return file;
  if (typeof file.text === 'function') {
    return await file.text();
  }
  const bytes = await readAsUint8Array(file);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function makeFileOutput(name, data, mimeType) {
  const ext = getExt(name);
  const resolvedMime = mimeType || getMimeForExt(ext);
  let blob;
  if (data instanceof Blob) {
    blob = data.type ? data : new Blob([data], { type: resolvedMime });
  } else if (typeof data === 'string') {
    blob = new Blob([data], { type: resolvedMime });
  } else {
    blob = new Blob([data], { type: resolvedMime });
  }
  return {
    name,
    blob,
    mimeType: resolvedMime,
    size: blob.size,
  };
}

export function fileResult(fileOutput, extra = {}) {
  return {
    kind: 'file',
    files: [fileOutput],
    summary: extra.summary || `Generated ${fileOutput.name} (${formatBytes(fileOutput.size)}).`,
    stats: {
      File: fileOutput.name,
      Size: formatBytes(fileOutput.size),
      ...(extra.stats || {}),
    },
    ...(extra.text !== undefined ? { text: extra.text } : {}),
    ...(extra.html !== undefined ? { html: extra.html } : {}),
    ...(extra.json !== undefined ? { json: extra.json } : {}),
    ...(extra.warnings?.length ? { warnings: extra.warnings } : {}),
  };
}

export function filesResult(fileOutputs, extra = {}) {
  const totalBytes = fileOutputs.reduce((acc, f) => acc + (f.size || 0), 0);
  return {
    kind: fileOutputs.length === 1 ? 'file' : 'files',
    files: fileOutputs,
    summary:
      extra.summary ||
      `Generated ${fileOutputs.length} file${fileOutputs.length === 1 ? '' : 's'} (${formatBytes(totalBytes)} total).`,
    stats: {
      'Files Generated': fileOutputs.length,
      'Total Size': formatBytes(totalBytes),
      ...(extra.stats || {}),
    },
    ...(extra.text !== undefined ? { text: extra.text } : {}),
    ...(extra.warnings?.length ? { warnings: extra.warnings } : {}),
  };
}

export function formatBytes(bytes = 0) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function stripHtml(html = '') {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function htmlToMarkdown(html = '') {
  let md = String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n\n')
    .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n#### $1\n\n')
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, '| $1 ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return md;
}

export function markdownToHtml(md = '') {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inList = false;
  let inCode = false;
  let codeLines = [];

  const inlineFormat = (text) =>
    escapeHtml(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      const level = hMatch[1].length;
      out.push(`<h${level}>${inlineFormat(hMatch[2])}</h${level}>`);
      continue;
    }
    if (/^[-*+]\s+/.test(trimmed)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineFormat(trimmed.replace(/^[-*+]\s+/, ''))}</li>`);
      continue;
    }
    if (/^---+$/.test(trimmed)) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push('<hr />');
      continue;
    }
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
    out.push(`<p>${inlineFormat(trimmed)}</p>`);
  }
  if (inList) out.push('</ul>');
  if (inCode) out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  return out.join('\n');
}

export function wrapHtmlDocument(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title || 'Document')}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; max-width: 820px; margin: 40px auto; padding: 0 24px; color: #1f2937; }
    h1, h2, h3 { color: #111827; margin-top: 1.5em; }
    pre { background: #f3f4f6; padding: 12px 16px; border-radius: 6px; overflow-x: auto; }
    code { background: #f3f4f6; padding: 2px 5px; border-radius: 4px; font-size: 0.92em; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
    th { background: #f9fafb; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

/**
 * Sanitize text for pdf-lib standard fonts (WinAnsi encoding).
 */
export function sanitizeWinAnsi(text = '') {
  return String(text)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x0A\x20-\x7E\xA1-\xFF]/g, '?');
}

/**
 * Create a clean multi-page PDF Uint8Array from plain text using pdf-lib.
 */
export async function createPdfFromText(text, { title = '', fontSize = 11, margin = 50, pageWidth = 595.28, pageHeight = 841.89 } = {}) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  if (title) pdfDoc.setTitle(sanitizeWinAnsi(title));
  pdfDoc.setProducer('DriveUnify Document Tools');
  pdfDoc.setCreator('DriveUnify');

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const usableWidth = pageWidth - margin * 2;
  const lineHeight = fontSize * 1.45;
  const safeText = sanitizeWinAnsi(text || '(Empty document)');
  const rawParagraphs = safeText.split('\n');

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  if (title) {
    page.drawText(sanitizeWinAnsi(title), {
      x: margin,
      y: y - 16,
      size: 16,
      font: boldFont,
      color: rgb(0.08, 0.12, 0.2),
    });
    y -= 32;
  }

  const wrapLine = (line, activeFont, size) => {
    if (!line) return [''];
    const words = line.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (activeFont.widthOfTextAtSize(candidate, size) <= usableWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Break overly long words
        let rest = word;
        while (activeFont.widthOfTextAtSize(rest, size) > usableWidth && rest.length > 1) {
          let cut = Math.max(1, Math.floor((rest.length * usableWidth) / activeFont.widthOfTextAtSize(rest, size)) - 1);
          lines.push(rest.slice(0, cut));
          rest = rest.slice(cut);
        }
        current = rest;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  for (const para of rawParagraphs) {
    const isHeading = /^#{1,3}\s+/.test(para);
    const cleanPara = isHeading ? para.replace(/^#{1,3}\s+/, '') : para;
    const activeFont = isHeading ? boldFont : font;
    const activeSize = isHeading ? fontSize + 2 : fontSize;
    const wrapped = wrapLine(cleanPara, activeFont, activeSize);

    for (const line of wrapped) {
      if (y - lineHeight < margin) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      if (line) {
        page.drawText(line, {
          x: margin,
          y: y - activeSize,
          size: activeSize,
          font: activeFont,
          color: rgb(0.12, 0.14, 0.18),
        });
      }
      y -= lineHeight;
    }
  }

  return await pdfDoc.save();
}

/**
 * Create a real DOCX Uint8Array from plain text or structured paragraphs using `docx`.
 */
export async function createDocxFromText(text, { title = '', subtitle = '' } = {}) {
  const docxLib = await import('docx');
  const { Document, Packer, Paragraph, HeadingLevel, TextRun } = docxLib;

  const children = [];
  if (title) {
    children.push(
      new Paragraph({
        text: String(title),
        heading: HeadingLevel.HEADING_1,
      })
    );
  }
  if (subtitle) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: String(subtitle), italics: true, color: '666666' })],
      })
    );
  }

  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    if (/^###\s+/.test(line)) {
      children.push(new Paragraph({ text: line.replace(/^###\s+/, ''), heading: HeadingLevel.HEADING_3 }));
    } else if (/^##\s+/.test(line)) {
      children.push(new Paragraph({ text: line.replace(/^##\s+/, ''), heading: HeadingLevel.HEADING_2 }));
    } else if (/^#\s+/.test(line)) {
      children.push(new Paragraph({ text: line.replace(/^#\s+/, ''), heading: HeadingLevel.HEADING_1 }));
    } else {
      children.push(new Paragraph({ children: [new TextRun(line)] }));
    }
  }

  const doc = new Document({
    creator: 'DriveUnify Document Tools',
    title: title || 'Document',
    sections: [{ properties: {}, children }],
  });

  if (typeof Packer.toBlob === 'function') {
    const blob = await Packer.toBlob(doc);
    return new Uint8Array(await blob.arrayBuffer());
  }
  if (typeof Packer.toBuffer === 'function') {
    const buf = await Packer.toBuffer(doc);
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const b64 = await Packer.toBase64String(doc);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Parse page range strings like "1-3, 5, 7-9" into 0-based page indices.
 */
export function parsePageRanges(rangeStr, totalPages) {
  if (!rangeStr || !String(rangeStr).trim()) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const indices = [];
  const seen = new Set();
  const parts = String(rangeStr).split(/[,\s]+/).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, parseInt(startStr, 10) || 1);
      const end = Math.min(totalPages, parseInt(endStr, 10) || totalPages);
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (p >= 1 && p <= totalPages && !seen.has(p - 1)) {
          seen.add(p - 1);
          indices.push(p - 1);
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= totalPages && !seen.has(p - 1)) {
        seen.add(p - 1);
        indices.push(p - 1);
      }
    }
  }
  return indices;
}

/**
 * Line-by-line diff returning Array<{ type: 'equal'|'add'|'remove', value: string }>.
 */
export function computeLineDiff(textA = '', textB = '') {
  const a = String(textA).replace(/\r\n/g, '\n').split('\n');
  const b = String(textB).replace(/\r\n/g, '\n').split('\n');

  // Guard against huge O(n*m) matrices by falling back to chunked comparison
  if (a.length * b.length > 250000) {
    const out = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        out.push({ type: 'equal', value: a[i] ?? '' });
      } else {
        if (i < a.length) out.push({ type: 'remove', value: a[i] });
        if (i < b.length) out.push({ type: 'add', value: b[i] });
      }
    }
    return out;
  }

  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const result = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'equal', value: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'remove', value: a[i] });
      i++;
    } else {
      result.push({ type: 'add', value: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'remove', value: a[i++] });
  }
  while (j < n) {
    result.push({ type: 'add', value: b[j++] });
  }
  return result;
}

/**
 * Simple text statistics calculator.
 */
export function computeTextStats(text = '') {
  const str = String(text || '');
  const trimmed = str.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0) : [];
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0) : [];
  const lines = str ? str.split(/\r?\n/) : [];
  const chars = str.length;
  const charsNoSpaces = str.replace(/\s/g, '').length;
  const readingMinutes = Math.max(1, Math.ceil(words.length / 200));
  const estPages = Math.max(1, Math.ceil(words.length / 300));

  return {
    words: words.length,
    characters: chars,
    charactersNoSpaces: charsNoSpaces,
    sentences: sentences.length,
    paragraphs: paragraphs.length,
    lines: lines.length,
    readingTimeMinutes: readingMinutes,
    estimatedPages: estPages,
  };
}

/**
 * Compute SHA-256 hex digest using Web Crypto API (works in browser and Node 20+).
 */
export async function sha256Hex(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(await readAsArrayBuffer(data));
  const cryptoObj = globalThis.crypto?.subtle;
  if (cryptoObj) {
    const hashBuffer = await cryptoObj.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback FNV-1a 64-bit style hex if subtle is unavailable
  let h1 = 0xdeadbeef ^ bytes.length;
  let h2 = 0x41c6ce57 ^ bytes.length;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 2654435761);
    h2 = Math.imul(h2 ^ bytes[i], 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/**
 * Package multiple { name, blob | Uint8Array | string } items into a ZIP file output.
 */
export async function bundleFilesToZip(zipName, entries) {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const usedNames = new Set();

  for (const entry of entries) {
    let name = entry.name || 'file';
    if (usedNames.has(name)) {
      const base = getBaseName(name);
      const ext = getExt(name);
      let idx = 2;
      while (usedNames.has(ext ? `${base}_${idx}.${ext}` : `${base}_${idx}`)) idx++;
      name = ext ? `${base}_${idx}.${ext}` : `${base}_${idx}`;
    }
    usedNames.add(name);
    const data = entry.blob ? await readAsUint8Array(entry.blob) : entry.data;
    zip.file(name, data);
  }

  const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return makeFileOutput(zipName.endsWith('.zip') ? zipName : `${zipName}.zip`, zipBytes, MIME_TYPES.zip);
}

/**
 * Extract plain text from any supported document (TXT, MD, HTML, JSON, CSV, XML, PDF, DOCX, XLSX, PPTX, RTF, ODT, EPUB).
 */
export async function extractTextFromAnyFile(file) {
  if (!file) return '';
  const ext = getExt(file.name || '');

  if (['txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'xml', 'yaml', 'yml', 'log', 'js', 'ts', 'css', 'svg'].includes(ext)) {
    return await readAsText(file);
  }
  if (ext === 'html' || ext === 'htm') {
    return stripHtml(await readAsText(file));
  }
  if (ext === 'rtf') {
    return rtfToPlainText(await readAsText(file));
  }
  if (ext === 'docx') {
    const mammoth = await import('mammoth');
    const mod = mammoth.default || mammoth;
    const arrayBuffer = await readAsArrayBuffer(file);
    try {
      const res = await mod.extractRawText({ arrayBuffer });
      if (res?.value) return res.value;
    } catch {
      // Fallback to JSZip XML extraction
    }
    return await extractOoxmlXmlText(arrayBuffer, /^word\/document\.xml$/i);
  }
  if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
    const XLSX = await import('xlsx');
    const buf = await readAsArrayBuffer(file);
    const wb = XLSX.read(buf, { type: 'array' });
    return wb.SheetNames.map((name) => `=== ${name} ===\n${XLSX.utils.sheet_to_csv(wb.Sheets[name])}`).join('\n\n');
  }
  if (ext === 'pptx') {
    const buf = await readAsArrayBuffer(file);
    return await extractOoxmlXmlText(buf, /^ppt\/slides\/slide\d+\.xml$/i);
  }
  if (ext === 'odt') {
    const buf = await readAsArrayBuffer(file);
    return await extractOoxmlXmlText(buf, /^content\.xml$/i);
  }
  if (ext === 'epub') {
    const buf = await readAsArrayBuffer(file);
    return await extractOoxmlXmlText(buf, /\.(xhtml|html|htm)$/i);
  }
  if (ext === 'pdf') {
    return await extractPdfTextQuick(file);
  }
  // Best-effort UTF-8 decode
  return await readAsText(file);
}

export function rtfToPlainText(rtf = '') {
  return String(rtf)
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\tab/g, '\t')
    .replace(/\\'[0-9a-fA-F]{2}/g, (m) => String.fromCharCode(parseInt(m.slice(2), 16)))
    .replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode(Number(n) < 0 ? Number(n) + 65536 : Number(n)))
    .replace(/\{\\\*?[^{}]*\}/g, '')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function plainTextToRtf(text = '') {
  const escaped = String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r\n/g, '\n')
    .replace(/\n/g, '\\par\n');
  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Helvetica;}}\\f0\\fs22 ${escaped}}`;
}

export async function extractOoxmlXmlText(arrayBuffer, pathRegex) {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(arrayBuffer);
  const matching = Object.keys(zip.files)
    .filter((k) => pathRegex.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const parts = [];
  for (const name of matching) {
    const xml = await zip.files[name].async('string');
    const text = xml
      .replace(/<\/(w:p|a:p|text:p|p|div|h[1-6]|li|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n/g, '\n')
      .trim();
    if (text) parts.push(text);
  }
  return parts.join('\n\n');
}

export async function extractPdfTextQuick(file) {
  const bytes = await readAsUint8Array(file);
  try {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => import('pdfjs-dist'));
    if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    }
    const loadingTask = pdfjsLib.getDocument({ data: bytes, useWorkerFetch: false, isEvalSupported: false, disableFontFace: true });
    const pdf = await loadingTask.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map((it) => it.str || '').join(' ').replace(/\s+/g, ' ').trim();
      pages.push(pageText);
    }
    return pages.join('\n\n');
  } catch {
    // Fallback: pull readable ASCII strings from PDF content
    const raw = new TextDecoder('latin1').decode(bytes);
    const matches = [...raw.matchAll(/\(([^()]{2,200})\)/g)].map((m) => m[1]);
    return matches.join(' ').replace(/\s+/g, ' ').trim();
  }
}
