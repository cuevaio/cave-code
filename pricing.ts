export type TokenUsage = {
  inputTokens?: number;
  outputTokens?: number;
  cachedInputTokens?: number;
  cacheCreationInputTokens?: number;
};

const TOKENS_PER_DOLLAR_RATE = 1_000_000;
const LONG_CONTEXT_THRESHOLD = 272_000;

// GPT-5.6 Terra standard pricing per 1M tokens:
// https://developers.openai.com/api/docs/pricing
const SHORT_CONTEXT_RATES = {
  input: 2.5,
  cachedInput: 0.25,
  cacheWrite: 3.125,
  output: 15,
};

const LONG_CONTEXT_RATES = {
  input: 5,
  cachedInput: 0.5,
  cacheWrite: 6.25,
  output: 22.5,
};

export function calculateSessionPrice(usages: TokenUsage[]): number {
  return usages.reduce((sessionPrice, usage) => {
    const inputTokens = usage.inputTokens ?? 0;
    const cachedInputTokens = usage.cachedInputTokens ?? 0;
    const cacheWriteTokens = usage.cacheCreationInputTokens ?? 0;
    const uncachedInputTokens = Math.max(0, inputTokens - cachedInputTokens - cacheWriteTokens);
    const rates = inputTokens > LONG_CONTEXT_THRESHOLD ? LONG_CONTEXT_RATES : SHORT_CONTEXT_RATES;

    return (
      sessionPrice +
      (uncachedInputTokens * rates.input +
        cachedInputTokens * rates.cachedInput +
        cacheWriteTokens * rates.cacheWrite +
        (usage.outputTokens ?? 0) * rates.output) /
        TOKENS_PER_DOLLAR_RATE
    );
  }, 0);
}
