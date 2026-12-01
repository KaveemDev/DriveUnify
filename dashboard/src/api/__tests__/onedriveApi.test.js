import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOneDriveFile } from '../onedriveApi.js';
import { getAccountId } from '../../utils/helpers.js';

test('root children map to the "root" parent, nested items keep their parent id', () => {
  const top = normalizeOneDriveFile({ id: 'A', name: 'a.pdf', size: 5, file: { mimeType: 'application/pdf' }, parentReference: { id: 'R', path: '/drive/root:' } }, 'me@x.com');
  assert.deepEqual(top.parents, ['root']);
  assert.equal(top.provider, 'onedrive');
  assert.equal(top.isFolder, false);

  const nested = normalizeOneDriveFile({ id: 'B', name: 'Docs', folder: { childCount: 0 }, parentReference: { id: 'F1', path: '/drive/root:/Work' } }, 'me@x.com');
  assert.deepEqual(nested.parents, ['F1']);
  assert.equal(nested.isFolder, true);
  assert.equal(nested.size, 0);
});

test('a OneDrive account gets its own id next to a same-email Drive and Dropbox account', () => {
  const email = 'me@x.com';
  const ids = ['google_drive', 'dropbox', 'onedrive'].map((provider) => getAccountId({ provider, email }));
  assert.deepEqual(ids, ['me_x_com', 'dropbox_me_x_com', 'onedrive_me_x_com']);
});
