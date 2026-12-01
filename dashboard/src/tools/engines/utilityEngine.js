import {
  MIME_TYPES,
  bundleFilesToZip,
  computeLineDiff,
  createDocxFromText,
  createPdfFromText,
  extractTextFromAnyFile,
  fileResult,
  filesResult,
  formatBytes,
  getBaseName,
  getExt,
  getMimeForExt,
  makeFileOutput,
  readAsArrayBuffer,
  readAsText,
  readAsUint8Array,
  reportProgress,
  sha256Hex,
} from './shared.js';

/**
 * Utility engines:
 * - extract (10 ops): text, emails, urls, phones, tables, images, headings, keywords, dates, currency
 * - security (8 ops): protect-pdf, unlock-pdf, redact-pii, remove-watermark, sanitize-pdf, hash, sanitize-html, sanitize-csv
 * - organize (8 ops): bundle-pdf, zip, unzip, batch-rename, split-chunks, interleave-pdf, manifest, dedupe-pdf-pages
 * - compare (5 ops): text-diff, docx-diff, pdf-diff, excel-diff, json-diff
 * - generate (8 ops): invoice, receipt, resume, certificate, nda, meeting-notes, cover-letter, label-pdf
 * - metadata (5 ops): inspect, edit-pdf, strip-pdf, inspect-image, batch-export
 */

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'were', 'been', 'will', 'your', 'about',
  'into', 'more', 'other', 'their', 'there', 'which', 'would', 'could', 'should', 'these', 'those', 'also',
  'some', 'such', 'than', 'then', 'them', 'they', 'what', 'when', 'where', 'while', 'over', 'under', 'only',
]);

async function getSourceText(files, text) {
  if (text && String(text).trim()) return String(text);
  if (files[0]) return await extractTextFromAnyFile(files[0]);
  return '';
}

