/**
 * Brand skin for the OnlyOffice editor frame: the look of the editor redesign
 * (neutral surfaces, brand blue accent, the site's Geist face, rounded
 * controls) plus a few short transitions.
 *
 * Everything goes through the vendor's own theme variables (the same ones its
 * built-in themes set), so its per-theme rules stay intact. The vendor's
 * app.css is linked after this style with `:root .theme-*` selectors, so ours
 * use `:root:root` to win on specificity, not order. High-contrast themes are left alone
 * on purpose: people who pick them need the vendor's contrast, not ours.
 */

export const BRAND_ACCENT = '#4b6790';
const ACCENT_HOVER = '#3f5a80';
// The brand blue is too dark to read as a line or link on dark chrome.
const ACCENT_ON_DARK = '#8fa6c8';

const LIGHT_THEMES = [':root:root .theme-classic-light', ':root:root .theme-light', ':root:root .theme-white'].join(
  ', ',
);
const DARK_THEMES = [':root:root .theme-dark', ':root:root .theme-night'].join(', ');

const EASE = 'cubic-bezier(.2, .8, .2, 1)';

export function brandSkinCss(fontUrl: string): string {
  return `
@font-face {
  font-family: 'Geist';
  src: url('${fontUrl}') format('woff2-variations');
  font-weight: 100 900;
  font-display: swap;
}
:root:root {
  --font-family-base-custom: 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --border-radius-button-base: 6px;
  --border-radius-button-toolbar: 6px;
  --border-radius-button-normal: 6px;
  --border-radius-button-category: 8px;
  --border-radius-form-control: 6px;
  --border-radius-checkbox: 4px;
  --border-radius-dataview-item: 6px;
  --border-radius-dropdown-menu: 10px;
  --border-radius-window: 12px;
}
${LIGHT_THEMES} {
  --brand-tab-line: ${BRAND_ACCENT};
  --toolbar-header-document: #ffffff;
  --text-toolbar-header: #18181b;
  --icon-toolbar-header: #3f3f46;
  /* Header icons are sprites; -20px is the white set drawn for a coloured header. */
  --button-header-normal-icon-offset-x: 0;
  --button-header-active-icon-offset-x: 0;
  --text-toolbar-header-on-background-document: ${BRAND_ACCENT};
  --highlight-header-button-hover: #ededf1;
  --highlight-header-button-pressed: #dfe5ee;
  --highlight-toolbar-tab-underline-document: ${BRAND_ACCENT};
  --background-normal: #ffffff;
  --background-toolbar: #ffffff;
  --background-toolbar-additional: #ffffff;
  --background-pane: #ffffff;
  --background-statusbar: #ffffff;
  --border-toolbar: #e3e3e8;
  --border-divider: #e3e3e8;
  --border-regular-control: #d9d9e0;
  --text-normal: #18181b;
  --text-secondary: #5f5f6b;
  --icon-normal: #3f3f46;
  --highlight-button-hover: #ededf1;
  --highlight-button-pressed: #dfe5ee;
  --highlight-button-pressed-hover: #d3dbe7;
  --text-normal-pressed: #2f4566;
  --icon-normal-pressed: #2f4566;
  --background-accent-button: ${BRAND_ACCENT};
  --background-primary-dialog-button: ${BRAND_ACCENT};
  --highlight-primary-dialog-button-hover: ${ACCENT_HOVER};
  --highlight-primary-dialog-button-pressed: ${ACCENT_HOVER};
  --border-control-focus: ${BRAND_ACCENT};
  --text-link: ${BRAND_ACCENT};
  --canvas-background: #ebebef;
}
${DARK_THEMES} {
  --brand-tab-line: ${ACCENT_ON_DARK};
  --toolbar-header-document: #18181c;
  --text-toolbar-header: #ececf1;
  --icon-toolbar-header: #ececf1;
  --highlight-header-button-hover: #25252c;
  --highlight-header-button-pressed: #2c3a50;
  --highlight-toolbar-tab-underline-document: ${ACCENT_ON_DARK};
  --background-normal: #1b1b20;
  --background-toolbar: #18181c;
  --background-toolbar-additional: #18181c;
  --background-pane: #18181c;
  --background-statusbar: #18181c;
  --background-fill-input: #111114;
  --border-toolbar: #2a2a31;
  --border-divider: #2a2a31;
  --border-regular-control: #34343c;
  --highlight-button-hover: #25252c;
  --highlight-button-pressed: #2c3a50;
  --highlight-button-pressed-hover: #34445d;
  --text-normal-pressed: #dbe4f0;
  --icon-normal-pressed: #dbe4f0;
  --background-accent-button: ${BRAND_ACCENT};
  --background-primary-dialog-button: ${BRAND_ACCENT};
  --highlight-primary-dialog-button-hover: ${ACCENT_HOVER};
  --highlight-primary-dialog-button-pressed: ${ACCENT_HOVER};
  --border-control-focus: ${ACCENT_ON_DARK};
  --text-link: ${ACCENT_ON_DARK};
  --canvas-background: #0b0b0d;
}

/* Header and ribbon read as one surface split by a hairline, as in the redesign. */
#toolbar .tabs {
  border-bottom: 1px solid var(--border-toolbar);
  background: var(--background-toolbar);
}
#toolbar .box-controls {
  border-bottom: 1px solid var(--border-toolbar);
  background: var(--background-toolbar);
  padding: 4px 8px;
}
#statusbar { border-top: 1px solid var(--border-toolbar); }
#left-menu, #right-menu { border-color: var(--border-toolbar) !important; }

/* Active ribbon tab: an accent line that grows in from the centre. */
.ribtab > a {
  position: relative;
  /* Type only: the vendor sizes and places its tab row, and overriding the
     box (height, padding, display) shifts the labels out of it. */
  font-family: var(--font-family-base-custom);
  font-weight: 500;
}
.ribtab.active > a {
  font-weight: 600;
  color: var(--brand-tab-line, ${BRAND_ACCENT});
}
.ribtab > a::after {
  content: '';
  position: absolute;
  left: 14%;
  right: 14%;
  bottom: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--brand-tab-line, ${BRAND_ACCENT});
  transform: scaleX(0);
  transition: transform .28s ${EASE};
  pointer-events: none;
}
.ribtab.active > a::after { transform: scaleX(1); }

/* Modernized toolbar buttons, controls and dropdowns */
.btn-toolbar {
  border-radius: var(--border-radius-button-toolbar, 6px);
  box-shadow: none !important;
}
.combobox, .combobox input, .btn-group {
  border-radius: var(--border-radius-form-control, 6px);
  font-family: var(--font-family-base-custom);
}
#toolbar .separator {
  border-color: var(--border-divider) !important;
  opacity: 0.6;
}

/* Ribbon content fades in when its tab is picked. */
.toolbar .panel.active { animation: brand-panel-in .22s ${EASE}; }

.btn-toolbar, .btn-category, .btn, .ribtab > a, .dropdown-menu li > a {
  transition: background-color .15s ease, color .15s ease, box-shadow .15s ease;
}
.btn-toolbar:active:not(.disabled), .btn-category:active { transform: scale(.95); }
.btn-group.open > .dropdown-menu, .dropdown-menu.show {
  animation: brand-menu-in .16s ${EASE};
  box-shadow: 0 14px 34px -12px rgba(0, 0, 0, .28);
}
.asc-window.modal { animation: brand-fade-in .18s ease; }

@keyframes brand-panel-in {
  from { opacity: 0; transform: translateY(-3px); }
  to { opacity: 1; transform: none; }
}
@keyframes brand-menu-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: none; }
}
@keyframes brand-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .toolbar .panel.active, .btn-group.open > .dropdown-menu, .dropdown-menu.show, .asc-window.modal { animation: none; }
  .ribtab > a::after { transition: none; }
  .btn-toolbar:active:not(.disabled), .btn-category:active { transform: none; }
}
`;
}

