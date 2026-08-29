// Netlify Function: /.netlify/functions/translate
// Frontend ushbu funksiyaga { prompt, maxTokens, sourceLanguage, targetLanguage } yuboradi
// va { text } javobini kutadi. Groq API kaliti faqat serverda, environment variable
// sifatida saqlanadi va hech qachon frontendga chiqarilmaydi.

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_REASONING_EFFORT = 'medium';
const MAX_ALLOWED_TOKENS = 8000;
const DEFAULT_TOKENS = 2048;

const SYSTEM_PROMPT = 'You are a professional document translation engine for Central Asian languages. ' +
  'You must strictly follow the exact output format requested in the user message (numbered lines, ' +
  'no notes, no preamble, no explanations, no apologies, no markdown, no restating the instructions). ' +
  'Never reveal your reasoning, thinking process, or any analysis in the output. ' +
  'Return ONLY the final translated content, nothing else.';

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') {
    return respond(405, { error: 'Faqat POST so\'rovlar qabul qilinadi.' });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (e) {
    return respond(400, { error: 'So\'rov tanasi noto\'g\'ri JSON formatida.' });
  }

  const { prompt, maxTokens, sourceLanguage, targetLanguage } = payload;

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return respond(400, { error: 'Tarjima uchun matn (prompt) yuborilmadi.' });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return respond(500, { error: 'Server sozlanmagan: GROQ_API_KEY environment variable topilmadi.' });
  }

  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const reasoningEffort = process.env.GROQ_REASONING_EFFORT || DEFAULT_REASONING_EFFORT;
  const tokenLimit = clampTokens(maxTokens);

  try {
    const groqResponse = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 1,
        max_completion_tokens: tokenLimit,
        top_p: 1,
        reasoning_effort: reasoningEffort,
        stream: false,
        stop: null
      })
    });

    const data = await safeJson(groqResponse);

    if (!groqResponse.ok) {
      const message = extractGroqError(data, groqResponse.status);
      return respond(groqResponse.status, { error: message });
    }

    const rawText = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content || ''
      : '';
    const text = cleanTranslationOutput(rawText);

    if (!text) {
      return respond(502, { error: 'Groq javobida tarjima matni topilmadi (bo\'sh javob).' });
    }

    return respond(200, { text, model, sourceLanguage, targetLanguage });
  } catch (err) {
    return respond(500, { error: (err && err.message) || 'Tarjima serverida kutilmagan xato yuz berdi.' });
  }
};

function cleanTranslationOutput(text) {
  if (!text) return '';
  let cleaned = text;
  // gpt-oss / reasoning-model kabi modellar ba'zan <|channel|>analysis kabi
  // ichki fikrlash belgilarini yoki markdown kod bloklarini qoldirib yuborishi mumkin —
  // ularni tarjima natijasidan tozalab tashlaymiz.
  cleaned = cleaned.replace(/<\|[^|]*\|>/g, '');
  cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '');
  cleaned = cleaned.replace(/^\s*(Sure|Here (is|are)[^\n:]*|Tarjima(si)?:?)\s*\n/i, '');
  return cleaned.trim();
}

function clampTokens(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_TOKENS;
  return Math.min(Math.round(n), MAX_ALLOWED_TOKENS);
}

async function safeJson(resp) {
  try {
    return await resp.json();
  } catch (e) {
    return null;
  }
}

function extractGroqError(data, status) {
  if (data && data.error && data.error.message) {
    return data.error.message;
  }
  return `Groq API xato qaytardi (status: ${status}).`;
}

function respond(statusCode, bodyObj) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyObj)
  };
}
