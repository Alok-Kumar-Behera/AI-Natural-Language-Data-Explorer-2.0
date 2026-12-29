import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { InteractiveChart } from '../components/charts/InteractiveChart';
import { AnalysisSession, DatasetRecord, ReportItem } from '../types/analytics';

interface ReportsPageProps {
  reports: ReportItem[];
  sessions: AnalysisSession[];
  datasets: DatasetRecord[];
  onDownloadReportPdf: (reportId: string) => Promise<void>;
  onDownloadDataset: (datasetId: string, cleaned: boolean, format: 'csv' | 'xlsx') => Promise<void>;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  reports,
  sessions,
  datasets,
  onDownloadReportPdf,
  onDownloadDataset,
}) => {
  const [selectedReportId, setSelectedReportId] = useState<string>(reports[0]?.id ?? '');
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>(datasets[0]?.id ?? '');
  const [error, setError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const activeReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null,
    [reports, selectedReportId],
  );

  const linkedSession = useMemo(
    () => sessions.find((s) => s.id === activeReport?.sessionId) ?? sessions[0] ?? null,
    [activeReport, sessions],
  );

  const selectedDataset = useMemo(
    () => datasets.find((d) => d.id === selectedDatasetId) ?? datasets[0] ?? null,
    [datasets, selectedDatasetId],
  );

  const handleDownloadPdf = async () => {
    if (!activeReport) return;
    setError('');
    setDownloadingPdf(true);
    try {
      await onDownloadReportPdf(activeReport.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download PDF report.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadFullMarkdown = () => {
    if (!linkedSession) return;
    const content = [
      `# ${activeReport?.title ?? linkedSession.question}`,
      `Dataset: ${linkedSession.datasetName}`,
      `Generated: ${new Date(linkedSession.createdAt).toLocaleString()}`,
      `Provider: ${linkedSession.provider}`,
      '',
      '## Question',
      linkedSession.question,
      '',
      '## Direct Answer',
      linkedSession.answerSummary,
      '',
      '## Calculated Facts (Verified)',
      ...linkedSession.facts.map((f) => `- **${f.label}:** ${f.value}`),
      '',
      '## Analytical Notes',
      `**What it represents:** ${linkedSession.notes.whatItRepresents}`,
      '',
      '**Key Observations:**',
      ...linkedSession.notes.keyObservations.map((o) => `- ${o}`),
      '',
      `- **Highest:** ${linkedSession.notes.highestValue}`,
      `- **Lowest:** ${linkedSession.notes.lowestValue}`,
      `- **Trends:** ${linkedSession.notes.significantTrends}`,
      `- **Unusual Patterns:** ${linkedSession.notes.unusualPatterns}`,
      `- **Business Implications:** ${linkedSession.notes.businessImplications}`,
      '',
      '## Conclusion',
      linkedSession.notes.conclusion,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report_${linkedSession.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDataset = async (cleaned: boolean, format: 'csv' | 'xlsx') => {
    if (!selectedDataset) return;
    setError('');
    try {
      await onDownloadDataset(selectedDataset.id, cleaned, format);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export dataset.');
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Separate Export Options: Full Report vs Dataset Downloads */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 no-print">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <FileText className="mt-0.5 h-5 w-5 text-blue-700" aria-hidden="true" />
            <div className="flex-1">
              <h2 className="text-base font-semibold text-slate-900">Download Full Report</h2>
              <p className="mt-1 text-sm text-slate-500">
                Includes questions, calculated statistical facts, chart summary, observations, and conclusions.
              </p>

              <div className="mt-4">
                <label htmlFor="report-select" className="block text-xs font-medium text-slate-600">
                  Select saved report
                </label>
                <select
                  id="report-select"
                  value={activeReport?.id ?? ''}
                  onChange={(e) => setSelectedReportId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {reports.map((rep) => (
                    <option key={rep.id} value={rep.id}>
                      {rep.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={!activeReport || downloadingPdf}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:bg-slate-300 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{downloadingPdf ? 'Generating PDF...' : 'Download Full PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFullMarkdown}
                  disabled={!linkedSession}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export Markdown (.md)</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 text-teal-700" aria-hidden="true" />
            <div className="flex-1">
              <h2 className="text-base font-semibold text-slate-900">Download Dataset</h2>
              <p className="mt-1 text-sm text-slate-500">
                Export original uploaded rows or the cleaned dataset with duplicates removed and missing cells filled.
              </p>

              <div className="mt-4">
                <label htmlFor="export-dataset-select" className="block text-xs font-medium text-slate-600">
                  Select dataset
                </label>
                <select
                  id="export-dataset-select"
                  value={selectedDataset?.id ?? ''}
                  onChange={(e) => setSelectedDatasetId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {datasets.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.name} ({ds.rowCount} rows)
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadDataset(false, 'csv')}
                  disabled={!selectedDataset}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Original CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadDataset(true, 'csv')}
                  disabled={!selectedDataset}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cleaned CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadDataset(true, 'xlsx')}
                  disabled={!selectedDataset}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cleaned Excel (.xlsx)</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Report Document Preview */}
      {linkedSession ? (
        <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="border-b border-slate-200 pb-5">
            <p className="text-xs font-medium text-slate-500">
              AI Natural-Language Data Explorer 2.0 · Analytical Report
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {activeReport?.title ?? linkedSession.question}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Dataset: {linkedSession.datasetName} · Generated {new Date(linkedSession.createdAt).toLocaleString()} · Provider: {linkedSession.provider}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Analytical Question & Executive Answer</h3>
            <p className="mt-1.5 text-sm font-medium text-slate-800">{linkedSession.question}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{linkedSession.answerSummary}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-slate-200 py-5 sm:grid-cols-4">
            {linkedSession.facts.map((fact) => (
              <div key={fact.label}>
                <p className="text-xs text-slate-500">{fact.label}</p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {fact.value}
                </p>
              </div>
            ))}
          </div>

          <InteractiveChart chart={linkedSession.chart} allowTypeSwitch={false} height={300} />

          <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Key Observations</h3>
              <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                {linkedSession.notes.keyObservations.map((obs, idx) => (
                  <li key={idx}>{obs}</li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">
                Range: {linkedSession.notes.lowestValue} — {linkedSession.notes.highestValue}
              </p>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Implications & Conclusion</h3>
              <p className="text-sm leading-relaxed text-slate-700">
                {linkedSession.notes.businessImplications}
              </p>
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-900">
                {linkedSession.notes.conclusion}
              </p>
            </div>
          </div>
        </article>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm text-slate-600">Save an analysis from the AI Analyst workspace to preview and export a full report.</p>
        </div>
      )}
    </div>
  );
};
