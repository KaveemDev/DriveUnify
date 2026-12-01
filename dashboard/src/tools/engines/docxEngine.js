import {
  MIME_TYPES,
  computeTextStats,
  createDocxFromText,
  createPdfFromText,
  escapeXml,
  extractOoxmlXmlText,
  fileResult,
  filesResult,
  formatBytes,
  getBaseName,
  getExt,
  getMimeForExt,
  htmlToMarkdown,
  makeFileOutput,
  plainTextToRtf,
  readAsArrayBuffer,
  replaceExt,
  reportProgress,
  stripHtml,
  wrapHtmlDocument,
} from './shared.js';

async function docxToHtml(file) {
  const mammoth = await import('mammoth');
  const mod = mammoth.default || mammoth;
  const arrayBuffer = await readAsArrayBuffer(file);
  try {
    const res = await mod.convertToHtml({ arrayBuffer });
    return res.value || '';
  } catch {
    const text = await extractOoxmlXmlText(arrayBuffer, /^word\/document\.xml$/i);
    return text
      .split('\n')
      .map((l) => `<p>${l}</p>`)
      .join('\n');
  }
}

async function docxToPlainText(file) {
  const mammoth = await import('mammoth');
  const mod = mammoth.default || mammoth;
  const arrayBuffer = await readAsArrayBuffer(file);
  try {
    const res = await mod.extractRawText({ arrayBuffer });
    if (res?.value) return res.value;
  } catch {
    // Fallback
  }
  return await extractOoxmlXmlText(arrayBuffer, /^word\/document\.xml$/i);
}

