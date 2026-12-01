import {
  MIME_TYPES,
  createDocxFromText,
  createPdfFromText,
  escapeHtml,
  fileResult,
  filesResult,
  formatBytes,
  getBaseName,
  getExt,
  getMimeForExt,
  makeFileOutput,
  readAsArrayBuffer,
  replaceExt,
  reportProgress,
  wrapHtmlDocument,
} from './shared.js';

async function parsePptxSlides(file) {
  const JSZip = (await import('jszip')).default;
  const buf = await readAsArrayBuffer(file);
  const zip = await JSZip.loadAsync(buf);

  const slideKeys = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const slides = [];
  for (let i = 0; i < slideKeys.length; i++) {
    const key = slideKeys[i];
    const xml = await zip.files[key].async('string');
    const paragraphs = [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi)]
      .map((m) =>
        [...m[1].matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)]
          .map((t) => t[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"))
          .join('')
          .trim()
      )
      .filter(Boolean);

    const numMatch = key.match(/slide(\d+)\.xml$/i);
    const slideNumber = numMatch ? Number(numMatch[1]) : i + 1;
    const notesKey = `ppt/notesSlides/notesSlide${slideNumber}.xml`;
    let notes = '';
    if (zip.files[notesKey]) {
      const nXml = await zip.files[notesKey].async('string');
      notes = [...nXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)]
        .map((t) => t[1])
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    slides.push({
      slideNumber,
      title: paragraphs[0] || `Slide ${slideNumber}`,
      body: paragraphs.slice(1),
      text: paragraphs.join('\n'),
      notes,
    });
  }

  return { zip, slides };
}

