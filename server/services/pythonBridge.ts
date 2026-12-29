
import type {
  CalculatedFact,
  ChartPayload,
  DatasetRecord,
} from '../../src/types/analytics';

import {
  buildDatasetProfile,
  parseCsvText,
  runPreviewAnalysis,
} from '../../src/utils/previewAnalytics';

import { getCleanedRows, parseXlsxBuffer } from './excelService';

type AnalyticsTable = {
  columns: string[];
  rows: Array<Record<string, string | number | boolean | null>>;
};

export interface StructuredAnalyticsOutput {
  analyticsEngine: 'python-pandas' | 'node-deterministic';
  operationSummary: string;
  answerSummary: string;
  facts: CalculatedFact[];
  chart: ChartPayload;
  table?: AnalyticsTable;
  fallbackNotes: ReturnType<typeof runPreviewAnalysis>['notes'];
}

export function isPythonServiceConfigured(): boolean {
  return Boolean(process.env.PYTHON_SERVICE_URL?.trim());
}

function getPythonHeaders(): Record<string, string> {
  const secret = process.env.PYTHON_SERVICE_SECRET?.trim();
  return secret ? { 'X-Service-Secret': secret } : {};
}

export async function inspectUploadedFile(params: {
  buffer: Buffer;
  fileName: string;
  customName?: string;
}): Promise<DatasetRecord> {
  const { buffer, fileName, customName } = params;
  const lower = fileName.toLowerCase();
  const pythonUrl = process.env.PYTHON_SERVICE_URL?.trim();

  if (pythonUrl) {
    try {
      const form = new FormData();

      form.append(
        'file',
        new Blob([new Uint8Array(buffer)]),
        fileName,
      );

      const resp = await fetch(
        `${pythonUrl.replace(/\/$/, '')}/inspect`,
        {
          method: 'POST',
          headers: getPythonHeaders(),
          body: form,
          signal: AbortSignal.timeout(15000),
        },
      );

      if (resp.ok) {
        const inspected = (await resp.json()) as {
          columns: DatasetRecord['columns'];
          rows: DatasetRecord['rows'];
        };

        const format: DatasetRecord['format'] =
          lower.endsWith('.xlsx')
            ? 'XLSX'
            : lower.endsWith('.xls')
              ? 'XLS'
              : 'CSV';

        const displayName =
          customName?.trim() ||
          fileName
            .replace(/\.(csv|xlsx|xls)$/i, '')
            .replace(/[_-]+/g, ' ');

        return buildDatasetProfile(
          `ds_${Date.now()}`,
          displayName,
          fileName,
          format,
          buffer.byteLength,
          inspected.columns.map((c) => c.name),
          inspected.rows,
        );
      }
    } catch (err) {
      console.warn(
        'Python service unreachable for /inspect, using Node parser:',
        (err as Error).message,
      );
    }
  }

  if (lower.endsWith('.csv')) {
    return parseCsvText(
      buffer.toString('utf8'),
      fileName,
      customName,
    );
  }

  if (lower.endsWith('.xlsx')) {
    return parseXlsxBuffer(
      buffer,
      fileName,
      customName,
    );
  }

  if (lower.endsWith('.xls')) {
    throw new Error(
      'Legacy .xls binary files require the Python Pandas microservice (PYTHON_SERVICE_URL). Please upload .csv or .xlsx.',
    );
  }

  throw new Error(
    'Unsupported file type. Upload a .csv, .xls, or .xlsx file.',
  );
}