export async function runExtractEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  reportProgress(onProgress, 15, 'Extracting content...');

  if (op === 'images') {
    const file = files[0];
    if (!file) throw new Error('Upload a PDF, DOCX, or PPTX file to extract images.');
    const ext = getExt(file.name);
    if (ext === 'docx') {
      const { runDocxEngine } = await import('./docxEngine.js');
      return await runDocxEngine('extract-images', { files, options, onProgress });
    }
    if (ext === 'pptx') {
      const { runPptxEngine } = await import('./pptxEngine.js');
      return await runPptxEngine('extract-images', { files, options, onProgress });
    }
    const { runPdfEngine } = await import('./pdfEngine.js');
    return await runPdfEngine('extract-images', { files, options, onProgress });
  }

  if (op === 'tables') {
    const file = files[0];
    if (!file) throw new Error('Upload a PDF or DOCX file to extract tables.');
    const ext = getExt(file.name);
    if (ext === 'docx') {
      const { runDocxEngine } = await import('./docxEngine.js');
      return await runDocxEngine('extract-tables', { files, options, onProgress });
    }
    const { runPdfEngine } = await import('./pdfEngine.js');
    return await runPdfEngine('extract-tables', { files, options, onProgress });
  }

  const content = await getSourceText(files, text);
  if (!content) throw new Error('Upload a document or paste text to extract from.');

  switch (op) {
    case 'text': {
      const outName = files[0] ? `${getBaseName(files[0].name)}_extracted.txt` : 'extracted.txt';
      reportProgress(onProgress, 100, 'Text extracted.');
      return fileResult(makeFileOutput(outName, content, MIME_TYPES.txt), {
        text: content,
        summary: `Extracted ${content.length} characters of text.`,
      });
    }

    case 'emails': {
      const matches = [...new Set(content.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [])];
      reportProgress(onProgress, 100, 'Extracted emails.');
      return {
        kind: 'json',
        json: { count: matches.length, emails: matches },
        text: matches.join('\n'),
        summary: `Found ${matches.length} unique email address(es).`,
        stats: { Emails: matches.length },
      };
    }

    case 'urls': {
      const matches = [...new Set(content.match(/https?:\/\/[^\s<>")'\]]+/gi) || [])];
      reportProgress(onProgress, 100, 'Extracted URLs.');
      return {
        kind: 'json',
        json: { count: matches.length, urls: matches },
        text: matches.join('\n'),
        summary: `Found ${matches.length} unique URL(s).`,
        stats: { URLs: matches.length },
      };
    }

    case 'phones': {
      const matches = [
        ...new Set(
          (content.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g) || []).filter(
            (p) => p.replace(/\D/g, '').length >= 7
          )
        ),
      ];
      reportProgress(onProgress, 100, 'Extracted phone numbers.');
      return {
        kind: 'json',
        json: { count: matches.length, phones: matches },
        text: matches.join('\n'),
        summary: `Found ${matches.length} phone number(s).`,
        stats: { 'Phone Numbers': matches.length },
      };
    }

    case 'headings': {
      const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const headings = lines.filter(
        (l) => /^#{1,6}\s+/.test(l) || (l.length >= 4 && l.length <= 90 && /^[A-Z0-9][A-Za-z0-9\s:&,\-()]+$/.test(l) && !/[.!?]$/.test(l))
      );
      reportProgress(onProgress, 100, 'Extracted headings.');
      return {
        kind: 'text',
        text: headings.join('\n'),
        json: { count: headings.length, headings },
        summary: `Identified ${headings.length} heading(s).`,
        stats: { Headings: headings.length },
      };
    }

    case 'keywords': {
      const topN = Math.max(5, Math.min(100, parseInt(options.limit || '25', 10) || 25));
      const freq = new Map();
      const words = content.toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) || [];
      for (const w of words) {
        if (STOP_WORDS.has(w)) continue;
        freq.set(w, (freq.get(w) || 0) + 1);
      }
      const ranked = [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, topN)
        .map(([keyword, count]) => ({ keyword, count }));
      reportProgress(onProgress, 100, 'Extracted keywords.');
      return {
        kind: 'json',
        json: { count: ranked.length, keywords: ranked },
        text: ranked.map((k) => `${k.keyword} (${k.count})`).join('\n'),
        summary: `Extracted top ${ranked.length} keywords.`,
        stats: { 'Top Keywords': ranked.length },
      };
    }

    case 'dates': {
      const re =
        /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/gi;
      const matches = [...new Set(content.match(re) || [])];
      reportProgress(onProgress, 100, 'Extracted dates.');
      return {
        kind: 'json',
        json: { count: matches.length, dates: matches },
        text: matches.join('\n'),
        summary: `Found ${matches.length} date reference(s).`,
        stats: { Dates: matches.length },
      };
    }

    case 'currency': {
      const re = /(?:[$€£¥₹]\s?\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:USD|EUR|GBP|INR|CAD|AUD)\b)/gi;
      const matches = [...new Set(content.match(re) || [])];
      reportProgress(onProgress, 100, 'Extracted monetary amounts.');
      return {
        kind: 'json',
        json: { count: matches.length, amounts: matches },
        text: matches.join('\n'),
        summary: `Found ${matches.length} monetary amount(s).`,
        stats: { Amounts: matches.length },
      };
    }

    default:
      throw new Error(`Unsupported extract operation: ${operation}`);
  }
}

