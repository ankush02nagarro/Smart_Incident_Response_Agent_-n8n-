const j = $input.first().json;
return [{ json: { ...j, feedback: j.failure_reasons.map((r, i) => `${i + 1}. ${r}`).join('\n'), previous_answer: j.raw_output } }];
