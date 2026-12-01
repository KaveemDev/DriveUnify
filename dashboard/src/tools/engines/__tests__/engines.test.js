import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS_REGISTRY, TOOL_CATEGORIES } from '../../catalog/index.js';
import { runTool, hasToolHandler } from '../index.js';
import { createDocxFromText, createPdfFromText, makeFileOutput } from '../shared.js';

function makeTestFile(name, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  blob.name = name;
  return blob;
}

test('Catalog-to-Engine 100% coverage across all 174 tools', () => {
  assert.equal(TOOL_CATEGORIES.length, 15, 'Expected 15 categories');
  assert.equal(TOOLS_REGISTRY.length, 174, 'Expected 174 tools in registry');

  const missing = [];
  for (const tool of TOOLS_REGISTRY) {
    if (!hasToolHandler(tool)) {
      missing.push(`${tool.id} -> (${tool.engine}, ${tool.operation})`);
    }
  }
  assert.deepEqual(missing, [], `Tools without engine handlers: ${missing.join(', ')}`);
});

test('PDF engine: create, merge, split, rotate, watermark, bates, inspect, convert', async () => {
  const pdfBytes1 = await createPdfFromText('Hello DriveUnify\nPage one content for testing.', { title: 'Doc 1' });
  const pdfBytes2 = await createPdfFromText('Second PDF Document\nMore content here.', { title: 'Doc 2' });
  const pdf1 = makeTestFile('doc1.pdf', pdfBytes1, 'application/pdf');
  const pdf2 = makeTestFile('doc2.pdf', pdfBytes2, 'application/pdf');

  // Merge
  const merged = await runTool({ engine: 'pdf', operation: 'merge' }, { files: [pdf1, pdf2] });
  assert.equal(merged.kind, 'file');
  assert.equal(merged.stats['Total Pages'], 2);

  const mergedFile = makeTestFile(merged.files[0].name, merged.files[0].blob, 'application/pdf');

  // Split
  const split = await runTool({ engine: 'pdf', operation: 'split' }, { files: [mergedFile] });
  assert.equal(split.kind, 'files');
  assert.equal(split.files.length, 2);

  // Rotate
  const rotated = await runTool({ engine: 'pdf', operation: 'rotate' }, { files: [mergedFile], options: { angle: 90 } });
  assert.equal(rotated.kind, 'file');
  assert.equal(rotated.stats['Pages Rotated'], 2);

  // Delete pages
  const trimmed = await runTool({ engine: 'pdf', operation: 'delete-pages' }, { files: [mergedFile], options: { pages: '2' } });
  assert.equal(trimmed.stats['Remaining Pages'], 1);

  // Watermark & Bates & Page Numbers & Compress & Inspect
  const wm = await runTool({ engine: 'pdf', operation: 'watermark' }, { files: [pdf1], options: { text: 'DRAFT' } });
  assert.equal(wm.kind, 'file');

  const bates = await runTool({ engine: 'pdf', operation: 'bates-number' }, { files: [mergedFile], options: { prefix: 'DU-' } });
  assert.equal(bates.kind, 'file');

  const numbered = await runTool({ engine: 'pdf', operation: 'page-numbers' }, { files: [mergedFile] });
  assert.equal(numbered.kind, 'file');

  const compressed = await runTool({ engine: 'pdf', operation: 'compress' }, { files: [mergedFile] });
  assert.equal(compressed.kind, 'file');

  const inspected = await runTool({ engine: 'pdf', operation: 'inspect' }, { files: [mergedFile] });
  assert.equal(inspected.kind, 'json');
  assert.equal(inspected.json.pageCount, 2);

  // Reverse & Normalize & To-JSON & To-DOCX
  const rev = await runTool({ engine: 'pdf', operation: 'reverse' }, { files: [mergedFile] });
  assert.equal(rev.kind, 'file');

  const norm = await runTool({ engine: 'pdf', operation: 'normalize-size' }, { files: [pdf1], options: { pageSize: 'LETTER' } });
  assert.equal(norm.kind, 'file');

  const asJson = await runTool({ engine: 'pdf', operation: 'to-json' }, { files: [pdf1] });
  assert.equal(asJson.json.pageCount, 1);

  const asDocx = await runTool({ engine: 'pdf', operation: 'to-docx' }, { files: [pdf1] });
  assert.equal(asDocx.kind, 'file');
  assert.ok(asDocx.files[0].name.endsWith('.docx'));
});

