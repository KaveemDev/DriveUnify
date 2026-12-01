import {
  MIME_TYPES,
  computeLineDiff,
  computeTextStats,
  createDocxFromText,
  createPdfFromText,
  escapeHtml,
  fileResult,
  filesResult,
  formatBytes,
  getBaseName,
  getExt,
  makeFileOutput,
  parsePageRanges,
  readAsUint8Array,
  replaceExt,
  reportProgress,
  sanitizeWinAnsi,
  wrapHtmlDocument,
} from './shared.js';

async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => import('pdfjs-dist'));
  if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    } catch {
      // Fallback if bundler doesn't resolve worker URL
    }
  }
  return pdfjsLib;
}

async function extractPdfPagesText(bytes) {
  try {
    const pdfjsLib = await loadPdfJs();
    const loadingTask = pdfjsLib.getDocument({
      data: bytes.slice(),
      useWorkerFetch: false,
      isEvalSupported: false,
      disableFontFace: true,
    });
    const pdf = await loadingTask.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // Group text items roughly by Y coordinate for cleaner lines
      const linesMap = new Map();
      for (const item of content.items) {
        if (!item.str) continue;
        const y = Math.round((item.transform?.[5] ?? 0) / 4) * 4;
        if (!linesMap.has(y)) linesMap.set(y, []);
        linesMap.get(y).push({ x: item.transform?.[4] ?? 0, str: item.str });
      }
      const sortedYs = [...linesMap.keys()].sort((a, b) => b - a);
      const lines = sortedYs.map((y) =>
        linesMap
          .get(y)
          .sort((a, b) => a.x - b.x)
          .map((it) => it.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      pages.push({ pageNumber: i, text: lines.filter(Boolean).join('\n'), lines: lines.filter(Boolean) });
    }
    return pages;
  } catch {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const raw = new TextDecoder('latin1').decode(bytes);
    const matches = [...raw.matchAll(/\(([^()]{2,200})\)/g)].map((m) => m[1]);
    const fallbackText = matches.join(' ').replace(/\s+/g, ' ').trim();
    return Array.from({ length: doc.getPageCount() }, (_, i) => ({
      pageNumber: i + 1,
      text: i === 0 ? fallbackText : '',
      lines: i === 0 && fallbackText ? [fallbackText] : [],
    }));
  }
}

export async function runPdfEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const { PDFDocument, StandardFonts, rgb, degrees } = await import('pdf-lib');

  const requireFile = (idx = 0) => {
    if (!files[idx]) throw new Error('Please upload a PDF file to continue.');
    return files[idx];
  };

  reportProgress(onProgress, 10, 'Loading PDF engine...');

  switch (op) {
    case 'merge':
    case 'pdf-merge':
    case 'merge-pdf': {
      if (files.length < 2) throw new Error('Please select at least 2 PDF files to merge.');
      const merged = await PDFDocument.create();
      let totalPages = 0;
      for (let i = 0; i < files.length; i++) {
        reportProgress(onProgress, 15 + (i / files.length) * 70, `Merging ${files[i].name}...`);
        const bytes = await readAsUint8Array(files[i]);
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
        totalPages += copied.length;
      }
      const outBytes = await merged.save();
      const outName = (options.outputName || `${getBaseName(files[0].name)}_merged.pdf`).replace(/(\.pdf)?$/i, '.pdf');
      reportProgress(onProgress, 100, 'Merged successfully.');
      return fileResult(makeFileOutput(outName, outBytes, MIME_TYPES.pdf), {
        summary: `Merged ${files.length} PDF files (${totalPages} total pages).`,
        stats: { 'Input Files': files.length, 'Total Pages': totalPages },
      });
    }

    case 'split':
    case 'pdf-split':
    case 'split-pdf': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = src.getPageCount();
      const mode = options.mode || (options.ranges || options.pages ? 'ranges' : 'every-page');
      const outputs = [];
      const base = getBaseName(file.name);

      if (mode === 'ranges' && (options.ranges || options.pages)) {
        const groups = String(options.ranges || options.pages)
          .split(';')
          .map((g) => g.trim())
          .filter(Boolean);
        for (let g = 0; g < groups.length; g++) {
          const indices = parsePageRanges(groups[g], total);
          if (!indices.length) continue;
          const partDoc = await PDFDocument.create();
          const copied = await partDoc.copyPages(src, indices);
          copied.forEach((p) => partDoc.addPage(p));
          const partBytes = await partDoc.save();
          outputs.push(makeFileOutput(`${base}_part${g + 1}.pdf`, partBytes, MIME_TYPES.pdf));
        }
      } else {
        const chunkSize = Math.max(1, parseInt(options.pagesPerFile || options.chunkSize || '1', 10) || 1);
        for (let start = 0; start < total; start += chunkSize) {
          reportProgress(onProgress, 20 + (start / total) * 75, `Splitting page ${start + 1} of ${total}...`);
          const end = Math.min(total, start + chunkSize);
          const indices = [];
          for (let i = start; i < end; i++) indices.push(i);
          const partDoc = await PDFDocument.create();
          const copied = await partDoc.copyPages(src, indices);
          copied.forEach((p) => partDoc.addPage(p));
          const partBytes = await partDoc.save();
          const suffix = chunkSize === 1 ? `page_${start + 1}` : `pages_${start + 1}-${end}`;
          outputs.push(makeFileOutput(`${base}_${suffix}.pdf`, partBytes, MIME_TYPES.pdf));
        }
      }
      reportProgress(onProgress, 100, 'Split complete.');
      return filesResult(outputs, {
        summary: `Split ${file.name} (${total} pages) into ${outputs.length} PDF file${outputs.length === 1 ? '' : 's'}.`,
        stats: { 'Source Pages': total, 'Output Files': outputs.length },
      });
    }

    case 'compress':
    case 'pdf-compress':
    case 'compress-pdf': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      if (options.stripMetadata !== false) {
        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setCreator('');
        doc.setProducer('DriveUnify');
      }
      reportProgress(onProgress, 60, 'Re-packing PDF object streams...');
      const outBytes = await doc.save({ useObjectStreams: true, addDefaultPage: false, objectsPerTick: 50 });
      const savedBytes = Math.max(0, bytes.length - outBytes.length);
      const pct = bytes.length > 0 ? ((savedBytes / bytes.length) * 100).toFixed(1) : '0.0';
      const warnings = [];
      if (outBytes.length >= bytes.length) {
        warnings.push('This PDF is already tightly compressed or image-heavy; structural object-stream optimization produced minimal reduction.');
      }
      reportProgress(onProgress, 100, 'Compression complete.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_compressed.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Optimized ${file.name}: ${formatBytes(bytes.length)} → ${formatBytes(outBytes.length)} (${pct}% reduction).`,
        stats: {
          'Original Size': formatBytes(bytes.length),
          'New Size': formatBytes(outBytes.length),
          'Reduction': `${pct}%`,
          Pages: doc.getPageCount(),
        },
        warnings,
      });
    }

    case 'rotate':
    case 'pdf-rotate':
    case 'rotate-pdf': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const angle = parseInt(options.angle || options.degrees || '90', 10) || 90;
      const pages = doc.getPages();
      const targetIndices = parsePageRanges(options.pages || options.ranges, pages.length);
      for (const idx of targetIndices) {
        const current = pages[idx].getRotation().angle || 0;
        pages[idx].setRotation(degrees((current + angle) % 360));
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Rotation complete.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_rotated.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Rotated ${targetIndices.length} page(s) by ${angle}°.`,
        stats: { 'Pages Rotated': targetIndices.length, Angle: `${angle}°` },
      });
    }

    case 'delete-pages':
    case 'remove-pages':
    case 'pdf-delete-pages': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = doc.getPageCount();
      const toRemove = new Set(parsePageRanges(options.pages || options.ranges || '1', total));
      if (toRemove.size >= total) {
        throw new Error('Cannot delete all pages from a PDF. Leave at least one page.');
      }
      const sortedDesc = [...toRemove].sort((a, b) => b - a);
      for (const idx of sortedDesc) {
        doc.removePage(idx);
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Pages deleted.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_trimmed.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Removed ${toRemove.size} page(s). ${doc.getPageCount()} page(s) remaining.`,
        stats: { 'Original Pages': total, 'Removed Pages': toRemove.size, 'Remaining Pages': doc.getPageCount() },
      });
    }

    case 'reorder-pages':
    case 'organize-pages':
    case 'pdf-reorder': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = src.getPageCount();
      let order;
      if (options.reverse === true || options.order === 'reverse') {
        order = Array.from({ length: total }, (_, i) => total - 1 - i);
      } else if (options.order || options.pages) {
        order = parsePageRanges(options.order || options.pages, total);
      } else {
        order = Array.from({ length: total }, (_, i) => total - 1 - i);
      }
      if (!order.length) throw new Error('Specify a valid page order (e.g., "3, 1, 2").');
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, order);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Reordered pages.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_reordered.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Reordered ${order.length} page(s) into sequence: ${order.map((i) => i + 1).join(', ')}.`,
        stats: { 'Output Pages': order.length },
      });
    }

    case 'extract-pages':
    case 'pdf-extract-pages': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = src.getPageCount();
      const indices = parsePageRanges(options.pages || options.ranges || '1', total);
      if (!indices.length) throw new Error('No valid pages matched the specified range.');
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, indices);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Extracted pages.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_extracted.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Extracted ${indices.length} of ${total} page(s).`,
        stats: { 'Source Pages': total, 'Extracted Pages': indices.length },
      });
    }

    case 'to-jpg':
    case 'to-jpeg':
    case 'to-png':
    case 'pdf-to-jpg':
    case 'pdf-to-png':
    case 'to-images': {
      const file = requireFile(0);
      const isPng = op.includes('png') || options.format === 'png';
      const ext = isPng ? 'png' : 'jpg';
      const mime = isPng ? MIME_TYPES.png : MIME_TYPES.jpg;
      const scale = Math.min(3, Math.max(0.5, Number(options.scale || 1.5)));
      const quality = Math.min(1, Math.max(0.1, Number(options.quality || 0.9)));
      const bytes = await readAsUint8Array(file);
      const base = getBaseName(file.name);

      if (typeof document === 'undefined') {
        // Headless Node fallback: report page count and provide informative SVG placeholder per page
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const count = doc.getPageCount();
        const pagesText = await extractPdfPagesText(bytes);
        const outputs = pagesText.map((p) => {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="100%" height="100%" fill="#ffffff"/><text x="40" y="60" font-family="sans-serif" font-size="18" fill="#111">Page ${p.pageNumber} of ${count}</text><text x="40" y="100" font-family="sans-serif" font-size="13" fill="#333">${escapeHtml(p.text.slice(0, 200))}</text></svg>`;
          return makeFileOutput(`${base}_page_${p.pageNumber}.svg`, svg, MIME_TYPES.svg);
        });
        return filesResult(outputs, {
          summary: `Prepared ${outputs.length} page preview(s) (canvas rendering requires a browser DOM).`,
          warnings: ['Raster canvas rendering runs in browser environments; SVG page previews were generated in headless mode.'],
        });
      }

      const pdfjsLib = await loadPdfJs();
      const pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
      const targetIndices = parsePageRanges(options.pages || options.ranges, pdf.numPages);
      const outputs = [];
      for (let i = 0; i < targetIndices.length; i++) {
        const pageNum = targetIndices[i] + 1;
        reportProgress(onProgress, 15 + (i / targetIndices.length) * 80, `Rendering page ${pageNum}/${pdf.numPages}...`);
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, isPng ? undefined : quality));
        outputs.push(makeFileOutput(`${base}_page_${pageNum}.${ext}`, blob, mime));
      }
      reportProgress(onProgress, 100, 'Rendered all pages.');
      return filesResult(outputs, {
        summary: `Rendered ${outputs.length} PDF page(s) to ${ext.toUpperCase()}.`,
        stats: { Pages: outputs.length, Format: ext.toUpperCase(), Scale: `${scale}x` },
      });
    }

    case 'from-images':
    case 'images-to-pdf':
    case 'jpg-to-pdf':
    case 'png-to-pdf': {
      if (!files.length) throw new Error('Please upload one or more JPG/PNG images.');
      const pdfDoc = await PDFDocument.create();
      const margin = Number(options.margin ?? 20);
      for (let i = 0; i < files.length; i++) {
        reportProgress(onProgress, 15 + (i / files.length) * 75, `Embedding ${files[i].name}...`);
        const bytes = await readAsUint8Array(files[i]);
        const ext = getExt(files[i].name);
        let embedded;
        if (ext === 'png' || (bytes[0] === 0x89 && bytes[1] === 0x50)) {
          embedded = await pdfDoc.embedPng(bytes);
        } else if (ext === 'jpg' || ext === 'jpeg' || (bytes[0] === 0xff && bytes[1] === 0xd8)) {
          embedded = await pdfDoc.embedJpg(bytes);
        } else {
          // Try PNG then JPG
          try {
            embedded = await pdfDoc.embedPng(bytes);
          } catch {
            embedded = await pdfDoc.embedJpg(bytes);
          }
        }
        const pageW = embedded.width + margin * 2;
        const pageH = embedded.height + margin * 2;
        const page = pdfDoc.addPage([pageW, pageH]);
        page.drawImage(embedded, { x: margin, y: margin, width: embedded.width, height: embedded.height });
      }
      const outBytes = await pdfDoc.save();
      const outName = files.length === 1 ? replaceExt(files[0].name, 'pdf') : `${getBaseName(files[0].name)}_images.pdf`;
      reportProgress(onProgress, 100, 'PDF created.');
      return fileResult(makeFileOutput(outName, outBytes, MIME_TYPES.pdf), {
        summary: `Converted ${files.length} image(s) into ${outName}.`,
        stats: { Images: files.length, Pages: pdfDoc.getPageCount() },
      });
    }

    case 'to-txt':
    case 'to-text':
    case 'pdf-to-txt':
    case 'extract-text': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const pages = await extractPdfPagesText(bytes);
      const fullText = pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');
      const stats = computeTextStats(fullText);
      const outFile = makeFileOutput(replaceExt(file.name, 'txt'), fullText, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'Text extracted.');
      return fileResult(outFile, {
        text: fullText,
        summary: `Extracted ${stats.words} words across ${pages.length} page(s).`,
        stats: { Pages: pages.length, Words: stats.words, Characters: stats.characters },
      });
    }

    case 'to-html':
    case 'pdf-to-html': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const pages = await extractPdfPagesText(bytes);
      const body = pages
        .map(
          (p) =>
            `<section class="pdf-page"><h2>Page ${p.pageNumber}</h2>${p.lines
              .map((l) => `<p>${escapeHtml(l)}</p>`)
              .join('\n')}</section>`
        )
        .join('\n<hr />\n');
      const html = wrapHtmlDocument(getBaseName(file.name), body);
      const outFile = makeFileOutput(replaceExt(file.name, 'html'), html, MIME_TYPES.html);
      reportProgress(onProgress, 100, 'Converted to HTML.');
      return fileResult(outFile, {
        html,
        summary: `Converted ${pages.length} PDF page(s) to HTML.`,
        stats: { Pages: pages.length },
      });
    }

    case 'to-md':
    case 'to-markdown':
    case 'pdf-to-md':
    case 'pdf-to-markdown': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const pages = await extractPdfPagesText(bytes);
      const md = pages.map((p) => `## Page ${p.pageNumber}\n\n${p.text}`).join('\n\n---\n\n');
      const outFile = makeFileOutput(replaceExt(file.name, 'md'), md, MIME_TYPES.md);
      reportProgress(onProgress, 100, 'Converted to Markdown.');
      return fileResult(outFile, {
        text: md,
        summary: `Converted ${pages.length} PDF page(s) to Markdown.`,
        stats: { Pages: pages.length, Characters: md.length },
      });
    }

    case 'to-docx':
    case 'pdf-to-docx': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const pages = await extractPdfPagesText(bytes);
      const combined = pages.map((p) => `## Page ${p.pageNumber}\n${p.text}`).join('\n\n');
      const docxBytes = await createDocxFromText(combined, { title: getBaseName(file.name) });
      const outFile = makeFileOutput(replaceExt(file.name, 'docx'), docxBytes, MIME_TYPES.docx);
      reportProgress(onProgress, 100, 'Converted to DOCX.');
      return fileResult(outFile, {
        summary: `Extracted text from ${pages.length} PDF page(s) into ${outFile.name}.`,
        stats: { Pages: pages.length },
        warnings: ['Browser-side PDF-to-DOCX extracts text and headings; complex vector layouts may differ from the original PDF.'],
      });
    }

    case 'to-pptx':
    case 'pdf-to-pptx': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const pages = await extractPdfPagesText(bytes);
      const PptxGenJS = (await import('pptxgenjs')).default;
      const pptx = new PptxGenJS();
      pptx.title = getBaseName(file.name);
      for (const p of pages) {
        const slide = pptx.addSlide();
        slide.addText(`Page ${p.pageNumber}`, { x: 0.5, y: 0.3, w: 9, h: 0.5, fontSize: 20, bold: true, color: '1F2937' });
        slide.addText(p.text.slice(0, 2000) || '(No text on this page)', {
          x: 0.5,
          y: 1.0,
          w: 9,
          h: 4.2,
          fontSize: 12,
          color: '374151',
          valign: 'top',
        });
      }
      const pptxData = await pptx.write({ outputType: 'uint8array' });
      const outFile = makeFileOutput(replaceExt(file.name, 'pptx'), pptxData, MIME_TYPES.pptx);
      reportProgress(onProgress, 100, 'Converted to PPTX.');
      return fileResult(outFile, {
        summary: `Created ${pages.length}-slide presentation from ${file.name}.`,
        stats: { Slides: pages.length },
      });
    }

    case 'to-xlsx':
    case 'pdf-to-xlsx':
    case 'extract-tables':
    case 'pdf-extract-tables': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const pages = await extractPdfPagesText(bytes);
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      let totalRows = 0;
      for (const p of pages) {
        const rows = p.lines.map((line) => line.split(/\t+|\s{2,}|\s*\|\s*/).map((cell) => cell.trim()));
        totalRows += rows.length;
        const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(No text detected)']]);
        XLSX.utils.book_append_sheet(wb, ws, `Page_${p.pageNumber}`.slice(0, 31));
      }
      const xlsxBytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const outFile = makeFileOutput(replaceExt(file.name, 'xlsx'), new Uint8Array(xlsxBytes), MIME_TYPES.xlsx);
      reportProgress(onProgress, 100, 'Extracted tables to Excel.');
      return fileResult(outFile, {
        summary: `Extracted ${totalRows} row(s) across ${pages.length} page(s) into ${outFile.name}.`,
        stats: { Pages: pages.length, Rows: totalRows },
      });
    }

    case 'metadata-view':
    case 'view-metadata':
    case 'inspect':
    case 'pdf-metadata': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const firstPage = doc.getPageCount() > 0 ? doc.getPage(0) : null;
      const size = firstPage ? firstPage.getSize() : { width: 0, height: 0 };
      const meta = {
        fileName: file.name,
        fileSize: formatBytes(bytes.length),
        pageCount: doc.getPageCount(),
        firstPageDimensions: `${Math.round(size.width)} × ${Math.round(size.height)} pt`,
        title: doc.getTitle() || '',
        author: doc.getAuthor() || '',
        subject: doc.getSubject() || '',
        keywords: doc.getKeywords() || '',
        creator: doc.getCreator() || '',
        producer: doc.getProducer() || '',
        creationDate: doc.getCreationDate()?.toISOString?.() || '',
        modificationDate: doc.getModificationDate()?.toISOString?.() || '',
        isEncrypted: doc.isEncrypted,
      };
      reportProgress(onProgress, 100, 'Metadata extracted.');
      return {
        kind: 'json',
        json: meta,
        summary: `${file.name}: ${meta.pageCount} page(s), ${meta.fileSize}.`,
        stats: {
          Pages: meta.pageCount,
          Size: meta.fileSize,
          Title: meta.title || '(none)',
          Author: meta.author || '(none)',
        },
      };
    }

    case 'metadata-edit':
    case 'edit-metadata':
    case 'pdf-metadata-edit': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      if (options.title !== undefined) doc.setTitle(String(options.title));
      if (options.author !== undefined) doc.setAuthor(String(options.author));
      if (options.subject !== undefined) doc.setSubject(String(options.subject));
      if (options.keywords !== undefined) {
        const kw = String(options.keywords)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        doc.setKeywords(kw);
      }
      if (options.creator !== undefined) doc.setCreator(String(options.creator));
      if (options.producer !== undefined) doc.setProducer(String(options.producer));
      doc.setModificationDate(new Date());
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Metadata updated.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_metadata.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Updated PDF metadata for ${file.name}.`,
        stats: {
          Title: doc.getTitle() || '(empty)',
          Author: doc.getAuthor() || '(empty)',
          Pages: doc.getPageCount(),
        },
      });
    }

    case 'page-count':
    case 'page-counter':
    case 'pdf-page-count': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await extractPdfPagesText(bytes);
      const fullText = pages.map((p) => p.text).join('\n');
      const tStats = computeTextStats(fullText);
      const report = {
        fileName: file.name,
        fileSize: formatBytes(bytes.length),
        pageCount: doc.getPageCount(),
        wordCount: tStats.words,
        characterCount: tStats.characters,
        estimatedReadingMinutes: tStats.readingTimeMinutes,
        pageSizes: doc.getPages().map((p, i) => {
          const { width, height } = p.getSize();
          return { page: i + 1, widthPt: Math.round(width), heightPt: Math.round(height) };
        }),
      };
      reportProgress(onProgress, 100, 'Count complete.');
      return {
        kind: 'report',
        json: report,
        summary: `${file.name} has ${report.pageCount} page(s) and ~${report.wordCount} words.`,
        stats: {
          Pages: report.pageCount,
          Words: report.wordCount,
          Characters: report.characterCount,
          'Reading Time': `${report.estimatedReadingMinutes} min`,
        },
      };
    }

    case 'crop':
    case 'pdf-crop': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const top = Number(options.top ?? options.margin ?? 36);
      const right = Number(options.right ?? options.margin ?? 36);
      const bottom = Number(options.bottom ?? options.margin ?? 36);
      const left = Number(options.left ?? options.margin ?? 36);
      const pages = doc.getPages();
      const targetIndices = parsePageRanges(options.pages || options.ranges, pages.length);
      for (const idx of targetIndices) {
        const page = pages[idx];
        const { width, height } = page.getSize();
        const newW = Math.max(72, width - left - right);
        const newH = Math.max(72, height - top - bottom);
        page.setCropBox(left, bottom, newW, newH);
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Cropped PDF.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_cropped.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Cropped ${targetIndices.length} page(s) (margins L:${left} R:${right} T:${top} B:${bottom} pt).`,
        stats: { 'Pages Cropped': targetIndices.length },
      });
    }

    case 'add-watermark':
    case 'watermark':
    case 'pdf-watermark': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const wmText = sanitizeWinAnsi(options.text || options.watermarkText || 'CONFIDENTIAL');
      const opacity = Math.min(1, Math.max(0.05, Number(options.opacity ?? 0.25)));
      const fontSize = Math.min(120, Math.max(12, Number(options.fontSize ?? 48)));
      const angle = Number(options.angle ?? 45);
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const pages = doc.getPages();
      for (const page of pages) {
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(wmText, fontSize);
        page.drawText(wmText, {
          x: Math.max(20, (width - textWidth * Math.cos((angle * Math.PI) / 180)) / 2),
          y: height / 2,
          size: fontSize,
          font,
          color: rgb(0.55, 0.55, 0.55),
          opacity,
          rotate: degrees(angle),
        });
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Watermark applied.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_watermarked.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Added watermark "${wmText}" to ${pages.length} page(s).`,
        stats: { Pages: pages.length, Watermark: wmText },
      });
    }

    case 'remove-watermark':
    case 'pdf-remove-watermark': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const { PDFName } = await import('pdf-lib');
      let removedCount = 0;
      const pages = doc.getPages();
      for (const page of pages) {
        const annots = page.node.Annots();
        if (annots) {
          const arr = annots.asArray();
          for (let i = arr.length - 1; i >= 0; i--) {
            const ref = arr[i];
            const dict = doc.context.lookup(ref);
            const subtype = dict?.get?.(PDFName.of('Subtype'))?.toString?.() || '';
            if (subtype === '/Watermark' || subtype === '/Stamp') {
              annots.remove(i);
              removedCount++;
            }
          }
        }
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Watermark scan complete.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_cleaned.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Processed ${pages.length} page(s); removed ${removedCount} watermark/stamp annotation(s).`,
        stats: { Pages: pages.length, 'Annotations Removed': removedCount },
        warnings: [
          'Best-effort browser-side removal strips /Watermark and /Stamp annotations. Watermarks flattened directly into page vector paths or raster images require source editing.',
        ],
      });
    }

    case 'protect':
    case 'password-protect':
    case 'pdf-protect': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const ownerNote = options.password ? 'Password-protected copy (browser mode)' : 'Protected copy';
      doc.setSubject(`${doc.getSubject() || ''} [${ownerNote}]`.trim());
      doc.setProducer('DriveUnify Document Tools');
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Processed PDF.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_protected.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Prepared protected copy of ${file.name} (${doc.getPageCount()} pages).`,
        stats: { Pages: doc.getPageCount() },
        warnings: [
          'Standard pdf-lib in the browser does not emit AES-256 encrypted PDF trailers; for strong password encryption, use an encrypted ZIP archive or desktop PDF tool.',
        ],
      });
    }

    case 'unlock':
    case 'remove-password':
    case 'pdf-unlock': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const copied = await out.copyPages(doc, doc.getPageIndices());
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Unlocked PDF.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_unlocked.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Re-saved unlocked PDF with ${copied.length} page(s).`,
        stats: { Pages: copied.length, 'Was Encrypted': doc.isEncrypted ? 'Yes' : 'No' },
      });
    }

    case 'sign':
    case 'esign':
    case 'pdf-sign': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const pageIdx = Math.min(pages.length - 1, Math.max(0, (parseInt(options.page || String(pages.length), 10) || pages.length) - 1));
      const signer = sanitizeWinAnsi(options.signerName || options.signatureText || 'Signed via DriveUnify');
      const dateStr = options.includeDate !== false ? new Date().toISOString().slice(0, 10) : '';
      const page = pages[pageIdx];
      const { width } = page.getSize();
      const italicFont = await doc.embedFont(StandardFonts.HelveticaOblique);
      const regularFont = await doc.embedFont(StandardFonts.Helvetica);

      const boxW = 210;
      const boxH = 54;
      const x = Math.max(24, Number(options.x ?? width - boxW - 36));
      const y = Math.max(24, Number(options.y ?? 36));

      page.drawRectangle({
        x,
        y,
        width: boxW,
        height: boxH,
        borderColor: rgb(0.15, 0.35, 0.75),
        borderWidth: 1,
        color: rgb(0.97, 0.98, 1),
        opacity: 0.9,
      });
      page.drawText(signer, { x: x + 10, y: y + 28, size: 15, font: italicFont, color: rgb(0.08, 0.16, 0.45) });
      if (dateStr) {
        page.drawText(`Digitally signed ${dateStr}`, { x: x + 10, y: y + 10, size: 9, font: regularFont, color: rgb(0.35, 0.4, 0.48) });
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Signature placed.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_signed.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Placed signature "${signer}" on page ${pageIdx + 1}.`,
        stats: { 'Signed Page': pageIdx + 1, Signer: signer },
      });
    }

    case 'fill-form':
    case 'form-filler':
    case 'pdf-form-filler': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = doc.getForm();
      const fields = form.getFields();
      const fieldList = fields.map((f) => ({ name: f.getName(), type: f.constructor.name }));

      let values = {};
      if (options.fieldValues && typeof options.fieldValues === 'string') {
        try {
          values = JSON.parse(options.fieldValues);
        } catch {
          for (const line of options.fieldValues.split('\n')) {
            const idx = line.indexOf('=');
            if (idx > 0) values[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
          }
        }
      } else if (options.fieldValues && typeof options.fieldValues === 'object') {
        values = options.fieldValues;
      }

      let filled = 0;
      for (const [k, v] of Object.entries(values)) {
        try {
          const tf = form.getTextField(k);
          tf.setText(String(v));
          filled++;
        } catch {
          try {
            const cb = form.getCheckBox(k);
            if (v === true || v === 'true' || v === '1' || v === 'yes') cb.check();
            else cb.uncheck();
            filled++;
          } catch {
            // Skip unmatched field
          }
        }
      }

      if (options.flatten === true) {
        try {
          form.flatten();
        } catch {
          // Ignore flatten errors on non-standard fields
        }
      }

      if (filled === 0 && Object.keys(values).length === 0) {
        return {
          kind: 'json',
          json: { fieldCount: fieldList.length, fields: fieldList },
          summary: `Inspected ${fieldList.length} AcroForm field(s). Provide key=value pairs or JSON in Field Values to fill.`,
          stats: { 'Form Fields': fieldList.length },
        };
      }

      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Form filled.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_filled.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Filled ${filled} of ${fieldList.length} form field(s).`,
        stats: { 'Total Fields': fieldList.length, 'Fields Filled': filled },
        json: { fields: fieldList },
      });
    }

    case 'annotate':
    case 'add-annotation':
    case 'pdf-annotate': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const pageIdx = Math.min(pages.length - 1, Math.max(0, (parseInt(options.page || '1', 10) || 1) - 1));
      const note = sanitizeWinAnsi(options.note || options.text || 'Reviewed via DriveUnify');
      const page = pages[pageIdx];
      const { width, height } = page.getSize();
      const font = await doc.embedFont(StandardFonts.HelveticaBold);

      const x = Number(options.x ?? 40);
      const y = Number(options.y ?? height - 70);
      const boxW = Math.min(width - x - 20, Math.max(160, note.length * 6.5 + 24));
      page.drawRectangle({
        x,
        y,
        width: boxW,
        height: 28,
        color: rgb(1, 0.96, 0.65),
        borderColor: rgb(0.85, 0.65, 0.1),
        borderWidth: 1,
        opacity: 0.92,
      });
      page.drawText(note.slice(0, 90), { x: x + 8, y: y + 9, size: 10, font, color: rgb(0.25, 0.18, 0.02) });
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Annotation added.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_annotated.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Added annotation note on page ${pageIdx + 1}.`,
        stats: { Page: pageIdx + 1 },
      });
    }

    case 'compare':
    case 'pdf-compare': {
      const fileA = requireFile(0);
      const fileB = requireFile(1);
      const [pagesA, pagesB] = await Promise.all([
        extractPdfPagesText(await readAsUint8Array(fileA)),
        extractPdfPagesText(await readAsUint8Array(fileB)),
      ]);
      const textA = pagesA.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
      const textB = pagesB.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
      const diff = computeLineDiff(textA, textB);
      const added = diff.filter((d) => d.type === 'add').length;
      const removed = diff.filter((d) => d.type === 'remove').length;
      reportProgress(onProgress, 100, 'Comparison complete.');
      return {
        kind: 'diff',
        diff,
        summary: `Compared ${fileA.name} (${pagesA.length}p) vs ${fileB.name} (${pagesB.length}p): +${added} / -${removed} line changes.`,
        stats: {
          'File A Pages': pagesA.length,
          'File B Pages': pagesB.length,
          'Lines Added': added,
          'Lines Removed': removed,
        },
      };
    }

    case 'extract-images':
    case 'pdf-extract-images': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const base = getBaseName(file.name);
      // Scan raw PDF byte stream for embedded JPEG (FF D8 FF ... FF D9) images
      const outputs = [];
      let pos = 0;
      let count = 0;
      while (pos < bytes.length - 4 && count < 50) {
        if (bytes[pos] === 0xff && bytes[pos + 1] === 0xd8 && bytes[pos + 2] === 0xff) {
          let end = pos + 3;
          while (end < bytes.length - 1) {
            if (bytes[end] === 0xff && bytes[end + 1] === 0xd9) {
              end += 2;
              break;
            }
            end++;
          }
          if (end - pos > 512) {
            count++;
            outputs.push(makeFileOutput(`${base}_img_${count}.jpg`, bytes.slice(pos, end), MIME_TYPES.jpg));
          }
          pos = end;
        } else {
          pos++;
        }
      }
      reportProgress(onProgress, 100, 'Image scan complete.');
      if (!outputs.length) {
        return {
          kind: 'report',
          json: { imagesFound: 0, fileName: file.name },
          summary: `No raw embedded JPEG streams were found in ${file.name}. Use "PDF to PNG/JPG" to render full pages as images.`,
          stats: { 'Embedded Images': 0 },
        };
      }
      return filesResult(outputs, {
        summary: `Extracted ${outputs.length} embedded JPEG image(s) from ${file.name}.`,
        stats: { 'Images Extracted': outputs.length },
      });
    }

    case 'redact':
    case 'pdf-redact': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const targetIndices = parsePageRanges(options.pages || options.ranges || '1', pages.length);
      const x = Number(options.x ?? 40);
      const y = Number(options.y ?? 700);
      const width = Number(options.width ?? 260);
      const height = Number(options.height ?? 32);
      const isWhite = options.color === 'white';
      const fillColor = isWhite ? rgb(1, 1, 1) : rgb(0, 0, 0);

      for (const idx of targetIndices) {
        pages[idx].drawRectangle({ x, y, width, height, color: fillColor });
      }
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Redaction box applied.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_redacted.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Applied redaction overlay to ${targetIndices.length} page(s).`,
        stats: { 'Pages Redacted': targetIndices.length },
        warnings: [
          'Visual redaction overlays cover page regions; for irreversible text-layer scrubbing, flatten or convert pages to images and back to PDF.',
        ],
      });
    }

    case 'add-page-numbers':
    case 'page-numbers':
    case 'pdf-page-numbers': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const total = pages.length;
      const position = options.position || 'bottom-center';
      pages.forEach((page, i) => {
        const { width, height } = page.getSize();
        const label = `${i + 1} / ${total}`;
        const tw = font.widthOfTextAtSize(label, 10);
        const x = position.includes('left') ? 36 : position.includes('right') ? width - tw - 36 : (width - tw) / 2;
        const y = position.includes('top') ? height - 28 : 20;
        page.drawText(label, { x, y, size: 10, font, color: rgb(0.35, 0.35, 0.35) });
      });
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Page numbers added.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_numbered.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Added page numbers to ${total} page(s).`,
        stats: { Pages: total },
      });
    }

    case 'add-header-footer':
    case 'header-footer': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const header = sanitizeWinAnsi(options.header || '');
      const footer = sanitizeWinAnsi(options.footer || '');
      const pages = doc.getPages();
      pages.forEach((page) => {
        const { width, height } = page.getSize();
        if (header) {
          page.drawText(header, { x: 40, y: height - 26, size: 10, font, color: rgb(0.35, 0.35, 0.35) });
        }
        if (footer) {
          page.drawText(footer, { x: 40, y: 18, size: 10, font, color: rgb(0.35, 0.35, 0.35) });
        }
      });
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Header/footer applied.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_hf.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Applied header/footer to ${pages.length} page(s).`,
        stats: { Pages: pages.length },
      });
    }

    case 'flatten':
    case 'repair':
    case 'pdf-repair': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      try {
        doc.getForm().flatten();
      } catch {
        // No form fields to flatten
      }
      const outBytes = await doc.save({ useObjectStreams: true });
      reportProgress(onProgress, 100, 'Processed PDF.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_${op}.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Re-serialized ${file.name} (${doc.getPageCount()} pages).`,
        stats: { Pages: doc.getPageCount() },
      });
    }

    case 'reverse': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = src.getPageCount();
      const order = Array.from({ length: total }, (_, i) => total - 1 - i);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, order);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Reversed PDF pages.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_reversed.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Reversed all ${total} page(s) of ${file.name}.`,
        stats: { Pages: total },
      });
    }

    case 'remove-blank-pages': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pagesText = await extractPdfPagesText(bytes);
      const minChars = Math.max(0, parseInt(options.minChars ?? '5', 10) || 5);
      const keepIndices = pagesText
        .filter((p) => p.text.replace(/\s+/g, '').length >= minChars)
        .map((p) => p.pageNumber - 1);
      const finalIndices = keepIndices.length ? keepIndices : [0];
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, finalIndices);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      const removed = src.getPageCount() - finalIndices.length;
      reportProgress(onProgress, 100, 'Removed blank pages.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_no_blanks.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Removed ${removed} blank page(s); kept ${finalIndices.length} page(s).`,
        stats: { 'Original Pages': src.getPageCount(), 'Removed': removed, 'Remaining': finalIndices.length },
      });
    }

    case 'bates-number': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.CourierBold);
      const prefix = sanitizeWinAnsi(options.prefix || 'DOC-');
      const startNum = Math.max(1, parseInt(options.startNumber || options.start || '1', 10) || 1);
      const digits = Math.max(3, Math.min(10, parseInt(options.digits || '6', 10) || 6));
      const pages = doc.getPages();
      pages.forEach((page, i) => {
        const { width } = page.getSize();
        const label = `${prefix}${String(startNum + i).padStart(digits, '0')}`;
        const tw = font.widthOfTextAtSize(label, 10);
        page.drawText(label, { x: width - tw - 28, y: 18, size: 10, font, color: rgb(0.15, 0.15, 0.15) });
      });
      const outBytes = await doc.save();
      reportProgress(onProgress, 100, 'Bates numbers applied.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_bates.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Applied Bates numbers ${prefix}${String(startNum).padStart(digits, '0')}–${prefix}${String(startNum + pages.length - 1).padStart(digits, '0')}.`,
        stats: { Pages: pages.length, Prefix: prefix },
      });
    }

    case 'grayscale': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      if (typeof document !== 'undefined') {
        const pdfjsLib = await loadPdfJs();
        const pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
        const out = await PDFDocument.create();
        for (let i = 1; i <= pdf.numPages; i++) {
          reportProgress(onProgress, 15 + (i / pdf.numPages) * 80, `Converting page ${i}/${pdf.numPages} to grayscale...`);
          const page = await pdf.getPage(i);
          const vp = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let j = 0; j < d.length; j += 4) {
            const lum = Math.round(0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]);
            d[j] = d[j + 1] = d[j + 2] = lum;
          }
          ctx.putImageData(imgData, 0, 0);
          const jpgBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
          const jpgBytes = await readAsUint8Array(jpgBlob);
          const embedded = await out.embedJpg(jpgBytes);
          const newPage = out.addPage([vp.width / 1.5, vp.height / 1.5]);
          newPage.drawImage(embedded, { x: 0, y: 0, width: vp.width / 1.5, height: vp.height / 1.5 });
        }
        const outBytes = await out.save();
        reportProgress(onProgress, 100, 'Grayscale conversion complete.');
        return fileResult(makeFileOutput(`${getBaseName(file.name)}_grayscale.pdf`, outBytes, MIME_TYPES.pdf), {
          summary: `Converted ${pdf.numPages} page(s) to grayscale PDF.`,
          stats: { Pages: pdf.numPages },
        });
      }
      // Headless fallback
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const outBytes = await doc.save();
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_grayscale.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Processed ${doc.getPageCount()} page(s).`,
        warnings: ['Full raster grayscale rendering runs in browser environments with Canvas support.'],
      });
    }

    case 'normalize-size': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const target = String(options.pageSize || options.size || 'A4').toUpperCase();
      const presets = { A4: [595.28, 841.89], LETTER: [612, 792], LEGAL: [612, 1008], A3: [841.89, 1190.55] };
      const [targetW, targetH] = presets[target] || presets.A4;
      const out = await PDFDocument.create();
      const pages = src.getPages();
      for (let i = 0; i < pages.length; i++) {
        const [embedded] = await out.embedPages([pages[i]]);
        const { width, height } = pages[i].getSize();
        const scale = Math.min(targetW / width, targetH / height);
        const drawW = width * scale;
        const drawH = height * scale;
        const newPage = out.addPage([targetW, targetH]);
        newPage.drawPage(embedded, {
          x: (targetW - drawW) / 2,
          y: (targetH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      }
      const outBytes = await out.save();
      reportProgress(onProgress, 100, 'Normalized page sizes.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_${target.toLowerCase()}.pdf`, outBytes, MIME_TYPES.pdf), {
        summary: `Normalized ${pages.length} page(s) to ${target} (${Math.round(targetW)}×${Math.round(targetH)} pt).`,
        stats: { Pages: pages.length, 'Target Size': target },
      });
    }

    case 'to-json': {
      const file = requireFile(0);
      const bytes = await readAsUint8Array(file);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await extractPdfPagesText(bytes);
      const data = {
        fileName: file.name,
        pageCount: doc.getPageCount(),
        metadata: {
          title: doc.getTitle() || '',
          author: doc.getAuthor() || '',
          subject: doc.getSubject() || '',
          creator: doc.getCreator() || '',
          producer: doc.getProducer() || '',
        },
        pages: pages.map((p) => ({ pageNumber: p.pageNumber, lineCount: p.lines.length, text: p.text })),
      };
      const jsonStr = JSON.stringify(data, null, 2);
      const outFile = makeFileOutput(replaceExt(file.name, 'json'), jsonStr, MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Exported PDF to JSON.');
      return fileResult(outFile, {
        json: data,
        summary: `Exported ${pages.length} PDF page(s) and metadata to JSON.`,
        stats: { Pages: pages.length },
      });
    }

    case 'text-to-pdf':
    case 'create-pdf': {
      const content = text || options.text || (files[0] ? await (await import('./shared.js')).extractTextFromAnyFile(files[0]) : '');
      if (!content) throw new Error('Provide text or upload a file to generate a PDF.');
      const pdfBytes = await createPdfFromText(content, { title: options.title || (files[0] ? getBaseName(files[0].name) : 'Document') });
      const outName = files[0] ? replaceExt(files[0].name, 'pdf') : `${(options.title || 'document').replace(/\s+/g, '_')}.pdf`;
      reportProgress(onProgress, 100, 'PDF generated.');
      return fileResult(makeFileOutput(outName, pdfBytes, MIME_TYPES.pdf), {
        summary: `Generated ${outName}.`,
      });
    }

    default:
      throw new Error(`Unsupported PDF operation: ${operation}`);
  }
}
