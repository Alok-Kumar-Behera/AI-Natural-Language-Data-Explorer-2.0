import { GoogleGenAI } from '@google/genai';
import type { AnalyticalNotes, CalculatedFact, ChartPayload } from '../../src/types/analytics';

export type AiProviderName = 'Gemini' | 'Groq' | 'Deterministic Fallback';

export interface OrchestratedInsights {
  provider: AiProviderName;
  answerSummary: string;
  notes: AnalyticalNotes;
}

export interface OrchestratorInput {
  datasetName: string;
  question: string;
  operationSummary: string;
  baseAnswerSummary: string;
  facts: CalculatedFact[];
  chart: ChartPayload;
  table?: {
    columns: string[];
    rows: Array<Record<string, string | number | boolean | null>>;
  };
  fallbackNotes: AnalyticalNotes;
}

interface ProviderHandlers {
  callGemini: (prompt: string, systemInstruction: string) => Promise<string>;
  callGroq: (prompt: string, systemInstruction: string) => Promise<string>;
}

// Deduplicates identical concurrent requests to avoid duplicate LLM calls
const inFlightRequests = new Map<string, Promise<OrchestratedInsights>>();

export function isEligibleFailoverError(err: unknown): boolean {
  if (!err) return true;
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const status = (err as { status?: number })?.status;

  if (typeof status === 'number' && [408, 429, 500, 502, 503, 504].includes(status)) {
    return true;
  }

  return (
    message.includes('429') ||
    message.includes('rate') ||
    message.includes('quota') ||
    message.includes('resource_exhausted') ||
    message.includes('timeout') ||
    message.includes('aborted') ||
    message.includes('unavailable') ||
    message.includes('503') ||
    message.includes('502') ||
    message.includes('500') ||
    message.includes('fetch failed') ||
    message.includes('econn') ||
    message.includes('missing_gemini_key')
  );
}

function buildPrompts(
  input: OrchestratorInput,
): { prompt: string; systemInstruction: string } {


const systemInstruction =
    'You are a senior data analyst writing accurate, evidence-based, plain-language executive insights. ' +

    'STRICT DATA ACCURACY RULES: ' +
    'Use ONLY the verified calculated facts and supplied result data. ' +
    'Never invent, estimate, assume, or alter any numbers, values, dates, categories, or metrics. ' +
    'Do not introduce information that is not present in the supplied data. ' +

    'EVIDENCE AND INTERPRETATION RULES: ' +
    'Clearly distinguish direct observations from possible interpretations. ' +
    'Do not claim that one metric causes or drives another metric unless causation is explicitly established by the supplied analysis. ' +
    'Do not describe correlation as causation. ' +
    'Do not use words such as causes, drives, proves, ensures, or results in unless supported by the calculation. ' +
    'Do not make unsupported claims about business performance, customer behaviour, stability, growth, or operational efficiency. ' +
    'When evidence is insufficient, explicitly say that the available data does not establish the conclusion. ' +

    'MISSING-VALUE AUDIT RULES: ' +
    'When interpreting missing-value audits, check the total missing cells and the missing count for each column. ' +
    'If total missing cells equal zero, explicitly state that all audited columns have zero missing values. ' +
    'If all columns have zero missing values, do not identify any column as the highest or lowest incomplete column. ' +
    'For Highest Value and Lowest Value, write "No missing values found" when total missing cells are zero. ' +
    'For Significant Trends, state that no differences in missing-value counts were found. ' +
    'For Unusual Patterns, state that no missing-value anomalies were detected. ' +
    'Never describe a zero-missing column as incomplete. ' +
    'If missing cells exist, identify columns only using their verified missing counts. ' +

    'RESULT-SPECIFIC RULES: ' +
    'For individual-record tables, discuss only the returned records. ' +
    'For ranking results, respect the requested ranking direction and metric. ' +
    'Do not describe a chart when the result is a table. ' +
    'Do not describe a table as a chart. ' +
    'If no valid result data is available, explain that clearly without inventing observations, trends, highest values, or lowest values. ' +

    'WRITING RULES: ' +
    'Use concise, professional, plain-language explanations. ' +
    'Avoid repetitive observations and exaggerated business language. ' +
    'Respond strictly with valid JSON matching the requested schema.';

  const isTableResult = Boolean(input.table);

  const resultData = isTableResult
    ? {
        resultType: 'individual_records_table',
        tableColumns: input.table!.columns,
        tableRows: input.table!.rows,
      }
    : {
        resultType: 'chart',
        chart: {
          type: input.chart.type,
          title: input.chart.title,
          subtitle: input.chart.subtitle,
          xLabel: input.chart.xLabel,
          yLabel: input.chart.yLabel,
          dataPoints: input.chart.data.slice(0, 20),
        },
      };

  const prompt = JSON.stringify({
    task: isTableResult
      ? 'Interpret the verified individual records returned by the dataset calculation.'
      : 'Interpret verified analytical calculations and produce clear analytical notes.',

    datasetName: input.datasetName,
    userQuestion: input.question,
    executedOperation: input.operationSummary,
    calculatedAnswerSummary: input.baseAnswerSummary,
    verifiedFacts: input.facts,

    ...resultData,

    outputRequirements: {
      answerSummary:
        '1-2 crisp sentences directly answering the user question with verified numbers.',

      whatItRepresents: isTableResult
        ? 'Explain what the returned individual records represent and how they were ranked.'
        : '1 sentence explaining what the chart shows.',

      keyObservations:
        '2-4 concise bullet strings citing exact verified metrics.',

      highestValue:
        'Label and exact highest value relevant to this result.',

      lowestValue:
        'Label and exact lowest value relevant to this result.',

      significantTrends:
        'Describe only patterns supported by the supplied result data.',

      unusualPatterns:
        'Describe notable patterns only when supported by the supplied data.',

      businessImplications:
        'Give a practical takeaway without inventing business conclusions.',

      conclusion:
        '1 concise closing sentence.',
    },
  });

  return { prompt, systemInstruction };
}

