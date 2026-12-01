// Inline stroke icons for the editor shell (24px grid, currentColor), decorative:
// every button that shows one also carries a text label or an aria-label.
const svg = (body: string, size = 18): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  doc: svg(
    '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  ),
  slides: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>'),
  sheet: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>'),
  pdf: svg(
    '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 17v-4h1.5a1.3 1.3 0 0 1 0 2.6H8.5M13 13v4h1a2 2 0 0 0 0-4z"/>',
  ),
  cursor: svg('<path d="m5 3 14 8-6 1.5L10 19z"/>', 17),
  hand: svg(
    '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 5V3.5a1.5 1.5 0 0 1 3 0V11M14 5.5a1.5 1.5 0 0 1 3 0V12M8 13l-1.6-1.7a1.6 1.6 0 0 0-2.3 2.3L8 18a6 6 0 0 0 4.3 2H13a5 5 0 0 0 5-5V8.5a1.5 1.5 0 0 1 3 0"/>',
    17,
  ),
  highlight: svg('<path d="m9 11-5 5v3h6l5-5"/><path d="m9 11 6-6 4 4-6 6z"/><path d="M14 21h7"/>', 17),
  pen: svg('<path d="M4 20c3 0 4-2 6-5l7.5-9.5a2.1 2.1 0 0 0-3-3L5 10c-2 2-1 6-1 10z"/>', 17),
  eraser: svg('<path d="m7 21-4-4 10-10 7 7-7 7z"/><path d="M7 21h14M8.5 11.5l7 7"/>', 17),
  editText: svg('<path d="M4 7V5h12v2M10 5v14M8 19h4"/><path d="m14 19 5-5 2 2-5 5h-2z"/>', 17),
  pageAdd: svg('<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z"/><path d="M12 11v6M9 14h6"/>', 17),
  pageDelete: svg('<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z"/><path d="M9 14h6"/>', 17),
  rotate: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', 17),
  wrap: svg('<path d="M4 6h16M4 12h13a3 3 0 0 1 0 6h-4m2-2-2 2 2 2M4 18h5"/>', 17),
  merge: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m8 10-2 2 2 2M16 10l2 2-2 2M6 12h12"/>', 17),
  sum: svg('<path d="M18 5H6l6 7-6 7h12"/>', 17),
  sortAsc: svg('<path d="M7 4v16m0 0-3-3m3 3 3-3M14 6h3M14 12h5M14 18h7"/>', 17),
  sortDesc: svg('<path d="M7 4v16m0 0-3-3m3 3 3-3M14 6h7M14 12h5M14 18h3"/>', 17),
  filter: svg('<path d="M4 5h16l-6 8v6l-4-2v-4z"/>', 17),
  newSlide: svg('<rect x="3" y="5" width="14" height="10" rx="2"/><path d="M20 14v6M17 17h6"/>', 17),
  duplicate: svg(
    '<rect x="8" y="8" width="12" height="10" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/>',
    17,
  ),
  textBox: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h8M12 9v7"/>', 17),
  play: svg('<path d="M7 5v14l11-7z" fill="currentColor" stroke="none"/>', 15),
  check: svg('<path d="M20 6 9 17l-5-5"/>', 13),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  ),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  focus: svg(
    '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>',
  ),
  save: svg('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>', 16),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', 17),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>', 17),
  bullets: svg(
    '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    17,
  ),
  numbers: svg('<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 5h1v4M4 9h2M4 14h2l-2 3h2"/>', 17),
  alignLeft: svg('<path d="M4 6h16M4 12h10M4 18h13"/>', 17),
  alignCenter: svg('<path d="M4 6h16M7 12h10M5.5 18h13"/>', 17),
  alignRight: svg('<path d="M4 6h16M10 12h10M7 18h13"/>', 17),
  clear: svg('<path d="M5 5h11M10.5 5 8 19M15 15l5 5M20 15l-5 5"/>', 16),
  table: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>', 17),
  image: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    17,
  ),
  video: svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>', 17),
  audio: svg('<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>', 17),
  chart: svg('<path d="M5 20V12M12 20V5M19 20v-9"/>', 17),
  shape: svg('<circle cx="8" cy="9" r="5"/><rect x="11" y="11" width="10" height="10" rx="1.5"/>', 17),
  rect: svg('<rect x="3" y="6" width="18" height="12" rx="2.5"/>', 24),
  circle: svg('<circle cx="12" cy="12" r="8"/>', 24),
  arrow: svg('<path d="M4 12h15M13 6l6 6-6 6"/>', 24),
  link: svg(
    '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    17,
  ),
  comment: svg('<path d="M4 5h16v11H9l-5 4z"/>', 17),
  pageBreak: svg('<path d="M3 12h3M9 12h6M18 12h3M6 4v4h12V4M6 20v-4h12v4"/>', 17),
  track: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>', 17),
  outline: svg('<path d="M4 6h16M8 12h12M12 18h8"/>', 19),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', 19),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 15),
  minus: svg('<path d="M5 12h14"/>', 14),
  plus: svg('<path d="M5 12h14M12 5v14"/>', 14),
} as const;