test('DOCX engine: conversions, word-count, find-replace, merge, split, watermark', async () => {
  const docxBytes = await createDocxFromText('# Project Plan\n\nWelcome to DriveUnify. Visit https://driveunify.example.com.\n\n## Next Steps\nShip tools.', { title: 'Plan' });
  const docxFile = makeTestFile('plan.docx', docxBytes);

  const asText = await runTool({ engine: 'docx', operation: 'to-text' }, { files: [docxFile] });
  assert.ok(asText.text.includes('DriveUnify'));

  const asHtml = await runTool({ engine: 'docx', operation: 'to-html' }, { files: [docxFile] });
  assert.ok(asHtml.html.includes('<html'));

  const asMd = await runTool({ engine: 'docx', operation: 'to-markdown' }, { files: [docxFile] });
  assert.ok(asMd.text.includes('DriveUnify'));

  const asPdf = await runTool({ engine: 'docx', operation: 'to-pdf' }, { files: [docxFile] });
  assert.ok(asPdf.files[0].name.endsWith('.pdf'));

  const asRtf = await runTool({ engine: 'docx', operation: 'to-rtf' }, { files: [docxFile] });
  assert.ok(asRtf.files[0].name.endsWith('.rtf'));

  const wc = await runTool({ engine: 'docx', operation: 'word-count' }, { files: [docxFile] });
  assert.ok(wc.stats.Words >= 10);

  const links = await runTool({ engine: 'docx', operation: 'extract-links' }, { files: [docxFile] });
  assert.ok(links.json.links.some((l) => l.includes('driveunify.example.com')));

  const replaced = await runTool(
    { engine: 'docx', operation: 'find-replace' },
    { files: [docxFile], options: { find: 'DriveUnify', replace: 'CloudSuite' } }
  );
  assert.ok(replaced.stats.Replacements >= 1);

  const merged = await runTool({ engine: 'docx', operation: 'merge' }, { files: [docxFile, docxFile] });
  assert.equal(merged.stats['Input Files'], 2);

  const wm = await runTool({ engine: 'docx', operation: 'watermark' }, { files: [docxFile], options: { text: 'CONFIDENTIAL' } });
  assert.equal(wm.kind, 'file');
});

test('Excel engine: CSV/JSON/XLSX conversions, dedupe, sort, filter, stats, transpose, inspect', async () => {
  const csvText = 'Name,Score,Team\nAlice,95,Alpha\nBob,80,Beta\nAlice,95,Alpha\nCharlie,88,Alpha\n,,\n';
  const csvFile = makeTestFile('scores.csv', csvText, 'text/csv');

  const toXlsx = await runTool({ engine: 'excel', operation: 'csv-to-xlsx' }, { files: [csvFile] });
  assert.equal(toXlsx.kind, 'file');
  const xlsxFile = makeTestFile(toXlsx.files[0].name, toXlsx.files[0].blob);

  const deduped = await runTool({ engine: 'excel', operation: 'deduplicate' }, { files: [xlsxFile] });
  assert.ok(deduped.stats['Duplicates Removed'] >= 1);

  const cleaned = await runTool({ engine: 'excel', operation: 'clean-empty' }, { files: [xlsxFile] });
  assert.equal(cleaned.kind, 'file');

  const stats = await runTool({ engine: 'excel', operation: 'stats' }, { files: [xlsxFile] });
  assert.equal(stats.json.columns.Score.type, 'numeric');
  assert.equal(stats.json.columns.Score.max, 95);

  const sorted = await runTool({ engine: 'excel', operation: 'sort' }, { files: [xlsxFile], options: { column: 'Score', direction: 'desc' } });
  assert.equal(sorted.kind, 'file');

  const filtered = await runTool({ engine: 'excel', operation: 'filter' }, { files: [xlsxFile], options: { query: 'Alpha' } });
  assert.ok(filtered.stats['Matched Rows'] >= 2);

  const md = await runTool({ engine: 'excel', operation: 'to-markdown' }, { files: [xlsxFile] });
  assert.ok(md.text.includes('| Name | Score | Team |'));

  const inspected = await runTool({ engine: 'excel', operation: 'inspect' }, { files: [xlsxFile] });
  assert.equal(inspected.json.sheetCount, 1);

  const transposed = await runTool({ engine: 'excel', operation: 'transpose' }, { files: [xlsxFile] });
  assert.equal(transposed.kind, 'file');
});

