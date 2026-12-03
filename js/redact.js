// Masks emails, phone numbers, card-like numbers and token-like secrets BEFORE the agent sees the text.
const counts = { email: 0, phone: 0, long_number: 0, secret: 0 };
const mask = (s) => {
  if (typeof s !== 'string') return s;
  return s
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, () => { counts.email++; return '[EMAIL]'; })
    .replace(/\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{20,}\b/g, () => { counts.secret++; return '[SECRET]'; })
    .replace(/\b(?:\d{4}[ -]?){3}\d{1,7}\b|\b\d{12,19}\b/g, () => { counts.long_number++; return '[LONG_NUMBER]'; })
    .replace(/\+?\d[\d\s().-]{8,}\d/g, (m) => {
      if (/^\d{4}-\d{2}-\d{2}/.test(m)) return m;            // leave dates alone
      const d = m.replace(/\D/g, '').length;
      if (d >= 10 && d <= 15) { counts.phone++; return '[PHONE]'; }
      return m;
    });
};
const j = $input.first().json;
const out = { ...j, error_summary: mask(j.error_summary), specific_error: mask(j.specific_error) };
out.redactions = { ...counts, total: counts.email + counts.phone + counts.long_number + counts.secret };
return [{ json: out }];
