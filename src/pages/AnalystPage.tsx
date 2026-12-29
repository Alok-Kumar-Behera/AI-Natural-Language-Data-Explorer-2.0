import React, { useState } from 'react';
import { BookmarkPlus, CheckCircle2, Loader2, Send, Sparkles } from 'lucide-react';
import { InteractiveChart } from '../components/charts/InteractiveChart';
import { AnalysisSession, DatasetRecord } from '../types/analytics';
import { EXAMPLE_QUESTIONS } from '../utils/sampleData';

interface AnalystPageProps {
  datasets: DatasetRecord[];
  selectedDatasetId: string;
  onSelectDataset: (id: string) => void;
  activeSession: AnalysisSession | null;
  onRunQuestion: (datasetId: string, question: string) => Promise<void>;
  onSaveReport: (session: AnalysisSession) => Promise<void>;
}

export const AnalystPage: React.FC<AnalystPageProps> = ({
  datasets,
  selectedDatasetId,
  onSelectDataset,
  activeSession,
  onRunQuestion,
  onSaveReport,
}) => {
  const [question, setQuestion] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [savedReportNotice, setSavedReportNotice] = useState('');

  const currentDataset =
    datasets.find((d) => d.id === selectedDatasetId) ?? datasets[0] ?? null;

  const executeQuestion = async (promptText: string) => {
    if (!currentDataset || !promptText.trim() || analyzing) return;

    setError('');
    setSavedReportNotice('');
    setAnalyzing(true);

    try {
      await onRunQuestion(currentDataset.id, promptText.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete analysis.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const text = question.trim();
    if (!text) return;

    setQuestion('');
    await executeQuestion(text);
  };

  const handleSave = async () => {
    if (!activeSession) return;

    setError('');

    try {
      await onSaveReport(activeSession);
      setSavedReportNotice('Analysis saved to Reports & Exports.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save report.'
      );
    }
  };

  if (!currentDataset) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
        <p className="text-base font-semibold text-slate-900">
          No datasets available
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Upload a CSV or Excel dataset first to run natural-language queries.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Query Builder */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ask a Question About Your Data
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Calculations execute deterministically on dataset rows before AI
                interpretation begins.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="analyst-dataset"
                className="text-xs font-medium text-slate-600"
              >
                Dataset:
              </label>

              <select
                id="analyst-dataset"
                value={currentDataset.id}
                onChange={(e) => onSelectDataset(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name} ({ds.rowCount} rows)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="analyst-question-input" className="sr-only">
              Natural-language question
            </label>

            <input
              id="analyst-question-input"
              type="text"
              value={question}
              disabled={analyzing}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about top products, monthly trends, missing values, outliers, or correlations..."
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />

            <button
              type="submit"
              disabled={!question.trim() || analyzing}
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {analyzing ? (
                <Loader2
                  className="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}

              <span>{analyzing ? 'Analyzing...' : 'Run Analysis'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {/* Example Prompts */}
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="mb-2 text-xs font-medium text-slate-500">
            Suggested analytical questions
          </p>

          <div className="flex flex-wrap gap-2">
            {EXAMPLE_QUESTIONS.map((example) => (
              <button
                key={example}
                type="button"
                disabled={analyzing}
                onClick={() => executeQuestion(example)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-60"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </section>

      {analyzing && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-white px-6 py-5 text-sm text-slate-700">
          <Loader2
            className="h-4 w-4 animate-spin text-blue-700"
            aria-hidden="true"
          />
          <span>
            Running dataset calculations and generating structured analytical
            insights...
          </span>
        </div>
      )}

      {/* Active Result Workspace */}
      {activeSession ? (
        <div className="space-y-6">
          {/* Answer Summary + Save Action */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500">
                  {activeSession.datasetName} ·{' '}
                  {activeSession.operationSummary} · Provider:{' '}
                  {activeSession.provider}
                </p>

                <h2 className="text-lg font-semibold text-slate-900">
                  {activeSession.question}
                </h2>

                <p className="text-sm leading-relaxed text-slate-700">
                  {activeSession.answerSummary}
                </p>
              </div>

              <button
                type="button"
                onClick={handleSave}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                <span>Save to Reports</span>
              </button>
            </div>

            {savedReportNotice && (
              <div
                role="status"
                className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{savedReportNotice}</span>
              </div>
            )}

            {/* Calculated Facts Strip */}
            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="mb-3 text-xs font-semibold text-slate-600">
                Calculated Facts (Verified From Dataset Rows)
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {activeSession.facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3"
                  >
                    <p className="text-xs text-slate-500">{fact.label}</p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {fact.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Ranked Records Table */}
          {activeSession.table && activeSession.table.columns.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-6 py-4">
                <h3 className="text-base font-semibold text-slate-900">
                  Dataset Records
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {activeSession.table.rows.length} records returned from the
                  dataset calculation.
                </p>
              </div>

              {activeSession.table.rows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        {activeSession.table.columns.map((column) => (
                          <th
                            key={column}
                            scope="col"
                            className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600"
                          >
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 bg-white">
                      {activeSession.table.rows.map((row, rowIndex) => (
                        <tr
                          key={rowIndex}
                          className="transition-colors hover:bg-slate-50"
                        >
                          {activeSession.table!.columns.map((column) => {
                            const value = row[column];

                            return (
                              <td
                                key={column}
                                className="whitespace-nowrap px-4 py-3 text-slate-700"
                              >
                                {value === null || value === undefined
                                  ? '—'
                                  : String(value)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-6 py-8 text-center text-sm text-slate-500">
                  No records were returned for this query.
                </p>
              )}
            </section>
          )}

         {/* Interactive Visualization */}
{!activeSession.table &&
  activeSession.chart.data.length > 0 && (
    <InteractiveChart chart={activeSession.chart} />
  )}

          {/* AI-Generated Insights & Analytical Notes */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
              <Sparkles
                className="h-4 w-4 text-blue-700"
                aria-hidden="true"
              />

              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Analytical Notes & Interpretation
                </h3>
                <p className="text-xs text-slate-500">
                  Plain-language interpretation generated from the verified
                  calculations above
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-slate-600">
                    {activeSession.table
  ? 'What These Records Represent'
  : activeSession.chart.data.length > 0
    ? 'What This Chart Represents'
    : 'What This Result Means'}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {activeSession.notes.whatItRepresents}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-600">
                    Important Observations
                  </h4>

                  <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                    {activeSession.notes.keyObservations.map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-600">
                      Highest Value
                    </h4>
                    <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-900">
                      {activeSession.notes.highestValue}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-600">
                      Lowest Value
                    </h4>
                    <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-900">
                      {activeSession.notes.lowestValue}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-slate-600">
                    Significant Trends
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {activeSession.notes.significantTrends}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-600">
                    Unusual Patterns
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {activeSession.notes.unusualPatterns}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-600">
                    Business Implications
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {activeSession.notes.businessImplications}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h4 className="text-xs font-semibold text-slate-600">
                    Conclusion
                  </h4>
                  <p className="mt-1 text-sm font-medium text-slate-900">
                    {activeSession.notes.conclusion}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Ready to analyze {currentDataset.name}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Type a question above or select one of the suggested prompts to
            generate analytical results and notes.
          </p>
        </div>
      )}
    </div>
  );
};