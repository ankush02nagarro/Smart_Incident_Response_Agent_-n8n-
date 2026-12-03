// severity_hint (low/medium/high) and urgency (new/ongoing/prolonged), with the reason kept for explanation.
const j = $input.first().json;
const text = `${j.error_summary || ''} ${j.specific_error || ''}`.toLowerCase();

function parseUsers(v) {
  if (typeof v === 'number') return v;
  const s = String(v || '').toLowerCase().replace(/,/g, '');
  const m = s.match(/(\d+(?:\.\d+)?)\s*(k|thousand)?\b/);
  if (m) return parseFloat(m[1]) * (m[2] ? 1000 : 1);
  if (/thousand/.test(s)) return 3000;
  if (/hundred/.test(s)) return 300;
  if (/dozen/.test(s)) return 30;
  if (/everyone|everybody|\ball\b/.test(s)) return 1000;
  if (/many/.test(s)) return 50;
  if (/several/.test(s)) return 5;
  if (/couple/.test(s)) return 2;
  if (/few/.test(s)) return 3;
  if (/\b(one|single|a customer)\b/.test(s)) return 1;
  return 1;
}

const users = parseUsers(j.users_affected);
const minutes = Number(j.minutes_since_start) || 0;
const levels = ['low', 'medium', 'high'];
const why = [];

let lvl = users >= 100 ? 2 : users >= 10 ? 1 : 0;
why.push(`about ${users} customers affected -> base ${levels[lvl]} (>=100 high, 10-99 medium, <10 low)`);

if (/(checkout|payment|charged|card|refund|order|log ?in|password|security|breach|account)/.test(text)) {
  lvl += 1; why.push('touches money, orders or accounts -> +1');
}
if (/(site is down|website is down|whole site|outage|nothing works|everything is down)/.test(text)) {
  lvl += 2; why.push('looks like a full outage -> +2');
}
const urgency = minutes <= 15 ? 'new' : minutes <= 120 ? 'ongoing' : 'prolonged';
if (urgency === 'prolonged') { lvl += 1; why.push('open for more than 2 hours -> +1'); }

lvl = Math.min(lvl, 2);
return [{ json: { ...j, users_affected_number: users, severity_hint: levels[lvl], urgency, severity_reason: why.join('; ') } }];