export async function runDatasetAnalytics(
  dataset: DatasetRecord,
  question: string,
): Promise<StructuredAnalyticsOutput> {
  const deterministic = runPreviewAnalysis(dataset, question);
  const pythonUrl = process.env.PYTHON_SERVICE_URL?.trim();

  if (pythonUrl) {
    try {
      const resp = await fetch(
        `${pythonUrl.replace(/\/$/, '')}/analyze`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getPythonHeaders(),
          },
          body: JSON.stringify({
            datasetName: dataset.name,
            question,
            rows: dataset.rows,
          }),
          signal: AbortSignal.timeout(15000),
        },
      );

      if (resp.ok) {
        const pyResult = (await resp.json()) as {
          operationSummary?: string;
          answerSummary?: string;
          facts?: CalculatedFact[];
          chart?: ChartPayload;
          table?: AnalyticsTable;
        };

        // Check whether Python actually returned a chart.
        const hasPythonChart =
          Boolean(pyResult.chart) &&
          Array.isArray(pyResult.chart?.data);

        // Validate Python chart data.
        const validChartData = hasPythonChart
          ? pyResult.chart!.data.map((pt) => {
              const cleaned: Record<string, string | number> = {};

              for (const [key, value] of Object.entries(pt)) {
                if (
                  typeof value === 'number' &&
                  !Number.isFinite(value)
                ) {
                  cleaned[key] = 0;
                } else if (
                  typeof value === 'string' ||
                  typeof value === 'number'
                ) {
                  cleaned[key] = value;
                }
              }

              return cleaned;
            })
          : [];

        // Validate optional Python table.
        const validTable: AnalyticsTable | undefined =
          Array.isArray(pyResult.table?.columns) &&
          Array.isArray(pyResult.table?.rows)
            ? {
                columns: pyResult.table.columns.filter(
                  (column): column is string =>
                    typeof column === 'string',
                ),

                rows: pyResult.table.rows.map((row) => {
                  const cleaned: Record<
                    string,
                    string | number | boolean | null
                  > = {};

                  for (const [key, value] of Object.entries(row)) {
                    if (
                      value === null ||
                      typeof value === 'string' ||
                      typeof value === 'boolean'
                    ) {
                      cleaned[key] = value;
                    } else if (
                      typeof value === 'number' &&
                      Number.isFinite(value)
                    ) {
                      cleaned[key] = value;
                    } else {
                      cleaned[key] = null;
                    }
                  }

                  return cleaned;
                }),
              }
            : undefined;

        // Detect a Python response that contains an explanation
        // but no actual chart or table result.
        const hasResultData =
          hasPythonChart || Boolean(validTable);

        // Prevent old deterministic insights from appearing
        // when Python reports that the requested column is unavailable.
        const safeFallbackNotes = hasResultData
          ? deterministic.notes
          : {
              ...deterministic.notes,
              whatItRepresents:
                'No chart or dataset records were returned for this request.',
              keyObservations: [
                'The requested calculation could not be completed.',
                'Review the available columns listed above.',
              ],
              highestValue: 'Not available',
              lowestValue: 'Not available',
              significantTrends:
                'No trends can be determined because no result data was returned.',
              unusualPatterns:
                'No patterns can be evaluated for this request.',
              businessImplications:
                'Please select an available column and run the analysis again.',
              conclusion:
                'The requested analysis could not be completed using the available dataset columns.',
            };

        return {
          analyticsEngine: 'python-pandas',

          operationSummary:
            pyResult.operationSummary ||
            deterministic.operationSummary,

          answerSummary:
            pyResult.answerSummary ||
            deterministic.answerSummary,

          facts:
            Array.isArray(pyResult.facts)
              ? pyResult.facts
              : deterministic.facts,

          // Do not reuse the old chart when Python returned none.
          chart: hasPythonChart
            ? {
                ...pyResult.chart!,
                data: validChartData,
              }
            : {
                ...deterministic.chart,
                title: '',
                subtitle: '',
                data: [],
              },

          ...(validTable ? { table: validTable } : {}),

          fallbackNotes: safeFallbackNotes,
        };
      }
    } catch (err) {
      console.warn(
        'Python service unreachable for /analyze, using deterministic Node engine:',
        (err as Error).message,
      );
    }
  }

  return {
    analyticsEngine: 'node-deterministic',
    operationSummary: deterministic.operationSummary,
    answerSummary: deterministic.answerSummary,
    facts: deterministic.facts,
    chart: deterministic.chart,
    fallbackNotes: deterministic.notes,
  };
}

export async function cleanDatasetRowsRemoteOrLocal(
  dataset: DatasetRecord,
): Promise<
  Array<Record<string, string | number | boolean | null>>
> {
  const pythonUrl = process.env.PYTHON_SERVICE_URL?.trim();

  if (pythonUrl) {
    try {
      const resp = await fetch(
        `${pythonUrl.replace(/\/$/, '')}/clean`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getPythonHeaders(),
          },
          body: JSON.stringify({
            rows: dataset.rows,
          }),
          signal: AbortSignal.timeout(15000),
        },
      );

      if (resp.ok) {
        const data = (await resp.json()) as {
          rows?: Array<
            Record<string, string | number | boolean | null>
          >;
        };

        if (Array.isArray(data.rows)) {
          return data.rows;
        }
      }
    } catch {
      // Fallback cleanly to local deterministic cleaning.
    }
  }

  return getCleanedRows(dataset);
}
