import { t } from '@ranuts/shared/i18n';

/**
 * 18. Video and audio in presentations. The vendor web build leaves both halves
 * to the desktop app:
 *  - `asc_AddVideo` / `asc_AddAudio` are not defined in the web SDK (the
 *    toolbar only creates its buttons when `AscDesktopEditor` is present), so
 *    nothing can be inserted;
 *  - every play / pause / show-controls call ends in
 *    `AscDesktopEditor.CallMediaPlayerCommand`, so embedded media never plays.
 *
 * a. asc_AddVideo / asc_AddAudio: pick a local file, register it and a poster
 *    under one `display8image<N>` base name, and insert the poster as a media
 *    picture. The SDK finds a picture's media by the poster's base name plus
 *    the media extension (getMediaFileName), and x2t only embeds the media on
 *    save when the name follows its own `display8image` pattern -- any other
 *    name is written as an external link to a file that does not exist
 *    (verified by saving to PPTX and reading the package back).
 * b. callMediaPlayerCommand: an HTML5 <video>/<audio> laid over the shape
 *    (FrameRect is in the frame's client pixels) with a small control bar
 *    (ControlRect).
 */

const MEDIA_BASE = 'display8image';
const STYLE_ID = 'oo-media-style';

interface DocUrls {
  addImageUrl(name: string, url: string): void;
  getImageUrl(name: string): string | null;
}

interface Rect {
  X: number;
  Y: number;
  W: number;
  H: number;
}

interface PlayerData {
  FrameRect?: Rect;
  ControlRect?: Rect;
  IsVideo?: boolean;
  Mute?: boolean;
  Volume?: number | null;
  StartTime?: number | null;
}

interface Drawing {
  Id: string;
  getMediaFileName(): string | null;
}

interface MediaData {
  getDrawing(): Drawing | null;
  isValid(): boolean;
}

interface SlideApi {
  mediaData: MediaData | null;
  getPlayerData(cmd: string): PlayerData | null;
  isSlideShow?(): boolean;
  asc_registerCallback(name: string, cb: (...args: unknown[]) => void): void;
  ImageLoader: { LoadImagesWithCallback(urls: string[], cb: () => void): void };
  WordControl: {
    m_oLogicDocument: {
      addImages(images: unknown[], placeholder?: unknown): void;
      GetCurrentSlide(): { graphicObjects?: { checkShowMediaControlOnSelect?(): void } } | null;
    };
  };
  callMediaPlayerCommand(cmd: string, data: MediaData | null): void;
  asc_AddVideo?(placeholder?: unknown): void;
  asc_AddAudio?(placeholder?: unknown): void;
}

type MediaWin = Window & {
  Asc?: { editor?: SlideApi };
  AscCommon?: { g_oDocumentUrls?: DocUrls };
  __ooMediaGuard?: boolean;
};

type Kind = 'video' | 'audio';

// ---------------------------------------------------------------- insert ---

function pickFile(doc: Document, accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

function extOf(file: File, kind: Kind): string {
  const fromName = /\.([a-z0-9]{2,5})$/i.exec(file.name)?.[1];
  if (fromName) return fromName.toLowerCase();
  const sub = /\/([a-z0-9]+)/i.exec(file.type)?.[1]?.toLowerCase();
  if (sub === 'mpeg') return kind === 'audio' ? 'mp3' : 'mpeg';
  return sub || (kind === 'video' ? 'mp4' : 'mp3');
}

function canvasUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('poster'))), 'image/png'),
  );
}

