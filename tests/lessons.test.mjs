import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { retrieve } from '../worker/entry.js';

const call = (body) => worker.fetch(new Request('https://cedwyn-datro.bucklerfamily.estate/spill/api/mcp', { method: 'POST', body: JSON.stringify(body) }), {}, {});
const ids = r => r.rules.map(x => x.id);

test('email tasks get email and core rules, not release rules', () => {
  const r = retrieve('draft a reply to a refusal', 'email');
  for (const id of ['finish', 'connect', 'sop_over_replies', 'redactions', 'hive_drafts']) assert.ok(ids(r).includes(id), id);
  assert.ok(!ids(r).includes('verify_release'));
});

test('MCP lists and runs spill_lessons alongside the existing tools', async () => {
  const list = await (await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).json();
  const names = list.result.tools.map(t => t.name);
  assert.ok(names.includes('spill_lessons') && names.includes('spill_submit'));
  const run = await (await call({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'spill_lessons', arguments: { task: 'release the map webapp', surface: 'web_release' } } })).json();
  assert.ok(ids(run.result.structuredContent).includes('verify_release'));
  const init = await (await call({ jsonrpc: '2.0', id: 3, method: 'initialize' })).json();
  assert.match(init.result.instructions, /spill_lessons/);
});
