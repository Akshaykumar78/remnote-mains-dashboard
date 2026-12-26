import { readFileSync } from 'fs';
import { parseManifest } from '@remnote/plugin-sdk';
import { expect, it } from 'vitest';

it('the manifest is valid, unlisted and read-only', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));
  expect(parseManifest(manifest)).toMatchObject({ success: true });
  expect(manifest.unlisted).toBe(true);
  expect(manifest.requiredScopes).toEqual([{ type: 'All', level: 'Read' }]);
});
