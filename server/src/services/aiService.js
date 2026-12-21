import { env } from '../config/env.js';

const getActiveProvider = () => {
  if (env.aiProvider === 'gemini' && env.isGeminiConfigured) return 'gemini';
  if (env.aiProvider === 'groq' && env.isGroqConfigured) return 'groq';
  if (env.isGeminiConfigured) return 'gemini';
  if (env.isGroqConfigured) return 'groq';
  return null;
};

export const getAiStatus = () => {
  const active = getActiveProvider();
  return {
    configured: Boolean(active),
    provider: active ?? 'fallback',
    model:
      active === 'gemini'
        ? env.geminiModel
        : active === 'groq'
          ? env.groqModel
          : null,
  };
};

const callGemini = async ({ systemPrompt, userPrompt, timeoutMs, temperature, maxTokens }) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      systemInstruction: systemPrompt
        ? { parts: [{ text: systemPrompt }] }
        : undefined,
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API HTTP ${response.status}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini API returned empty content');
  }

  return text;
};

const callGroq = async ({ systemPrompt, userPrompt, timeoutMs, temperature, maxTokens }) => {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.groqApiKey}`,
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: env.groqModel,
      temperature,
      max_tokens: maxTokens,
      messages: [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq API HTTP ${response.status}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error('Groq API returned empty content');
  }

  return text;
};

/**
 * Generates text using Gemini or Groq (whichever is configured), with strict timeout.
 * Returns null if no AI API key is configured so callers can use clean fallback logic.
 */
export const generateAiText = async ({
  systemPrompt = '',
  userPrompt,
  timeoutMs = 5000,
  temperature = 0.3,
  maxTokens = 250,
}) => {
  const provider = getActiveProvider();
  if (!provider) {
    return null;
  }

  const text =
    provider === 'gemini'
      ? await callGemini({ systemPrompt, userPrompt, timeoutMs, temperature, maxTokens })
      : await callGroq({ systemPrompt, userPrompt, timeoutMs, temperature, maxTokens });

  return { provider, text };
};
