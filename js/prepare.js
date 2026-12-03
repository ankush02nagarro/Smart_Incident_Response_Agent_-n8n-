// Pulls the two sheet tabs in as the trusted reference for the output checks, and resets the retry state.
const ctx = $('Enrich Context').first().json;
const directory = $('Read Team Directory').all().map(i => i.json);
const history = $input.all().map(i => i.json);
return [{ json: {
  ...ctx,
  directory, history,
  valid_teams: directory.map(r => r.team),
  valid_incident_ids: history.map(r => r.incident_id),
  feedback: '', previous_answer: ''
} }];
