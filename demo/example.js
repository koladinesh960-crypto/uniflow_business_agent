const { scoreLeadMultiParam } = require('../backend/services/leadScorer');

const lead = { source: 'LINKEDIN', engagement: 8, budget: 500000, timeline: '1 month' };
const { totalScore, breakdown, explanation } = scoreLeadMultiParam(lead);
console.log('UniFlow | Sample sales lead');
console.table(lead);
console.table(breakdown);
console.log(totalScore + '/100', explanation);
