import {
  MIME_TYPES,
  computeTextStats,
  createDocxFromText,
  extractTextFromAnyFile,
  fileResult,
  getBaseName,
  makeFileOutput,
  readAsUint8Array,
  replaceExt,
  reportProgress,
} from './shared.js';

/**
 * OCR Engine (lazy-loaded tesseract.js) + AI Document Intelligence Engine
 * Supports optional user API key (OpenAI / Gemini) PLUS zero-key local browser NLP.
 */

async function runTesseractOcr(file, lang = 'eng', onProgress) {
  reportProgress(onProgress, 15, 'Loading Tesseract OCR engine...');
  const Tesseract = await import('tesseract.js');
  const mod = Tesseract.default || Tesseract;
  const bytes = await readAsUint8Array(file);
  const blob = new Blob([bytes], { type: file.type || 'image/png' });
  const result = await mod.recognize(blob, lang, {
    logger: (m) => {
      if (m?.status === 'recognizing text' && typeof m.progress === 'number') {
        reportProgress(onProgress, 25 + m.progress * 70, `Recognizing text (${Math.round(m.progress * 100)}%)...`);
      }
    },
  });
  return {
    text: result?.data?.text?.trim() || '',
    confidence: Math.round(result?.data?.confidence || 0),
  };
}

export async function runOcrEngine(operation, { files = [], options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const file = files[0];
  if (!file) throw new Error('Please upload an image or PDF for OCR.');
  const lang = options.language || options.lang || 'eng';

  switch (op) {
    case 'image-to-text': {
      const { text, confidence } = await runTesseractOcr(file, lang, onProgress);
      const outFile = makeFileOutput(replaceExt(file.name, 'txt'), text, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'OCR complete.');
      return fileResult(outFile, {
        text,
        summary: `Recognized ${computeTextStats(text).words} words (${confidence}% confidence).`,
        stats: { Confidence: `${confidence}%`, Words: computeTextStats(text).words },
      });
    }

    case 'pdf-to-text': {
      // First extract embedded text; if empty and in browser, render first pages and OCR
      const extracted = await extractTextFromAnyFile(file);
      if (extracted && extracted.trim().length > 20 && !options.forceOcr) {
        const outFile = makeFileOutput(replaceExt(file.name, 'txt'), extracted, MIME_TYPES.txt);
        reportProgress(onProgress, 100, 'Extracted PDF text.');
        return fileResult(outFile, {
          text: extracted,
          summary: `Extracted ${computeTextStats(extracted).words} words from PDF text layer.`,
          stats: { Words: computeTextStats(extracted).words, Mode: 'Text Layer' },
        });
      }
      const { runPdfEngine } = await import('./pdfEngine.js');
      const rendered = await runPdfEngine('to-png', { files: [file], options: { pages: options.pages || '1-3' } });
      const texts = [];
      for (let i = 0; i < (rendered.files || []).length; i++) {
        const r = await runTesseractOcr(rendered.files[i].blob, lang, onProgress);
        texts.push(`--- Page ${i + 1} ---\n${r.text}`);
      }
      const fullText = texts.join('\n\n') || extracted;
      const outFile = makeFileOutput(replaceExt(file.name, 'txt'), fullText, MIME_TYPES.txt);
      reportProgress(onProgress, 100, 'PDF OCR complete.');
      return fileResult(outFile, {
        text: fullText,
        summary: `Completed OCR across ${rendered.files?.length || 1} page(s).`,
        stats: { Pages: rendered.files?.length || 1, Words: computeTextStats(fullText).words },
      });
    }

    case 'receipt-parse': {
      const text = file.name.toLowerCase().endsWith('.txt')
        ? await extractTextFromAnyFile(file)
        : (await runTesseractOcr(file, lang, onProgress)).text;
      const amounts = text.match(/[$€£¥₹]?\s?\d+(?:,\d{3})*\.\d{2}/g) || [];
      const dates = text.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/g) || [];
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const parsed = {
        merchant: lines[0] || 'Unknown Merchant',
        date: dates[0] || '',
        total: amounts[amounts.length - 1] || '',
        detectedAmounts: amounts,
        rawText: text,
      };
      reportProgress(onProgress, 100, 'Parsed receipt.');
      return {
        kind: 'json',
        json: parsed,
        text,
        summary: `Parsed receipt from "${parsed.merchant}" (Total: ${parsed.total || 'not detected'}).`,
        stats: { Merchant: parsed.merchant, Total: parsed.total || 'N/A', Date: parsed.date || 'N/A' },
      };
    }

    case 'business-card': {
      const text = file.name.toLowerCase().endsWith('.txt')
        ? await extractTextFromAnyFile(file)
        : (await runTesseractOcr(file, lang, onProgress)).text;
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const email = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || '';
      const phone = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}/)?.[0] || '';
      const website = text.match(/(?:https?:\/\/|www\.)[^\s]+/i)?.[0] || '';
      const card = {
        name: lines[0] || '',
        titleOrCompany: lines[1] || '',
        email,
        phone,
        website,
        rawText: text,
      };
      reportProgress(onProgress, 100, 'Parsed business card.');
      return {
        kind: 'json',
        json: card,
        text,
        summary: `Extracted contact details for ${card.name || 'business card'}.`,
        stats: { Email: email || 'N/A', Phone: phone || 'N/A' },
      };
    }

    case 'image-to-docx': {
      const { text, confidence } = await runTesseractOcr(file, lang, onProgress);
      const docxBytes = await createDocxFromText(text, { title: getBaseName(file.name) });
      const outFile = makeFileOutput(replaceExt(file.name, 'docx'), docxBytes, MIME_TYPES.docx);
      reportProgress(onProgress, 100, 'Created DOCX from OCR.');
      return fileResult(outFile, {
        text,
        summary: `Converted OCR text (${confidence}% confidence) into ${outFile.name}.`,
        stats: { Confidence: `${confidence}%`, Words: computeTextStats(text).words },
      });
    }

    default:
      throw new Error(`Unsupported OCR operation: ${operation}`);
  }
}