interface SkinWindow {
  __brandSkinSynced?: boolean;
  Common?: { UI?: { Themes?: { getThemeColors?: () => Record<string, string> } } };
  editor?: { asc_setSkin?: (colors: Record<string, string>) => void };
}

/**
 * The SDK paints the canvas (page surround, rulers, scrollbars) from a colour
 * table it reads off the CSS variables once, when the theme is applied at boot,
 * which can be before this skin lands. Hand it the table again, read through
 * the vendor's own reader, then let it repaint. Later theme switches re-read
 * the variables themselves. Returns true once done for this frame.
 */
export function syncBrandSkinToCanvas(win: Window): boolean {
  const w = win as unknown as SkinWindow;
  if (w.__brandSkinSynced) return true;
  const getColors = w.Common?.UI?.Themes?.getThemeColors;
  const setSkin = w.editor?.asc_setSkin;
  if (typeof getColors !== 'function' || typeof setSkin !== 'function') return false;
  try {
    setSkin.call(w.editor, getColors());
    win.dispatchEvent(new Event('resize'));
  } catch {
    // A frame mid-boot can throw; the next guard tick retries.
    return false;
  }
  w.__brandSkinSynced = true;
  return true;
}

/** Idempotent: adds the skin once per editor frame document. */
export function injectBrandSkinCss(doc: Document): void {
  if (doc.getElementById('oo-brand-skin-css')) return;
  const style = doc.createElement('style');
  style.id = 'oo-brand-skin-css';
  // Resolved against the host page, which serves public/ran-fonts/ next to it.
  style.textContent = brandSkinCss(new URL('/ran-fonts/Geist-Variable.woff2', window.location.href).href);
  (doc.head || doc.documentElement).appendChild(style);
}
