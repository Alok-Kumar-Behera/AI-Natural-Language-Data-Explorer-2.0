import React, { useMemo, useState } from 'react';
import { ArrowRight, Clock, Search, Trash2 } from 'lucide-react';
import { InteractiveChart } from '../components/charts/InteractiveChart';
import { AnalysisSession } from '../types/analytics';

interface HistoryPageProps {
  sessions: AnalysisSession[];
  onReopenSession: (session: AnalysisSession) => void;
  onDeleteSession: (id: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  sessions,
  onReopenSession,
  onDeleteSession,
}) => {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(sessions[0]?.id ?? '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter(
      (s) =>
        !q ||
        s.question.toLowerCase().includes(q) ||
        s.datasetName.toLowerCase().includes(q) ||
        s.answerSummary.toLowerCase().includes(q),
    );
  }, [query, sessions]);

  const activeSession = useMemo(
    () => filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <label htmlFor="history-search" className="sr-only">
            Search analysis history
          </label>
          <input
            id="history-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions or datasets..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <p className="font-mono text-xs tabular-nums text-slate-500">
          {filtered.length} saved session{filtered.length === 1 ? '' : 's'}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <Clock className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No analysis history found</h2>
          <p className="mt-1 text-sm text-slate-500">
            Questions you run in the AI Data Analyst workspace are archived here for quick review.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-3 xl:col-span-5">
            {filtered.map((session) => {
              const isSelected = activeSession?.id === session.id;
              return (
                <div
                  key={session.id}
                  className={`rounded-xl border bg-white p-4 transition-colors ${
                    isSelected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(session.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-sm font-semibold text-slate-900">{session.question}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {session.datasetName} · {session.provider} · {new Date(session.createdAt).toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete analysis "${session.question}"`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-slate-600">{session.answerSummary}</p>
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onReopenSession(session)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
                    >
                      <span>Continue in AI Analyst</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {activeSession && (
            <div className="space-y-6 xl:col-span-7">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500">
                      {activeSession.datasetName} · {activeSession.operationSummary}
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-slate-900">{activeSession.question}</h2>
                    <p className="mt-2 text-sm text-slate-700">{activeSession.answerSummary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReopenSession(activeSession)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                  >
                    <span>Open Session</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                  {activeSession.facts.map((fact) => (
                    <div key={fact.label}>
                      <p className="text-xs text-slate-500">{fact.label}</p>
                      <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {fact.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <InteractiveChart chart={activeSession.chart} height={290} />

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-semibold text-slate-900">Analytical Conclusion</h3>
                <p className="mt-1.5 text-sm text-slate-700">{activeSession.notes.conclusion}</p>
                <p className="mt-3 text-xs font-medium text-slate-500">Business Implications</p>
                <p className="mt-1 text-sm text-slate-700">{activeSession.notes.businessImplications}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
