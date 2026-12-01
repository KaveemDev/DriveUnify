import {
  MIME_TYPES,
  createPdfFromText,
  fileResult,
  filesResult,
  formatBytes,
  getBaseName,
  makeFileOutput,
  readAsArrayBuffer,
  readAsText,
  replaceExt,
  reportProgress,
  wrapHtmlDocument,
} from './shared.js';

async function loadWorkbook(file) {
  const XLSX = await import('xlsx');
  const buf = await readAsArrayBuffer(file);
  const wb = XLSX.read(buf, { type: 'array' });
  return { XLSX, wb };
}

function getFirstSheetData(XLSX, wb, sheetName) {
  const name = sheetName && wb.Sheets[sheetName] ? sheetName : wb.SheetNames[0];
  const ws = wb.Sheets[name];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  return { name, ws, rows };
}

function writeWorkbookOutput(XLSX, wb, fileName) {
  const arr = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return makeFileOutput(fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`, new Uint8Array(arr), MIME_TYPES.xlsx);
}

export async function runExcelEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const XLSX = await import('xlsx');
  const requireFile = (idx = 0) => {
    if (!files[idx]) throw new Error('Please upload a spreadsheet file to continue.');
    return files[idx];
  };

  reportProgress(onProgress, 10, 'Loading spreadsheet engine...');

  switch (op) {
    case 'to-csv': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, ws } = getFirstSheetData(XLSX, wb, options.sheetName);
      const csv = XLSX.utils.sheet_to_csv(ws, { FS: options.delimiter || ',' });
      const outFile = makeFileOutput(replaceExt(file.name, 'csv'), csv, MIME_TYPES.csv);
      reportProgress(onProgress, 100, 'Converted to CSV.');
      return fileResult(outFile, {
        text: csv.slice(0, 15000),
        summary: `Exported sheet "${name}" to ${outFile.name}.`,
        stats: { Sheet: name },
      });
    }

    case 'to-tsv': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, ws } = getFirstSheetData(XLSX, wb, options.sheetName);
      const tsv = XLSX.utils.sheet_to_csv(ws, { FS: '\t' });
      const outFile = makeFileOutput(replaceExt(file.name, 'tsv'), tsv, MIME_TYPES.tsv);
      reportProgress(onProgress, 100, 'Converted to TSV.');
      return fileResult(outFile, {
        text: tsv.slice(0, 15000),
        summary: `Exported sheet "${name}" to TSV.`,
        stats: { Sheet: name },
      });
    }

    case 'csv-to-xlsx': {
      const raw = files[0] ? await readAsText(files[0]) : text;
      if (!raw) throw new Error('Provide a CSV file or CSV text.');
      const wb = XLSX.read(raw, { type: 'string' });
      const outName = files[0] ? replaceExt(files[0].name, 'xlsx') : 'converted.xlsx';
      const outFile = writeWorkbookOutput(XLSX, wb, outName);
      reportProgress(onProgress, 100, 'Converted CSV to XLSX.');
      return fileResult(outFile, { summary: `Converted CSV into ${outFile.name}.` });
    }

    case 'to-json':
    case 'csv-to-json': {
      let wb;
      let baseName = 'data';
      if (files[0]) {
        baseName = getBaseName(files[0].name);
        wb = (await loadWorkbook(files[0])).wb;
      } else if (text) {
        wb = XLSX.read(text, { type: 'string' });
      } else {
        throw new Error('Upload a spreadsheet/CSV file or enter CSV text.');
      }
      const { name, ws } = getFirstSheetData(XLSX, wb, options.sheetName);
      const data = XLSX.utils.sheet_to_json(ws, { defval: '' });
      const jsonStr = JSON.stringify(data, null, 2);
      const outFile = makeFileOutput(`${baseName}.json`, jsonStr, MIME_TYPES.json);
      reportProgress(onProgress, 100, 'Converted to JSON.');
      return fileResult(outFile, {
        json: data,
        summary: `Converted ${data.length} row(s) from "${name}" to JSON.`,
        stats: { Rows: data.length, Sheet: name },
      });
    }

    case 'json-to-xlsx': {
      const raw = files[0] ? await readAsText(files[0]) : text;
      if (!raw) throw new Error('Provide a JSON file or JSON array text.');
      const parsed = JSON.parse(raw);
      const rows = Array.isArray(parsed) ? parsed : [parsed];
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      const outName = files[0] ? replaceExt(files[0].name, 'xlsx') : 'data.xlsx';
      const outFile = writeWorkbookOutput(XLSX, wb, outName);
      reportProgress(onProgress, 100, 'Converted JSON to XLSX.');
      return fileResult(outFile, {
        summary: `Converted ${rows.length} JSON record(s) into ${outFile.name}.`,
        stats: { Records: rows.length },
      });
    }

    case 'json-to-csv': {
      const raw = files[0] ? await readAsText(files[0]) : text;
      if (!raw) throw new Error('Provide a JSON file or JSON array.');
      const parsed = JSON.parse(raw);
      const rows = Array.isArray(parsed) ? parsed : [parsed];
      const ws = XLSX.utils.json_to_sheet(rows);
      const csv = XLSX.utils.sheet_to_csv(ws);
      const outName = files[0] ? replaceExt(files[0].name, 'csv') : 'data.csv';
      const outFile = makeFileOutput(outName, csv, MIME_TYPES.csv);
      reportProgress(onProgress, 100, 'Converted JSON to CSV.');
      return fileResult(outFile, {
        text: csv.slice(0, 15000),
        summary: `Converted ${rows.length} JSON record(s) to CSV.`,
        stats: { Records: rows.length },
      });
    }

    case 'tsv-to-csv': {
      const raw = files[0] ? await readAsText(files[0]) : text;
      if (!raw) throw new Error('Provide a TSV file or text.');
      const wb = XLSX.read(raw, { type: 'string', FS: '\t' });
      const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
      const outFile = makeFileOutput(files[0] ? replaceExt(files[0].name, 'csv') : 'converted.csv', csv, MIME_TYPES.csv);
      reportProgress(onProgress, 100, 'Converted TSV to CSV.');
      return fileResult(outFile, { text: csv.slice(0, 15000), summary: `Converted TSV to ${outFile.name}.` });
    }

    case 'csv-to-tsv': {
      const raw = files[0] ? await readAsText(files[0]) : text;
      if (!raw) throw new Error('Provide a CSV file or text.');
      const wb = XLSX.read(raw, { type: 'string' });
      const tsv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: '\t' });
      const outFile = makeFileOutput(files[0] ? replaceExt(files[0].name, 'tsv') : 'converted.tsv', tsv, MIME_TYPES.tsv);
      reportProgress(onProgress, 100, 'Converted CSV to TSV.');
      return fileResult(outFile, { text: tsv.slice(0, 15000), summary: `Converted CSV to ${outFile.name}.` });
    }

    case 'to-pdf': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const textParts = wb.SheetNames.map((name) => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
        return `## ${name}\n${rows.map((r) => r.join(' | ')).join('\n')}`;
      });
      const pdfBytes = await createPdfFromText(textParts.join('\n\n'), { title: getBaseName(file.name), fontSize: 9 });
      const outFile = makeFileOutput(replaceExt(file.name, 'pdf'), pdfBytes, MIME_TYPES.pdf);
      reportProgress(onProgress, 100, 'Converted spreadsheet to PDF.');
      return fileResult(outFile, {
        summary: `Exported ${wb.SheetNames.length} sheet(s) to ${outFile.name}.`,
        stats: { Sheets: wb.SheetNames.length },
      });
    }

    case 'to-html': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const tables = wb.SheetNames.map((n) => `<h2>${n}</h2>\n${XLSX.utils.sheet_to_html(wb.Sheets[n])}`).join('\n');
      const html = wrapHtmlDocument(getBaseName(file.name), tables);
      const outFile = makeFileOutput(replaceExt(file.name, 'html'), html, MIME_TYPES.html);
      reportProgress(onProgress, 100, 'Converted to HTML.');
      return fileResult(outFile, { html, summary: `Exported ${wb.SheetNames.length} sheet(s) to HTML.` });
    }

    case 'to-markdown': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      if (!rows.length) throw new Error('Sheet is empty.');
      const header = rows[0].map((c) => String(c ?? ''));
      const sep = header.map(() => '---');
      const body = rows.slice(1).map((r) => header.map((_, i) => String(r[i] ?? '').replace(/\|/g, '\\|')));
      const md = [
        `| ${header.join(' | ')} |`,
        `| ${sep.join(' | ')} |`,
        ...body.map((r) => `| ${r.join(' | ')} |`),
      ].join('\n');
      const outFile = makeFileOutput(replaceExt(file.name, 'md'), md, MIME_TYPES.md);
      reportProgress(onProgress, 100, 'Converted to Markdown table.');
      return fileResult(outFile, {
        text: md,
        summary: `Converted "${name}" (${rows.length} rows) to Markdown table.`,
      });
    }

    case 'merge': {
      if (files.length < 2) throw new Error('Upload at least 2 spreadsheets to merge.');
      const outWb = XLSX.utils.book_new();
      const mode = options.mode || 'sheets';
      if (mode === 'append-rows') {
        let allRows = [];
        for (let i = 0; i < files.length; i++) {
          const { wb } = await loadWorkbook(files[i]);
          const { rows } = getFirstSheetData(XLSX, wb);
          if (i === 0) allRows.push(...rows);
          else allRows.push(...rows.slice(1));
        }
        XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(allRows), 'Merged');
      } else {
        const used = new Set();
        for (const f of files) {
          const { wb } = await loadWorkbook(f);
          for (const sName of wb.SheetNames) {
            let target = `${getBaseName(f.name)}_${sName}`.slice(0, 31);
            let idx = 2;
            while (used.has(target)) {
              target = `${sName.slice(0, 27)}_${idx++}`;
            }
            used.add(target);
            XLSX.utils.book_append_sheet(outWb, wb.Sheets[sName], target);
          }
        }
      }
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(files[0].name)}_merged.xlsx`);
      reportProgress(onProgress, 100, 'Merged spreadsheets.');
      return fileResult(outFile, {
        summary: `Merged ${files.length} workbooks into ${outFile.name} (${outWb.SheetNames.length} sheet(s)).`,
        stats: { 'Input Files': files.length, 'Output Sheets': outWb.SheetNames.length },
      });
    }

    case 'split': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const base = getBaseName(file.name);
      const outputs = wb.SheetNames.map((name) => {
        const single = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(single, wb.Sheets[name], name);
        return writeWorkbookOutput(XLSX, single, `${base}_${name.replace(/[^\w-]+/g, '_')}.xlsx`);
      });
      reportProgress(onProgress, 100, 'Split sheets.');
      return filesResult(outputs, {
        summary: `Split ${file.name} into ${outputs.length} separate workbook(s).`,
        stats: { Sheets: outputs.length },
      });
    }

    case 'deduplicate': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      const seen = new Set();
      const unique = [];
      for (const row of rows) {
        const key = JSON.stringify(row);
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(row);
        }
      }
      const removed = rows.length - unique.length;
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(unique), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_deduped.xlsx`);
      reportProgress(onProgress, 100, 'Removed duplicates.');
      return fileResult(outFile, {
        summary: `Removed ${removed} duplicate row(s). ${unique.length} unique row(s) kept.`,
        stats: { 'Original Rows': rows.length, 'Duplicates Removed': removed, 'Remaining Rows': unique.length },
      });
    }

    case 'clean-empty': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      const cleaned = rows.filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
      const removed = rows.length - cleaned.length;
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(cleaned), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_cleaned.xlsx`);
      reportProgress(onProgress, 100, 'Removed empty rows.');
      return fileResult(outFile, {
        summary: `Removed ${removed} empty row(s) from "${name}".`,
        stats: { 'Removed Rows': removed, 'Remaining Rows': cleaned.length },
      });
    }

    case 'stats': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      if (rows.length < 2) {
        return { kind: 'report', json: { sheet: name, rowCount: rows.length, columns: {} }, summary: 'Not enough rows for column statistics.' };
      }
      const headers = rows[0].map((h, i) => String(h || `Col_${i + 1}`));
      const colStats = {};
      headers.forEach((h, colIdx) => {
        const vals = rows.slice(1).map((r) => r[colIdx]).filter((v) => v !== '' && v !== null && v !== undefined);
        const nums = vals.map(Number).filter((n) => !Number.isNaN(n));
        if (nums.length > 0 && nums.length >= vals.length * 0.5) {
          const sum = nums.reduce((a, b) => a + b, 0);
          colStats[h] = {
            type: 'numeric',
            count: nums.length,
            sum: Number(sum.toFixed(4)),
            mean: Number((sum / nums.length).toFixed(4)),
            min: Math.min(...nums),
            max: Math.max(...nums),
          };
        } else {
          colStats[h] = {
            type: 'text',
            nonEmpty: vals.length,
            unique: new Set(vals.map(String)).size,
          };
        }
      });
      reportProgress(onProgress, 100, 'Computed stats.');
      return {
        kind: 'report',
        json: { sheet: name, dataRows: rows.length - 1, columns: colStats },
        summary: `Computed summary statistics for ${headers.length} column(s) across ${rows.length - 1} data rows.`,
        stats: { Sheet: name, Rows: rows.length - 1, Columns: headers.length },
      };
    }

    case 'sort': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      if (rows.length < 2) throw new Error('Sheet has fewer than 2 rows.');
      const header = rows[0];
      const colSpec = options.column ?? '0';
      let colIdx = parseInt(String(colSpec), 10);
      if (Number.isNaN(colIdx)) {
        colIdx = header.findIndex((h) => String(h).toLowerCase() === String(colSpec).toLowerCase());
      }
      if (colIdx < 0 || colIdx >= header.length) colIdx = 0;
      const desc = String(options.direction || 'asc').toLowerCase() === 'desc';
      const sorted = rows.slice(1).sort((a, b) => {
        const va = a[colIdx] ?? '';
        const vb = b[colIdx] ?? '';
        const na = Number(va);
        const nb = Number(vb);
        const cmp = !Number.isNaN(na) && !Number.isNaN(nb) && va !== '' && vb !== ''
          ? na - nb
          : String(va).localeCompare(String(vb), undefined, { numeric: true });
        return desc ? -cmp : cmp;
      });
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet([header, ...sorted]), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_sorted.xlsx`);
      reportProgress(onProgress, 100, 'Sorted rows.');
      return fileResult(outFile, {
        summary: `Sorted ${sorted.length} row(s) by "${header[colIdx] || `Column ${colIdx + 1}`}" (${desc ? 'DESC' : 'ASC'}).`,
      });
    }

    case 'filter': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      const query = String(options.query || options.contains || '').toLowerCase();
      if (!query) throw new Error('Enter a filter keyword or value.');
      const header = rows[0] || [];
      const colSpec = options.column;
      let colIdx = -1;
      if (colSpec !== undefined && String(colSpec).trim() !== '') {
        colIdx = header.findIndex((h) => String(h).toLowerCase() === String(colSpec).toLowerCase());
        if (colIdx < 0 && !Number.isNaN(Number(colSpec))) colIdx = Number(colSpec);
      }
      const matched = rows.slice(1).filter((r) => {
        if (colIdx >= 0) return String(r[colIdx] ?? '').toLowerCase().includes(query);
        return r.some((cell) => String(cell ?? '').toLowerCase().includes(query));
      });
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet([header, ...matched]), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_filtered.xlsx`);
      reportProgress(onProgress, 100, 'Filtered rows.');
      return fileResult(outFile, {
        summary: `Matched ${matched.length} of ${Math.max(0, rows.length - 1)} row(s) for "${query}".`,
        stats: { 'Matched Rows': matched.length, 'Total Rows': Math.max(0, rows.length - 1) },
      });
    }

    case 'trim': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      let trimmedCells = 0;
      const cleaned = rows.map((r) =>
        r.map((cell) => {
          if (typeof cell === 'string') {
            const t = cell.replace(/\s+/g, ' ').trim();
            if (t !== cell) trimmedCells++;
            return t;
          }
          return cell;
        })
      );
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(cleaned), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_trimmed.xlsx`);
      reportProgress(onProgress, 100, 'Trimmed whitespace.');
      return fileResult(outFile, {
        summary: `Trimmed whitespace across ${trimmedCells} cell(s).`,
        stats: { 'Cells Cleaned': trimmedCells },
      });
    }

    case 'split-column': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      if (!rows.length) throw new Error('Sheet is empty.');
      const header = [...rows[0]];
      const delimiter = options.delimiter || ' ';
      let colIdx = 0;
      if (options.column !== undefined && String(options.column).trim() !== '') {
        const found = header.findIndex((h) => String(h).toLowerCase() === String(options.column).toLowerCase());
        colIdx = found >= 0 ? found : Math.max(0, parseInt(String(options.column), 10) || 0);
      }
      const newRows = [
        [...header.slice(0, colIdx), `${header[colIdx] || 'Col'}_1`, `${header[colIdx] || 'Col'}_2`, ...header.slice(colIdx + 1)],
        ...rows.slice(1).map((r) => {
          const val = String(r[colIdx] ?? '');
          const idx = val.indexOf(delimiter);
          const left = idx >= 0 ? val.slice(0, idx) : val;
          const right = idx >= 0 ? val.slice(idx + delimiter.length) : '';
          return [...r.slice(0, colIdx), left, right, ...r.slice(colIdx + 1)];
        }),
      ];
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(newRows), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_splitcol.xlsx`);
      reportProgress(onProgress, 100, 'Split column.');
      return fileResult(outFile, { summary: `Split column "${header[colIdx] || colIdx}" using delimiter "${delimiter}".` });
    }

    case 'transpose': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
      const transposed = Array.from({ length: maxCols }, (_, c) => rows.map((r) => r[c] ?? ''));
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(transposed), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_transposed.xlsx`);
      reportProgress(onProgress, 100, 'Transposed sheet.');
      return fileResult(outFile, {
        summary: `Transposed ${rows.length}×${maxCols} into ${transposed.length}×${rows.length}.`,
      });
    }

    case 'find-replace': {
      const file = requireFile(0);
      const findStr = String(options.find || options.search || '');
      const replaceStr = String(options.replace ?? '');
      if (!findStr) throw new Error('Specify text to find.');
      const { wb } = await loadWorkbook(file);
      const { name, rows } = getFirstSheetData(XLSX, wb, options.sheetName);
      const regex = new RegExp(findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), options.caseSensitive ? 'g' : 'gi');
      let count = 0;
      const updated = rows.map((r) =>
        r.map((cell) => {
          if (typeof cell === 'string') {
            const m = cell.match(regex);
            if (m) count += m.length;
            return cell.replace(regex, replaceStr);
          }
          return cell;
        })
      );
      const outWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(outWb, XLSX.utils.aoa_to_sheet(updated), name);
      const outFile = writeWorkbookOutput(XLSX, outWb, `${getBaseName(file.name)}_replaced.xlsx`);
      reportProgress(onProgress, 100, 'Replaced values.');
      return fileResult(outFile, {
        summary: `Replaced ${count} occurrence(s) of "${findStr}".`,
        stats: { Replacements: count },
      });
    }

    case 'inspect': {
      const file = requireFile(0);
      const { wb } = await loadWorkbook(file);
      const sheets = wb.SheetNames.map((name) => {
        const ws = wb.Sheets[name];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const formulas = Object.entries(ws)
          .filter(([k, v]) => !k.startsWith('!') && v && v.f)
          .map(([cell, v]) => ({ cell, formula: `=${v.f}` }));
        return {
          name,
          rows: rows.length,
          columns: rows.reduce((m, r) => Math.max(m, r.length), 0),
          formulaCount: formulas.length,
          sampleFormulas: formulas.slice(0, 20),
        };
      });
      reportProgress(onProgress, 100, 'Inspection complete.');
      return {
        kind: 'json',
        json: {
          fileName: file.name,
          fileSize: formatBytes(file.size || 0),
          sheetCount: sheets.length,
          props: wb.Props || {},
          sheets,
        },
        summary: `${file.name}: ${sheets.length} sheet(s), ${sheets.reduce((a, s) => a + s.rows, 0)} total rows.`,
        stats: {
          Sheets: sheets.length,
          'Total Rows': sheets.reduce((a, s) => a + s.rows, 0),
          Formulas: sheets.reduce((a, s) => a + s.formulaCount, 0),
        },
      };
    }

    default:
      throw new Error(`Unsupported Excel operation: ${operation}`);
  }
}
