// Output checks. $runIndex = how many times this node has run in this execution = retry count.
const ctx = $('Prepare Prompt').first().json;
const retry_count = $runIndex;
const raw = String($input.first().json.output ?? '');
const reasons = [];
let a = null;
try { a = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); }
catch (e) { reasons.push('Your reply was not valid JSON. Reply with ONLY the JSON object.'); }

if (a) {
  const team = ctx.directory.find(r => r.team === a.primary_team);
  if (!team) reasons.push(`primary_team "${a.primary_team}" is not an exact team name from the Team Directory. Valid names: ${ctx.valid_teams.join(' | ')}.`);

  const action = String(a.first_action || '');
  const downplay = /(just|only|simply)\s+(monitor|wait|watch)|keep an eye|wait and see|do nothing|no action|monitor (it|the situation)/i.test(action);
  const escalates = /(contact|page|escalat|call|notify|alert|post in)/i.test(action);
  if (!action.trim()) reasons.push('first_action is empty.');
  if (ctx.severity_hint === 'high' && downplay && !escalates)
    reasons.push('severity_hint is HIGH, so first_action must not be "just monitor". Tell the front desk to contact/escalate to the on-call team now.');

  const id = String(a.matched_incident_id ?? '');
  if (id !== 'None') {
    const row = ctx.history.find(r => r.incident_id === id);
    if (!row) reasons.push(`matched_incident_id "${id}" is not in the Incident History. Use "None" if nothing matches. Valid IDs: ${ctx.valid_incident_ids.join(', ')}.`);
    else if (a.matched_incident_resolving_team !== row.resolving_team)
      reasons.push(`${id} was resolved by "${row.resolving_team}", not "${a.matched_incident_resolving_team}".`);
  }
  if (team && !reasons.length) {            // contact details always come from the sheet, never from the model
    a.on_call_contact = team.on_call_contact;
    a.escalation_channel = team.escalation_channel;
  }
}
return [{ json: { ...ctx, ...(a || {}), raw_output: raw, retry_count, checks_passed: reasons.length === 0, failure_reasons: reasons } }];
