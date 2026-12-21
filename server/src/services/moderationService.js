import { generateAiText } from './aiService.js';

// Stage 1: fast deterministic safety filter (word-boundary matched so cricket terms like
// "smash", "kill the chase", "attack the bowler" are NEVER falsely blocked).
const BLOCKED_PATTERNS = [
  { regex: /\b(fuck|shit|bitch|asshole|bastard|dickhead|motherfucker)\b/i, reason: 'Contains profane or abusive language' },
  { regex: /\b(i will kill you|kill yourself|kys|go die|bomb threat)\b/i, reason: 'Contains violent threat or self-harm language' },
  { regex: /\b(free crypto|double your money|click here to win|telegram\.me\/|bit\.ly\/|tinyurl\.com\/)\b/i, reason: 'Detected spam or suspicious scam link' },
  { regex: /\b(nigger|faggot|retard|chutiya|madarchod|bhenchod)\b/i, reason: 'Contains hate speech or severe harassment' },
];

const FLAGGED_PATTERNS = [
  { regex: /(.)\1{9,}/, reason: 'Excessive repeated characters' },
  { regex: /\b(idiot|stupid|loser|scam|fixed match)\b/i, reason: 'Potentially disrespectful or speculative language' },
];

const runRuleBasedModeration = (message) => {
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.regex.test(message)) {
      return {
        status: 'blocked',
        reason: rule.reason,
        provider: 'rule-based',
        checkedAt: new Date(),
      };
    }
  }

  for (const rule of FLAGGED_PATTERNS) {
    if (rule.regex.test(message)) {
      return {
        status: 'flagged',
        reason: rule.reason,
        provider: 'rule-based',
        checkedAt: new Date(),
      };
    }
  }

  return {
    status: 'approved',
    reason: '',
    provider: 'rule-based',
    checkedAt: new Date(),
  };
};

const parseModerationJson = (rawText) => {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  const status = parsed?.status;
  if (!['approved', 'flagged', 'blocked'].includes(status)) {
    throw new Error('Invalid moderation status from AI');
  }
  return {
    status,
    reason: String(parsed?.reason ?? '').slice(0, 140),
  };
};

/**
 * Two-stage chat moderation:
 * 1) Instant rule-based check (catches obvious abuse/spam even offline)
 * 2) AI classifier via Gemini/Groq when configured (fails safely back to stage 1)
 */
export const moderateChatMessage = async (message) => {
  const ruleResult = runRuleBasedModeration(message);
  if (ruleResult.status === 'blocked') {
    return ruleResult;
  }

  try {
    const aiReply = await generateAiText({
      systemPrompt:
        'You are a strict but fair cricket fan chat moderator. Allow normal sports banter like "smash it", "what a killer yorker", "attack the spin", emojis, and friendly rivalry. Block hate speech, slurs, harassment, violent threats, explicit sexual content, scams, or spam links. Flag mildly disrespectful comments. Respond ONLY with valid JSON: {"status":"approved"|"flagged"|"blocked","reason":"short reason or empty string"}.',
      userPrompt: `Moderate this fan chat message:\n"${message.replace(/"/g, '\\"')}"`,
      timeoutMs: 4000,
      temperature: 0,
      maxTokens: 80,
    });

    if (!aiReply) {
      return ruleResult;
    }

    const verdict = parseModerationJson(aiReply.text);
    // Keep stricter rule flag if AI said approved
    const finalStatus =
      verdict.status === 'approved' && ruleResult.status === 'flagged'
        ? 'flagged'
        : verdict.status;

    return {
      status: finalStatus,
      reason: verdict.reason || ruleResult.reason,
      provider: aiReply.provider,
      checkedAt: new Date(),
    };
  } catch (err) {
    console.warn(`⚠️  AI moderation fallback triggered: ${err.message}`);
    return {
      ...ruleResult,
      provider: 'rule-based-fallback',
      checkedAt: new Date(),
    };
  }
};