export async function runSecurityEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  reportProgress(onProgress, 15, 'Running security tool...');

  switch (op) {
    case 'protect-pdf': {
      const { runPdfEngine } = await import('./pdfEngine.js');
      return await runPdfEngine('protect', { files, options, onProgress });
    }

    case 'unlock-pdf': {
      const { runPdfEngine } = await import('./pdfEngine.js');
      return await runPdfEngine('unlock', { files, options, onProgress });
    }

    case 'remove-watermark': {
      const { runPdfEngine } = await import('./pdfEngine.js');
      return await runPdfEngine('remove-watermark', { files, options, onProgress });
    }

    case 'redact-pii': {
      const content = await getSourceText(files, text);
      if (!content) throw new Error('Upload a document or paste text to redact PII.');
      const findings = [];
      let redacted = content;
      const rules = [
        { type: 'SSN', re: /\b\d{3}-\d{2}-\d{4}\b/g, mask: '[REDACTED-SSN]' },
        { type: 'Email', re: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g, mask: '[REDACTED-EMAIL]' },
        { type: 'Credit Card', re: /\b(?:\d[ -]*?){13,16}\b/g, mask: '[REDACTED-CARD]' },
        { type: 'Phone', re: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}/g, mask: '[REDACTED-PHONE]' },
        { type: 'API Key / Secret', re: /\b(?:sk-[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z\-_]{35}|ghp_[a-zA-Z0-9]{36})\b/g, mask: '[REDACTED-SECRET]' },
      ];
      for (const rule of rules) {
        const hits = redacted.match(rule.re) || [];
        if (hits.length) {
          findings.push({ type: rule.type, count: hits.length });
          redacted = redacted.replace(rule.re, rule.mask);
        }
      }
      const total = findings.reduce((a, f) => a + f.count, 0);
      const outName = files[0] ? `${getBaseName(files[0].name)}_redacted.txt` : 'redacted.txt';
      reportProgress(onProgress, 100, 'PII redaction complete.');
      return fileResult(makeFileOutput(outName, redacted, MIME_TYPES.txt), {
        text: redacted,
        json: { totalRedacted: total, findings },
        summary: `Redacted ${total} sensitive PII/secret match(es).`,
        stats: { 'Total Redacted': total, Categories: findings.length },
      });
    }

    case 'sanitize-pdf': {
      const file = files[0];
      if (!file) throw new Error('Upload a PDF file to sanitize.');
      const { PDFDocument } = await import('pdf-lib');
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const clean = await PDFDocument.create();
      const copied = await clean.copyPages(src, src.getPageIndices());
      copied.forEach((p) => clean.addPage(p));
      clean.setTitle('');
      clean.setAuthor('');
      clean.setSubject('');
      clean.setKeywords([]);
      clean.setCreator('');
      clean.setProducer('');
      const outBytes = await clean.save({ useObjectStreams: true });
      reportProgress(onProgress, 100, 'Sanitized PDF.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_sanitized.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Rebuilt clean PDF (${copied.length} pages) with stripped document metadata.`,
        stats: { Pages: copied.length },
      });
    }

    case 'hash': {
      if (!files.length && !text) throw new Error('Upload one or more files or enter text to hash.');
      const results = [];
      if (files.length) {
        for (const f of files) {
          const digest = await sha256Hex(f);
          results.push({ name: f.name, size: formatBytes(f.size || 0), sha256: digest });
        }
      } else {
        const digest = await sha256Hex(new TextEncoder().encode(text));
        results.push({ name: 'text-input', size: formatBytes(text.length), sha256: digest });
      }
      reportProgress(onProgress, 100, 'Computed SHA-256 hashes.');
      return {
        kind: 'json',
        json: { algorithm: 'SHA-256', files: results },
        text: results.map((r) => `${r.sha256}  ${r.name}`).join('\n'),
        summary: `Computed SHA-256 checksum for ${results.length} item(s).`,
        stats: { Items: results.length, Algorithm: 'SHA-256' },
      };
    }

    case 'sanitize-html': {
      const input = await getSourceText(files, text);
      if (!input) throw new Error('Provide HTML text or upload an HTML file.');
      const cleaned = input
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
        .replace(/<(object|embed)[\s\S]*?<\/\1>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/javascript:/gi, '');
      const outName = files[0] ? `${getBaseName(files[0].name)}_safe.html` : 'sanitized.html';
      reportProgress(onProgress, 100, 'Sanitized HTML.');
      return fileResult(makeFileOutput(outName, cleaned, MIME_TYPES.html), {
        html: cleaned,
        text: cleaned,
        summary: `Removed script tags, iframes, and inline event handlers.`,
      });
    }

    case 'sanitize-csv': {
      const input = await getSourceText(files, text);
      if (!input) throw new Error('Provide CSV text or upload a CSV file.');
      let neutralized = 0;
      const safe = input
        .split(/\r?\n/)
        .map((line) =>
          line
            .split(',')
            .map((cell) => {
              const trimmed = cell.replace(/^"/, '');
              if (/^[=+\-@\t\r]/.test(trimmed)) {
                neutralized++;
                return cell.startsWith('"') ? `"'${cell.slice(1)}` : `'${cell}`;
              }
              return cell;
            })
            .join(',')
        )
        .join('\n');
      const outName = files[0] ? `${getBaseName(files[0].name)}_safe.csv` : 'sanitized.csv';
      reportProgress(onProgress, 100, 'Sanitized CSV.');
      return fileResult(makeFileOutput(outName, safe, MIME_TYPES.csv), {
        text: safe,
        summary: `Neutralized ${neutralized} potential CSV formula-injection cell(s).`,
        stats: { 'Cells Neutralized': neutralized },
      });
    }

    default:
      throw new Error(`Unsupported security operation: ${operation}`);
  }
}

