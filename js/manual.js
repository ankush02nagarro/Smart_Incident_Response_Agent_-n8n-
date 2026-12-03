const j = $input.first().json;
const msg = [
  'MANUAL ROUTING NEEDED',
  '',
  'The routing agent could not give a safe, valid answer after 2 retries.',
  'Please ask a team lead or on-call coordinator to route this incident by hand.',
  '',
  `What was reported: ${j.error_summary}`,
  `Severity: ${String(j.severity_hint).toUpperCase()}   |   Urgency: ${String(j.urgency).toUpperCase()}`,
  '',
  'Why it was stopped:',
  ...j.failure_reasons.map(r => `- ${r}`)
].join('\n');
return [{ json: { summary: msg } }];
