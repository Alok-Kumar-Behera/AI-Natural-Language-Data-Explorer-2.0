import React, { useEffect, useState } from 'react';
import { ArrowRight, Database, FileText, Loader2, Sparkles } from 'lucide-react';
import { AnalysisSession, AppRoute, DatasetRecord, ReportItem } from '../types/analytics';
import { formatBytes } from '../utils/previewAnalytics';

interface DashboardPageProps {
  datasets: DatasetRecord[];
  sessions: AnalysisSession[];
  reports: ReportItem[];
  onNavigate: (route: AppRoute) => void;
  onQuickAsk: (datasetId: string, question: string) => Promise<void>;
  onOpenSession: (session: AnalysisSession) => void;
  onInspectDataset: (datasetId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  datasets,
  sessions,
  reports,
  onNavigate,
  onQuickAsk,
  onOpenSession,
  onInspectDataset,
}) => {
  const [selectedDatasetId, setSelectedDatasetId] = useState(datasets[0]?.id ?? '');
  const [quickQuestion, setQuickQuestion] = useState('');
  const [runningQuickAsk, setRunningQuickAsk] = useState(false);

  useEffect(() => {
    if (!datasets.some((d) => d.id === selectedDatasetId)) {
      setSelectedDatasetId(datasets[0]?.id ?? '');
    }
  }, [datasets, selectedDatasetId]);

  const totalRows = datasets.reduce((sum, ds) => sum + ds.rowCount, 0);
  const totalMissing = datasets.reduce((sum, ds) => sum + ds.missingCells, 0);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuestion.trim() || !selectedDatasetId || runningQuickAsk) return;
    setRunningQuickAsk(true);
    try {
      const q = quickQuestion.trim();
      setQuickQuestion('');
      await onQuickAsk(selectedDatasetId, q);
    } finally {
      setRunningQuickAsk(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* KPI Metric Strip — derived directly from active workspace datasets */}
      <section aria-label="Workspace summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Uploaded Datasets</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {datasets.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">CSV & Excel workbooks</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Records Indexed</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {totalRows.toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalMissing === 0
              ? 'All cells populated'
              : `${totalMissing} missing ${totalMissing === 1 ? 'cell' : 'cells'} flagged`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Analyses Run</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {sessions.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved natural-language sessions</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Generated Reports</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {reports.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Ready for PDF & CSV export</p>
        </div>
      </section>

      {/* Quick Access to AI Data Analyst */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Quick Ask — AI Data Analyst</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Select a dataset and ask a question in plain English to compute verified statistics and charts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analyst')}
            className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            <span>Open full analyst workspace</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleQuickSubmit} className="mt-4 flex flex-col gap-3 md:flex-row">
          <label htmlFor="dashboard-dataset-select" className="sr-only">
            Select dataset
          </label>
          <select
            id="dashboard-dataset-select"
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            disabled={datasets.length === 0 || runningQuickAsk}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 md:w-72"
          >
            {datasets.length === 0 ? (
              <option value="">No datasets uploaded</option>
            ) : (
              datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name}
                </option>
              ))
            )}
          </select>

          <label htmlFor="dashboard-quick-question" className="sr-only">
            Ask a data question
          </label>
          <input
            id="dashboard-quick-question"
            type="text"
            value={quickQuestion}
            disabled={runningQuickAsk || datasets.length === 0}
            onChange={(e) => setQuickQuestion(e.target.value)}
            placeholder="e.g., What are the top five products by revenue?"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />

          <button
            type="submit"
            disabled={!quickQuestion.trim() || datasets.length === 0 || runningQuickAsk}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
          >
            {runningQuickAsk ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{runningQuickAsk ? 'Analyzing...' : 'Analyze'}</span>
          </button>
        </form>
      </section>

      {/* Two-Column Split: Recent Analysis Activity & Recent Reports */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Analysis Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              View all history
            </button>
          </div>

          {sessions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-600">No analyses have been run yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('analyst')}
                className="mt-3 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Ask your first question
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {sessions.slice(0, 4).map((session) => (
                <div key={session.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenSession(session)}
                      className="text-left text-sm font-semibold text-slate-900 hover:text-blue-700"
                    >
                      {session.question}
                    </button>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {session.datasetName} · {session.provider} · {new Date(session.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSession(session)}
                    className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:self-center whitespace-nowrap"
                  >
                    <span>Reopen</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Reports</h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Open export center
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-600">No saved reports yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {reports.slice(0, 4).map((rep) => (
                <div key={rep.id} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{rep.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {rep.datasetName} · {rep.format} · {new Date(rep.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('reports')}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      <span>Open</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Dataset Summaries Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Dataset Summaries</h2>
          <button
            type="button"
            onClick={() => onNavigate('datasets')}
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            Manage all datasets
          </button>
        </div>

        {datasets.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No datasets uploaded yet. Visit the Datasets library to upload a CSV or Excel file.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">Dataset</th>
                  <th className="px-4 py-3">Format</th>
                  <th className="px-4 py-3 text-right">Rows</th>
                  <th className="px-4 py-3 text-right">Columns</th>
                  <th className="px-4 py-3 text-right">Missing Cells</th>
                  <th className="px-4 py-3 text-right">Size</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {datasets.map((ds) => (
                  <tr key={ds.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Database className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        <div>
                          <p className="font-medium text-slate-900">{ds.name}</p>
                          <p className="font-mono text-xs text-slate-500">{ds.fileName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">{ds.format}</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {ds.rowCount.toLocaleString('en-US')}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {ds.columnCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {ds.missingCells}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-500">
                      {formatBytes(ds.sizeBytes)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectDataset(ds.id)}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
