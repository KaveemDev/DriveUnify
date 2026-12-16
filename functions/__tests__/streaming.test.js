const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  TOKEN_REGEX,
  generatePublicToken,
  hashToken,
  maskToken,
  buildDirectDeliveryUrl,
  buildBrandedStreamUrl,
  extractTokenFromRequest,
  createResolveStreamHandler,
} = require('../streaming');

const makeRes = () => {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    set(hdrs) {
      Object.assign(this.headers, hdrs);
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('Backend Video Streaming Helpers & Resolver', () => {
  it('generates unpredictable URL-safe tokens and SHA-256 hashes', () => {
    const t1 = generatePublicToken();
    const t2 = generatePublicToken();
    assert.notEqual(t1, t2);
    assert.match(t1, TOKEN_REGEX);
    assert.equal(hashToken(t1).length, 64);
    assert.equal(maskToken(t1).includes('...'), true);
  });

  it('builds direct Google Drive delivery URL with confirm=t', () => {
    const url = buildDirectDeliveryUrl('1abcDEF_234');
    assert.equal(
      url,
      'https://drive.usercontent.google.com/download?id=1abcDEF_234&export=download&confirm=t'
    );
  });

  it('builds branded stream URL and extracts token from /video/:token', () => {
    const url = buildBrandedStreamUrl('AbC123xyz_0123456789', 'https://stream.driveunify.com');
    assert.equal(url, 'https://stream.driveunify.com/video/AbC123xyz_0123456789');
    assert.equal(
      extractTokenFromRequest({ path: '/video/AbC123xyz_0123456789' }),
      'AbC123xyz_0123456789'
    );
  });

  it('redirects active valid token with 302 and security headers without leaking DB IDs', async () => {
    const token = generatePublicToken();
    const tokenHash = hashToken(token);
    const db = {
      doc: (path) => ({
        async get() {
          if (path === `streaming_links/${tokenHash}`) {
            return {
              exists: true,
              data: () => ({
                status: 'active',
                driveFileId: 'drive_file_999',
                expiresAt: null,
              }),
            };
          }
          return { exists: false };
        },
      }),
    };

    const handler = createResolveStreamHandler({ db });
    const res = makeRes();
    await handler({ method: 'GET', path: `/video/${token}` }, res);

    assert.equal(res.statusCode, 302);
    assert.equal(
      res.headers.Location,
      'https://drive.usercontent.google.com/download?id=drive_file_999&export=download&confirm=t'
    );
    assert.equal(res.headers['Access-Control-Allow-Origin'], '*');
    assert.equal(res.headers['Cache-Control'], 'private, no-store, max-age=0');
    assert.equal(res.headers['Referrer-Policy'], 'no-referrer');
  });

  it('returns 404 for invalid/missing tokens and 410 for revoked or expired links', async () => {
    const revokedToken = generatePublicToken();
    const expiredToken = generatePublicToken();
    const records = {
      [`streaming_links/${hashToken(revokedToken)}`]: { status: 'revoked', driveFileId: 'f1' },
      [`streaming_links/${hashToken(expiredToken)}`]: { status: 'active', driveFileId: 'f2', expiresAt: 1000 },
    };
    const db = {
      doc: (path) => ({
        async get() {
          const data = records[path];
          return data ? { exists: true, data: () => data } : { exists: false };
        },
      }),
    };

    const handler = createResolveStreamHandler({ db, now: () => 5000 });

    const badRes = makeRes();
    await handler({ method: 'GET', path: '/video/bad' }, badRes);
    assert.equal(badRes.statusCode, 404);

    const revokedRes = makeRes();
    await handler({ method: 'GET', path: `/video/${revokedToken}` }, revokedRes);
    assert.equal(revokedRes.statusCode, 410);
    assert.equal(revokedRes.body.error, 'revoked');

    const expiredRes = makeRes();
    await handler({ method: 'GET', path: `/video/${expiredToken}` }, expiredRes);
    assert.equal(expiredRes.statusCode, 410);
    assert.equal(expiredRes.body.error, 'expired');

    const postRes = makeRes();
    await handler({ method: 'POST', path: `/video/${revokedToken}` }, postRes);
    assert.equal(postRes.statusCode, 405);
  });
});
