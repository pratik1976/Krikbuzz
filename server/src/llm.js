const stripFences = (raw) => raw.replace(/```json|```/g, '').trim();
export const parseJson = (raw) => JSON.parse(stripFences(raw));

// Allows at most `perMinute` calls in any 60 seconds (free plans have limits).
export function makeLimiter(perMinute) {
  const times = [];
  return () => {
    const now = Date.now();
    while (times.length && now - times[0] > 60_000) times.shift();
    if (times.length >= perMinute) return false;
    times.push(now);
    return true;
  };
}

// Shared budget for moderation and Ask; commentary has its own.
export const otherBudget = makeLimiter(Number(process.env.AI_OTHER_RPM) || 8);
export async function callAI(system, user, { json = false, timeoutMs = 4000, maxTokens = 120, model: wanted } = {}) {
  const key = process.env.AI_API_KEY;
  if (!key) throw new Error('AI_API_KEY is not set');
  const signal = AbortSignal.timeout(timeoutMs);

  if (process.env.AI_PROVIDER === 'gemini') {
    const model = process.env.AI_MODEL || 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: {
            maxOutputTokens: maxTokens + 500, // extra room for the model's own thinking
            temperature: 0.6,
            ...(json && { responseMimeType: 'application/json' }),
          },
        }),
      });
    if (!res.ok) throw new Error(`AI error ${res.status}`);
    const data = await res.json();
    return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  }

  // Groq by default; any OpenAI-compatible service works via AI_BASE_URL
  const model = wanted || process.env.AI_MODEL || 'openai/gpt-oss-20b';;
  const reasoning = model.includes('gpt-oss');
  const res = await fetch(process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      max_tokens: reasoning ? maxTokens + 400 : maxTokens, // room for the model's thinking
      temperature: 0.6,
      ...(reasoning && { reasoning_effort: 'low' }),
      ...(json && { response_format: { type: 'json_object' } }),
    }),
  });
   if (!res.ok) throw new Error(`AI error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}