/** A flat poster with a play triangle (audio, or a video the browser cannot decode). */
function drawGlyphPoster(doc: Document, w: number, h: number, kind: Kind): HTMLCanvasElement {
  const c = doc.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = kind === 'video' ? '#1f2329' : '#e8ebef';
  g.fillRect(0, 0, w, h);
  const s = Math.min(w, h) * 0.32;
  g.fillStyle = kind === 'video' ? '#ffffff' : '#3a4250';
  g.beginPath();
  if (kind === 'video') {
    g.moveTo(w / 2 - s / 2.4, h / 2 - s / 2);
    g.lineTo(w / 2 + s / 1.8, h / 2);
    g.lineTo(w / 2 - s / 2.4, h / 2 + s / 2);
  } else {
    // speaker: box + cone, then two arcs
    const x = w / 2 - s / 1.6;
    g.rect(x, h / 2 - s / 5, s / 3, (s * 2) / 5);
    g.moveTo(x + s / 3, h / 2 - s / 5);
    g.lineTo(x + s / 1.4, h / 2 - s / 1.8);
    g.lineTo(x + s / 1.4, h / 2 + s / 1.8);
    g.lineTo(x + s / 3, h / 2 + s / 5);
  }
  g.fill();
  if (kind === 'audio') {
    g.strokeStyle = g.fillStyle;
    g.lineWidth = Math.max(2, s / 10);
    for (const r of [s / 2.2, s / 1.4]) {
      g.beginPath();
      g.arc(w / 2 - s / 1.6 + s / 1.4, h / 2, r, -Math.PI / 4, Math.PI / 4);
      g.stroke();
    }
  }
  return c;
}

/** First frame of the video, capped at 1280px wide; a glyph poster when it cannot be decoded. */
async function videoPoster(doc: Document, url: string): Promise<{ url: string; width: number; height: number }> {
  const v = doc.createElement('video');
  v.muted = true;
  v.preload = 'auto';
  v.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      v.addEventListener('loadeddata', () => resolve(), { once: true });
      v.addEventListener('error', () => reject(new Error('decode')), { once: true });
      setTimeout(() => reject(new Error('timeout')), 8000);
    });
    await new Promise<void>((resolve) => {
      v.addEventListener('seeked', () => resolve(), { once: true });
      v.currentTime = Math.min(0.1, (v.duration || 0) / 2);
    });
    const scale = Math.min(1, 1280 / v.videoWidth);
    const c = doc.createElement('canvas');
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
    return { url: await canvasUrl(c), width: c.width, height: c.height };
  } catch {
    return { url: await canvasUrl(drawGlyphPoster(doc, 640, 360, 'video')), width: 640, height: 360 };
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}

function nextBase(urls: DocUrls, ext: string): string {
  // Opened decks use display8image1..n; start well clear of them.
  for (let n = 1000; ; n++) {
    const base = `${MEDIA_BASE}${n}`;
    if (!urls.getImageUrl(`${base}.png`) && !urls.getImageUrl(`${base}.${ext}`)) return base;
  }
}

async function insertMedia(win: MediaWin, kind: Kind, placeholder?: unknown): Promise<void> {
  const api = win.Asc?.editor;
  const urls = win.AscCommon?.g_oDocumentUrls;
  if (!api || !urls) return;
  const file = await pickFile(win.document, kind === 'video' ? 'video/*' : 'audio/*');
  if (!file) return;
  const ext = extOf(file, kind);
  const mediaUrl = URL.createObjectURL(file);
  const poster =
    kind === 'video'
      ? await videoPoster(win.document, mediaUrl)
      : { url: await canvasUrl(drawGlyphPoster(win.document, 128, 128, 'audio')), width: 128, height: 128 };
  const base = nextBase(urls, ext);
  urls.addImageUrl(`${base}.png`, poster.url);
  urls.addImageUrl(`${base}.${ext}`, mediaUrl);
  api.ImageLoader.LoadImagesWithCallback([poster.url], () => {
    // Only the extension of the media name is kept; the bytes are found by the poster's base name.
    const image = {
      src: `${base}.png`,
      Image: { width: poster.width, height: poster.height },
      [kind === 'video' ? 'videoUrl' : 'audioUrl']: `maskFile.${ext}`,
    };
    const doc = api.WordControl.m_oLogicDocument;
    doc.addImages([image], placeholder);
    // addImages selects the new picture without the media check a click runs; show its player now.
    doc.GetCurrentSlide()?.graphicObjects?.checkShowMediaControlOnSelect?.();
  });
}