export async function runOrganizeEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  reportProgress(onProgress, 15, 'Organizing files...');

  switch (op) {
    case 'bundle-pdf': {
      if (!files.length) throw new Error('Upload one or more files to bundle into a PDF.');
      const { PDFDocument } = await import('pdf-lib');
      const out = await PDFDocument.create();
      for (const f of files) {
        const ext = getExt(f.name);
        if (ext === 'pdf') {
          const src = await PDFDocument.load(await readAsUint8Array(f), { ignoreEncryption: true });
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        } else if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
          const bytes = await readAsUint8Array(f);
          const emb = ext === 'png' ? await out.embedPng(bytes) : await out.embedJpg(bytes);
          const p = out.addPage([emb.width + 40, emb.height + 40]);
          p.drawImage(emb, { x: 20, y: 20, width: emb.width, height: emb.height });
        } else {
          const txt = await extractTextFromAnyFile(f);
          const tmpPdf = await PDFDocument.load(await createPdfFromText(txt, { title: f.name }));
          const copied = await out.copyPages(tmpPdf, tmpPdf.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        }
      }
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Bundled into PDF.');
      return fileResult(makeFileOutput(options.outputName || 'bundle.pdf', outBytes, MIME_TYPES.pdf), {
        summary: `Bundled ${files.length} file(s) into a ${out.getPageCount()}-page PDF.`,
        stats: { 'Input Files': files.length, 'Total Pages': out.getPageCount() },
      });
    }

    case 'zip': {
      if (!files.length) throw new Error('Upload files to archive into a ZIP.');
      const entries = await Promise.all(
        files.map(async (f) => ({ name: f.name, data: await readAsUint8Array(f) }))
      );
      const outFile = await bundleFilesToZip(options.archiveName || 'archive.zip', entries);
      reportProgress(onProgress, 100, 'Created ZIP archive.');
      return fileResult(outFile, {
        summary: `Archived ${files.length} file(s) into ${outFile.name} (${formatBytes(outFile.size)}).`,
        stats: { Files: files.length },
      });
    }

    case 'unzip': {
      const file = files[0];
      if (!file) throw new Error('Upload a ZIP file to extract.');
      const JSZip = (await import('jszip')).default;
      const zip = await JSZip.loadAsync(await readAsArrayBuffer(file));
      const outputs = [];
      for (const [path, entry] of Object.entries(zip.files)) {
        if (entry.dir || path.startsWith('__MACOSX/')) continue;
        const data = await entry.async('uint8array');
        const name = path.split('/').pop();
        outputs.push(makeFileOutput(name, data, getMimeForExt(getExt(name))));
      }
      reportProgress(onProgress, 100, 'Extracted ZIP.');
      return filesResult(outputs, {
        summary: `Extracted ${outputs.length} file(s) from ${file.name}.`,
        stats: { Extracted: outputs.length },
      });
    }

    case 'batch-rename': {
      if (!files.length) throw new Error('Upload files to batch rename.');
      const prefix = String(options.prefix || '');
      const suffix = String(options.suffix || '');
      const findStr = String(options.find || '');
      const replaceStr = String(options.replace || '');
      const addIndex = options.numbered !== false;

      const renamedEntries = [];
      const mapping = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        let base = getBaseName(f.name);
        const ext = getExt(f.name);
        if (findStr) base = base.split(findStr).join(replaceStr);
        const num = addIndex ? `_${String(i + 1).padStart(2, '0')}` : '';
        const newName = `${prefix}${base}${suffix}${num}${ext ? `.${ext}` : ''}`;
        mapping.push({ original: f.name, renamed: newName });
        renamedEntries.push({ name: newName, data: await readAsUint8Array(f) });
      }
      const zipOut = await bundleFilesToZip('renamed_files.zip', renamedEntries);
      reportProgress(onProgress, 100, 'Renamed files.');
      return fileResult(zipOut, {
        json: { count: mapping.length, files: mapping },
        summary: `Renamed ${mapping.length} file(s) and packaged them into ${zipOut.name}.`,
        stats: { 'Files Renamed': mapping.length },
      });
    }

    case 'split-chunks': {
      const content = await getSourceText(files, text);
      if (!content) throw new Error('Upload a text file or enter text to split.');
      const lines = content.split(/\r?\n/);
      const chunkSize = Math.max(1, parseInt(options.linesPerChunk || '100', 10) || 100);
      const base = files[0] ? getBaseName(files[0].name) : 'chunk';
      const outputs = [];
      for (let i = 0; i < lines.length; i += chunkSize) {
        const part = lines.slice(i, i + chunkSize).join('\n');
        outputs.push(makeFileOutput(`${base}_part_${outputs.length + 1}.txt`, part, MIME_TYPES.txt));
      }
      reportProgress(onProgress, 100, 'Split into chunks.');
      return filesResult(outputs, {
        summary: `Split ${lines.length} line(s) into ${outputs.length} chunk(s) of up to ${chunkSize} lines.`,
        stats: { Chunks: outputs.length, Lines: lines.length },
      });
    }

    case 'interleave-pdf': {
      if (files.length < 2) throw new Error('Upload 2 PDF files (odd pages and even pages) to interleave.');
      const { PDFDocument } = await import('pdf-lib');
      const [docA, docB] = await Promise.all([
        PDFDocument.load(await readAsUint8Array(files[0]), { ignoreEncryption: true }),
        PDFDocument.load(await readAsUint8Array(files[1]), { ignoreEncryption: true }),
      ]);
      const out = await PDFDocument.create();
      const maxPages = Math.max(docA.getPageCount(), docB.getPageCount());
      const reverseB = options.reverseSecond === true;
      for (let i = 0; i < maxPages; i++) {
        if (i < docA.getPageCount()) {
          const [p] = await out.copyPages(docA, [i]);
          out.addPage(p);
        }
        const bIdx = reverseB ? docB.getPageCount() - 1 - i : i;
        if (bIdx >= 0 && bIdx < docB.getPageCount()) {
          const [p] = await out.copyPages(docB, [bIdx]);
          out.addPage(p);
        }
      }
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Interleaved PDFs.');
      return fileResult(makeFileOutput(`${getBaseName(files[0].name)}_interleaved.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Interleaved ${docA.getPageCount()} + ${docB.getPageCount()} pages into ${out.getPageCount()} pages.`,
        stats: { 'Total Pages': out.getPageCount() },
      });
    }

    case 'manifest': {
      if (!files.length) throw new Error('Upload files to generate a manifest.');
      const rows = [];
      for (const f of files) {
        const bytes = await readAsUint8Array(f);
        const hash = await sha256Hex(bytes);
        rows.push({
          name: f.name,
          extension: getExt(f.name),
          sizeBytes: bytes.length,
          sizeFormatted: formatBytes(bytes.length),
          mimeType: f.type || getMimeForExt(getExt(f.name)),
          sha256: hash,
        });
      }
      const manifest = { generatedAt: new Date().toISOString(), fileCount: rows.length, files: rows };
      const outFile = makeFileOutput('manifest.json', JSON.stringify(manifest, null, 2), MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Generated manifest.');
      return fileResult(outFile, {
        json: manifest,
        summary: `Generated SHA-256 manifest for ${rows.length} file(s).`,
        stats: { Files: rows.length },
      });
    }

    case 'dedupe-pdf-pages': {
      const file = files[0];
      if (!file) throw new Error('Upload a PDF file to deduplicate pages.');
      const { PDFDocument } = await import('pdf-lib');
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = src.getPageCount();
      // Extract page text via pdfEngine helper / quick check
      const { runPdfEngine } = await import('./pdfEngine.js');
      const jsonRes = await runPdfEngine('to-json', { files: [file] });
      const seen = new Set();
      const keep = [];
      for (const p of jsonRes.json.pages) {
        const sig = p.text.replace(/\s+/g, ' ').trim().toLowerCase() || `__empty_${p.pageNumber}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          keep.push(p.pageNumber - 1);
        }
      }
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, keep.length ? keep : [0]);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      const removed = total - copied.length;
      reportProgress(onProgress, 100, 'Deduplicated PDF pages.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_deduped.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Removed ${removed} duplicate page(s); kept ${copied.length} unique page(s).`,
        stats: { 'Original Pages': total, 'Duplicates Removed': removed, 'Remaining Pages': copied.length },
      });
    }

    default:
      throw new Error(`Unsupported organize operation: ${operation}`);
  }
}

