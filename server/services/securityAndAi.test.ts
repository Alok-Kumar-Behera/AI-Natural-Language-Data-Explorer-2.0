import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateOtpCode,
  hashOtp,
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from './security';
import { orchestrateInsights, isEligibleFailoverError } from './aiOrchestrator';
import type { AnalyticalNotes, ChartPayload } from '../../src/types/analytics';

const sampleChart: ChartPayload = {
  type: 'bar',
  title: 'Total Revenue by Product',
  subtitle: 'Top 3 products',
  xKey: 'label',
  yKey: 'value',
  xLabel: 'Product',
  yLabel: 'Revenue',
  valuePrefix: '$',
  data: [
    { label: 'Product A', value: 50000 },
    { label: 'Product B', value: 25000 },
  ],
};

const fallbackNotes: AnalyticalNotes = {
  whatItRepresents: 'Bar comparison.',
  keyObservations: ['Product A leads at $50,000.'],
  highestValue: 'Product A: $50,000',
  lowestValue: 'Product B: $25,000',
  significantTrends: 'Top-heavy distribution.',
  unusualPatterns: 'None.',
  businessImplications: 'Focus on Product A.',
  conclusion: 'Product A leads revenue.',
};

test('scrypt password hashing and timing-safe verification', async () => {
  const hash = await hashPassword('StrongPass99');
  assert.equal(await verifyPassword('StrongPass99', hash), true);
  assert.equal(await verifyPassword('WrongPass99', hash), false);
});

test('HMAC auth token signing, verification, and tamper detection', () => {
  const token = signAuthToken('usr_123', 'analyst@company.com', 3600);
  const decoded = verifyAuthToken(token);
  assert.ok(decoded);
  assert.equal(decoded.userId, 'usr_123');
  assert.equal(decoded.email, 'analyst@company.com');

  const tampered = `${token.slice(0, -4)}abcd`;
  assert.equal(verifyAuthToken(tampered), null);
});

test('OTP generation and HMAC hashing are purpose-scoped', () => {
  const otp = generateOtpCode();
  assert.match(otp, /^\d{6}$/);
  const hSignup = hashOtp('user@test.com', 'signup', otp);
  const hReset = hashOtp('user@test.com', 'reset', otp);
  assert.notEqual(hSignup, hReset);
});

test('AI orchestrator uses Gemini first and automatically fails over to Groq on 429 rate limits', async () => {
  const samplePayload = JSON.stringify({
    answerSummary: 'Product A generated $50,000, leading Product B.',
    whatItRepresents: 'Revenue breakdown by product.',
    keyObservations: ['Product A leads at $50,000.'],
    highestValue: 'Product A: $50,000',
    lowestValue: 'Product B: $25,000',
    significantTrends: 'Concentrated revenue.',
    unusualPatterns: 'No anomalies.',
    businessImplications: 'Protect Product A supply.',
    conclusion: 'Product A drives two-thirds of revenue.',
  });

  // Case 1: Gemini succeeds
  const geminiResult = await orchestrateInsights(
    {
      datasetName: 'Test Sales',
      question: 'Top products?',
      operationSummary: 'Group by product',
      baseAnswerSummary: 'Product A leads',
      facts: [{ label: 'Top', value: 'Product A ($50,000)' }],
      chart: sampleChart,
      fallbackNotes,
    },
    {
      callGemini: async () => samplePayload,
      callGroq: async () => {
        throw new Error('Should not be called when Gemini succeeds');
      },
    },
  );
  assert.equal(geminiResult.provider, 'Gemini');

  // Case 2: Gemini hits 429 rate limit -> switches to Groq
  const rateLimitErr = Object.assign(new Error('RESOURCE_EXHAUSTED: 429'), { status: 429 });
  assert.equal(isEligibleFailoverError(rateLimitErr), true);

  const groqResult = await orchestrateInsights(
    {
      datasetName: 'Test Sales',
      question: 'Top products failover?',
      operationSummary: 'Group by product',
      baseAnswerSummary: 'Product A leads',
      facts: [{ label: 'Top', value: 'Product A ($50,000)' }],
      chart: sampleChart,
      fallbackNotes,
    },
    {
      callGemini: async () => {
        throw rateLimitErr;
      },
      callGroq: async () => samplePayload,
    },
  );
  assert.equal(groqResult.provider, 'Groq');

  // Case 3: Both fail -> graceful deterministic fallback
  const bothFailResult = await orchestrateInsights(
    {
      datasetName: 'Test Sales',
      question: 'Top products both fail?',
      operationSummary: 'Group by product',
      baseAnswerSummary: 'Product A leads',
      facts: [{ label: 'Top', value: 'Product A ($50,000)' }],
      chart: sampleChart,
      fallbackNotes,
    },
    {
      callGemini: async () => {
        throw rateLimitErr;
      },
      callGroq: async () => {
        throw new Error('Groq 503 unavailable');
      },
    },
  );
  assert.equal(bothFailResult.provider, 'Deterministic Fallback');
  assert.equal(bothFailResult.answerSummary, 'Product A leads');
});