// ---------------------------------------------------------------- player ---

const ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M7 5v14l11-7z" fill="currentColor"/></svg>';
const ICON_PAUSE =
  '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
const ICON_SOUND =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>';
const ICON_MUTED =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="m16 10 4 4m0-4-4 4"/></svg>';

const CSS = `
.oo-media-frame{position:fixed;z-index:10000;background:#000;pointer-events:none;display:none}
.oo-media-frame.on{display:block}
.oo-media-frame.click{pointer-events:auto;cursor:pointer;background:transparent;display:block}
.oo-media-frame.click.on{background:#000}
.oo-media-frame video{width:100%;height:100%;object-fit:fill;display:block}
.oo-media-bar{position:fixed;z-index:10001;display:none;align-items:center;gap:8px;box-sizing:border-box;
  padding:0 10px;border-radius:8px;background:rgba(20,22,26,.86);color:#fff;font:12px/1 system-ui,sans-serif}
.oo-media-bar.on{display:flex}
.oo-media-bar button{all:unset;display:grid;place-items:center;width:28px;height:28px;border-radius:6px;cursor:pointer}
.oo-media-bar button:hover{background:rgba(255,255,255,.14)}
.oo-media-bar button:focus-visible{outline:2px solid #fff}
.oo-media-bar input{flex:1;min-width:40px;accent-color:#fff;cursor:pointer}
.oo-media-bar span{font-variant-numeric:tabular-nums;white-space:nowrap}`;

