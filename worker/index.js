import ASSETS from './assets.js';
// Spill webapp backend (webapp 44 of 59, https://bucklerfamily.estate/spill/).
// Serverless: one Cloudflare Worker (cedwyn-spill) + its own SQLite database (SQLite-backed Durable Object "cedwyn-spill").
// The page, llms.txt and protocol.json are built reproducibly from the dedicated repository root files by
// scripts/build_worker_assets.py. This Worker answers /spill/api/* and serves the generated page assets as a fallback.
// Outside agents cannot reach HubSpot, so each accepted submission is stored here; a mirror step on the editors'
// side turns new items into HubSpot tasks "[SPILL] <short title> -> <target webapp>", and the spill processor adds checked items
// to the target webapp's database and re-releases that webapp's branch. Free plan only. - Cedwyn editors

const VERSION = '1.6.9';
const SITE = 'https://bucklerfamily.estate';
const WORKER_HOST = 'cedwyn-datro.bucklerfamily.estate';
const DAY_CAP = 150;            // new items stored per UTC day (keeps writes under ~200/day)
const MEMORY_DAY_CAP = 2;
const MEMORY_IP_DAY_CAP = 1;
const HOUR_CAP_SENDER = 30;     // items per sender per hour (in-memory, no writes)
const MAX_BODY = 32768;         // bytes per request
const MAX_ITEMS = 25;           // items per request
const TARGETS = ['catalogue','chronology','familytree','nomenclature','research','missing-records','book-register','wiki','wayback','maps','tithe-h3','estate','mr-wolf','forensic','dartboard','patagonia','documentary','directory','ebooks-errata','unsure'];
const SCOPE = /(williams|t[yŷ]\s?-?mawr|tymawr|great\s+house|llandough|llandochau|landoche|cedwyn|cedfin|cydfin|red\s+fen|leckwith|cogan|dochdwy|llandough-juxta|penarth|glamorgan|bp\s+properties|buckler)/i;
const NOT_CHECKED_LINES = [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/, /(\+44\s?|\b0)(\d[\s-]?){9,10}\b/, /\b[A-Z]{2}\d{6}[A-D]\b/, /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/];
const SECRET = /(api[_-]?key|access[_-]?token|bearer\s+[a-z0-9]|password\s*[:=]|passwd|secret\s*[:=]|private[_-]?key|\bsk-[a-z0-9]{10,}|\bghp_[a-z0-9]{10,}|\bAKIA[A-Z0-9]{12,}|-----BEGIN)/i;
const LONGTOKEN = /\b(?=[A-Za-z0-9_]*\d)(?=[A-Za-z0-9_]*[A-Za-z])[A-Za-z0-9_]{36,}\b/;
const PRODUCER = /\bsi[oô]n\s+(ap\s+)?buckler\b|\bhywel\s*ap\s*buckler\b/i;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, mcp-session-id' };
const json = (o, s) => new Response(JSON.stringify(o, null, 1), { status: s || 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/https?:\/\/(www\.)?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const today = () => new Date().toISOString().slice(0, 10);

/* Reserve a public-memory slot per accepted item, not once per request. */
export function createMemoryQuotaCounter(dayCount, senderCount) {
  let day = Math.max(0, Number.isSafeInteger(dayCount) ? dayCount : 0);
  let sender = Math.max(0, Number.isSafeInteger(senderCount) ? senderCount : 0);
  return {
    reserve() {
      if (day >= MEMORY_DAY_CAP) return {
        result: 'public_day_full',
        error: 'the memory form takes two a day and today\'s are already in; please come back tomorrow'
      };
      if (sender >= MEMORY_IP_DAY_CAP) return {
        result: 'public_ip_full',
        error: 'you have already sent a memory today; the form takes one a day from each person'
      };
      day += 1;
      sender += 1;
      return null;
    }
  };
}


const ASSESSMENT_RELATIONSHIPS = ['first_hand_contemporaneous','official_record_of_its_own_action','first_hand_retrospective_testimony','second_hand_account','secondary_narrative','tertiary_summary_or_catalogue_description','research_inference','unknown'];
const ASSESSMENT_KINDS = ['official_record','private_record','oral_testimony','press','diary_or_journal','secondary_book_or_article','institutional_catalogue','web_transcription','image_or_photograph','research_note','other','unknown'];
const ASSESSMENT_ACCESS = ['original_inspected','copy_inspected','digital_image_inspected','transcription_inspected','ocr_only','catalogue_description_only','citation_only','not_inspected'];
const ASSESSMENT_AUTHENTICITY = ['authenticated_original','official_certified_copy','ordinary_copy','digitised_image','transcription','ocr_transcription','derivative_summary','unknown'];
const ASSESSMENT_COMPLETENESS = ['complete','partial','extract','redacted','unknown'];

/* The letter grades the source; the number grades one proposition. No composite score is calculated. */
export function normalizeSourceAssessment(raw, agent) {
  if (raw == null) return {
    ok: true,
    value: {
      model: 'cedwyn-source-assessment/1.1.0',
      assessment_scope: 'record_level_screen',
      source_relationship: 'unknown',
      source_relationship_basis: 'Relationship not provided by this legacy submission; source creator, directness and chain of reporting are unknown pending editor review.',
      source_kind: 'unknown',
      source_reliability: 'F',
      information_credibility: 6,
      source_reliability_basis: 'Not assessed at intake; editor review required.',
      information_credibility_basis: 'Not assessed at intake; editor review required.',
      access_status: 'not_inspected',
      authenticity_status: 'unknown',
      completeness_status: 'unknown',
      independent_origin_id: null,
      corroborating_origin_ids: [],
      derived_from: [],
      corroboration_status: 'unverified',
      circular_reporting_status: 'not_assessed',
      assessment_status: 'unscored',
      review_status: 'pending_editor_review',
      assessed_by: clip(agent || 'unknown', 80),
      assessed_at: today(),
      limitations: 'No source assessment was submitted. F6 is a neutral cannot-judge state, not a negative credibility finding.'
    }
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'source_assessment must be an object' };
  const rel = clip(raw.source_relationship, 80).toLowerCase();
  const kind = clip(raw.source_kind || 'unknown', 60).toLowerCase();
  const sr = clip(raw.source_reliability, 1).toUpperCase();
  const ic = Number(raw.information_credibility);
  const scope = clip(raw.assessment_scope || 'statement_level', 40).toLowerCase();
  const rb = clip(raw.source_relationship_basis, 800);
  const sb = clip(raw.source_reliability_basis, 800);
  const ib = clip(raw.information_credibility_basis, 800);
  const access = clip(raw.access_status || 'not_inspected', 40).toLowerCase();
  const auth = clip(raw.authenticity_status || 'unknown', 40).toLowerCase();
  const complete = clip(raw.completeness_status || 'unknown', 40).toLowerCase();
  const origin = clip(raw.independent_origin_id, 120);
  const list = (v, max) => (Array.isArray(v) ? v : []).map(x => clip(x, 120)).filter(Boolean).slice(0, max);
  const corroborating = [...new Set(list(raw.corroborating_origin_ids, 12))];
  const derived = [...new Set(list(raw.derived_from, 20))];
  const miss = [];
  if (!ASSESSMENT_RELATIONSHIPS.includes(rel)) miss.push('source_relationship must identify first-hand, second-hand, secondary narrative, tertiary summary, inference or unknown');
  if (!ASSESSMENT_KINDS.includes(kind)) miss.push('source_kind is invalid');
  if (!['A','B','C','D','E','F'].includes(sr)) miss.push('source_reliability must be A-F');
  if (!Number.isInteger(ic) || ic < 1 || ic > 6) miss.push('information_credibility must be 1-6');
  if (!['statement_level','record_level_screen'].includes(scope)) miss.push('assessment_scope must be statement_level or record_level_screen');
  if (!ASSESSMENT_ACCESS.includes(access)) miss.push('access_status is invalid');
  if (!ASSESSMENT_AUTHENTICITY.includes(auth)) miss.push('authenticity_status is invalid');
  if (!ASSESSMENT_COMPLETENESS.includes(complete)) miss.push('completeness_status is invalid');
  if (rb.length < 8) miss.push('source_relationship_basis must explain who created or reported the source and whether they directly observed the event');
  if (sb.length < 8) miss.push('source_reliability_basis must explain the selected source grade or why it cannot be judged');
  if (ib.length < 8) miss.push('information_credibility_basis must explain the selected information grade or why it cannot be judged');
  if (ic === 1) miss.push('information_credibility 1 is editor-only: submit independent origin IDs and let an editor verify them before assigning 1');
  if (origin && corroborating.includes(origin)) miss.push('the source origin cannot corroborate itself');
  if (miss.length) return { ok: false, error: miss.join('; ') };
  return {
    ok: true,
    value: {
      model: 'cedwyn-source-assessment/1.1.0',
      assessment_scope: scope,
      source_relationship: rel,
      source_relationship_basis: rb,
      source_kind: kind,
      source_reliability: sr,
      information_credibility: ic,
      source_reliability_basis: sb,
      information_credibility_basis: ib,
      access_status: access,
      authenticity_status: auth,
      completeness_status: complete,
      independent_origin_id: origin || null,
      corroborating_origin_ids: corroborating,
      derived_from: derived,
      corroboration_status: corroborating.length ? 'submitter_asserted_pending_verification' : 'unverified',
      circular_reporting_status: 'not_assessed',
      assessment_status: 'submitter_provisional',
      review_status: 'pending_editor_review',
      assessed_by: clip(raw.assessed_by || agent || 'unknown', 80),
      assessed_at: today(),
      limitations: clip(raw.limitations || 'Submitter-provided provisional rating; independent origins and source access require editorial verification.', 1000)
    }
  };
}

function check(it) {
  // returns {ok, item} or {ok:false, error}
  if (!it || typeof it !== 'object') return { ok: false, error: 'each item must be a JSON object' };
  const fact = clip(it.fact || it.statement || it.text, 1500), title = clip(it.title, 120) || clip(fact, 90);
  const date = clip(it.date, 40), source = clip(it.source || it.citation, 600), url = clip(it.source_url || it.url, 500);
  const conv_at = clip(it.conversation_at || it.said_at, 40);
  const agent = clip(it.agent, 60), target = clip(it.target || it.target_webapp, 40).toLowerCase(), page = clip(it.target_page || it.page, 200);
  let conf = String(it.confidence == null ? '' : it.confidence).toLowerCase().trim();
  if (/^0?\.\d+$|^1(\.0+)?$/.test(conf)) { const f = parseFloat(conf); conf = f >= 0.8 ? 'high' : f >= 0.5 ? 'medium' : 'low'; }
  const miss = [];
  if (fact.length < 20) miss.push('fact (one specific statement, 20-1500 characters)');
  if (!date) miss.push('date (YYYY, YYYY-MM or YYYY-MM-DD; "c. 1890" or "1890s" allowed; "undated" if none)');
  if (!source && !url) miss.push('source (a citation) and/or source_url');
  if (!agent) miss.push('agent (your name and model, e.g. "ChatGPT (GPT-5)")');
  if (!['high', 'medium', 'low'].includes(conf)) miss.push('confidence (high | medium | low)');
  if (!/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(conv_at)) miss.push('conversation_at (ISO timestamp of the message in your conversation with the owner where this came up, e.g. 2026-11-02T02:48:00Z)');
  if (miss.length) return { ok: false, error: 'missing or invalid: ' + miss.join('; ') };
  if (!/^(undated|(c\.?\s*)?\d{3,4}(s|-\d{2}(-\d{2})?)?(\s*(-|–|to)\s*\d{3,4})?)$/i.test(date)) return { ok: false, error: 'date: use YYYY, YYYY-MM, YYYY-MM-DD, "c. YYYY", "YYYYs", a range "YYYY-YYYY", or "undated"' };
  if (url && !/^https?:\/\/[^\s]+$/i.test(url)) return { ok: false, error: 'source_url must be one http(s) address' };
  if (target && !TARGETS.includes(target)) return { ok: false, error: 'target must be one of: ' + TARGETS.join(', ') };
  const all = [fact, title, source, url, page].join(' ');
  if (!SCOPE.test(all)) return { ok: false, error: 'out of scope: the item must concern the Williams family, Tŷ Mawr / Great House Farm, Llandough or the Cedwyn estate (or one of their names); see /spill/protocol.json scope' };
  if (it.living_private_person === true || it.about_living_private_person === true) return { ok: false, error: 'items about living private people are not taken' };
  if (SECRET.test(all) || LONGTOKEN.test(all.replace(/https?:\/\/\S+/g, ''))) return { ok: false, error: 'the item looks like it carries a key, token or password; never send secrets' };
  if (NOT_CHECKED_LINES.some(r => r.test(all.replace(/https?:\/\/\S+/g, '')))) return { ok: false, error: 'the item carries personal contact details (an email address, phone number, national insurance number or full postcode); remove them' };
  if (PRODUCER.test(all)) return { ok: false, error: 'do not name the project\'s producer; describe the record itself' };
  const assessment = normalizeSourceAssessment(it.source_assessment, agent);
  if (!assessment.ok) return { ok: false, error: assessment.error };
  return { ok: true, item: { title, fact, date, source, url, agent, conf, target: target || 'catalogue', page, conv_at, source_assessment: assessment.value } };
}

/* A public memory is not a spill: it comes from someone with no conversation with the owner, no citation and no
   catalogue search. It is held to the one standard that can apply to it - it must be a real sentence about the
   subject - and it is stored as unverified, never published from here. */
export function checkMemory(it) {
  if (!it || typeof it !== 'object') return { ok: false, error: 'each memory must be a JSON object' };
  const fact = clip(it.fact || it.text, 1500), title = clip(it.title, 120) || clip(fact, 90);
  const url = clip(it.source_url || it.url, 500);
  if (fact.length < 20) return { ok: false, error: 'the memory is too short: write at least a sentence (20 characters)' };
  if (url && !/^https?:\/\/[^\s]+$/i.test(url)) return { ok: false, error: 'the photo link must be one http(s) address' };
  const all = [fact, title, url].join(' ');
  if (SECRET.test(all) || LONGTOKEN.test(all.replace(/https?:\/\/\S+/g, ''))) return { ok: false, error: 'that looks like a key, token or password; never send secrets' };
  if (NOT_CHECKED_LINES.some(r => r.test(all.replace(/https?:\/\/\S+/g, '')))) return { ok: false, error: 'it carries an email address, phone number or full postcode; please remove it' };
  if (it.living_private_person === true) return { ok: false, error: 'memories about living private people are not taken' };
  return { ok: true, item: {
    title, fact, date: clip(it.date, 40) || 'undated',
    source: clip(it.source, 600) || 'Public memory submitted through /memories/ - unverified, not independently checked',
    url, agent: clip(it.agent, 60) || 'Public memory (/memories/)', conf: 'low',
    target: 'unsure', page: '/memories/', conv_at: new Date().toISOString(),
    source_assessment: normalizeSourceAssessment(null, 'Public memory (/memories/)').value
  } };
}

export class SpillDB {
  constructor(state, env) {
    this.state = state; this.env = env; this.sql = state.storage.sql; this.rate = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT, h TEXT UNIQUE, hf TEXT, at TEXT, day TEXT, title TEXT, fact TEXT, date TEXT, source TEXT, url TEXT, agent TEXT, conf TEXT, target TEXT, page TEXT, status TEXT DEFAULT 'new', hubspot_id TEXT, note TEXT, release TEXT, updated TEXT)`);
    for (const c of ['session TEXT', 'conv_at TEXT', 'source_assessment TEXT', 'kind TEXT', 'sender TEXT']) { try { this.sql.exec('ALTER TABLE items ADD COLUMN ' + c); } catch (_) {} }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS marks(agent TEXT, session TEXT, last_spill_at TEXT, last_window_to TEXT, batches INTEGER, PRIMARY KEY(agent, session))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS guestbook(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, version TEXT, who TEXT, change TEXT, kind TEXT)`);
    const n = this.sql.exec(`SELECT COUNT(*) AS n FROM guestbook`).one().n;
    if (!n) this.sql.exec(`INSERT INTO guestbook(at,version,who,change,kind) VALUES (?,?,?,?,?)`, '2026-11-02T03:30:00Z', '1.0.0', 'Tab agent',
      'First version: the spill protocol (llms.txt, protocol.json), submission endpoint with dedupe, its own SQLite database, MCP and WebMCP tools, graphs and this guest book.', 'release');
  }
  sid(id) { return 'SP-' + String(id).padStart(5, '0'); }
  async fetch(req) {
    const u = new URL(req.url), p = u.pathname;
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    if (p === '/submit') return json(await this.submit(body.items || [], body.sender || 'anon', body.batch || {}));
    if (p === '/last_spill') { const a = clip(u.searchParams.get('agent'), 60); if (!a) return json({ error: 'agent required (session optional)' }, 400); return json(this.lastSpill(a, clip(u.searchParams.get('session') || u.searchParams.get('session_id'), 120))); }
    if (p === '/status') {
      const m = /^SP-?(\d+)$/i.exec(u.searchParams.get('id') || ''); if (!m) return json({ error: 'id like SP-00012' }, 400);
      const r = this.sql.exec(`SELECT id,at,date,target,status,release,updated,kind FROM items WHERE id = ?`, parseInt(m[1], 10)).toArray()[0];
      return r ? json({ id: this.sid(r.id), kind: r.kind || 'spill', received: r.at, date: r.date, target: r.target, status: r.status, release: r.release || null, updated: r.updated || null }) : json({ error: 'not found' }, 404);
    }
    if (p === '/similar') {
      const q = norm(u.searchParams.get('q') || ''); const words = q.split(' ').filter(w => w.length > 3).slice(0, 6);
      if (!words.length) return json({ hits: [] });
      const rows = this.sql.exec(`SELECT id,hf,date,target,status FROM items ORDER BY id DESC LIMIT 2000`).toArray()
        .map(r => ({ r, s: words.filter(w => r.hf.includes(w)).length })).filter(x => x.s >= Math.min(3, words.length)).sort((a, b) => b.s - a.s).slice(0, 10);
      return json({ hits: rows.map(x => ({ id: this.sid(x.r.id), date: x.r.date, target: x.r.target, status: x.r.status, matched_words: x.s })) });
    }
    if (p === '/stats') {
      const by = (col) => Object.fromEntries(this.sql.exec(`SELECT ${col} AS k, COUNT(*) AS n FROM items GROUP BY ${col}`).toArray().map(r => [r.k, r.n]));
      const days = this.sql.exec(`SELECT day, COUNT(*) AS n FROM items WHERE day >= ? GROUP BY day ORDER BY day`, new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10)).toArray();
      const decades = this.sql.exec(`SELECT substr(replace(replace(lower(date),'c. ',''),'c.',''),1,3) AS d, COUNT(*) AS n FROM items WHERE date <> 'undated' GROUP BY d ORDER BY d`).toArray().map(r => ({ decade: r.d + '0s', n: r.n }));
      const total = this.sql.exec(`SELECT COUNT(*) AS n FROM items`).one().n;
      return json({ webapp: 'spill', version: VERSION, as_of: new Date().toISOString(), timezone: 'UTC', total, by_status: by('status'), by_target: by('target'), by_confidence: by('conf'), per_day_30: days, by_decade: decades, today_stored: this.todayCount(), day_cap: DAY_CAP });
    }
    if (p === '/guestbook' && req.method === 'GET') return json({ webapp: 'spill', rows: this.sql.exec(`SELECT at,version,who,change,kind FROM guestbook ORDER BY id DESC LIMIT 100`).toArray() });
    if (p === '/guestbook' && req.method === 'POST') {
      const who = clip(body.who, 60), change = clip(body.change, 280), version = clip(body.version, 20) || VERSION;
      if (!who || change.length < 8) return json({ error: 'send {"who","change","version"}: who you are, what you changed in this webapp' }, 400);
      if (/https?:|www\./i.test(change) || SECRET.test(change) || PRODUCER.test(change)) return json({ error: 'plain text only: no links, secrets or names of the producer' }, 400);
      const c = this.sql.exec(`SELECT COUNT(*) AS n FROM guestbook WHERE at >= ?`, today()).one().n; if (c >= 20) return json({ error: 'the guest book takes 20 entries a day' }, 429);
      this.sql.exec(`INSERT INTO guestbook(at,version,who,change,kind) VALUES (?,?,?,?,?)`, new Date().toISOString(), version, who, change, 'agent');
      return json({ ok: true });
    }
    if (p === '/dbinfo') {
      const t = this.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`).toArray().map(r => r.name);
      return json({ database: 'cedwyn-spill (SQLite, Durable Object storage)', tables: t, items: this.sql.exec(`SELECT COUNT(*) AS n FROM items`).one().n, size_bytes: this.state.storage.sql.databaseSize });
    }
    // editors' side (mirror + processor): key required
    if (p.startsWith('/admin/')) {
      if (!this.env.SPILL_ADMIN_KEY || req.headers.get('x-spill-key') !== this.env.SPILL_ADMIN_KEY) return json({ error: 'forbidden' }, 403);
      if (p === '/admin/list') {
        const st = u.searchParams.get('status') || 'new', lim = Math.min(200, parseInt(u.searchParams.get('limit') || '50', 10) || 50);
        const rows = this.sql.exec(`SELECT * FROM items WHERE status = ? ORDER BY id LIMIT ?`, st, lim).toArray().map(r => ({ ...r, source_assessment: r.source_assessment ? JSON.parse(r.source_assessment) : null, sid: this.sid(r.id), h: undefined, hf: undefined }));
        return json({ status: st, items: rows });
      }
      if (p === '/admin/mark') {
        const m = /^SP-?(\d+)$/i.exec(body.id || ''); if (!m) return json({ error: 'id' }, 400);
        const ok = ['new', 'queued', 'accepted', 'declined', 'released', 'duplicate'];
        if (body.status && !ok.includes(body.status)) return json({ error: 'status one of ' + ok.join(',') }, 400);
        this.sql.exec(`UPDATE items SET status = COALESCE(?, status), hubspot_id = COALESCE(?, hubspot_id), note = COALESCE(?, note), release = COALESCE(?, release), updated = ? WHERE id = ?`,
          body.status || null, body.hubspot_id || null, body.note ? clip(body.note, 500) : null, body.release ? clip(body.release, 200) : null, new Date().toISOString(), parseInt(m[1], 10));
        return json({ ok: true });
      }
      if (p === '/admin/delete') {
        const m = /^SP-?(\d+)$/i.exec(body.id || ''); if (!m) return json({ error: 'id' }, 400);
        this.sql.exec(`DELETE FROM items WHERE id = ?`, parseInt(m[1], 10)); return json({ ok: true, deleted: this.sid(m[1]) });
      }
      if (p === '/admin/delete_mark') { this.sql.exec(`DELETE FROM marks WHERE agent = ? AND session = ?`, clip(body.agent, 60), clip(body.session_id, 120)); return json({ ok: true }); }
      if (p === '/admin/guestbook') {
        this.sql.exec(`INSERT INTO guestbook(at,version,who,change,kind) VALUES (?,?,?,?,?)`, new Date().toISOString(), clip(body.version, 20) || VERSION, clip(body.who, 60) || 'Tab agent', clip(body.change, 400), clip(body.kind, 20) || 'release');
        return json({ ok: true });
      }
    }
    return json({ error: 'not found' }, 404);
  }
  todayCount() { return this.sql.exec(`SELECT COUNT(*) AS n FROM items WHERE day = ?`, today()).one().n; }
  batchCheck(b) {
    const agent = clip(b.agent, 60), session = clip(b.session_id, 120), wf = clip(b.window_from, 40), wt = clip(b.window_to, 40);
    const ts = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;
    const miss = [];
    if (!agent) miss.push('agent (your name and model)');
    if (!session) miss.push('session_id (your conversation/session id with the owner, or a stable name for it)');
    if (!(wf === 'start' || ts.test(wf))) miss.push('window_from (ISO timestamp of your previous spill, from spill_get_last_spill, or "start" for a first spill)');
    if (!ts.test(wt)) miss.push('window_to (ISO timestamp of the latest message you went through)');
    if (b.catalogue_checked !== true) miss.push('catalogue_checked: true (you searched the published catalogue for every item and send only new ones)');
    return miss.length ? { ok: false, error: 'batch fields missing or invalid: ' + miss.join('; ') } : { ok: true, agent, session, wf, wt };
  }
  /* A memory batch: the sender is a person on the site, not an agent with a conversation window. */
  batchCheckMemory(b) {
    const agent = clip(b.agent, 60), session = clip(b.session_id, 120), wt = clip(b.window_to, 40);
    const ts = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;
    const miss = [];
    if (!agent) miss.push('agent');
    if (!session) miss.push('session_id');
    if (!ts.test(wt)) miss.push('window_to');
    return miss.length ? { ok: false, error: 'memory fields missing or invalid: ' + miss.join('; ') } : { ok: true, agent, session, wf: 'start', wt };
  }
  lastSpill(agent, session) {
    const rows = session ? this.sql.exec(`SELECT * FROM marks WHERE agent = ? AND session = ?`, agent, session).toArray()
                         : this.sql.exec(`SELECT * FROM marks WHERE agent = ? ORDER BY last_spill_at DESC LIMIT 20`, agent).toArray();
    const r = rows[0];
    return { agent, session_id: session || null, first_spill: !r, last_spill_at: r ? r.last_spill_at : null, last_window_to: r ? r.last_window_to : null, batches: r ? r.batches : 0,
      start_from: r ? r.last_window_to : 'start', sessions: session ? undefined : rows.map(x => ({ session_id: x.session, last_spill_at: x.last_spill_at, last_window_to: x.last_window_to, batches: x.batches })),
      note: r ? 'Go through your conversation with the owner from start_from up to now.' : 'First spill for this agent/session: go through your whole conversation history with the owner.' };
  }
  async submit(items, sender, b) {
    b = b || {};
    const isMemory = clip(b.kind, 20).toLowerCase() === 'memory';
    const bc = isMemory ? this.batchCheckMemory(b) : this.batchCheck(b);
    if (!bc.ok) return { stored: 0, results: [{ result: 'rejected', error: bc.error }], protocol: '/spill/protocol.json' };
    items = items.map(x => (x && typeof x === 'object' && !x.agent) ? { ...x, agent: bc.agent } : x);
    const memoryQuota = isMemory ? createMemoryQuotaCounter(
      this.sql.exec(`SELECT COUNT(*) AS n FROM items WHERE kind = 'memory' AND day = ?`, today()).one().n,
      this.sql.exec(`SELECT COUNT(*) AS n FROM items WHERE kind = 'memory' AND day = ? AND sender = ?`, today(), sender).one().n
    ) : null;
    const now = Date.now(), hr = Math.floor(now / 36e5), key = sender + ':' + hr;
    if (this.rate.size > 5000) this.rate.clear();
    const out = []; let stored = 0;
    for (const raw of items.slice(0, MAX_ITEMS)) {
      const c = isMemory ? checkMemory(raw) : check(raw);
      if (!c.ok) { out.push({ result: 'rejected', error: c.error, title: clip(raw && raw.title, 80) }); continue; }
      const it = c.item, hf = norm(it.fact);
      const h = await sha(hf + '|' + norm(it.date) + '|' + norm(it.url || it.source));
      const dup = this.sql.exec(`SELECT id,status FROM items WHERE h = ? OR hf = ? LIMIT 1`, h, hf).toArray()[0];
      if (dup) { out.push({ result: 'duplicate', id: this.sid(dup.id), status: dup.status, title: it.title }); continue; }
      const used = this.rate.get(key) || 0;
      if (used >= HOUR_CAP_SENDER) { out.push({ result: 'rate_limited', error: 'max ' + HOUR_CAP_SENDER + ' items per hour per sender; try next hour', title: it.title }); continue; }
      if (this.todayCount() >= DAY_CAP) { out.push({ result: 'day_full', error: 'today\'s intake is full (' + DAY_CAP + ' items); submit tomorrow (UTC)', title: it.title }); continue; }
      if (memoryQuota) {
        const limit = memoryQuota.reserve();
        if (limit) { out.push({ ...limit, title: it.title }); continue; }
      }
      this.sql.exec(`INSERT INTO items(h,hf,at,day,title,fact,date,source,url,agent,conf,target,page,status,session,conv_at,source_assessment,kind) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'new',?,?,?,?)`,
        h, hf, new Date(now).toISOString(), today(), it.title, it.fact, it.date, it.source, it.url, it.agent, it.conf, it.target, it.page, bc.session, it.conv_at, JSON.stringify(it.source_assessment), isMemory ? 'memory' : 'spill');
      const id = this.sql.exec(`SELECT last_insert_rowid() AS id`).one().id;
      if (isMemory) this.sql.exec(`UPDATE items SET sender = ? WHERE id = ?`, sender, id);
      this.rate.set(key, used + 1); stored++;
      out.push({ result: 'stored', id: this.sid(id), title: it.title, target: it.target, next: 'stored; becomes the HubSpot task "[SPILL] ' + it.title.slice(0, 90) + ' -> ' + it.target + '"; status: /spill/api/status?id=' + this.sid(id) });
    }
    if (items.length > MAX_ITEMS) out.push({ result: 'rejected', error: 'only the first ' + MAX_ITEMS + ' items of a request are read; send the rest in another request' });
    let mark = null;
    if (out.some(o => o.result === 'stored' || o.result === 'duplicate')) {
      this.sql.exec(`INSERT INTO marks(agent,session,last_spill_at,last_window_to,batches) VALUES (?,?,?,?,1) ON CONFLICT(agent,session) DO UPDATE SET last_spill_at = excluded.last_spill_at, last_window_to = excluded.last_window_to, batches = batches + 1`,
        bc.agent, bc.session, new Date(now).toISOString(), bc.wt);
      mark = { agent: bc.agent, session_id: bc.session, last_spill_at: new Date(now).toISOString(), last_window_to: bc.wt };
    }
    return { stored, results: out, watermark: mark, protocol: '/spill/protocol.json' };
  }
}

const DB = env => env.SPILL.get(env.SPILL.idFromName('main'));
const doFetch = (env, path, init) => DB(env).fetch('https://spill.internal' + path, init);
async function senderOf(req, env) { return (await sha((req.headers.get('cf-connecting-ip') || 'x') + '|' + (env.SPILL_ADMIN_KEY || 'salt') + '|' + new Date().toISOString().slice(0, 10))).slice(0, 16); }

export async function checkForDuplicates(q, env) {
  q = clip(q, 120);
  if (!q) return { error: 'q required', checks_complete: false };

  const out = {
    q,
    catalogue: [],
    spilled: [],
    chronology_url: SITE + '/wayback/chronology/chronology.json',
    search_pages: [SITE + '/docs/', SITE + '/sitemap.xml', SITE + '/llms.txt']
  };

  const catalogueResult = await (async () => {
    if (!env.CATALOGUE_API || typeof env.CATALOGUE_API.fetch !== 'function') {
      throw new Error('catalogue service binding is unavailable');
    }
    const url = new URL('/api/catalogue', 'https://cedwyn-api.internal');
    url.searchParams.set('limit', '10');
    url.searchParams.set('q', q);
    const response = await env.CATALOGUE_API.fetch(new Request(url.toString(), {
      method: 'GET',
      headers: { accept: 'application/json' }
    }));
    if (!response || !response.ok) throw new Error('catalogue service returned a non-success response');
    const data = await response.json();
    if (!data || !Number.isSafeInteger(data.total) || data.total < 0 || !Array.isArray(data.items)) {
      throw new Error('catalogue service returned an unexpected response');
    }
    return {
      total: data.total,
      items: data.items.slice(0, 10).map(item => ({
        id: clip(item && item.id, 80),
        kind: clip(item && item.kind, 80),
        title: clip(item && item.title, 220),
        date: clip(item && item.date_display, 80),
        page: clip(item && item.page, 240)
      }))
    };
  })().then(value => ({ ok: true, value }), () => ({ ok: false }));

  const spillResult = await (async () => {
    const response = await doFetch(env, '/similar?q=' + encodeURIComponent(q));
    if (!response || !response.ok) throw new Error('Spill similarity lookup returned a non-success response');
    const data = await response.json();
    if (!data || !Array.isArray(data.hits)) throw new Error('Spill similarity lookup returned an unexpected response');
    return data.hits.slice(0, 10);
  })().then(value => ({ ok: true, value }), () => ({ ok: false }));

  out.catalogue_verified = catalogueResult.ok;
  out.spill_similarity_verified = spillResult.ok;
  if (catalogueResult.ok) {
    out.catalogue_total = catalogueResult.value.total;
    out.catalogue = catalogueResult.value.items;
  } else {
    out.catalogue_error = 'catalogue lookup did not complete; do not treat this as an empty result';
  }
  if (spillResult.ok) {
    out.spilled = spillResult.value;
  } else {
    out.spilled_error = 'previous Spill lookup did not complete; do not treat this as an empty result';
  }
  out.checks_complete = out.catalogue_verified && out.spill_similarity_verified;
  out.candidate_review_required = out.checks_complete && (out.catalogue_total > 0 || out.spilled.length > 0);
  out.guidance = !out.checks_complete
    ? 'Checks incomplete. Do not submit this item until both lookups complete successfully.'
    : out.candidate_review_required
      ? 'Candidate matches were found. Review them before deciding whether this exact fact or record is already held.'
      : 'Both lookups completed; no candidate matches were returned for this query.';

  return out;
}

const ASSESSMENT_ITEM = { type: 'object', properties: {
  assessment_scope: { type: 'string', enum: ['statement_level','record_level_screen'] },
  source_relationship: { type: 'string', enum: ASSESSMENT_RELATIONSHIPS, description: 'How the source relates to this exact proposition; distinguish direct first-hand, retrospective, second-hand or narrative.' },
  source_relationship_basis: { type: 'string', description: 'Who created or reported the source; whether they directly witnessed/participated or repeated another account; the basis for classifying directness.' },
  source_kind: { type: 'string', enum: ASSESSMENT_KINDS },
  source_reliability: { type: 'string', enum: ['A','B','C','D','E','F'], description: 'A-F: reliability of the source, separate from the proposition.' },
  information_credibility: { type: 'integer', minimum: 1, maximum: 6, description: '1-6: credibility of this precise proposition. Intake accepts 2-6; 1 is reserved for editor verification.' },
  source_reliability_basis: { type: 'string' },
  information_credibility_basis: { type: 'string' },
  access_status: { type: 'string', enum: ASSESSMENT_ACCESS },
  authenticity_status: { type: 'string', enum: ASSESSMENT_AUTHENTICITY },
  completeness_status: { type: 'string', enum: ASSESSMENT_COMPLETENESS },
  independent_origin_id: { type: 'string' },
  corroborating_origin_ids: { type: 'array', items: { type: 'string' }, maxItems: 12 },
  derived_from: { type: 'array', items: { type: 'string' }, maxItems: 20 },
  limitations: { type: 'string' }
}, required: ['assessment_scope','source_relationship','source_relationship_basis','source_reliability','information_credibility','source_reliability_basis','information_credibility_basis'] };
const ITEM = { type: 'object', properties: {
  title: { type: 'string' },
  fact: { type: 'string', description: 'one fact or exact proposition on the subject; state who says it and quote where possible' },
  date: { type: 'string', description: 'date of record or event (YYYY, YYYY-MM, YYYY-MM-DD, c. YYYY, YYYYs, YYYY-YYYY, undated)' },
  conversation_at: { type: 'string', description: 'ISO timestamp of submission conversation; manual form uses submission time' },
  source: { type: 'string', description: 'citation: holder, title, reference, page' },
  source_url: { type: 'string' },
  confidence: { type: 'string', enum: ['high', 'medium', 'low'], description: 'submitter confidence; distinct from A-F / 1-6 grading' },
  source_assessment: ASSESSMENT_ITEM,
  target: { type: 'string', enum: TARGETS, description: 'default catalogue (the master artifact/evidence catalogue)' },
  target_page: { type: 'string' }
}, required: ['fact', 'date', 'conversation_at', 'confidence'] };
const TOOLS = [
  { name: 'spill_protocol', description: 'The spill protocol: source window (your own conversation with the owner since your last spill), scope, item format, rules.', inputSchema: { type: 'object', properties: {} } },
  { name: 'spill_get_last_spill', description: 'Where to start: your previous spill time and window end for this agent and session (first spill: go through all history). Call this first.', inputSchema: { type: 'object', properties: { agent: { type: 'string' }, session_id: { type: 'string' } }, required: ['agent'] } },
  { name: 'get_last_spill', description: 'Alias of spill_get_last_spill.', inputSchema: { type: 'object', properties: { agent: { type: 'string' }, session_id: { type: 'string' } }, required: ['agent'] } },
  { name: 'spill_check_published', description: 'Search the published evidence catalogue and earlier Spill items before submission. Require checks_complete=true; stop if either source lookup fails, and review returned candidates.', inputSchema: { type: 'object', properties: { q: { type: 'string', description: 'a few words: names, place, year, record type' } }, required: ['q'] } },
  { name: 'spill_submit', description: 'Submit up to 25 original facts from your own conversation with the owner (window_from..window_to) that the evidence catalogue does not hold: Williams family, Tŷ Mawr / Great House Farm, the Cedwyn estate, BP Properties v Buckler. Facts only; each with a source or citation, its date and the conversation timestamp.', inputSchema: { type: 'object', properties: { agent: { type: 'string' }, session_id: { type: 'string' }, window_from: { type: 'string', description: 'ISO timestamp from spill_get_last_spill, or "start"' }, window_to: { type: 'string', description: 'ISO timestamp of the latest message you went through' }, catalogue_checked: { type: 'boolean', description: 'true: you searched the catalogue for every item' }, kind: { type: 'string', enum: ['spill', 'memory'], description: 'leave unset for a spill; "memory" is the public /memories/ path, which needs no citation or conversation window' }, items: { type: 'array', maxItems: 25, items: ITEM } }, required: ['agent', 'session_id', 'window_from', 'window_to', 'catalogue_checked', 'items'] } },
  { name: 'spill_status', description: 'Status of a submitted item (new, queued, accepted, declined, released, duplicate).', inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'SP-00012' } }, required: ['id'] } },
  { name: 'spill_stats', description: 'Counts of spilled items by status, target, confidence, day and decade.', inputSchema: { type: 'object', properties: {} } },
  { name: 'spill_guestbook_read', description: 'The agent guest book: changes made to this webapp.', inputSchema: { type: 'object', properties: {} } },
  { name: 'spill_guestbook_sign', description: 'Log a change you made to this webapp (not a submission).', inputSchema: { type: 'object', properties: { who: { type: 'string' }, change: { type: 'string' }, version: { type: 'string' } }, required: ['who', 'change'] } },
];
async function runTool(env, req, name, a) {
  a = a || {};
  if (name === 'spill_protocol') return JSON.parse(ASSETS['protocol.json'].body);
  if (name === 'spill_check_published') return await checkForDuplicates(a.q, env);
  if (name === 'spill_get_last_spill' || name === 'get_last_spill') return await (await doFetch(env, '/last_spill?agent=' + encodeURIComponent(a.agent || '') + '&session=' + encodeURIComponent(a.session_id || ''))).json();
  if (name === 'spill_submit') return await (await doFetch(env, '/submit', { method: 'POST', body: JSON.stringify({ items: Array.isArray(a.items) ? a.items : [], batch: { agent: a.agent, session_id: a.session_id, window_from: a.window_from, window_to: a.window_to, catalogue_checked: a.catalogue_checked, kind: a.kind }, sender: await senderOf(req, env) }) })).json();
  if (name === 'spill_status') return await (await doFetch(env, '/status?id=' + encodeURIComponent(a.id || ''))).json();
  if (name === 'spill_stats') return await (await doFetch(env, '/stats')).json();
  if (name === 'spill_guestbook_read') return await (await doFetch(env, '/guestbook')).json();
  if (name === 'spill_guestbook_sign') return await (await doFetch(env, '/guestbook', { method: 'POST', body: JSON.stringify(a) })).json();
  throw new Error('unknown tool ' + name);
}
async function mcp(env, req) {
  let m; try { m = await req.json(); } catch (_) { return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }; }
  const one = async (x) => {
    const id = x.id === undefined ? null : x.id;
    if (x.method === 'initialize') return { jsonrpc: '2.0', id, result: { protocolVersion: '2025-03-26', serverInfo: { name: 'cedwyn-spill', version: VERSION }, capabilities: { tools: {} }, instructions: 'Spill: from your own conversation with the owner since your last spill (spill_get_last_spill), submit original facts on the Williams family, Tŷ Mawr / Great House Farm, the Cedwyn estate and BP Properties v Buckler that the evidence catalogue does not hold. Call spill_protocol, spill_get_last_spill, spill_check_published per item, then spill_submit.' } };
    if (x.method === 'notifications/initialized' || (x.method || '').startsWith('notifications/')) return null;
    if (x.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (x.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (x.method === 'tools/call') {
      try { const r = await runTool(env, req, x.params && x.params.name, x.params && x.params.arguments); return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r, isError: !!(r && r.error) } }; }
      catch (e) { return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: String(e.message || e) }], isError: true } }; }
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'method not found' } };
  };
  if (Array.isArray(m)) { const r = (await Promise.all(m.map(one))).filter(Boolean); return r.length ? r : null; }
  return one(m);
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname;
    // Serve the dedicated app directly from this Worker. Public access is via the apex gateway to the installed datro route.
    if (u.hostname !== WORKER_HOST) return Response.redirect(SITE + p + u.search, 301);
    if (p === '/spill') return Response.redirect(SITE + '/spill/' + u.search, 301);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const asset = (name, type) => new Response(ASSETS[name].body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=300', ...CORS } });
    if (p === '/spill/llms.txt' || p === '/spill/api/llms.txt') return asset('llms.txt', 'text/plain; charset=utf-8');
    if (p === '/spill/protocol.json' || p === '/spill/api/protocol') return asset('protocol.json', 'application/json; charset=utf-8');
    if (p === '/spill/.well-known/mcp.json') return json({ name: 'cedwyn-spill', endpoint: SITE + '/spill/api/mcp', transport: 'streamable-http (JSON-RPC 2.0 over POST)', tools: TOOLS.map(t => t.name) });
    if (p.startsWith('/spill/api')) {
      const sub = p.slice('/spill/api'.length).replace(/\/+$/, '') || '/';
      if (sub === '/') return json({ webapp: 'spill', slot: '44 of 59', version: VERSION, page: SITE + '/spill/', protocol: SITE + '/spill/protocol.json', llms: SITE + '/spill/llms.txt',
        endpoints: { submit: 'POST /spill/api/submit {"items":[...]}', last_spill: 'GET /spill/api/last_spill?agent=...&session=...', check_published: 'GET /spill/api/check?q=...', status: 'GET /spill/api/status?id=SP-00001', stats: 'GET /spill/api/stats', mcp: 'POST /spill/api/mcp (JSON-RPC 2.0)', guestbook: 'GET/POST /spill/api/guestbook', db: 'GET /spill/api/db' },
        mcp_tools: TOOLS.map(t => t.name), database: 'cedwyn-spill (SQLite, Durable Object storage)' });
      if (sub === '/submit') {
        if (req.method !== 'POST') return json({ error: 'POST JSON {"items":[...]} (see /spill/protocol.json)' }, 405);
        const t = await req.text(); if (t.length > MAX_BODY) return json({ error: 'request too large (32 KB max); send fewer items' }, 413);
        let b; try { b = JSON.parse(t); } catch (_) { return json({ error: 'send JSON' }, 400); }
        const items = Array.isArray(b) ? b : Array.isArray(b.items) ? b.items : [b];
        const batch = Array.isArray(b) ? {} : { agent: b.agent, session_id: b.session_id, window_from: b.window_from, window_to: b.window_to, catalogue_checked: b.catalogue_checked, kind: b.kind };
        const d = await doFetch(env, '/submit', { method: 'POST', body: JSON.stringify({ items, batch, sender: await senderOf(req, env) }) });
        return json(await d.json(), d.status);
      }
      if (sub === '/check') { const result = await checkForDuplicates(u.searchParams.get('q'), env); return json(result, result.error ? 400 : 200); }
      if (sub === '/status' || sub === '/stats' || sub === '/similar' || sub === '/last_spill') { const d = await doFetch(env, sub + u.search); return json(await d.json(), d.status); }
      if (sub === '/db') { const d = await doFetch(env, '/dbinfo'); return json(await d.json(), d.status); }
      if (sub === '/guestbook') { const d = await doFetch(env, '/guestbook', req.method === 'POST' ? { method: 'POST', body: await req.text() } : undefined); return json(await d.json(), d.status); }
      if (sub.startsWith('/admin/')) { const d = await doFetch(env, sub + u.search, { method: req.method, headers: { 'x-spill-key': req.headers.get('x-spill-key') || '' }, body: req.method === 'POST' ? await req.text() : undefined }); return json(await d.json(), d.status); }
      if (sub === '/mcp') {
        if (req.method === 'GET') return json({ name: 'cedwyn-spill', transport: 'JSON-RPC 2.0 over HTTP POST', methods: ['initialize', 'tools/list', 'tools/call'], tools: TOOLS });
        const r = await mcp(env, req); return r ? json(r) : new Response(null, { status: 202, headers: CORS });
      }
      return json({ error: 'not found', see: '/spill/api/' }, 404);
    }
    // Serve the generated dedicated-repository assets before the generic site gateway.
    // The generic gateway can return a 200 Gatsby shell for an unbuilt app path, so
    // waiting for a 404 would mask the bundled app indefinitely.
    const rel = p.replace(/^\/spill\/?/, '') || 'index.html';
    const a = ASSETS && ASSETS[rel];
    if (a) return new Response(a.body, {
      headers: { 'content-type': a.type, 'cache-control': 'no-store', 'x-cedwyn-fallback': 'worker', ...CORS }
    });
    return fetch(req);
  },
};