export async function runCompareEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  reportProgress(onProgress, 15, 'Comparing documents...');

  let textA = '';
  let textB = '';
  let labelA = files[0]?.name || 'Document A';
  let labelB = files[1]?.name || 'Document B';

  if (op === 'text-diff' && files.length < 2) {
    textA = options.textA || text || '';
    textB = options.textB || '';
    if (!textA && !textB) throw new Error('Upload 2 files or provide Text A and Text B.');
  } else {
    if (files.length < 2) throw new Error('Please upload 2 files to compare.');
    if (op === 'json-diff') {
      const [rawA, rawB] = await Promise.all([readAsText(files[0]), readAsText(files[1])]);
      textA = JSON.stringify(JSON.parse(rawA), null, 2);
      textB = JSON.stringify(JSON.parse(rawB), null, 2);
    } else {
      [textA, textB] = await Promise.all([extractTextFromAnyFile(files[0]), extractTextFromAnyFile(files[1])]);
    }
  }

  const diff = computeLineDiff(textA, textB);
  const added = diff.filter((d) => d.type === 'add').length;
  const removed = diff.filter((d) => d.type === 'remove').length;
  const equal = diff.filter((d) => d.type === 'equal').length;
  reportProgress(onProgress, 100, 'Comparison complete.');

  return {
    kind: 'diff',
    diff,
    summary: `Compared ${labelA} vs ${labelB}: +${added} added, -${removed} removed, ${equal} unchanged lines.`,
    stats: {
      'Added Lines': added,
      'Removed Lines': removed,
      'Unchanged Lines': equal,
    },
  };
}

