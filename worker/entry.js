// Adds Spill lessons (the owner's standing corrections) in front of the existing Spill Worker.
// Deploy with main = worker/entry.js. index.js, its database and bindings are unchanged.
import spill from './index.js';
// The lessons graph is inlined as JS by scripts/build_worker_assets.py: the upload API that
// deploys this Worker refuses a JSON module import.
import graph from './lessons-graph.js';
export { SpillDB } from './index.js';

const SURFACES = ['email', 'web_release', 'research', 'foi'];
const HINT = ' Before any email draft, webapp release or research task, call spill_lessons and meet every rule it returns.';

// Graph retrieval: rules for the surface are the seeds, keyword hits rank them, shared themes add neighbours.
export function retrieve(task = '', surface = '') {
  const words = new Set(String(task).toLowerCase().match(/[a-z_]+/g) || []);
  const hits = r => r.keywords.filter(k => words.has(k)).length;
  const seeds = graph.rules.filter(r => !SURFACES.includes(surface) || r.surfaces.includes('all') || r.surfaces.includes(surface));
  const themes = new Set(seeds.filter(hits).flatMap(r => r.themes));
  const related = graph.rules.filter(r => !seeds.includes(r) && (hits(r) > 1 || (hits(r) && r.themes.some(t => themes.has(t)))));
  const rank = r => hits(r) * 100 + r.times_seen;
  return {
    version: graph.version, surface: SURFACES.includes(surface) ? surface : 'all',
    instruction: 'Meet every rule. Before finishing, check each done_when and report any you could not meet.',
    rules: [...seeds, ...related].sort((a, b) => rank(b) - rank(a))
      .map(({ id, rule, done_when, themes: t, times_seen }) => ({ id, rule, done_when, themes: t, times_seen })),
  };
}

const TOOL = { name: 'spill_lessons', description: 'The owner\'s standing corrections for a task. Call BEFORE drafting email, releasing a webapp or researching, and check the result before finishing.',
  inputSchema: { type: 'object', properties: { task: { type: 'string', description: 'what you are about to do' }, surface: { type: 'string', enum: SURFACES } }, required: ['task'] } };
const headers = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const reply = o => new Response(JSON.stringify(o), { headers });

const markdown = () => ['# Spill lessons: the owner\'s standing corrections', 'Meet every rule that applies before finishing. No rule authorises sending, spending or publishing private data.',
  ...graph.rules.map(r => `- **${r.id}** (${r.surfaces.join(', ')}): ${r.rule} Done when: ${r.done_when}`)].join('\n\n');

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    const onHost = u.hostname === 'cedwyn-datro.bucklerfamily.estate';
    if (onHost && u.pathname === '/spill/api/lessons') return reply(retrieve(u.searchParams.get('task') || '', u.searchParams.get('surface') || ''));
    if (onHost && u.pathname === '/spill/lessons.md') return new Response(markdown(), { headers: { ...headers, 'content-type': 'text/markdown; charset=utf-8' } });
    if (!(onHost && u.pathname === '/spill/api/mcp' && req.method === 'POST')) return spill.fetch(req, env, ctx);

    const msg = await req.clone().json().catch(() => null);
    if (msg && msg.method === 'tools/call' && msg.params?.name === 'spill_lessons') {
      const a = msg.params.arguments || {}, r = retrieve(a.task, a.surface);
      return reply({ jsonrpc: '2.0', id: msg.id ?? null, result: { content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r } });
    }
    const res = await spill.fetch(req, env, ctx);
    if (!msg || !['initialize', 'tools/list'].includes(msg.method)) return res;
    const out = await res.json();
    if (msg.method === 'initialize') out.result.instructions += HINT;
    else out.result.tools.unshift(TOOL);
    return reply(out);
  },
};