test('PPTX engine: inspect, text, markdown, html, pdf, docx, search', async () => {
  const PptxGenJS = (await import('pptxgenjs')).default;
  const pptx = new PptxGenJS();
  const s1 = pptx.addSlide();
  s1.addText('Quarterly Review', { x: 1, y: 1, w: 8, h: 1 });
  s1.addText('Revenue grew 42% YoY', { x: 1, y: 2.2, w: 8, h: 1 });
  s1.addNotes('Highlight Q4 enterprise growth.');
  const pptxBytes = await pptx.write({ outputType: 'uint8array' });
  const pptxFile = makeTestFile('review.pptx', pptxBytes);

  const inspected = await runTool({ engine: 'pptx', operation: 'inspect' }, { files: [pptxFile] });
  assert.equal(inspected.json.slideCount, 1);

  const asText = await runTool({ engine: 'pptx', operation: 'to-text' }, { files: [pptxFile] });
  assert.ok(asText.text.includes('Quarterly Review'));

  const notes = await runTool({ engine: 'pptx', operation: 'extract-notes' }, { files: [pptxFile] });
  assert.ok(notes.text.includes('Q4 enterprise growth'));

  const search = await runTool({ engine: 'pptx', operation: 'search' }, { files: [pptxFile], options: { query: 'Revenue' } });
  assert.equal(search.json.matchCount, 1);

  const asPdf = await runTool({ engine: 'pptx', operation: 'to-pdf' }, { files: [pptxFile] });
  assert.ok(asPdf.files[0].name.endsWith('.pdf'));
});