export async function runGenerateEngine(operation, { formData = {}, options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const data = { ...options, ...formData };
  const format = String(data.outputFormat || data.format || 'pdf').toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  reportProgress(onProgress, 20, 'Generating document...');

  let title = 'Document';
  let body = '';
  let fileBase = op;

  switch (op) {
    case 'invoice': {
      const invNo = data.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`;
      const from = data.from || data.company || 'Acme Studio LLC';
      const to = data.to || data.client || 'Client Name';
      const items = data.items || 'Consulting Services - $1,500.00';
      const total = data.total || data.amount || '$1,500.00';
      const dueDate = data.dueDate || today;
      title = `INVOICE ${invNo}`;
      fileBase = `invoice_${invNo}`;
      body = [
        `Invoice Number: ${invNo}`,
        `Issue Date: ${today}`,
        `Due Date: ${dueDate}`,
        '',
        `From: ${from}`,
        `Bill To: ${to}`,
        '',
        '## Line Items',
        items,
        '',
        `## Total Due: ${total}`,
        '',
        data.notes || 'Thank you for your business. Please remit payment by the due date.',
      ].join('\n');
      break;
    }

    case 'receipt': {
      const recNo = data.receiptNumber || `RCP-${Date.now().toString().slice(-6)}`;
      title = `PAYMENT RECEIPT ${recNo}`;
      fileBase = `receipt_${recNo}`;
      body = [
        `Receipt Number: ${recNo}`,
        `Date: ${today}`,
        `Received From: ${data.payer || data.client || 'Customer'}`,
        `Merchant: ${data.merchant || data.company || 'DriveUnify Merchant'}`,
        `Payment Method: ${data.paymentMethod || 'Card'}`,
        '',
        '## Description',
        data.description || 'Product / Service Payment',
        '',
        `## Amount Paid: ${data.amount || '$100.00'}`,
      ].join('\n');
      break;
    }

    case 'resume': {
      const name = data.fullName || data.name || 'Alex Morgan';
      title = name;
      fileBase = `${name.replace(/\s+/g, '_')}_resume`;
      body = [
        `${data.role || 'Senior Software Engineer'} | ${data.email || 'alex@example.com'} | ${data.phone || '(555) 123-4567'} | ${data.location || 'San Francisco, CA'}`,
        '',
        '## Professional Summary',
        data.summary || 'Results-driven engineer with experience building scalable web applications and cloud platforms.',
        '',
        '## Experience',
        data.experience || 'Senior Engineer — Tech Corp (2022–Present)\n- Led architecture and delivery of core platform features.\n- Improved reliability and reduced latency by 35%.',
        '',
        '## Education',
        data.education || 'B.S. in Computer Science',
        '',
        '## Skills',
        data.skills || 'JavaScript, TypeScript, React, Node.js, Cloud Architecture',
      ].join('\n');
      break;
    }

    case 'certificate': {
      const recipient = data.recipient || data.name || 'Recipient Name';
      const course = data.course || data.achievement || 'Certificate of Completion';
      title = 'CERTIFICATE OF ACHIEVEMENT';
      fileBase = `certificate_${recipient.replace(/\s+/g, '_')}`;
      body = [
        'This certifies that',
        '',
        `# ${recipient}`,
        '',
        'has successfully completed',
        '',
        `## ${course}`,
        '',
        `Issued on ${data.date || today} by ${data.issuer || 'DriveUnify Academy'}.`,
      ].join('\n');
      break;
    }

    case 'nda': {
      const partyA = data.disclosingParty || data.partyA || 'Disclosing Party';
      const partyB = data.receivingParty || data.partyB || 'Receiving Party';
      const term = data.term || '2 years';
      title = 'NON-DISCLOSURE AGREEMENT (NDA)';
      fileBase = 'nda_agreement';
      body = [
        `Effective Date: ${data.date || today}`,
        '',
        `This Non-Disclosure Agreement ("Agreement") is entered into between ${partyA} ("Disclosing Party") and ${partyB} ("Receiving Party").`,
        '',
        '## 1. Confidential Information',
        'Confidential Information includes all non-public business, technical, financial, and product information disclosed by Disclosing Party.',
        '',
        '## 2. Obligations',
        'Receiving Party agrees to hold Confidential Information in strict confidence and use it solely for evaluating a potential business relationship.',
        '',
        `## 3. Term`,
        `The obligations under this Agreement shall remain in effect for ${term} from the Effective Date.`,
        '',
        '## Signatures',
        `${partyA}: ___________________________   Date: __________`,
        `${partyB}: ___________________________   Date: __________`,
      ].join('\n');
      break;
    }

    case 'meeting-notes': {
      const meetingTitle = data.title || 'Weekly Sync';
      title = `Meeting Notes: ${meetingTitle}`;
      fileBase = `meeting_notes_${today}`;
      body = [
        `Date: ${data.date || today}`,
        `Attendees: ${data.attendees || 'Team Members'}`,
        '',
        '## Agenda',
        data.agenda || '- Project status review\n- Key blockers\n- Next milestones',
        '',
        '## Discussion Notes',
        data.notes || 'Key decisions and updates recorded during the session.',
        '',
        '## Action Items',
        data.actionItems || '- [ ] Follow up on deliverables\n- [ ] Share updated timeline',
      ].join('\n');
      break;
    }

    case 'cover-letter': {
      const applicant = data.name || 'Alex Morgan';
      const company = data.company || 'Hiring Company';
      const role = data.role || 'Software Engineer';
      title = `Cover Letter — ${role}`;
      fileBase = `cover_letter_${company.replace(/\s+/g, '_')}`;
      body = [
        `${applicant}`,
        `${data.email || 'alex@example.com'}`,
        `${today}`,
        '',
        `Hiring Team, ${company}`,
        '',
        `Dear Hiring Manager,`,
        '',
        `I am writing to express my strong interest in the ${role} position at ${company}.`,
        '',
        data.body ||
          'With a proven track record of delivering high-impact projects and collaborating across teams, I am excited about the opportunity to contribute to your mission.',
        '',
        'Thank you for your time and consideration. I look forward to discussing how my experience aligns with your needs.',
        '',
        'Sincerely,',
        applicant,
      ].join('\n');
      break;
    }

    case 'label-pdf': {
      const sender = data.from || 'Sender Name\n123 Main St\nCity, ST 10001';
      const recipient = data.to || 'Recipient Name\n456 Oak Ave\nCity, ST 90001';
      title = 'SHIPPING LABEL';
      fileBase = 'shipping_label';
      body = [
        '## FROM',
        sender,
        '',
        '----------------------------------------',
        '',
        '## SHIP TO',
        recipient,
        '',
        `Reference: ${data.reference || `PKG-${Date.now().toString().slice(-6)}`}`,
        `Date: ${today}`,
      ].join('\n');
      break;
    }

    default:
      throw new Error(`Unsupported generate operation: ${operation}`);
  }

  let outFile;
  if (format === 'docx') {
    const docxBytes = await createDocxFromText(body, { title });
    outFile = makeFileOutput(`${fileBase}.docx`, docxBytes, MIME_TYPES.docx);
  } else if (format === 'md' || format === 'markdown') {
    outFile = makeFileOutput(`${fileBase}.md`, `# ${title}\n\n${body}`, MIME_TYPES.md);
  } else {
    const pdfBytes = await createPdfFromText(body, { title });
    outFile = makeFileOutput(`${fileBase}.pdf`, pdfBytes, MIME_TYPES.pdf);
  }

  reportProgress(onProgress, 100, 'Document generated.');
  return fileResult(outFile, {
    text: `# ${title}\n\n${body}`,
    summary: `Generated ${outFile.name} (${formatBytes(outFile.size)}).`,
  });
}

