import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const bridge = fileURLToPath(new URL('../scripts/submit_pending.py', import.meta.url));

test('deleting the final pending batch is a successful no-op', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'spill-empty-intake-'));
  mkdirSync(join(cwd, 'imports', 'pending'), { recursive: true });
  try {
    const result = spawnSync('python3', [bridge], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, BATCH_FILE: '' },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /No pending batch files; nothing to submit\./);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('a manually selected batch cannot escape imports/pending', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'spill-intake-path-'));
  mkdirSync(join(cwd, 'imports', 'pending'), { recursive: true });
  writeFileSync(join(cwd, 'private.json'), JSON.stringify({
    agent: 'test', session_id: 'test', items: [{ fact: 'not read', date: 'undated' }],
  }));
  try {
    const result = spawnSync('python3', [bridge], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, BATCH_FILE: 'imports/pending/../../private.json' },
    });
    assert.notEqual(result.status, 0, 'an out-of-folder batch must fail closed');
    assert.match(result.stderr, /Refusing a batch outside imports\/pending\//);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
