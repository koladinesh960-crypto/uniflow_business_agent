'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { scoreLeadMultiParam } = require('../services/leadScorer');

const example = {
  source: 'LINKEDIN',
  engagement: 8,
  budget: 500_000,
  timeline: '1 month'
};

test('the demo example scores 82 out of 100', () => {
  const result = scoreLeadMultiParam(example);
  assert.deepEqual(result.breakdown, { source: 20, engagement: 20, budget: 20, timeline: 22 });
  assert.equal(result.totalScore, 82);
  assert.match(result.explanation, /HOT LEAD/);
});

test('a score of 79 stays in the warm category', () => {
  const result = scoreLeadMultiParam({ ...example, source: 'CONFERENCE', budget: 250_000 });
  assert.equal(result.totalScore, 79);
  assert.match(result.explanation, /WARM LEAD/);
});

test('the hot category starts at exactly 80', () => {
  const result = scoreLeadMultiParam({
    source: 'REFERRAL', engagement: 6, budget: 250_000, timeline: 'urgent'
  });
  assert.equal(result.totalScore, 80);
  assert.match(result.explanation, /HOT LEAD/);
});

test('all four maximum contributions total 100', () => {
  const result = scoreLeadMultiParam({
    source: 'REFERRAL', engagement: 10, budget: 2_500_000, timeline: 'ASAP'
  });
  assert.equal(result.totalScore, 100);
  assert.deepEqual(result.breakdown, { source: 25, engagement: 25, budget: 25, timeline: 25 });
});

test('the 5 lakh budget threshold changes only the budget contribution', () => {
  const below = scoreLeadMultiParam({ ...example, budget: 499_999 });
  const at = scoreLeadMultiParam(example);
  assert.equal(below.breakdown.budget, 15);
  assert.equal(at.breakdown.budget, 20);
  assert.equal(at.totalScore - below.totalScore, 5);
});

test('missing optional fields use the default scores', () => {
  const result = scoreLeadMultiParam({});
  assert.deepEqual(result.breakdown, { source: 5, engagement: 0, budget: 5, timeline: 10 });
  assert.equal(result.totalScore, 20);
  assert.match(result.explanation, /COLD LEAD/);
});

test('eleven months is not a one-month rush order', () => {
  assert.equal(scoreLeadMultiParam({ timeline: '11 months' }).breakdown.timeline, 10);
  assert.equal(scoreLeadMultiParam({ timeline: '12 months' }).breakdown.timeline, 8);
});

test('unknown sources fall back to the other category', () => {
  assert.equal(scoreLeadMultiParam({ source: 'OTHER_CHANNEL' }).breakdown.source, 5);
});
