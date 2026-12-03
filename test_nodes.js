const fs=require('fs'), assert=require('assert');
const AsyncFn=Object.getPrototypeOf(async function(){}).constructor;
function run(file, json, {nodes={}, runIndex=0, all=null}={}){
  const code=fs.readFileSync('js/'+file,'utf8');
  const $=(n)=>({first:()=>({json:nodes[n]}), all:()=>(Array.isArray(nodes[n])?nodes[n]:[nodes[n]]).map(x=>({json:x}))});
  const $input={first:()=>({json}), all:()=>(all||[json]).map(x=>({json:x}))};
  return new Function('$input','$','$runIndex',code)($input,$,runIndex)[0].json;
}
// --- redaction
let r=run('redact.js',{error_summary:'Jane jane.doe@gmail.com called +91 98765 43210, card 4111 1111 1111 1111, key sk_live_51Habc123def456ghi789 on 2026-11-30 about 120 orders',specific_error:'Something went wrong'});
console.log(r.error_summary, r.redactions);
assert(r.error_summary.includes('[EMAIL]')&&r.error_summary.includes('[PHONE]')&&r.error_summary.includes('[LONG_NUMBER]')&&r.error_summary.includes('[SECRET]'));
assert(r.error_summary.includes('2026-11-30')&&r.error_summary.includes('120 orders'));
// --- enrich
const e=(s,u,m,x='')=>run('enrich.js',{error_summary:s,specific_error:x,users_affected:u,minutes_since_start:m});
let a=e('Checkout fails at the payment step','about 150',10); console.log(a.severity_hint,a.urgency); assert(a.severity_hint==='high'&&a.urgency==='new');
a=e('Search returns nothing','a few hundred',45); console.log(a.severity_hint,a.urgency); assert(a.severity_hint==='high'&&a.urgency==='ongoing');
a=e('A product image looks blurry','2 customers',20); assert(a.severity_hint==='low');
a=e('A product image looks blurry','2 customers',300); assert(a.severity_hint==='medium'&&a.urgency==='prolonged');
// --- checks
const ctx={severity_hint:'high',directory:[{team:'Payments backend',on_call_contact:'p@x',escalation_channel:'#p'},{team:'Catalog and search',on_call_contact:'c@x',escalation_channel:'#c'}],
 history:[{incident_id:'INC-101',resolving_team:'Payments backend'}],valid_teams:['Payments backend','Catalog and search'],valid_incident_ids:['INC-101']};
const ok={primary_team:'Payments backend',on_call_contact:'made@up',escalation_channel:'#x',matched_incident_id:'INC-101',matched_incident_resolving_team:'Payments backend',first_action:'Contact the Payments on-call now',customer_message_tone:'urgent',reasoning:'r'};
const chk=(ans,ri=0)=>run('checks.js',{output:'```json\n'+JSON.stringify(ans)+'\n```'},{nodes:{'Prepare Prompt':ctx},runIndex:ri});
let c=chk(ok); assert(c.checks_passed&&c.on_call_contact==='p@x'); // contact overwritten from sheet
c=chk({...ok,primary_team:'payments'}); assert(!c.checks_passed&&/exact team name/.test(c.failure_reasons[0]));
c=chk({...ok,first_action:'Just monitor for now'}); assert(!c.checks_passed&&/just monitor/i.test(c.failure_reasons[0]));
c=chk({...ok,matched_incident_id:'INC-999'}); assert(!c.checks_passed);
c=chk({...ok,matched_incident_id:'None',matched_incident_resolving_team:'None'},2); assert(c.checks_passed&&c.retry_count===2);
c=run('checks.js',{output:'sorry'},{nodes:{'Prepare Prompt':ctx}}); assert(!c.checks_passed);
// --- validation / summary / manual / retry
let v=run('validate.js',{severity_hint:'high',urgency:'new',first_action:'Contact on-call now',customer_message_tone:'calm'}); assert(!v.validation_passed);
v=run('validate.js',{severity_hint:'high',urgency:'new',first_action:'Contact on-call now',customer_message_tone:'urgent'}); assert(v.validation_passed);
console.log(run('summary.js',{...c,...ok,validation_passed:true,validation_notes:[],severity_hint:'high',urgency:'new',minutes_since_start:10,redactions:{total:3},retry_count:1}).summary);
console.log(run('manual.js',{error_summary:'x',severity_hint:'high',urgency:'new',failure_reasons:['bad team']}).summary);
assert(run('retry.js',{failure_reasons:['a','b'],raw_output:'zzz'}).feedback==='1. a\n2. b');
console.log('ALL OK');
