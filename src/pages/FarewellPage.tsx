
import React from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { AppRoute, UserProfile } from '../types/analytics';

interface FarewellPageProps {
  user: UserProfile;
  datasetCount: number;
  sessionCount: number;
  reportCount: number;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
}

export const FarewellPage: React.FC<FarewellPageProps> = ({
  user,
  datasetCount,
  sessionCount,
  reportCount,
  onNavigate,
  onLogout,
}) => {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between p-8 sm:p-10">
          <div>
            <p className="text-xs font-medium text-slate-500">
              AI Natural-Language Data Explorer · Version 1.0 Heritage
            </p>

            <h2
              className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              Thank you for exploring your data with clarity, {user.name.split(' ')[0]}.
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              This dedicated Farewell space carries forward the quiet closing
              ritual from Data Explorer 1.0—a pause to review what you uncovered
              before stepping away or closing your session.
            </p>
          </div>

          <div className="mt-8 border-t border-slate-200 pt-6">
            <p className="text-xs font-semibold text-slate-600">
              Session Wrap-Up
            </p>

            <dl className="mt-3 grid grid-cols-3 gap-4">
              <div>
                <dt className="text-xs text-slate-500">Datasets</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {datasetCount}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Analyses</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {sessionCount}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Reports</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {reportCount}
                </dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Return to Dashboard</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Complete Session & Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
