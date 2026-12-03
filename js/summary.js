const j = $input.first().json;
const red = j.redactions?.total ?? 0;
const past = j.matched_incident_id && j.matched_incident_id !== 'None'
  ? `${j.matched_incident_id} - resolved by ${j.matched_incident_resolving_team}`
  : 'None found. Nothing similar in the incident history.';
const lines = [
  'INCIDENT ROUTING RECOMMENDATION',
  '',
  `Send to:  ${j.primary_team}`,
  `Contact:  ${j.on_call_contact}   |   Channel: ${j.escalation_channel}`,
  `Severity: ${String(j.severity_hint).toUpperCase()}   |   Urgency: ${String(j.urgency).toUpperCase()} (${j.minutes_since_start} min since first report)`,
  '',
  'DO THIS FIRST',
  j.first_action,
  '',
  `Tone with customers: ${j.customer_message_tone}`,
  `Similar past incident: ${past}`,
  `Why: ${j.reasoning}`,
  '',
  `Safety checks: ${red} sensitive item(s) masked; output checks passed${j.retry_count ? ` after ${j.retry_count} retr${j.retry_count > 1 ? 'ies' : 'y'}` : ' first time'}; decision validation ${j.validation_passed ? 'PASSED' : 'NEEDS REVIEW'}.`
];
if (!j.validation_passed) lines.push('Review notes: ' + j.validation_notes.join(' '));
return [{ json: { summary: lines.join('\n') } }];