/* ==================== AI Document Intelligence Engine ==================== */

const AI_STOP = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'were', 'been', 'will', 'your', 'about',
  'into', 'more', 'other', 'their', 'there', 'which', 'would', 'could', 'should', 'these', 'those', 'also',
  'some', 'such', 'than', 'then', 'them', 'they', 'what', 'when', 'where', 'while', 'are', 'was', 'has', 'had',
]);

function splitSentences(text = '') {
  return String(text)
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
}

function rankSentences(text, topK = 5) {
  const sentences = splitSentences(text);
  if (sentences.length <= topK) return sentences;
  const freq = new Map();
  const words = text.toLowerCase().match(/[a-z]{3,}/g) || [];
  for (const w of words) {
    if (!AI_STOP.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
  }
  const scored = sentences.map((s, idx) => {
    const tokens = s.toLowerCase().match(/[a-z]{3,}/g) || [];
    const score = tokens.reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.max(4, tokens.length);
    return { idx, s, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.s);
}

function countSyllables(word = '') {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = cleaned.match(/[aeiouy]{1,2}/g);
  return m ? m.length : 1;
}

function getStoredApiKey(options = {}) {
  if (options.apiKey) return String(options.apiKey).trim();
  try {
    if (typeof localStorage !== 'undefined') {
      return (
        localStorage.getItem('driveunify_ai_api_key') ||
        localStorage.getItem('openai_api_key') ||
        localStorage.getItem('gemini_api_key') ||
        ''
      ).trim();
    }
  } catch {
    // Ignore storage errors
  }
  return '';
}

async function callOptionalAiApi(apiKey, prompt) {
  if (!apiKey || typeof fetch !== 'function') return null;
  try {
    if (apiKey.startsWith('AIza')) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
    }
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

export async function runAiEngine(operation, { files = [], text = '', options = {}, onProgress } = {}) {
  const op = String(operation || '').toLowerCase();
  const content = text?.trim() ? text : files[0] ? await extractTextFromAnyFile(files[0]) : '';
  if (!content) throw new Error('Upload a document or enter text to analyze.');

  reportProgress(onProgress, 20, 'Analyzing document...');
  const apiKey = getStoredApiKey(options);

  if (apiKey) {
    const promptMap = {
      summarize: `Summarize the following document clearly in bullet points:\n\n${content.slice(0, 12000)}`,
      'action-items': `Extract all concrete action items, owners, and deadlines from:\n\n${content.slice(0, 12000)}`,
      rewrite: `Rewrite the following text in a ${options.tone || 'professional'} tone:\n\n${content.slice(0, 12000)}`,
      insights: `Provide key insights, themes, and risks from:\n\n${content.slice(0, 12000)}`,
      qa: `Answer this question: "${options.question || 'What is the main topic?'}" based on:\n\n${content.slice(0, 12000)}`,
      outline: `Create a structured hierarchical outline of:\n\n${content.slice(0, 12000)}`,
      'email-draft': `Draft a clear ${options.tone || 'professional'} email based on:\n\n${content.slice(0, 12000)}`,
      flashcards: `Create 8 concise Q&A study flashcards from:\n\n${content.slice(0, 12000)}`,
      glossary: `Extract key domain terms and short definitions from:\n\n${content.slice(0, 12000)}`,
      readability: `Evaluate readability and suggest improvements for:\n\n${content.slice(0, 12000)}`,
    };
    const apiReply = await callOptionalAiApi(apiKey, promptMap[op] || promptMap.summarize);
    if (apiReply) {
      reportProgress(onProgress, 100, 'AI response ready.');
      return {
        kind: 'text',
        text: apiReply,
        summary: `Completed "${op}" via connected AI API.`,
        stats: { Mode: 'Cloud AI API', 'Input Words': computeTextStats(content).words },
      };
    }
  }

  // Zero-key local browser NLP mode
  const localWarning = 'Running in private zero-key local browser NLP mode. Add an optional OpenAI or Gemini API key in Tool Options for LLM-powered output.';
  const stats = computeTextStats(content);

  switch (op) {
    case 'summarize': {
      const count = Math.max(2, Math.min(12, parseInt(options.sentences || '5', 10) || 5));
      const top = rankSentences(content, count);
      const out = top.map((s) => `• ${s}`).join('\n');
      reportProgress(onProgress, 100, 'Summary ready.');
      return {
        kind: 'text',
        text: out,
        summary: `Extracted ${top.length} key summary sentence(s) locally.`,
        stats: { Mode: 'Local NLP', 'Input Words': stats.words, 'Summary Points': top.length },
        warnings: [localWarning],
      };
    }

    case 'action-items': {
      const sentences = splitSentences(content);
      const actionRe = /\b(must|should|need to|needs to|will|todo|action|follow up|deliver|submit|review|complete|schedule|prepare|send|update|deadline|by\s+\w+)\b/i;
      const items = sentences.filter((s) => actionRe.test(s)).slice(0, 20);
      const out = items.length ? items.map((s) => `- [ ] ${s}`).join('\n') : 'No explicit action items detected.';
      reportProgress(onProgress, 100, 'Action items extracted.');
      return {
        kind: 'text',
        text: out,
        json: { count: items.length, actionItems: items },
        summary: `Detected ${items.length} potential action item(s).`,
        stats: { Mode: 'Local NLP', 'Action Items': items.length },
        warnings: [localWarning],
      };
    }

    case 'rewrite': {
      const tone = String(options.tone || 'concise').toLowerCase();
      let out = content.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      if (tone === 'concise') {
        out = out
          .replace(/\b(in order to)\b/gi, 'to')
          .replace(/\b(due to the fact that)\b/gi, 'because')
          .replace(/\b(at this point in time)\b/gi, 'now')
          .replace(/\b(very|really|actually|basically)\s+/gi, '');
      } else if (tone === 'formal' || tone === 'professional') {
        out = out
          .replace(/\bcan't\b/gi, 'cannot')
          .replace(/\bwon't\b/gi, 'will not')
          .replace(/\bdon't\b/gi, 'do not')
          .replace(/\bit's\b/gi, 'it is');
      }
      reportProgress(onProgress, 100, 'Rewrite complete.');
      return {
        kind: 'text',
        text: out,
        summary: `Applied local "${tone}" style cleanup.`,
        stats: { Mode: 'Local NLP', Tone: tone },
        warnings: [localWarning],
      };
    }

    case 'insights': {
      const freq = new Map();
      for (const w of content.toLowerCase().match(/[a-z]{4,}/g) || []) {
        if (!AI_STOP.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
      }
      const topThemes = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([term, count]) => ({ term, count }));
      const keySentences = rankSentences(content, 4);
      const riskHits = (content.match(/\b(risk|liability|penalty|terminate|breach|indemnify|confidential|overdue|urgent|delay)\b/gi) || []);
      const report = {
        stats,
        topThemes,
        keyTakeaways: keySentences,
        riskIndicators: [...new Set(riskHits.map((r) => r.toLowerCase()))],
      };
      reportProgress(onProgress, 100, 'Insights ready.');
      return {
        kind: 'report',
        json: report,
        summary: `Analyzed ${stats.words} words: ${topThemes.length} core themes and ${report.riskIndicators.length} risk indicator(s).`,
        stats: { Mode: 'Local NLP', Words: stats.words, Themes: topThemes.length, 'Risk Flags': report.riskIndicators.length },
        warnings: [localWarning],
      };
    }

    case 'qa': {
      const question = String(options.question || '').trim();
      if (!question) throw new Error('Enter a question to ask about the document.');
      const qTerms = new Set((question.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !AI_STOP.has(w)));
      const sentences = splitSentences(content);
      const scored = sentences
        .map((s) => {
          const words = s.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
          const overlap = words.filter((w) => qTerms.has(w)).length;
          return { s, score: overlap };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4);
      const answer = scored.length
        ? scored.map((x, i) => `${i + 1}. ${x.s}`).join('\n\n')
        : 'No directly matching passages were found for that question.';
      reportProgress(onProgress, 100, 'Answer found.');
      return {
        kind: 'text',
        text: `Question: ${question}\n\nRelevant Passages:\n${answer}`,
        summary: `Found ${scored.length} matching passage(s) for your question.`,
        stats: { Mode: 'Local TF-IDF Search', Matches: scored.length },
        warnings: [localWarning],
      };
    }

    case 'outline': {
      const paras = content.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      const outline = paras.slice(0, 20).map((p, i) => {
        const firstSentence = p.split(/[.!?\n]/)[0].trim().slice(0, 100);
        return `${i + 1}. ${firstSentence}`;
      });
      reportProgress(onProgress, 100, 'Outline built.');
      return {
        kind: 'text',
        text: outline.join('\n'),
        summary: `Built ${outline.length}-section outline.`,
        stats: { Mode: 'Local NLP', Sections: outline.length },
        warnings: [localWarning],
      };
    }

    case 'email-draft': {
      const keyPoints = rankSentences(content, 4);
      const subject = options.subject || (keyPoints[0]?.slice(0, 60) || 'Document Follow-Up');
      const draft = [
        `Subject: ${subject}`,
        '',
        `Hi ${options.recipient || 'Team'},`,
        '',
        'Here is a concise summary of the key points:',
        '',
        ...keyPoints.map((p) => `- ${p}`),
        '',
        'Please let me know if you have any questions or would like to discuss next steps.',
        '',
        'Best regards,',
        options.sender || 'DriveUnify User',
      ].join('\n');
      reportProgress(onProgress, 100, 'Drafted email.');
      return {
        kind: 'text',
        text: draft,
        summary: `Drafted email from ${stats.words} words of source content.`,
        stats: { Mode: 'Local NLP' },
        warnings: [localWarning],
      };
    }

    case 'flashcards': {
      const keySentences = rankSentences(content, 8);
      const cards = keySentences.map((s, i) => {
        const words = (s.match(/\b[A-Za-z]{5,}\b/g) || []).filter((w) => !AI_STOP.has(w.toLowerCase()));
        const term = words[0] || `Concept ${i + 1}`;
        return { id: i + 1, question: `What does the document state about "${term}"?`, answer: s };
      });
      const textOut = cards.map((c) => `Q${c.id}: ${c.question}\nA${c.id}: ${c.answer}`).join('\n\n');
      reportProgress(onProgress, 100, 'Generated flashcards.');
      return {
        kind: 'json',
        json: { count: cards.length, flashcards: cards },
        text: textOut,
        summary: `Generated ${cards.length} study flashcard(s).`,
        stats: { Mode: 'Local NLP', Flashcards: cards.length },
        warnings: [localWarning],
      };
    }

    case 'glossary': {
      const sentences = splitSentences(content);
      const freq = new Map();
      for (const w of content.match(/\b[A-Z][a-zA-Z0-9-]{3,}\b/g) || []) {
        if (!AI_STOP.has(w.toLowerCase())) freq.set(w, (freq.get(w) || 0) + 1);
      }
      const terms = [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([term]) => {
          const ctx = sentences.find((s) => s.includes(term)) || '';
          return { term, context: ctx.slice(0, 180) };
        });
      reportProgress(onProgress, 100, 'Built glossary.');
      return {
        kind: 'json',
        json: { count: terms.length, glossary: terms },
        text: terms.map((t) => `${t.term}: ${t.context}`).join('\n\n'),
        summary: `Extracted ${terms.length} key term(s) with context.`,
        stats: { Mode: 'Local NLP', Terms: terms.length },
        warnings: [localWarning],
      };
    }

    case 'readability': {
      const words = content.match(/[a-zA-Z]+/g) || [];
      const sentences = Math.max(1, stats.sentences);
      const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
      const wps = words.length / sentences;
      const spw = words.length ? syllables / words.length : 1;
      const fleschEase = Number((206.835 - 1.015 * wps - 84.6 * spw).toFixed(1));
      const fkGrade = Number((0.39 * wps + 11.8 * spw - 15.59).toFixed(1));
      const level =
        fleschEase >= 70 ? 'Easy / Plain English' : fleschEase >= 50 ? 'Standard / Business' : 'Complex / Technical';
      const report = {
        fleschReadingEase: fleschEase,
        fleschKincaidGrade: fkGrade,
        level,
        avgWordsPerSentence: Number(wps.toFixed(1)),
        avgSyllablesPerWord: Number(spw.toFixed(2)),
        ...stats,
      };
      reportProgress(onProgress, 100, 'Computed readability.');
      return {
        kind: 'report',
        json: report,
        summary: `Flesch Reading Ease: ${fleschEase} (${level}), Grade Level: ${fkGrade}.`,
        stats: {
          'Flesch Ease': fleschEase,
          'Grade Level': fkGrade,
          Level: level,
          'Words/Sentence': report.avgWordsPerSentence,
        },
      };
    }

    default:
      throw new Error(`Unsupported AI operation: ${operation}`);
  }
}