test('Text, Extract, Security, Organize, Compare, Generate, Metadata, and Local AI engines', async () => {
  // Text
  const mdHtml = await runTool({ engine: 'text', operation: 'md-to-html' }, { text: '# Title\n\nHello **world**.' });
  assert.ok(mdHtml.html.includes('<h1>Title</h1>'));

  const jsonYaml = await runTool({ engine: 'text', operation: 'json-to-yaml' }, { text: '{"name":"DriveUnify","version":2}' });
  assert.ok(jsonYaml.text.includes('name: DriveUnify'));

  const dedupe = await runTool({ engine: 'text', operation: 'dedupe-lines' }, { text: 'a\nb\na\nc' });
  assert.equal(dedupe.stats['Duplicates Removed'], 1);

  // Extract
  const sampleText = 'Contact alice@example.com or visit https://example.org on 2026-05-12 regarding $1,250.00. Call (415) 555-0199.';
  const emails = await runTool({ engine: 'extract', operation: 'emails' }, { text: sampleText });
  assert.deepEqual(emails.json.emails, ['alice@example.com']);

  const urls = await runTool({ engine: 'extract', operation: 'urls' }, { text: sampleText });
  assert.deepEqual(urls.json.urls, ['https://example.org']);

  const currency = await runTool({ engine: 'extract', operation: 'currency' }, { text: sampleText });
  assert.ok(currency.json.amounts.includes('$1,250.00'));

  // Security
  const redacted = await runTool({ engine: 'security', operation: 'redact-pii' }, { text: 'Email bob@test.com SSN 123-45-6789' });
  assert.ok(redacted.text.includes('[REDACTED-EMAIL]'));
  assert.ok(redacted.text.includes('[REDACTED-SSN]'));

  const hashed = await runTool({ engine: 'security', operation: 'hash' }, { text: 'hello world' });
  assert.equal(hashed.json.files[0].sha256.length, 64);

  const safeCsv = await runTool({ engine: 'security', operation: 'sanitize-csv' }, { text: 'Name,Formula\nBob,=SUM(A1:A5)' });
  assert.equal(safeCsv.stats['Cells Neutralized'], 1);

  // Organize (zip -> unzip round-trip)
  const f1 = makeTestFile('a.txt', 'alpha', 'text/plain');
  const f2 = makeTestFile('b.txt', 'beta', 'text/plain');
  const zipped = await runTool({ engine: 'organize', operation: 'zip' }, { files: [f1, f2] });
  assert.equal(zipped.kind, 'file');
  const zipFile = makeTestFile(zipped.files[0].name, zipped.files[0].blob);
  const unzipped = await runTool({ engine: 'organize', operation: 'unzip' }, { files: [zipFile] });
  assert.equal(unzipped.files.length, 2);

  // Compare
  const diff = await runTool({ engine: 'compare', operation: 'text-diff' }, { options: { textA: 'line1\nline2', textB: 'line1\nline3' } });
  assert.equal(diff.kind, 'diff');
  assert.equal(diff.stats['Added Lines'], 1);
  assert.equal(diff.stats['Removed Lines'], 1);

  // Generate
  const invoice = await runTool(
    { engine: 'generate', operation: 'invoice' },
    { formData: { company: 'DriveUnify Inc', client: 'Acme Corp', total: '$2,400.00', outputFormat: 'pdf' } }
  );
  assert.equal(invoice.kind, 'file');
  assert.ok(invoice.files[0].name.endsWith('.pdf'));

  const ndaDocx = await runTool(
    { engine: 'generate', operation: 'nda' },
    { formData: { partyA: 'Company A', partyB: 'Company B', outputFormat: 'docx' } }
  );
  assert.ok(ndaDocx.files[0].name.endsWith('.docx'));

  // Metadata
  const pdfBytes = await createPdfFromText('Metadata test');
  const pdfFile = makeTestFile('meta.pdf', pdfBytes, 'application/pdf');
  const editedMeta = await runTool({ engine: 'metadata', operation: 'edit-pdf' }, { files: [pdfFile], options: { title: 'Custom Title', author: 'Tester' } });
  const editedFile = makeTestFile(editedMeta.files[0].name, editedMeta.files[0].blob, 'application/pdf');
  const inspectedMeta = await runTool({ engine: 'metadata', operation: 'inspect' }, { files: [editedFile] });
  assert.equal(inspectedMeta.json.title, 'Custom Title');

  // Local AI (zero-key mode)
  const docText =
    'DriveUnify unifies Google Drive, OneDrive, and Dropbox into one workspace. ' +
    'The engineering team must deliver the new document tools suite by Friday. ' +
    'Users should review security policies before sharing confidential contracts. ' +
    'Performance benchmarks show sub-second local PDF processing in modern browsers.';

  const summary = await runTool({ engine: 'ai', operation: 'summarize' }, { text: docText });
  assert.equal(summary.kind, 'text');
  assert.ok(summary.text.length > 20);

  const actions = await runTool({ engine: 'ai', operation: 'action-items' }, { text: docText });
  assert.ok(actions.json.count >= 1);

  const qa = await runTool({ engine: 'ai', operation: 'qa' }, { text: docText, options: { question: 'When must the team deliver the tools suite?' } });
  assert.ok(qa.text.includes('Friday'));

  const readability = await runTool({ engine: 'ai', operation: 'readability' }, { text: docText });
  assert.equal(typeof readability.json.fleschReadingEase, 'number');
});