export async function runPptxEngine(operation, { files = [], options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const requireFile = (idx = 0) => {
    if (!files[idx]) throw new Error('Please upload a PPTX presentation to continue.');
    return files[idx];
  };

  reportProgress(onProgress, 10, 'Loading presentation engine...');

  switch (op) {
    case 'to-pdf': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const text = slides.map((s) => `## Slide ${s.slideNumber}: ${s.title}\n${s.body.join('\n')}`).join('\n\n');
      const pdfBytes = await createPdfFromText(text, { title: getBaseName(file.name) });
      const outFile = makeFileOutput(replaceExt(file.name, 'pdf'), pdfBytes, MIME_TYPES.pdf);
      reportProgress(onProgress, 100, 'Converted PPTX to PDF.');
      return fileResult(outFile, {
        summary: `Converted ${slides.length} slide(s) to ${outFile.name}.`,
        stats: { Slides: slides.length },
      });
    }

    case 'to-text': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const text = slides.map((s) => `--- Slide ${s.slideNumber} ---\n${s.text}`).join('\n\n');
      const outFile = makeFileOutput(replaceExt(file.name, 'txt'), text, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'Extracted slide text.');
      return fileResult(outFile, {
        text,
        summary: `Extracted text from ${slides.length} slide(s).`,
        stats: { Slides: slides.length },
      });
    }

    case 'to-markdown': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const md = slides
        .map((s) => `## Slide ${s.slideNumber}: ${s.title}\n\n${s.body.map((b) => `- ${b}`).join('\n')}`)
        .join('\n\n---\n\n');
      const outFile = makeFileOutput(replaceExt(file.name, 'md'), md, MIME_TYPES.md);
      reportProgress(onProgress, 100, 'Converted PPTX to Markdown.');
      return fileResult(outFile, {
        text: md,
        summary: `Converted ${slides.length} slide(s) to Markdown.`,
        stats: { Slides: slides.length },
      });
    }

    case 'to-html': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const body = slides
        .map(
          (s) =>
            `<section style="border:1px solid #e5e7eb;border-radius:10px;padding:24px;margin:20px 0;"><h2>Slide ${s.slideNumber}: ${escapeHtml(s.title)}</h2><ul>${s.body
              .map((b) => `<li>${escapeHtml(b)}</li>`)
              .join('')}</ul></section>`
        )
        .join('\n');
      const html = wrapHtmlDocument(getBaseName(file.name), body);
      const outFile = makeFileOutput(replaceExt(file.name, 'html'), html, MIME_TYPES.html);
      reportProgress(onProgress, 100, 'Converted PPTX to HTML.');
      return fileResult(outFile, { html, summary: `Converted ${slides.length} slide(s) to HTML.` });
    }

    case 'to-docx': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const text = slides.map((s) => `## Slide ${s.slideNumber}: ${s.title}\n${s.body.join('\n')}`).join('\n\n');
      const docxBytes = await createDocxFromText(text, { title: getBaseName(file.name) });
      const outFile = makeFileOutput(replaceExt(file.name, 'docx'), docxBytes, MIME_TYPES.docx);
      reportProgress(onProgress, 100, 'Converted PPTX to DOCX.');
      return fileResult(outFile, {
        summary: `Converted ${slides.length} slide(s) into Word document ${outFile.name}.`,
        stats: { Slides: slides.length },
      });
    }

    case 'to-json': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const data = { fileName: file.name, slideCount: slides.length, slides };
      const outFile = makeFileOutput(replaceExt(file.name, 'json'), JSON.stringify(data, null, 2), MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Converted PPTX to JSON.');
      return fileResult(outFile, { json: data, summary: `Exported ${slides.length} slide(s) to JSON.` });
    }

    case 'to-csv': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const rows = [
        'Slide,Title,Body,Notes',
        ...slides.map((s) =>
          [s.slideNumber, s.title, s.body.join(' | '), s.notes]
            .map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`)
            .join(',')
        ),
      ];
      const csv = rows.join('\n');
      const outFile = makeFileOutput(replaceExt(file.name, 'csv'), csv, MIME_TYPES.csv);
      reportProgress(onProgress, 100, 'Exported slides to CSV.');
      return fileResult(outFile, { text: csv, summary: `Exported ${slides.length} slide(s) to CSV.` });
    }

    case 'extract-notes': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const withNotes = slides.filter((s) => s.notes);
      const text = slides.map((s) => `Slide ${s.slideNumber} (${s.title}):\n${s.notes || '(No speaker notes)'}`).join('\n\n');
      const outFile = makeFileOutput(`${getBaseName(file.name)}_notes.txt`, text, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'Extracted speaker notes.');
      return fileResult(outFile, {
        text,
        summary: `Extracted speaker notes from ${withNotes.length} of ${slides.length} slide(s).`,
        stats: { Slides: slides.length, 'Slides With Notes': withNotes.length },
      });
    }

    case 'extract-images': {
      const file = requireFile(0);
      const { zip } = await parsePptxSlides(file);
      const mediaKeys = Object.keys(zip.files).filter((k) => k.startsWith('ppt/media/') && !zip.files[k].dir);
      if (!mediaKeys.length) {
        return { kind: 'report', json: { mediaFound: 0 }, summary: `No embedded media found in ${file.name}.`, stats: { Media: 0 } };
      }
      const outputs = [];
      for (const key of mediaKeys) {
        const name = key.split('/').pop();
        const data = await zip.files[key].async('uint8array');
        outputs.push(makeFileOutput(name, data, getMimeForExt(getExt(name))));
      }
      reportProgress(onProgress, 100, 'Extracted media.');
      return filesResult(outputs, {
        summary: `Extracted ${outputs.length} media file(s) from ${file.name}.`,
        stats: { 'Media Files': outputs.length },
      });
    }

    case 'extract-links': {
      const file = requireFile(0);
      const { zip, slides } = await parsePptxSlides(file);
      const links = new Set();
      for (const key of Object.keys(zip.files)) {
        if (/^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/i.test(key)) {
          const xml = await zip.files[key].async('string');
          for (const m of xml.matchAll(/Target="(https?:\/\/[^"]+)"/gi)) links.add(m[1]);
        }
      }
      for (const s of slides) {
        for (const m of s.text.matchAll(/https?:\/\/[^\s<>")]+/gi)) links.add(m[0]);
      }
      const list = [...links];
      reportProgress(onProgress, 100, 'Extracted links.');
      return {
        kind: 'json',
        json: { count: list.length, links: list },
        text: list.join('\n'),
        summary: `Found ${list.length} link(s) across ${slides.length} slide(s).`,
        stats: { Links: list.length },
      };
    }

    case 'extract-comments': {
      const file = requireFile(0);
      const { zip } = await parsePptxSlides(file);
      const comments = [];
      for (const key of Object.keys(zip.files)) {
        if (/^ppt\/comments\/comment\d+\.xml$/i.test(key)) {
          const xml = await zip.files[key].async('string');
          for (const m of xml.matchAll(/<p:text>([\s\S]*?)<\/p:text>/gi)) {
            comments.push({ source: key.split('/').pop(), text: m[1].trim() });
          }
        }
      }
      reportProgress(onProgress, 100, 'Extracted comments.');
      return {
        kind: 'json',
        json: { count: comments.length, comments },
        summary: `Extracted ${comments.length} slide comment(s) from ${file.name}.`,
        stats: { Comments: comments.length },
      };
    }

    case 'outline': {
      const file = requireFile(0);
      const { slides } = await parsePptxSlides(file);
      const outline = slides.map((s) => `${s.slideNumber}. ${s.title}`).join('\n');
      reportProgress(onProgress, 100, 'Generated outline.');
      return {
        kind: 'text',
        text: outline,
        summary: `Generated outline for ${slides.length} slide(s).`,
        stats: { Slides: slides.length },
      };
    }

    case 'inspect': {
      const file = requireFile(0);
      const { zip, slides } = await parsePptxSlides(file);
      const mediaCount = Object.keys(zip.files).filter((k) => k.startsWith('ppt/media/') && !zip.files[k].dir).length;
      const report = {
        fileName: file.name,
        fileSize: formatBytes(file.size || 0),
        slideCount: slides.length,
        mediaCount,
        slidesWithNotes: slides.filter((s) => s.notes).length,
        titles: slides.map((s) => ({ slide: s.slideNumber, title: s.title })),
      };
      reportProgress(onProgress, 100, 'Inspected PPTX.');
      return {
        kind: 'json',
        json: report,
        summary: `${file.name}: ${slides.length} slide(s), ${mediaCount} media asset(s).`,
        stats: { Slides: slides.length, Media: mediaCount, 'With Notes': report.slidesWithNotes },
      };
    }

    case 'merge': {
      if (files.length < 2) throw new Error('Upload at least 2 PPTX decks to merge.');
      const PptxGenJS = (await import('pptxgenjs')).default;
      const pptx = new PptxGenJS();
      pptx.title = options.title || 'Merged Presentation';
      let totalSlides = 0;
      for (const f of files) {
        const { slides } = await parsePptxSlides(f);
        for (const s of slides) {
          const slide = pptx.addSlide();
          slide.addText(s.title, { x: 0.5, y: 0.4, w: 9, h: 0.7, fontSize: 22, bold: true, color: '111827' });
          if (s.body.length) {
            slide.addText(s.body.join('\n'), { x: 0.5, y: 1.3, w: 9, h: 4.0, fontSize: 14, color: '374151', valign: 'top' });
          }
          if (s.notes) slide.addNotes(s.notes);
          totalSlides++;
        }
      }
      const data = await pptx.write({ outputType: 'uint8array' });
      const outFile = makeFileOutput(`${getBaseName(files[0].name)}_merged.pptx`, data, MIME_TYPES.pptx);
      reportProgress(onProgress, 100, 'Merged decks.');
      return fileResult(outFile, {
        summary: `Merged ${files.length} decks (${totalSlides} total slides) into ${outFile.name}.`,
        stats: { Decks: files.length, Slides: totalSlides },
      });
    }

    case 'search': {
      const file = requireFile(0);
      const query = String(options.query || options.search || '').trim();
      if (!query) throw new Error('Enter a search term.');
      const { slides } = await parsePptxSlides(file);
      const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), options.caseSensitive ? 'g' : 'gi');
      const hits = slides
        .filter((s) => regex.test(s.text) || regex.test(s.notes))
        .map((s) => ({ slide: s.slideNumber, title: s.title, preview: s.text.slice(0, 240) }));
      reportProgress(onProgress, 100, 'Search complete.');
      return {
        kind: 'json',
        json: { query, matchCount: hits.length, matches: hits },
        summary: `Found "${query}" on ${hits.length} of ${slides.length} slide(s).`,
        stats: { Matches: hits.length, 'Total Slides': slides.length },
      };
    }

    default:
      throw new Error(`Unsupported PPTX operation: ${operation}`);
  }
}