const clock = (s: number): string => {
  if (!Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

interface Player {
  id: string;
  el: HTMLMediaElement;
  frame: HTMLElement;
  bar: HTMLElement;
  dispose(): void;
}

function createPlayer(win: MediaWin, drawing: Drawing, url: string, data: PlayerData): Player {
  const doc = win.document;
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.appendChild(style);
  }
  const isVideo = data.IsVideo !== false;
  const el = doc.createElement(isVideo ? 'video' : 'audio');
  el.src = url;
  el.preload = 'auto';
  el.muted = !!data.Mute;
  if (typeof data.Volume === 'number') el.volume = Math.max(0, Math.min(1, data.Volume / 100));
  if (data.StartTime) el.currentTime = data.StartTime / 1000;

  // The frame shows the video over the poster once it plays; in a slide show it
  // also takes the click, which would otherwise advance the slide.
  const frame = doc.createElement('div');
  frame.className = 'oo-media-frame';
  if (isVideo) frame.appendChild(el);
  frame.addEventListener('click', () => (el.paused ? void el.play() : el.pause()));

  const bar = doc.createElement('div');
  bar.className = 'oo-media-bar';
  bar.innerHTML = `<button type="button" data-a="play"></button><input type="range" min="0" max="1000" value="0" aria-label="${t('mediaSeek')}"><span>0:00 / 0:00</span><button type="button" data-a="mute"></button>`;
  const [playBtn, seek, time, muteBtn] = [
    bar.children[0] as HTMLButtonElement,
    bar.children[1] as HTMLInputElement,
    bar.children[2] as HTMLElement,
    bar.children[3] as HTMLButtonElement,
  ];
  const sync = (): void => {
    playBtn.innerHTML = el.paused ? ICON_PLAY : ICON_PAUSE;
    playBtn.setAttribute('aria-label', t(el.paused ? 'mediaPlay' : 'mediaPause'));
    muteBtn.innerHTML = el.muted ? ICON_MUTED : ICON_SOUND;
    muteBtn.setAttribute('aria-label', t('mediaMute'));
    muteBtn.setAttribute('aria-pressed', String(el.muted));
    if (el.duration) seek.value = String(Math.round((el.currentTime / el.duration) * 1000));
    time.textContent = `${clock(el.currentTime)} / ${clock(el.duration)}`;
    frame.classList.toggle('on', isVideo && (!el.paused || el.currentTime > 0));
  };
  playBtn.addEventListener('click', () => (el.paused ? void el.play() : el.pause()));
  muteBtn.addEventListener('click', () => (el.muted = !el.muted));
  seek.addEventListener('input', () => {
    if (el.duration) el.currentTime = (Number(seek.value) / 1000) * el.duration;
  });
  // Keep pointer events away from the editor canvas underneath.
  for (const node of [frame, bar]) {
    node.addEventListener('mousedown', (e) => e.stopPropagation());
    node.addEventListener('pointerdown', (e) => e.stopPropagation());
  }
  for (const ev of ['play', 'pause', 'timeupdate', 'durationchange', 'volumechange', 'ended'])
    el.addEventListener(ev, sync);
  doc.body.append(frame, bar);
  if (!isVideo) doc.body.appendChild(el);
  sync();

  return {
    id: drawing.Id,
    el,
    frame,
    bar,
    dispose() {
      el.pause();
      el.removeAttribute('src');
      el.load();
      frame.remove();
      bar.remove();
      el.remove();
    },
  };
}

function place(node: HTMLElement, r: Rect | undefined): void {
  if (!r) return;
  Object.assign(node.style, { left: `${r.X}px`, top: `${r.Y}px`, width: `${r.W}px`, height: `${r.H}px` });
}

export function installMediaGuard(win: Window): boolean {
  const w = win as MediaWin;
  if (w.__ooMediaGuard) return true;
  const api = w.Asc?.editor;
  const urls = w.AscCommon?.g_oDocumentUrls;
  // Presentations only: the slide API is the one that routes media to a player.
  if (!api || !urls || typeof api.callMediaPlayerCommand !== 'function' || typeof api.getPlayerData !== 'function')
    return false;

  api.asc_AddVideo = (placeholder?: unknown) => void insertMedia(w, 'video', placeholder);
  api.asc_AddAudio = (placeholder?: unknown) => void insertMedia(w, 'audio', placeholder);

  let player: Player | null = null;
  const dispose = (): void => {
    player?.dispose();
    player = null;
  };
  const inShow = (): boolean => !!api.isSlideShow?.();

  const ensure = (md: MediaData | null): Player | null => {
    const drawing = md?.isValid() ? md.getDrawing() : null;
    if (!drawing) return null;
    if (player?.id === drawing.Id) return player;
    dispose();
    const name = drawing.getMediaFileName();
    const url = name ? urls.getImageUrl(name) : null;
    const data = api.getPlayerData('update');
    if (!url || !data) return null;
    player = createPlayer(w, drawing, url, data);
    return player;
  };
  const layout = (p: Player, showBar: boolean): void => {
    const data = api.getPlayerData('update');
    place(p.frame, data?.FrameRect);
    place(p.bar, data?.ControlRect);
    p.frame.classList.toggle('click', inShow());
    if (showBar) p.bar.classList.add('on');
  };

  // shortcut: the overlay ignores shape rotation and flips; upgrade if rotated media turns up.
  api.callMediaPlayerCommand = function (this: SlideApi, cmd: string, md: MediaData | null) {
    this.mediaData = md;
    if (!cmd) return;
    if (cmd === 'hideMediaControl') {
      // Leaving a playing clip in a slide show keeps it playing; anywhere else it stops.
      if (player && inShow() && !player.el.paused) player.bar.classList.remove('on');
      else dispose();
      return;
    }
    const p = ensure(md);
    if (!p) return;
    layout(p, cmd === 'showMediaControl' || (cmd === 'update' && p.bar.classList.contains('on')));
    if (cmd.startsWith('play') || cmd === 'resume') void p.el.play().catch(() => {});
    else if (cmd === 'pause') p.el.pause();
    else if (cmd === 'togglePause') void (p.el.paused ? p.el.play().catch(() => {}) : p.el.pause());
    else if (cmd === 'stop') dispose();
  };

  api.asc_registerCallback('asc_onEndDemonstration', dispose);
  api.asc_registerCallback('asc_onDemonstrationSlideChanged', dispose);
  w.addEventListener('pagehide', dispose);

  w.__ooMediaGuard = true;
  return true;
}