export async function runDocxEngine(operation, { files = [], options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const JSZip = (await import('jszip')).default;
  const requireFile = (idx = 0) => {
    if (!files[idx]) throw new Error('Please upload a DOCX file to continue.');
    return files[idx];
  };

  reportProgress(onProgress, 10, 'Loading DOCX engine...');

  switch (op) {
    case 'to-pdf': {
      const file = requireFile(0);
      const text = await docxToPlainText(file);
      const pdfBytes = await createPdfFromText(text, { title: getBaseName(file.name) });
      const outFile = makeFileOutput(replaceExt(file.name, 'pdf'), pdfBytes, MIME_TYPES.pdf);
      reportProgress(onProgress, 100, 'Converted DOCX to PDF.');
      return fileResult(outFile, {
        summary: `Converted ${file.name} to ${outFile.name}.`,
        stats: { Words: computeTextStats(text).words },
      });
    }

    case 'to-html': {
      const file = requireFile(0);
      const bodyHtml = await docxToHtml(file);
      const fullHtml = wrapHtmlDocument(getBaseName(file.name), bodyHtml);
      const outFile = makeFileOutput(replaceExt(file.name, 'html'), fullHtml, MIME_TYPES.html);
      reportProgress(onProgress, 100, 'Converted DOCX to HTML.');
      return fileResult(outFile, {
        html: fullHtml,
        summary: `Converted ${file.name} to HTML.`,
      });
    }

    case 'to-markdown':
    case 'to-md': {
      const file = requireFile(0);
      const bodyHtml = await docxToHtml(file);
      const md = htmlToMarkdown(bodyHtml);
      const outFile = makeFileOutput(replaceExt(file.name, 'md'), md, MIME_TYPES.md);
      reportProgress(onProgress, 100, 'Converted DOCX to Markdown.');
      return fileResult(outFile, {
        text: md,
        summary: `Converted ${file.name} to Markdown (${md.length} chars).`,
      });
    }

    case 'to-text':
    case 'to-txt': {
      const file = requireFile(0);
      const text = await docxToPlainText(file);
      const outFile = makeFileOutput(replaceExt(file.name, 'txt'), text, MIME_TYPES.txt);
      const stats = computeTextStats(text);
      reportProgress(onProgress, 100, 'Extracted plain text.');
      return fileResult(outFile, {
        text,
        summary: `Extracted ${stats.words} words from ${file.name}.`,
        stats: { Words: stats.words, Characters: stats.characters },
      });
    }

    case 'to-rtf': {
      const file = requireFile(0);
      const text = await docxToPlainText(file);
      const rtf = plainTextToRtf(text);
      const outFile = makeFileOutput(replaceExt(file.name, 'rtf'), rtf, MIME_TYPES.rtf);
      reportProgress(onProgress, 100, 'Converted to RTF.');
      return fileResult(outFile, {
        summary: `Converted ${file.name} to Rich Text Format (${outFile.name}).`,
      });
    }

    case 'merge': {
      if (files.length < 2) throw new Error('Please upload at least 2 DOCX files to merge.');
      const sections = [];
      for (let i = 0; i < files.length; i++) {
        reportProgress(onProgress, 15 + (i / files.length) * 70, `Reading ${files[i].name}...`);
        const t = await docxToPlainText(files[i]);
        sections.push(`# ${getBaseName(files[i].name)}\n\n${t}`);
      }
      const combined = sections.join('\n\n---\n\n');
      const docxBytes = await createDocxFromText(combined, { title: options.title || 'Merged Document' });
      const outName = (options.outputName || `${getBaseName(files[0].name)}_merged.docx`).replace(/(\.docx)?$/i, '.docx');
      reportProgress(onProgress, 100, 'Merged DOCX files.');
      return fileResult(makeFileOutput(outName, docxBytes, MIME_TYPES.docx), {
        summary: `Merged ${files.length} Word documents into ${outName}.`,
        stats: { 'Input Files': files.length, Words: computeTextStats(combined).words },
      });
    }

    case 'split': {
      const file = requireFile(0);
      const bodyHtml = await docxToHtml(file);
      const base = getBaseName(file.name);
      // Split by H1/H2 headings or paragraph chunks
      const headingParts = bodyHtml.split(/(?=<h[12]\b)/i).map((p) => p.trim()).filter(Boolean);
      let chunks = [];
      if (headingParts.length > 1) {
        chunks = headingParts.map((h) => stripHtml(h));
      } else {
        const text = await docxToPlainText(file);
        const paras = text.split(/\n+/).filter((p) => p.trim());
        const perPart = Math.max(1, parseInt(options.paragraphsPerFile || '15', 10) || 15);
        for (let i = 0; i < paras.length; i += perPart) {
          chunks.push(paras.slice(i, i + perPart).join('\n\n'));
        }
      }
      if (!chunks.length) chunks = ['(Empty document)'];
      const outputs = [];
      for (let i = 0; i < chunks.length; i++) {
        const bytes = await createDocxFromText(chunks[i], { title: `${base} - Part ${i + 1}` });
        outputs.push(makeFileOutput(`${base}_part_${i + 1}.docx`, bytes, MIME_TYPES.docx));
      }
      reportProgress(onProgress, 100, 'Split complete.');
      return filesResult(outputs, {
        summary: `Split ${file.name} into ${outputs.length} DOCX file(s).`,
        stats: { 'Parts Created': outputs.length },
      });
    }

    case 'word-count': {
      const file = requireFile(0);
      const text = await docxToPlainText(file);
      const s = computeTextStats(text);
      reportProgress(onProgress, 100, 'Counted words.');
      return {
        kind: 'report',
        json: { fileName: file.name, ...s },
        summary: `${file.name}: ${s.words} words, ${s.characters} chars, ~${s.estimatedPages} page(s).`,
        stats: {
          Words: s.words,
          Characters: s.characters,
          Sentences: s.sentences,
          Paragraphs: s.paragraphs,
          'Est. Pages': s.estimatedPages,
          'Reading Time': `${s.readingTimeMinutes} min`,
        },
      };
    }

    case 'find-replace': {
      const file = requireFile(0);
      const findStr = String(options.find || options.search || '');
      const replaceStr = String(options.replace ?? '');
      if (!findStr) throw new Error('Specify text to find.');
      const caseSensitive = Boolean(options.caseSensitive);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      let count = 0;
      const flags = caseSensitive ? 'g' : 'gi';
      const escapedFind = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escapedFind, flags);

      const xmlPaths = Object.keys(zip.files).filter((k) => /^word\/(document|header\d+|footer\d+)\.xml$/i.test(k));
      for (const path of xmlPaths) {
        let xml = await zip.files[path].async('string');
        xml = xml.replace(/(<w:t[^>]*>)([\s\S]*?)(<\/w:t>)/g, (_, open, content, close) => {
          const matches = content.match(regex);
          if (matches) count += matches.length;
          return `${open}${content.replace(regex, escapeXml(replaceStr))}${close}`;
        });
        zip.file(path, xml);
      }

      const outBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      reportProgress(onProgress, 100, 'Find & replace complete.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_replaced.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Replaced ${count} occurrence(s) of "${findStr}" with "${replaceStr}".`,
        stats: { Replacements: count },
      });
    }

    case 'extract-images': {
      const file = requireFile(0);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      const mediaKeys = Object.keys(zip.files).filter((k) => k.startsWith('word/media/') && !zip.files[k].dir);
      if (!mediaKeys.length) {
        return {
          kind: 'report',
          json: { imagesFound: 0 },
          summary: `No embedded images found in ${file.name}.`,
          stats: { Images: 0 },
        };
      }
      const outputs = [];
      for (const key of mediaKeys) {
        const name = key.split('/').pop();
        const data = await zip.files[key].async('uint8array');
        outputs.push(makeFileOutput(name, data, getMimeForExt(getExt(name))));
      }
      reportProgress(onProgress, 100, 'Extracted images.');
      return filesResult(outputs, {
        summary: `Extracted ${outputs.length} embedded image(s) from ${file.name}.`,
        stats: { Images: outputs.length },
      });
    }

    case 'extract-tables': {
      const file = requireFile(0);
      const html = await docxToHtml(file);
      const tableMatches = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
      const tables = tableMatches.map((m, idx) => {
        const rows = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((rm) =>
          [...rm[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cm) => stripHtml(cm[1]))
        );
        return { tableIndex: idx + 1, rowCount: rows.length, rows };
      });
      if (!tables.length) {
        return {
          kind: 'report',
          json: { tablesFound: 0, tables: [] },
          summary: `No tables detected in ${file.name}.`,
          stats: { Tables: 0 },
        };
      }
      const csvLines = tables.flatMap((t) => [
        `# Table ${t.tableIndex}`,
        ...t.rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')),
        '',
      ]);
      const outFile = makeFileOutput(`${getBaseName(file.name)}_tables.csv`, csvLines.join('\n'), MIME_TYPES.csv);
      reportProgress(onProgress, 100, 'Extracted tables.');
      return fileResult(outFile, {
        json: { tablesFound: tables.length, tables },
        summary: `Extracted ${tables.length} table(s) from ${file.name}.`,
        stats: { Tables: tables.length },
      });
    }

    case 'outline': {
      const file = requireFile(0);
      const html = await docxToHtml(file);
      const headings = [...html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
        level: Number(m[1]),
        text: stripHtml(m[2]),
      }));
      const md = headings.length
        ? headings.map((h) => `${'  '.repeat(h.level - 1)}- ${h.text}`).join('\n')
        : 'No headings found in document.';
      reportProgress(onProgress, 100, 'Outline extracted.');
      return {
        kind: 'text',
        text: md,
        json: { headingCount: headings.length, headings },
        summary: `Extracted ${headings.length} heading(s) from ${file.name}.`,
        stats: { Headings: headings.length },
      };
    }

    case 'clean-formatting': {
      const file = requireFile(0);
      const text = await docxToPlainText(file);
      const cleaned = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      const outBytes = await createDocxFromText(cleaned, { title: getBaseName(file.name) });
      reportProgress(onProgress, 100, 'Cleaned formatting.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_clean.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Stripped custom styles and rebuilt clean DOCX (${computeTextStats(cleaned).words} words).`,
      });
    }

    case 'to-json': {
      const file = requireFile(0);
      const html = await docxToHtml(file);
      const text = await docxToPlainText(file);
      const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
      const headings = [...html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
        level: Number(m[1]),
        text: stripHtml(m[2]),
      }));
      const data = {
        fileName: file.name,
        stats: computeTextStats(text),
        headings,
        paragraphs,
      };
      const outFile = makeFileOutput(replaceExt(file.name, 'json'), JSON.stringify(data, null, 2), MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Converted to JSON.');
      return fileResult(outFile, {
        json: data,
        summary: `Converted ${file.name} to structured JSON (${paragraphs.length} paragraphs).`,
        stats: { Paragraphs: paragraphs.length, Headings: headings.length },
      });
    }

    case 'extract-links': {
      const file = requireFile(0);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      const links = new Set();
      const relsFile = zip.files['word/_rels/document.xml.rels'];
      if (relsFile) {
        const xml = await relsFile.async('string');
        for (const m of xml.matchAll(/Target="(https?:\/\/[^"]+)"/gi)) links.add(m[1]);
      }
      const text = await docxToPlainText(file);
      for (const m of text.matchAll(/https?:\/\/[^\s<>")]+/gi)) links.add(m[0]);
      const list = [...links];
      reportProgress(onProgress, 100, 'Extracted links.');
      return {
        kind: 'json',
        json: { count: list.length, links: list },
        text: list.join('\n'),
        summary: `Found ${list.length} hyperlink(s) in ${file.name}.`,
        stats: { Links: list.length },
      };
    }

    case 'extract-comments': {
      const file = requireFile(0);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      const commentsFile = zip.files['word/comments.xml'];
      const comments = [];
      if (commentsFile) {
        const xml = await commentsFile.async('string');
        for (const m of xml.matchAll(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/gi)) {
          const attrs = m[1];
          const author = attrs.match(/w:author="([^"]*)"/)?.[1] || 'Unknown';
          const date = attrs.match(/w:date="([^"]*)"/)?.[1] || '';
          const body = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          comments.push({ author, date, text: body });
        }
      }
      reportProgress(onProgress, 100, 'Extracted comments.');
      return {
        kind: 'json',
        json: { count: comments.length, comments },
        summary: `Extracted ${comments.length} comment(s) from ${file.name}.`,
        stats: { Comments: comments.length },
      };
    }

    case 'strip-headers-footers': {
      const file = requireFile(0);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      let removed = 0;
      for (const key of Object.keys(zip.files)) {
        if (/^word\/(header|footer)\d*\.xml$/i.test(key)) {
          zip.file(
            key,
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p/></w:hdr>'
          );
          removed++;
        }
      }
      const outBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      reportProgress(onProgress, 100, 'Headers & footers stripped.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_no_hf.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Cleared ${removed} header/footer XML part(s) in ${file.name}.`,
        stats: { 'Parts Cleared': removed },
      });
    }

    case 'fill-template': {
      const file = requireFile(0);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      let vars = {};
      if (typeof options.variables === 'string' && options.variables.trim()) {
        try {
          vars = JSON.parse(options.variables);
        } catch {
          for (const line of options.variables.split('\n')) {
            const idx = line.indexOf('=');
            if (idx > 0) vars[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
          }
        }
      } else if (options.variables && typeof options.variables === 'object') {
        vars = options.variables;
      }

      let replacements = 0;
      const docFile = zip.files['word/document.xml'];
      if (docFile) {
        let xml = await docFile.async('string');
        for (const [k, v] of Object.entries(vars)) {
          const pattern = new RegExp(`\\{\\{\\s*${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\}\\}`, 'g');
          const matches = xml.match(pattern);
          if (matches) replacements += matches.length;
          xml = xml.replace(pattern, escapeXml(String(v)));
        }
        zip.file('word/document.xml', xml);
      }
      const outBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      reportProgress(onProgress, 100, 'Template filled.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_filled.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Filled ${replacements} template placeholder(s).`,
        stats: { Replacements: replacements, Variables: Object.keys(vars).length },
      });
    }

    case 'watermark': {
      const file = requireFile(0);
      const wmText = String(options.text || options.watermarkText || 'CONFIDENTIAL');
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      const docFile = zip.files['word/document.xml'];
      if (docFile) {
        let xml = await docFile.async('string');
        const banner = `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="B0B0B0"/><w:sz w:val="36"/></w:rPr><w:t>${escapeXml(wmText)}</w:t></w:r></w:p>`;
        xml = xml.replace(/<w:body>/, `<w:body>${banner}`);
        zip.file('word/document.xml', xml);
      }
      const outBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      reportProgress(onProgress, 100, 'Watermark added.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_watermarked.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Added watermark "${wmText}" to ${file.name}.`,
        stats: { Watermark: wmText },
      });
    }

    case 'case-convert': {
      const file = requireFile(0);
      const mode = String(options.mode || options.caseType || 'upper').toLowerCase();
      const text = await docxToPlainText(file);
      const transformed = transformCase(text, mode);
      const outBytes = await createDocxFromText(transformed, { title: getBaseName(file.name) });
      reportProgress(onProgress, 100, 'Converted text case.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_${mode}.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Converted document text to ${mode} case.`,
      });
    }

    case 'compress': {
      const file = requireFile(0);
      const buf = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(buf);
      const outBytes = await zip.generateAsync({
        type: 'uint8array',
        compression: 'DEFLATE',
        compressionOptions: { level: 9 },
      });
      reportProgress(onProgress, 100, 'Compressed DOCX.');
      return fileResult(makeFileOutput(`${getBaseName(file.name)}_compressed.docx`, outBytes, MIME_TYPES.docx), {
        summary: `Re-compressed ${file.name}: ${formatBytes(buf.byteLength)} → ${formatBytes(outBytes.length)}.`,
      });
    }

    default:
      throw new Error(`Unsupported DOCX operation: ${operation}`);
  }
}

function transformCase(text, mode) {
  if (mode === 'upper' || mode === 'uppercase') return text.toUpperCase();
  if (mode === 'lower' || mode === 'lowercase') return text.toLowerCase();
  if (mode === 'title' || mode === 'titlecase') {
    return text.replace(/\b\w+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  }
  if (mode === 'sentence') {
    return text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
  }
  return text;
}
