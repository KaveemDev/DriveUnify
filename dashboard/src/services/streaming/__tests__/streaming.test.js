import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_VIDEO_FORMATS,
  getVideoFormatInfo,
  isSupportedVideoFile,
  buildEmbedCode,
  formatStreamingError,
  normalizeStreamUrl,
} from '../formats.js';

describe('Video Streaming Formats & Embeds', () => {
  it('recognizes all 8 required video formats', () => {
    const expected = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', '3gp', 'ogv'];
    assert.deepEqual(
      SUPPORTED_VIDEO_FORMATS.map((f) => f.ext).sort(),
      expected.sort()
    );
  });

  it('returns high compatibility without warning for MP4 and WebM', () => {
    const mp4 = getVideoFormatInfo('video/mp4', 'clip.mp4');
    assert.equal(mp4.supported, true);
    assert.equal(mp4.compatibility, 'high');
    assert.equal(mp4.warning, null);

    const webm = getVideoFormatInfo('video/webm', 'clip.webm');
    assert.equal(webm.supported, true);
    assert.equal(webm.compatibility, 'high');
    assert.equal(webm.warning, null);
  });

  it('falls back to file extension and warns for limited formats', () => {
    const mkv = getVideoFormatInfo('', 'movie.mkv');
    assert.equal(mkv.supported, true);
    assert.equal(mkv.ext, 'mkv');
    assert.equal(mkv.compatibility, 'limited');
    assert.ok(mkv.warning);
  });

  it('validates supported video files', () => {
    assert.equal(isSupportedVideoFile({ name: 'demo.mp4', type: 'video/mp4' }), true);
    assert.equal(isSupportedVideoFile({ name: 'doc.pdf', type: 'application/pdf' }), false);
  });

  it('builds HTML5 embed code with escaped attributes and branded URL', () => {
    const html = buildEmbedCode('https://stream.driveunify.com/video/AbC123xyz', 'video/mp4');
    assert.ok(html.includes('<video controls width="100%" preload="metadata" crossorigin="anonymous">'));
    assert.ok(html.includes('src="https://stream.driveunify.com/video/AbC123xyz"'));
    assert.ok(html.includes('type="video/mp4"'));
    assert.ok(html.includes('Your browser does not support HTML5 video.'));

    const escaped = buildEmbedCode('https://stream.driveunify.com/video/a"b', 'video/mp4');
    assert.ok(escaped.includes('a&quot;b'));
  });

  it('builds responsive 16:9 embed wrapper when requested', () => {
    const html = buildEmbedCode('https://stream.driveunify.com/video/AbC123xyz', 'video/mp4', {
      width: '800px',
      responsive: true,
    });
    assert.ok(html.includes('aspect-ratio: 16 / 9'));
    assert.ok(html.includes('max-width: 800px'));
  });

  it('formats actionable error messages', () => {
    assert.match(
      formatStreamingError({ code: 'functions/unauthenticated', message: 'Reconnect' }),
      /disconnected or authorization expired/i
    );
    assert.match(
      formatStreamingError({ code: 'functions/resource-exhausted', message: '429' }),
      /rate limit/i
    );
  });

  it('rewrites unconfigured stream.driveunify.com URLs to live resolver base', () => {
    assert.equal(
      normalizeStreamUrl('https://stream.driveunify.com/video/abc123'),
      'https://us-central1-drivehub-dddd8.cloudfunctions.net/resolveStreamVideo/video/abc123'
    );
    assert.equal(
      normalizeStreamUrl('https://stream.driveunify.com/video/abc123', 'https://stream.driveunify.com'),
      'https://stream.driveunify.com/video/abc123'
    );
  });
});
