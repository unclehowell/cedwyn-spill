import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../spill.js', import.meta.url), 'utf8');

test('human source form keeps an in-progress draft in tab-local storage', () => {
  assert.match(source, /SOURCE_DRAFT_KEY="cedwyn-spill-source-form:v1"/);
  assert.match(source, /d\.addEventListener\("input",saveSourceDraft,true\)/);
  assert.match(source, /d\.addEventListener\("change",saveSourceDraft,true\)/);
  assert.match(source, /window\.addEventListener\("pageshow",restoreSourceDraft\)/);
  assert.match(source, /new MutationObserver\(function\(\)\{restoreSourceDraft\(\);\}\)/);
});

test('draft is cleared only after the API confirms an item was stored', () => {
  const stored = source.indexOf('if(first.result==="stored")');
  const clear = source.indexOf('sessionStorage.removeItem(SOURCE_DRAFT_KEY)', stored);
  const reset = source.indexOf('sourceForm.reset()', stored);
  assert.ok(stored >= 0 && clear > stored && reset > clear);
  assert.equal(source.indexOf('sessionStorage.removeItem(SOURCE_DRAFT_KEY)'), clear);
});
