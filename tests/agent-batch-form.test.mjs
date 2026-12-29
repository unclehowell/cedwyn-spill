import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = readFileSync(new URL('../spill.js', import.meta.url), 'utf8');

test('Spill exposes a dedicated exact-envelope agent batch form', () => {
  assert.match(html, /id="agent-batch-form"/);
  assert.match(html, /id="agent-batch-json"/);
  assert.match(html, /exact protocol batch \(JSON\)/);
});

test('agent batch handler preserves and forwards the original JSON text', () => {
  const start = js.indexOf('/* Agent batch form:');
  const end = js.indexOf('/* Human source intake', start);
  assert.ok(start >= 0 && end > start, 'agent batch handler is present before human form handler');
  const handler = js.slice(start, end);
  assert.match(handler, /JSON\.parse\(raw\)/);
  assert.match(handler, /payload\.session_id/);
  assert.match(handler, /payload\.window_from/);
  assert.match(handler, /payload\.window_to/);
  assert.match(handler, /payload\.catalogue_checked!==true/);
  assert.match(handler, /payload\.items\.length>25/);
  assert.match(handler, /bytes>32768/);
  assert.match(handler, /fetch\(BASE\+"\/submit"[^]*body:raw/);
  assert.doesNotMatch(handler, /JSON\.stringify\(payload/);
});

test('agent batch form reports item IDs and server rejections', () => {
  const start = js.indexOf('/* Agent batch form:');
  const end = js.indexOf('/* Human source intake', start);
  const handler = js.slice(start, end);
  assert.match(handler, /row\.id/);
  assert.match(handler, /row\.error/);
  assert.match(handler, /result\.watermark/);
});