function parseAiJson(rawText: string, fallback: OrchestratorInput): { answerSummary: string; notes: AnalyticalNotes } {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as Partial<AnalyticalNotes & { answerSummary: string }>;

  return {
    answerSummary:
      typeof parsed.answerSummary === 'string' && parsed.answerSummary.trim()
        ? parsed.answerSummary.trim()
        : fallback.baseAnswerSummary,
    notes: {
      whatItRepresents:
        typeof parsed.whatItRepresents === 'string' && parsed.whatItRepresents.trim()
          ? parsed.whatItRepresents.trim()
          : fallback.fallbackNotes.whatItRepresents,
      keyObservations:
        Array.isArray(parsed.keyObservations) && parsed.keyObservations.length > 0
          ? parsed.keyObservations.map((x) => String(x)).slice(0, 5)
          : fallback.fallbackNotes.keyObservations,
      highestValue:
        typeof parsed.highestValue === 'string' && parsed.highestValue.trim()
          ? parsed.highestValue.trim()
          : fallback.fallbackNotes.highestValue,
      lowestValue:
        typeof parsed.lowestValue === 'string' && parsed.lowestValue.trim()
          ? parsed.lowestValue.trim()
          : fallback.fallbackNotes.lowestValue,
      significantTrends:
        typeof parsed.significantTrends === 'string' && parsed.significantTrends.trim()
          ? parsed.significantTrends.trim()
          : fallback.fallbackNotes.significantTrends,
      unusualPatterns:
        typeof parsed.unusualPatterns === 'string' && parsed.unusualPatterns.trim()
          ? parsed.unusualPatterns.trim()
          : fallback.fallbackNotes.unusualPatterns,
      businessImplications:
        typeof parsed.businessImplications === 'string' && parsed.businessImplications.trim()
          ? parsed.businessImplications.trim()
          : fallback.fallbackNotes.businessImplications,
      conclusion:
        typeof parsed.conclusion === 'string' && parsed.conclusion.trim()
          ? parsed.conclusion.trim()
          : fallback.fallbackNotes.conclusion,
    },
  };
}

const defaultHandlers: ProviderHandlers = {
  async callGemini(prompt: string, systemInstruction: string): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('MISSING_GEMINI_KEY');
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    let timer: NodeJS.Timeout | undefined;
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: prompt,
          system_instruction: `${systemInstruction} Return a JSON object with exact keys: answerSummary (string), whatItRepresents (string), keyObservations (array of strings), highestValue (string), lowestValue (string), significantTrends (string), unusualPatterns (string), businessImplications (string), conclusion (string).`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Gemini request timeout')), 20000);
        }),
      ]);

      if (!interaction.output_text) {
        throw new Error('Empty Gemini response');
      }
      return interaction.output_text;
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  async callGroq(prompt: string, systemInstruction: string): Promise<string> {
    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!groqKey) {
      throw new Error('MISSING_GROQ_KEY');
    }

    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        response_format: { type: 'json_object' },
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!resp.ok) {
      const err = new Error(`Groq API error (${resp.status})`) as Error & { status?: number };
      err.status = resp.status;
      throw err;
    }

    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Empty Groq response');
    }
    return content;
  },
};

export async function orchestrateInsights(
  input: OrchestratorInput,
  handlers: ProviderHandlers = defaultHandlers,
): Promise<OrchestratedInsights> {
  const dedupeKey = `${input.datasetName}::${input.question.trim().toLowerCase()}`;
  const existingPromise = inFlightRequests.get(dedupeKey);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = (async (): Promise<OrchestratedInsights> => {
    const { prompt, systemInstruction } = buildPrompts(input);

    // 1. Try Primary Provider: Google Gemini
    try {
      const geminiRaw = await handlers.callGemini(prompt, systemInstruction);
      const parsed = parseAiJson(geminiRaw, input);
      return {
        provider: 'Gemini',
        answerSummary: parsed.answerSummary,
        notes: parsed.notes,
      };
    } catch (geminiErr) {
      const shouldFailover = isEligibleFailoverError(geminiErr);
      if (!shouldFailover) {
        console.warn('Gemini non-failover error:', (geminiErr as Error).message);
      } else {
        // 2. Automatic Switch to Backup Provider: Groq
        try {
          const groqRaw = await handlers.callGroq(prompt, systemInstruction);
          const parsed = parseAiJson(groqRaw, input);
          return {
            provider: 'Groq',
            answerSummary: parsed.answerSummary,
            notes: parsed.notes,
          };
        } catch (groqErr) {
          console.warn('Groq backup also unavailable:', (groqErr as Error).message);
        }
      }
    }

    // 3. Graceful fallback when both Gemini and Groq are unavailable
    return {
      provider: 'Deterministic Fallback',
      answerSummary: input.baseAnswerSummary,
      notes: input.fallbackNotes,
    };
  })();

  inFlightRequests.set(dedupeKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightRequests.delete(dedupeKey);
  }
}

export function getAiProviderAvailability(): {
  geminiConfigured: boolean;
  groqConfigured: boolean;
} {
  return {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    groqConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
  };
}