export async function runMetadataEngine(operation, { files = [], options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  reportProgress(onProgress, 15, 'Inspecting metadata...');

  switch (op) {
    case 'inspect': {
      const file = files[0];
      if (!file) throw new Error('Upload a file to inspect metadata.');
      const ext = getExt(file.name);
      if (ext === 'pdf') {
        const { runPdfEngine } = await import('./pdfEngine.js');
        return await runPdfEngine('metadata-view', { files, options, onProgress });
      }
      const bytes = await readAsUint8Array(file);
      const info = {
        fileName: file.name,
        extension: ext,
        sizeBytes: bytes.length,
        sizeFormatted: formatBytes(bytes.length),
        mimeType: file.type || getMimeForExt(ext),
        sha256: await sha256Hex(bytes),
        lastModified: file.lastModified ? new Date(file.lastModified).toISOString() : '',
      };
      if (['docx', 'xlsx', 'pptx'].includes(ext)) {
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(bytes);
        const core = zip.files['docProps/core.xml'];
        if (core) {
          const xml = await core.async('string');
          info.title = xml.match(/<dc:title>([\s\S]*?)<\/dc:title>/)?.[1] || '';
          info.creator = xml.match(/<dc:creator>([\s\S]*?)<\/dc:creator>/)?.[1] || '';
          info.lastModifiedBy = xml.match(/<cp:lastModifiedBy>([\s\S]*?)<\/cp:lastModifiedBy>/)?.[1] || '';
          info.created = xml.match(/<dcterms:created[^>]*>([\s\S]*?)<\/dcterms:created>/)?.[1] || '';
          info.modified = xml.match(/<dcterms:modified[^>]*>([\s\S]*?)<\/dcterms:modified>/)?.[1] || '';
        }
      }
      reportProgress(onProgress, 100, 'Metadata extracted.');
      return {
        kind: 'json',
        json: info,
        summary: `Inspected metadata for ${file.name} (${info.sizeFormatted}).`,
        stats: { Format: ext.toUpperCase() || 'UNKNOWN', Size: info.sizeFormatted },
      };
    }

    case 'edit-pdf': {
      const { runPdfEngine } = await import('./pdfEngine.js');
      return await runPdfEngine('metadata-edit', { files, options, onProgress });
    }

    case 'strip-pdf': {
      return await runSecurityEngine('sanitize-pdf', { files, options, onProgress });
    }

    case 'inspect-image': {
      const file = files[0];
      if (!file) throw new Error('Upload an image to inspect metadata.');
      const bytes = await readAsUint8Array(file);
      const ext = getExt(file.name);
      const info = {
        fileName: file.name,
        format: ext.toUpperCase(),
        mimeType: file.type || getMimeForExt(ext),
        sizeBytes: bytes.length,
        sizeFormatted: formatBytes(bytes.length),
        sha256: await sha256Hex(bytes),
      };
      // Read PNG dimensions from IHDR chunk if PNG
      if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        info.width = view.getUint32(16);
        info.height = view.getUint32(20);
      }
      reportProgress(onProgress, 100, 'Inspected image.');
      return {
        kind: 'json',
        json: info,
        summary: `Inspected ${file.name} (${info.sizeFormatted}).`,
        stats: {
          Format: info.format,
          Size: info.sizeFormatted,
          ...(info.width ? { Dimensions: `${info.width} × ${info.height}` } : {}),
        },
      };
    }

    case 'batch-export': {
      if (!files.length) throw new Error('Upload files to export metadata.');
      const items = [];
      for (const f of files) {
        const res = await runMetadataEngine('inspect', { files: [f] });
        items.push(res.json);
      }
      const outFile = makeFileOutput('metadata_export.json', JSON.stringify(items, null, 2), MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Exported batch metadata.');
      return fileResult(outFile, {
        json: { count: items.length, files: items },
        summary: `Exported metadata for ${items.length} file(s).`,
        stats: { Files: items.length },
      });
    }

    default:
      throw new Error(`Unsupported metadata operation: ${operation}`);
  }
}
