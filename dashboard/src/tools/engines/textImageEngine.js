import {
  MIME_TYPES,
  computeTextStats,
  createDocxFromText,
  createPdfFromText,
  fileResult,
  formatBytes,
  getBaseName,
  getExt,
  getMimeForExt,
  htmlToMarkdown,
  makeFileOutput,
  markdownToHtml,
  readAsText,
  readAsUint8Array,
  replaceExt,
  reportProgress,
  rtfToPlainText,
  stripHtml,
  wrapHtmlDocument,
} from './shared.js';

async function getInputText(files, text) {
  if (text && String(text).trim()) return String(text);
  if (files[0]) return await readAsText(files[0]);
  return '';
}

function jsonToYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (/[:#\-\n]|^\s|\s$/.test(value) || value === '') return JSON.stringify(value);
    return value;
  }
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value
      .map((item) => {
        if (item && typeof item === 'object') {
          const nested = jsonToYaml(item, indent + 1);
          return `${pad}- ${nested.trimStart()}`;
        }
        return `${pad}- ${jsonToYaml(item, indent + 1)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value);
  if (!entries.length) return '{}';
  return entries
    .map(([k, v]) => {
      if (v && typeof v === 'object') {
        return `${pad}${k}:\n${jsonToYaml(v, indent + 1)}`;
      }
      return `${pad}${k}: ${jsonToYaml(v, indent + 1)}`;
    })
    .join('\n');
}

function parseSimpleYaml(yamlStr = '') {
  const lines = String(yamlStr).replace(/\r\n/g, '\n').split('\n');
  const root = {};
  const stack = [{ indent: -1, container: root }];

  const parseScalar = (val) => {
    const t = val.trim();
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null' || t === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1);
    }
    return t;
  };

  for (const rawLine of lines) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    const indent = rawLine.search(/\S/);
    const trimmed = rawLine.trim();

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1].container;

    if (trimmed.startsWith('- ')) {
      const val = trimmed.slice(2).trim();
      if (Array.isArray(parent)) {
        parent.push(parseScalar(val));
      } else {
        if (!Array.isArray(parent._items)) parent._items = [];
        parent._items.push(parseScalar(val));
      }
      continue;
    }

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx > 0) {
      const key = trimmed.slice(0, colonIdx).trim();
      const rest = trimmed.slice(colonIdx + 1).trim();
      if (rest === '') {
        const nextObj = {};
        parent[key] = nextObj;
        stack.push({ indent, container: nextObj });
      } else {
        parent[key] = parseScalar(rest);
      }
    }
  }
  return root;
}

function xmlToObject(xml = '') {
  const clean = String(xml)
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const parseNode = (str) => {
    const tagMatch = str.match(/^<([^\s/>]+)([^>]*)>([\s\S]*)<\/\1>$/);
    if (!tagMatch) return str.trim();
    const [, , , inner] = tagMatch;
    const trimmedInner = inner.trim();
    if (!trimmedInner.includes('<')) return trimmedInner;
    const obj = {};
    const childRe = /<([^\s/>]+)([^>]*)(?:\/>|>([\s\S]*?)<\/\1>)/g;
    let m;
    let found = false;
    while ((m = childRe.exec(trimmedInner)) !== null) {
      found = true;
      const key = m[1];
      const val = m[3] !== undefined ? parseNode(`<${key}>${m[3]}</${key}>`) : '';
      if (obj[key] !== undefined) {
        if (!Array.isArray(obj[key])) obj[key] = [obj[key]];
        obj[key].push(val);
      } else {
        obj[key] = val;
      }
    }
    return found ? obj : trimmedInner;
  };
  const rootMatch = clean.match(/^<([^\s/>]+)([^>]*)>([\s\S]*)<\/\1>$/);
  if (rootMatch) {
    return { [rootMatch[1]]: parseNode(clean) };
  }
  return { root: clean };
}

export async function runTextEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const baseName = files[0] ? getBaseName(files[0].name) : 'document';
  reportProgress(onProgress, 15, 'Processing text...');

  switch (op) {
    case 'md-to-html': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide Markdown text or upload a .md file.');
      const body = markdownToHtml(input);
      const html = wrapHtmlDocument(baseName, body);
      const outFile = makeFileOutput(`${baseName}.html`, html, MIME_TYPES.html);
      reportProgress(onProgress, 100, 'Converted Markdown to HTML.');
      return fileResult(outFile, { html, summary: `Converted Markdown to ${outFile.name}.` });
    }

    case 'html-to-md': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide HTML text or upload an .html file.');
      const md = htmlToMarkdown(input);
      const outFile = makeFileOutput(`${baseName}.md`, md, MIME_TYPES.md);
      reportProgress(onProgress, 100, 'Converted HTML to Markdown.');
      return fileResult(outFile, { text: md, summary: `Converted HTML to ${outFile.name}.` });
    }

    case 'md-to-pdf':
    case 'txt-to-pdf':
    case 'html-to-pdf': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide text or upload a file.');
      const plain = op === 'html-to-pdf' ? stripHtml(input) : input;
      const pdfBytes = await createPdfFromText(plain, { title: options.title || baseName });
      const outFile = makeFileOutput(`${baseName}.pdf`, pdfBytes, MIME_TYPES.pdf);
      reportProgress(onProgress, 100, 'Generated PDF.');
      return fileResult(outFile, { summary: `Generated ${outFile.name} (${formatBytes(outFile.size)}).` });
    }

    case 'txt-to-docx':
    case 'md-to-docx': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide text or upload a file.');
      const docxBytes = await createDocxFromText(input, { title: options.title || baseName });
      const outFile = makeFileOutput(`${baseName}.docx`, docxBytes, MIME_TYPES.docx);
      reportProgress(onProgress, 100, 'Generated DOCX.');
      return fileResult(outFile, { summary: `Generated ${outFile.name}.` });
    }

    case 'format-json': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide JSON text or upload a .json file.');
      const parsed = JSON.parse(input);
      const minify = options.minify === true || options.mode === 'minify';
      const indent = minify ? 0 : Math.min(8, Math.max(0, parseInt(options.indent ?? '2', 10) || 2));
      const formatted = JSON.stringify(parsed, null, minify ? undefined : indent);
      const outFile = makeFileOutput(`${baseName}_formatted.json`, formatted, MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Formatted JSON.');
      return fileResult(outFile, {
        text: formatted,
        json: parsed,
        summary: minify ? 'Minified JSON.' : `Formatted JSON with ${indent}-space indentation.`,
      });
    }

    case 'word-count': {
      const input = await getInputText(files, text);
      const s = computeTextStats(input);
      reportProgress(onProgress, 100, 'Counted text stats.');
      return {
        kind: 'report',
        json: s,
        summary: `${s.words} words, ${s.characters} characters, ${s.sentences} sentences (~${s.readingTimeMinutes} min read).`,
        stats: {
          Words: s.words,
          Characters: s.characters,
          'Chars (no spaces)': s.charactersNoSpaces,
          Sentences: s.sentences,
          Paragraphs: s.paragraphs,
          Lines: s.lines,
          'Reading Time': `${s.readingTimeMinutes} min`,
        },
      };
    }

    case 'case-convert': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide text to convert.');
      const mode = String(options.mode || options.caseType || 'upper').toLowerCase();
      let out = input;
      if (mode === 'upper' || mode === 'uppercase') out = input.toUpperCase();
      else if (mode === 'lower' || mode === 'lowercase') out = input.toLowerCase();
      else if (mode === 'title' || mode === 'titlecase') {
        out = input.replace(/\b\w+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
      } else if (mode === 'sentence') {
        out = input.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
      } else if (mode === 'camel') {
        out = input
          .toLowerCase()
          .replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase());
      } else if (mode === 'snake') {
        out = input
          .trim()
          .replace(/([a-z])([A-Z])/g, '$1_$2')
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .toLowerCase();
      } else if (mode === 'kebab') {
        out = input
          .trim()
          .replace(/([a-z])([A-Z])/g, '$1-$2')
          .replace(/[^a-zA-Z0-9]+/g, '-')
          .toLowerCase();
      }
      reportProgress(onProgress, 100, 'Converted case.');
      return {
        kind: 'text',
        text: out,
        files: [makeFileOutput(`${baseName}_${mode}.txt`, out, MIME_TYPES.txt)],
        summary: `Converted text to ${mode} case.`,
      };
    }

    case 'dedupe-lines': {
      const input = await getInputText(files, text);
      const lines = input.replace(/\r\n/g, '\n').split('\n');
      const seen = new Set();
      const unique = [];
      for (const l of lines) {
        const key = options.caseSensitive === false ? l.toLowerCase() : l;
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(l);
        }
      }
      const out = unique.join('\n');
      const removed = lines.length - unique.length;
      reportProgress(onProgress, 100, 'Deduplicated lines.');
      return {
        kind: 'text',
        text: out,
        files: [makeFileOutput(`${baseName}_deduped.txt`, out, MIME_TYPES.txt)],
        summary: `Removed ${removed} duplicate line(s); kept ${unique.length}.`,
        stats: { 'Original Lines': lines.length, 'Duplicates Removed': removed, 'Unique Lines': unique.length },
      };
    }

    case 'find-replace': {
      const input = await getInputText(files, text);
      const findStr = String(options.find || options.search || '');
      const replaceStr = String(options.replace ?? '');
      if (!findStr) throw new Error('Specify a search string.');
      const flags = options.caseSensitive ? 'g' : 'gi';
      const regex = options.useRegex
        ? new RegExp(findStr, flags)
        : new RegExp(findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
      const matches = input.match(regex);
      const count = matches ? matches.length : 0;
      const out = input.replace(regex, replaceStr);
      reportProgress(onProgress, 100, 'Replaced text.');
      return {
        kind: 'text',
        text: out,
        files: [makeFileOutput(`${baseName}_replaced.txt`, out, MIME_TYPES.txt)],
        summary: `Replaced ${count} match(es).`,
        stats: { Replacements: count },
      };
    }

    case 'clean-whitespace': {
      const input = await getInputText(files, text);
      const out = input
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      reportProgress(onProgress, 100, 'Cleaned whitespace.');
      return {
        kind: 'text',
        text: out,
        files: [makeFileOutput(`${baseName}_clean.txt`, out, MIME_TYPES.txt)],
        summary: `Normalized whitespace (${input.length} → ${out.length} characters).`,
      };
    }

    case 'csv-to-md': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide CSV text or upload a .csv file.');
      const XLSX = await import('xlsx');
      const wb = XLSX.read(input, { type: 'string' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      if (!rows.length) throw new Error('CSV is empty.');
      const header = rows[0].map((c) => String(c ?? ''));
      const md = [
        `| ${header.join(' | ')} |`,
        `| ${header.map(() => '---').join(' | ')} |`,
        ...rows.slice(1).map((r) => `| ${header.map((_, i) => String(r[i] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`),
      ].join('\n');
      const outFile = makeFileOutput(`${baseName}.md`, md, MIME_TYPES.md);
      reportProgress(onProgress, 100, 'Converted CSV to Markdown.');
      return fileResult(outFile, { text: md, summary: `Converted ${rows.length} CSV row(s) to Markdown table.` });
    }

    case 'json-to-yaml': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide JSON input.');
      const parsed = JSON.parse(input);
      const yaml = jsonToYaml(parsed);
      const outFile = makeFileOutput(`${baseName}.yaml`, yaml, MIME_TYPES.yaml);
      reportProgress(onProgress, 100, 'Converted JSON to YAML.');
      return fileResult(outFile, { text: yaml, summary: `Converted JSON to YAML.` });
    }

    case 'yaml-to-json': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide YAML input.');
      const parsed = parseSimpleYaml(input);
      const jsonStr = JSON.stringify(parsed, null, 2);
      const outFile = makeFileOutput(`${baseName}.json`, jsonStr, MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Converted YAML to JSON.');
      return fileResult(outFile, { text: jsonStr, json: parsed, summary: `Converted YAML to JSON.` });
    }

    case 'xml-to-json': {
      const input = await getInputText(files, text);
      if (!input) throw new Error('Provide XML input.');
      const parsed = xmlToObject(input);
      const jsonStr = JSON.stringify(parsed, null, 2);
      const outFile = makeFileOutput(`${baseName}.json`, jsonStr, MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Converted XML to JSON.');
      return fileResult(outFile, { text: jsonStr, json: parsed, summary: `Converted XML to JSON.` });
    }

    case 'html-to-text': {
      const input = await getInputText(files, text);
      const plain = stripHtml(input);
      const outFile = makeFileOutput(`${baseName}.txt`, plain, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'Extracted text from HTML.');
      return fileResult(outFile, { text: plain, summary: `Stripped HTML tags (${computeTextStats(plain).words} words).` });
    }

    case 'rtf-to-text': {
      const input = await getInputText(files, text);
      const plain = rtfToPlainText(input);
      const outFile = makeFileOutput(`${baseName}.txt`, plain, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'Extracted text from RTF.');
      return fileResult(outFile, { text: plain, summary: `Extracted plain text from RTF.` });
    }

    case 'base64-to-file': {
      const raw = (await getInputText(files, text)).trim();
      if (!raw) throw new Error('Paste a Base64 string or data URL.');
      let mime = options.mimeType || 'application/octet-stream';
      let b64 = raw;
      const dataUrlMatch = raw.match(/^data:([^;]+);base64,(.+)$/s);
      if (dataUrlMatch) {
        mime = dataUrlMatch[1];
        b64 = dataUrlMatch[2];
      }
      const binary = atob(b64.replace(/\s+/g, ''));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const extFromMime = Object.entries(MIME_TYPES).find(([, m]) => m.split(';')[0] === mime)?.[0] || 'bin';
      const outName = options.fileName || `decoded.${extFromMime}`;
      const outFile = makeFileOutput(outName, bytes, mime);
      reportProgress(onProgress, 100, 'Decoded Base64.');
      return fileResult(outFile, { summary: `Decoded Base64 into ${outName} (${formatBytes(bytes.length)}).` });
    }

    default:
      throw new Error(`Unsupported text operation: ${operation}`);
  }
}

async function loadImageBitmapOrElement(file) {
  if (typeof document === 'undefined') {
    return null;
  }
  const url = URL.createObjectURL(file instanceof Blob ? file : new Blob([await readAsUint8Array(file)]));
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image in browser.'));
      el.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function runImageEngine(operation, { files = [], options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const requireFile = (idx = 0) => {
    if (!files[idx]) throw new Error('Please upload an image file to continue.');
    return files[idx];
  };

  reportProgress(onProgress, 10, 'Loading image processor...');

  if (op === 'to-pdf') {
    const { runPdfEngine } = await import('./pdfEngine.js');
    return await runPdfEngine('images-to-pdf', { files, options, onProgress });
  }

  if (op === 'to-base64') {
    const file = requireFile(0);
    const bytes = await readAsUint8Array(file);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const mime = file.type || getMimeForExt(getExt(file.name));
    const dataUrl = `data:${mime};base64,${btoa(binary)}`;
    reportProgress(onProgress, 100, 'Encoded to Base64.');
    return {
      kind: 'text',
      text: dataUrl,
      summary: `Encoded ${file.name} (${formatBytes(bytes.length)}) to Base64 data URI.`,
      stats: { 'Original Size': formatBytes(bytes.length), 'Base64 Length': dataUrl.length },
    };
  }

  const file = requireFile(0);
  const base = getBaseName(file.name);
  const img = await loadImageBitmapOrElement(file);

  if (!img) {
    // Headless Node fallback
    const bytes = await readAsUint8Array(file);
    const targetExt = options.format || (op === 'svg-to-png' ? 'png' : getExt(file.name) || 'png');
    const outFile = makeFileOutput(`${base}_${op}.${targetExt}`, bytes, getMimeForExt(targetExt));
    return fileResult(outFile, {
      summary: `Processed ${file.name} (Canvas raster operations require a browser environment).`,
      warnings: ['Canvas pixel processing runs in browser environments; returned original bytes in headless mode.'],
    });
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;
  let outExt = getExt(file.name) || 'png';
  let quality = Math.min(1, Math.max(0.1, Number(options.quality ?? 0.85)));

  switch (op) {
    case 'convert':
    case 'svg-to-png': {
      outExt = op === 'svg-to-png' ? 'png' : String(options.format || 'png').toLowerCase();
      if (outExt === 'jpeg') outExt = 'jpg';
      canvas.width = targetW;
      canvas.height = targetH;
      if (outExt === 'jpg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      break;
    }

    case 'compress':
    case 'strip-exif': {
      outExt = op === 'compress' ? (options.format || 'jpg') : (getExt(file.name) === 'png' ? 'png' : 'jpg');
      if (outExt === 'jpeg') outExt = 'jpg';
      canvas.width = targetW;
      canvas.height = targetH;
      if (outExt === 'jpg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      if (op === 'compress') quality = Math.min(0.95, Math.max(0.1, Number(options.quality ?? 0.72)));
      break;
    }

    case 'resize': {
      const reqW = parseInt(options.width || '0', 10);
      const reqH = parseInt(options.height || '0', 10);
      if (reqW > 0 && reqH > 0) {
        targetW = reqW;
        targetH = reqH;
      } else if (reqW > 0) {
        targetH = Math.max(1, Math.round((targetH * reqW) / targetW));
        targetW = reqW;
      } else if (reqH > 0) {
        targetW = Math.max(1, Math.round((targetW * reqH) / targetH));
        targetH = reqH;
      } else {
        targetW = Math.max(1, Math.round(targetW * 0.5));
        targetH = Math.max(1, Math.round(targetH * 0.5));
      }
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.drawImage(img, 0, 0, targetW, targetH);
      break;
    }

    case 'rotate': {
      const deg = ((parseInt(options.angle || '90', 10) || 90) % 360 + 360) % 360;
      const swap = deg === 90 || deg === 270;
      canvas.width = swap ? targetH : targetW;
      canvas.height = swap ? targetW : targetH;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.drawImage(img, -targetW / 2, -targetH / 2);
      break;
    }

    case 'grayscale': {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.filter = 'grayscale(100%)';
      ctx.drawImage(img, 0, 0, targetW, targetH);
      break;
    }

    case 'watermark': {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const wm = String(options.text || 'DriveUnify');
      const size = Math.max(18, Math.round(Math.min(targetW, targetH) * 0.06));
      ctx.save();
      ctx.font = `bold ${size}px sans-serif`;
      ctx.fillStyle = `rgba(255, 255, 255, ${Number(options.opacity ?? 0.55)})`;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 2;
      ctx.textAlign = 'center';
      ctx.translate(targetW / 2, targetH / 2);
      ctx.rotate(-Math.PI / 8);
      ctx.strokeText(wm, 0, 0);
      ctx.fillText(wm, 0, 0);
      ctx.restore();
      break;
    }

    case 'crop': {
      const x = Math.max(0, parseInt(options.x ?? '0', 10) || 0);
      const y = Math.max(0, parseInt(options.y ?? '0', 10) || 0);
      const w = Math.min(targetW - x, parseInt(options.width || String(Math.round(targetW * 0.8)), 10) || targetW);
      const h = Math.min(targetH - y, parseInt(options.height || String(Math.round(targetH * 0.8)), 10) || targetH);
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      ctx.drawImage(img, x, y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      break;
    }

    default:
      throw new Error(`Unsupported image operation: ${operation}`);
  }

  const outMime = getMimeForExt(outExt);
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, outMime, outExt === 'png' ? undefined : quality)
  );
  const outName = op === 'convert' || op === 'svg-to-png' ? replaceExt(file.name, outExt) : `${base}_${op}.${outExt}`;
  const outFile = makeFileOutput(outName, blob, outMime);
  reportProgress(onProgress, 100, 'Image processed.');
  return fileResult(outFile, {
    summary: `Processed ${file.name} → ${outName} (${canvas.width}×${canvas.height}, ${formatBytes(outFile.size)}).`,
    stats: { Dimensions: `${canvas.width} × ${canvas.height}`, Format: outExt.toUpperCase() },
  });
}
