import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workerSource = await readFile(new URL('../worker/index.js', import.meta.url), 'utf8');
import { normalizeSourceAssessment } from '../worker/index.js';

const base = {
  assessment_scope: 'statement_level',
  source_relationship: 'second_hand_account',
  source_relationship_basis: 'The named speaker reports an account from another family member rather than describing a personal observation of the event.',
  source_kind: 'oral_testimony',
  source_reliability: 'C',
  information_credibility: 3,
  source_reliability_basis: 'The named witness is identifiable, but their access to the original event is not established.',
  information_credibility_basis: 'This is attributed second-hand testimony; an original account and independent support are still needed.',
  access_status: 'transcription_inspected',
  authenticity_status: 'transcription',
  completeness_status: 'extract',
  independent_origin_id: 'ORIG-TEST-A',
  corroborating_origin_ids: ['ORIG-TEST-B'],
  derived_from: [],
  limitations: 'Provisional; pending editorial review.'
};

test('legacy submissions without a score are preserved as neutral F6', () => {
  const result = normalizeSourceAssessment(null, 'legacy-agent');
  assert.equal(result.ok, true);
  assert.equal(result.value.source_reliability, 'F');
  assert.equal(result.value.information_credibility, 6);
  assert.equal(result.value.source_relationship, 'unknown');
  assert.equal(result.value.assessment_status, 'unscored');
});

test('second-hand accounts retain their relationship and separate A-F / 1-6 axes', () => {
  const result = normalizeSourceAssessment(base, 'reviewer');
  assert.equal(result.ok, true);
  assert.equal(result.value.model, 'cedwyn-source-assessment/1.1.0');
  assert.equal(result.value.source_relationship, 'second_hand_account');
  assert.equal(result.value.source_reliability, 'C');
  assert.equal(result.value.information_credibility, 3);
  assert.equal(result.value.corroboration_status, 'submitter_asserted_pending_verification');
  assert.equal(result.value.review_status, 'pending_editor_review');
  assert.equal(Object.hasOwn(result.value, 'composite_score'), false);
});

test('grade 1 cannot be self-assigned at intake, even when IDs are supplied', () => {
  const result = normalizeSourceAssessment({ ...base, information_credibility: 1 }, 'reviewer');
  assert.equal(result.ok, false);
  assert.match(result.error, /editor-only/);
});

test('missing directness rationale is rejected', () => {
  const { source_relationship_basis, ...withoutBasis } = base;
  const result = normalizeSourceAssessment(withoutBasis, 'reviewer');
  assert.equal(result.ok, false);
  assert.match(result.error, /source_relationship_basis/);
});

test('F6 still requires reasons explaining why both axes cannot be judged', () => {
  const result = normalizeSourceAssessment({
    ...base,
    source_reliability: 'F',
    information_credibility: 6,
    source_reliability_basis: '',
    information_credibility_basis: ''
  }, 'reviewer');
  assert.equal(result.ok, false);
  assert.match(result.error, /source_reliability_basis/);
  assert.match(result.error, /information_credibility_basis/);
});

test('a source cannot corroborate itself', () => {
  const result = normalizeSourceAssessment({ ...base, corroborating_origin_ids: ['ORIG-TEST-A'] }, 'reviewer');
  assert.equal(result.ok, false);
  assert.match(result.error, /cannot corroborate itself/);
});

test('an unscored or uninspected source may be submitted as F6 without treating it as false', () => {
  const result = normalizeSourceAssessment({
    ...base,
    source_relationship: 'unknown',
    source_reliability: 'F',
    information_credibility: 6,
    source_reliability_basis: 'The source provenance is not yet known.',
    information_credibility_basis: 'The item is only a locator; the original has not been inspected.',
    access_status: 'citation_only',
    authenticity_status: 'unknown',
    completeness_status: 'unknown',
    corroborating_origin_ids: []
  }, 'reviewer');
  assert.equal(result.ok, true);
  assert.equal(result.value.source_reliability, 'F');
  assert.equal(result.value.information_credibility, 6);
});

test('invalid relationship and grade values are rejected', () => {
  const result = normalizeSourceAssessment({ ...base, source_relationship: 'officialish', source_reliability: 'Z' }, 'reviewer');
  assert.equal(result.ok, false);
  assert.match(result.error, /source_relationship/);
  assert.match(result.error, /source_reliability/);
});

test('legacy MCP agent submissions can omit the assessment object and receive neutral F6', () => {
  const start = workerSource.indexOf('const ITEM =');
  const end = workerSource.indexOf('const TOOLS =', start);
  assert.ok(start >= 0 && end > start, 'MCP item schema exists');
  const itemSchema = workerSource.slice(start, end);
  const requiredStart = itemSchema.indexOf('required: [');
  const requiredEnd = itemSchema.indexOf(']', requiredStart);
  assert.ok(requiredStart >= 0 && requiredEnd > requiredStart, 'MCP item required list exists');
  assert.equal(itemSchema.slice(requiredStart, requiredEnd).includes('source_assessment'), false);
  assert.ok(workerSource.includes('normalizeSourceAssessment(it.source_assessment, agent)'));
});
