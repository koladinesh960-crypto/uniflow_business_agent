/**
 * ============================================
 * Lead Scorer Service
 * ============================================
 * Multi-parameter lead scoring engine.
 * Calculates a score (0-100) based on four dimensions:
 *   - Source quality (0-25)
 *   - Engagement level (0-25)
 *   - Budget fit (0-25)
 *   - Timeline urgency (0-25)
 * Returns score with full explainability breakdown.
 */

// Source quality weights
const SOURCE_SCORES = {
  REFERRAL: 25,
  CONFERENCE: 22,
  LINKEDIN: 20,
  WEBSITE: 15,
  COLD_CALL: 10,
  OTHER: 5
};

/**
 * Score a lead based on multiple parameters.
 * @param {Object} lead - Lead data
 * @param {string} lead.source - Lead source (REFERRAL, LINKEDIN, etc.)
 * @param {number} lead.engagement - Engagement level 1-10
 * @param {number} lead.budget - Budget in INR
 * @param {string} lead.timeline - Timeline string
 * @returns {Object} { totalScore, breakdown, explanation }
 */
function scoreLeadMultiParam(lead) {
  const breakdown = {
    source: calculateSourceScore(lead.source),
    engagement: calculateEngagementScore(lead.engagement),
    budget: calculateBudgetScore(lead.budget),
    timeline: calculateTimelineScore(lead.timeline)
  };

  const totalScore = Math.min(100,
    breakdown.source + breakdown.engagement + breakdown.budget + breakdown.timeline
  );

  const explanation = generateExplanation(lead, breakdown, totalScore);

  return { totalScore, breakdown, explanation };
}

function calculateSourceScore(source) {
  return Object.hasOwn(SOURCE_SCORES, source) ? SOURCE_SCORES[source] : SOURCE_SCORES.OTHER;
}

function calculateEngagementScore(engagement) {
  if (!engagement || engagement < 1) return 0;
  // Map 1-10 to 0-25
  return Math.min(25, Math.round((engagement / 10) * 25));
}

function calculateBudgetScore(budget) {
  if (!budget || budget <= 0) return 5;
  if (budget >= 2500000) return 25;  // ₹25L+
  if (budget >= 1000000) return 22;  // ₹10L+
  if (budget >= 500000) return 20;   // ₹5L+
  if (budget >= 250000) return 15;   // ₹2.5L+
  if (budget >= 100000) return 10;   // ₹1L+
  return 5;
}

function calculateTimelineScore(timeline) {
  if (!timeline) return 10;
  const tl = timeline.toLowerCase();
  if (tl.includes('immediate') || tl.includes('asap') || /\b1 week/.test(tl) || tl.includes('urgent')) return 25;
  if (/\b1 month/.test(tl) || /<\s*1\b/.test(tl) || tl.includes('this month')) return 22;
  if (tl.includes('quarter') || tl.includes('q1') || tl.includes('q2') || /\b3 month/.test(tl)) return 18;
  if (/\b6 month/.test(tl) || tl.includes('half')) return 12;
  if (tl.includes('year') || tl.includes('12 month')) return 8;
  return 10; // Default for unrecognized timelines
}

function generateExplanation(lead, breakdown, totalScore) {
  const parts = [];

  if (breakdown.source >= 20) parts.push(`High-quality source (${lead.source}) indicates strong intent`);
  else if (breakdown.source >= 15) parts.push(`Moderate source quality (${lead.source})`);
  else parts.push(`Lower source quality (${lead.source}), may need nurturing`);

  if (breakdown.engagement >= 20) parts.push(`Excellent engagement level (${lead.engagement}/10)`);
  else if (breakdown.engagement >= 12) parts.push(`Good engagement level (${lead.engagement}/10)`);
  else parts.push(`Low engagement (${lead.engagement}/10), needs follow-up`);

  if (breakdown.budget >= 20) parts.push(`Strong budget (₹${(lead.budget || 0).toLocaleString('en-IN')})`);
  else parts.push(`Moderate/low budget (₹${(lead.budget || 0).toLocaleString('en-IN')})`);

  if (breakdown.timeline >= 20) parts.push(`Urgent timeline: ${lead.timeline}`);
  else parts.push(`Timeline: ${lead.timeline || 'Not specified'}`);

  let summary;
  if (totalScore >= 80) summary = '🔥 HOT LEAD – Prioritize immediate follow-up.';
  else if (totalScore >= 60) summary = '✅ WARM LEAD – Schedule follow-up within 48 hours.';
  else if (totalScore >= 40) summary = '🟡 MODERATE LEAD – Add to nurture campaign.';
  else summary = '🔵 COLD LEAD – Low priority, add to long-term pipeline.';

  return `${summary}\n\nBreakdown:\n• ${parts.join('\n• ')}`;
}

// The static portfolio demo also loads this file as a browser script.
if (typeof module !== 'undefined') module.exports = { scoreLeadMultiParam };
