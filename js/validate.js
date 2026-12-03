// Decision validation (simple logic): does the action fit the severity, and the tone fit the urgency?
const j = $input.first().json;
const notes = [];
const action = String(j.first_action || '').toLowerCase();
const tone = String(j.customer_message_tone || '').toLowerCase().trim();

if (j.severity_hint === 'high' && !/(contact|page|escalat|call|notify|alert|post in)/.test(action))
  notes.push('High severity, but the first action does not say to contact the on-call team straight away.');
if (j.severity_hint === 'low' && /(immediately|urgent|page the|critical|all hands)/.test(action))
  notes.push('Low severity, but the first action reads like an emergency.');

let allowed;
if (j.severity_hint === 'high' || j.urgency === 'prolonged') allowed = ['urgent'];
else if (j.severity_hint === 'low' && j.urgency === 'new') allowed = ['calm', 'professional'];
else allowed = ['professional', 'urgent'];
if (!allowed.includes(tone)) notes.push(`Tone "${tone}" does not fit ${j.urgency} / ${j.severity_hint}; expected ${allowed.join(' or ')}.`);

return [{ json: { ...j, validation_passed: notes.length === 0, validation_notes: notes } }];
