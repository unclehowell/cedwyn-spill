import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

let source = await readFile(new URL('../worker/index.js', import.meta.url), 'utf8');
source = source
  .replace(/^import ASSETS from ['"]\.\/assets\.js['"];\s*/m, 'const ASSETS = {};\n')
  .replace(/^export async function checkForDuplicates/m, 'async function checkForDuplicates')
  .replace(/^export class SpillDB/m, 'class SpillDB')
  .replace(/^export default \{/m, 'globalThis.__spillWorker = {');
source += '\nglobalThis.__checkForDuplicates = checkForDuplicates;\n';

const context = vm.createContext({
  URL,
  Request,
  Response,
  TextEncoder,
  URLSearchParams,
  crypto: globalThis.crypto,
  setTimeout,
  clearTimeout,
  console
});
vm.runInContext(source, context, { filename: 'worker/index.js' });
const checkForDuplicates = context.__checkForDuplicates;

function fakeEnv({ catalogueResponse, catalogueStatus = 200, spillResponse = { hits: [] }, spillStatus = 200 } = {}) {
  const calls = { catalogue: 0, spill: 0 };
  return {
    calls,
    CATALOGUE_API: {
      async fetch(request) {
        calls.catalogue++;
        const url = new URL(request.url);
        assert.equal(url.hostname, 'cedwyn-api.internal');
        assert.equal(url.pathname, '/api/catalogue');
        assert.equal(url.searchParams.get('limit'), '10');
        assert.ok(url.searchParams.get('q'));
        return new Response(
          typeof catalogueResponse === 'string' ? catalogueResponse : JSON.stringify(catalogueResponse ?? { total: 0, items: [] }),
          { status: catalogueStatus, headers: { 'content-type': 'application/json' } }
        );
      }
    },
    SPILL: {
      idFromName: () => 'main',
      get: () => ({
        async fetch(request) {
          calls.spill++;
          assert.ok(String(request).includes('/similar?q='));
          return new Response(JSON.stringify(spillResponse), {
            status: spillStatus,
            headers: { 'content-type': 'application/json' }
          });
        }
      })
    }
  };
}

test('duplicate check verifies both sources and reports an empty candidate set', async () => {
  const env = fakeEnv();
  const result = await checkForDuplicates('Great House Farm 1916', env);
  assert.equal(result.catalogue_verified, true);
  assert.equal(result.spill_similarity_verified, true);
  assert.equal(result.checks_complete, true);
  assert.equal(result.candidate_review_required, false);
  assert.equal(result.catalogue_total, 0);
  assert.deepEqual(result.spilled, []);
  assert.equal(env.calls.catalogue, 1);
  assert.equal(env.calls.spill, 1);
});

test('catalogue HTTP failure is not misreported as an empty catalogue', async () => {
  const env = fakeEnv({ catalogueStatus: 503 });
  const result = await checkForDuplicates('Great House Farm 1916', env);
  assert.equal(result.catalogue_verified, false);
  assert.equal(result.spill_similarity_verified, true);
  assert.equal(result.checks_complete, false);
  assert.match(result.catalogue_error, /do not treat this as an empty result/);
});

test('malformed catalogue response fails closed', async () => {
  const env = fakeEnv({ catalogueResponse: { items: [] } });
  const result = await checkForDuplicates('Great House Farm 1916', env);
  assert.equal(result.catalogue_verified, false);
  assert.equal(result.checks_complete, false);
});

test('prior Spill lookup failure is not misreported as no previous submissions', async () => {
  const env = fakeEnv({ spillStatus: 502 });
  const result = await checkForDuplicates('Great House Farm 1916', env);
  assert.equal(result.catalogue_verified, true);
  assert.equal(result.spill_similarity_verified, false);
  assert.equal(result.checks_complete, false);
  assert.match(result.spilled_error, /do not treat this as an empty result/);
});

test('candidate matches are returned for review rather than silently ignored', async () => {
  const env = fakeEnv({
    catalogueResponse: { total: 1, items: [{ id: 'EV-123', kind: 'document', title: 'Great House Farm 1916', date_display: '1916', page: '/docs/ev-123/' }] },
    spillResponse: { hits: [{ id: 'SP-00001', matched_words: 3 }] }
  });
  const result = await checkForDuplicates('Great House Farm 1916', env);
  assert.equal(result.checks_complete, true);
  assert.equal(result.candidate_review_required, true);
  assert.equal(result.catalogue[0].id, 'EV-123');
  assert.equal(result.spilled[0].id, 'SP-00001');
});

test('missing catalogue binding fails closed', async () => {
  const env = fakeEnv();
  delete env.CATALOGUE_API;
  const result = await checkForDuplicates('Great House Farm 1916', env);
  assert.equal(result.catalogue_verified, false);
  assert.equal(result.checks_complete, false);
});
