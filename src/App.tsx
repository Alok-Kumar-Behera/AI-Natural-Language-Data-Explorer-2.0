
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
} from 'react';

import { AppShell } from './components/layout/AppShell';
import { AuthPage } from './pages/AuthPage';

const AnalystPage = lazy(() =>
  import('./pages/AnalystPage').then((m) => ({ default: m.AnalystPage })),
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const DatasetsPage = lazy(() =>
  import('./pages/DatasetsPage').then((m) => ({ default: m.DatasetsPage })),
);
const FarewellPage = lazy(() =>
  import('./pages/FarewellPage').then((m) => ({ default: m.FarewellPage })),
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);

import {
  analystApi,
  authApi,
  datasetsApi,
  historyApi,
  profileApi,
  reportsApi,
} from './services/api';

import {
  AnalysisSession,
  AppRoute,
  DatasetRecord,
  ReportItem,
  UserProfile,
} from './types/analytics';

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [bootstrapping, setBootstrapping] = useState<boolean>(autostart);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('');
  const [sessions, setSessions] = useState<AnalysisSession[]>([]);
  const [activeSession, setActiveSession] = useState<AnalysisSession | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [openUploadSignal, setOpenUploadSignal] = useState(0);

  const loadWorkspaceData = useCallback(async (token: string) => {
    const [dsRes, histRes, repRes] = await Promise.all([
      datasetsApi.list(token),
      historyApi.list(token),
      reportsApi.list(token),
    ]);

    setDatasets(dsRes.datasets);
    setSelectedDatasetId((prev) =>
      dsRes.datasets.some((d) => d.id === prev) ? prev : dsRes.datasets[0]?.id ?? '',
    );
    setSessions(histRes.sessions);
    setActiveSession((prev) =>
      prev && histRes.sessions.some((s) => s.id === prev.id)
        ? prev
        : histRes.sessions[0] ?? null,
    );
    setReports(repRes.reports);
  }, []);

  useEffect(() => {
    if (!autostart) return;

    let cancelled = false;

    authApi
      .demoLogin()
      .then(async (resp) => {
        if (cancelled) return;
        setAuthToken(resp.token);
        setUser(resp.user);
        await loadWorkspaceData(resp.token);
      })
      .finally(() => {
        if (!cancelled) setBootstrapping(false);
      });

    return () => {
      cancelled = true;
    };
  }, [autostart, loadWorkspaceData]);

  const handleAuthenticated = async (
    authenticatedUser: UserProfile,
    token: string,
  ) => {
    setAuthToken(token);
    setUser(authenticatedUser);
    setRoute('dashboard');
    await loadWorkspaceData(token);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setDatasets([]);
    setSessions([]);
    setReports([]);
    setActiveSession(null);
  };

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading workspace...
      </div>
    );
  }

  if (!user || !authToken) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  const handleRunQuestion = async (
    datasetId: string,
    questionText: string,
  ) => {
    const resp = await analystApi.ask(authToken, datasetId, questionText);
    setSelectedDatasetId(datasetId);
    setActiveSession(resp.session);
    setSessions((prev) => [resp.session, ...prev]);
    setRoute('analyst');
  };

  const handleSaveReport = async (session: AnalysisSession) => {
    const resp = await reportsApi.saveFromSession(authToken, session.id);
    setReports((prev) =>
      prev.some((r) => r.id === resp.report.id)
        ? prev
        : [resp.report, ...prev],
    );
  };

  const handleUploadDataset = async (
    file: File,
    customTitle?: string,
  ) => {
    const resp = await datasetsApi.upload(authToken, file, customTitle);
    setDatasets((prev) => [resp.dataset, ...prev]);
    setSelectedDatasetId(resp.dataset.id);
  };

  const handleLoadSamples = async () => {
    const resp = await datasetsApi.loadSamples(authToken);
    await loadWorkspaceData(authToken);

    if (resp.datasets[0]) {
      setSelectedDatasetId(resp.datasets[0].id);
    }
  };

  const handleRenameDataset = async (id: string, nextName: string) => {
    const resp = await datasetsApi.rename(authToken, id, nextName);
    setDatasets((prev) =>
      prev.map((ds) => (ds.id === id ? resp.dataset : ds)),
    );
  };

  const handleDeleteDataset = async (id: string) => {
    await datasetsApi.remove(authToken, id);
    setDatasets((prev) => {
      const remaining = prev.filter((d) => d.id !== id);

      if (selectedDatasetId === id) {
        setSelectedDatasetId(remaining[0]?.id ?? '');
      }

      return remaining;
    });
  };

  const handleDeleteSession = async (id: string) => {
    await historyApi.remove(authToken, id);
    setSessions((prev) => prev.filter((s) => s.id !== id));

    if (activeSession?.id === id) {
      setActiveSession(null);
    }
  };

  const handlePrimaryAction = () => {
    if (route === 'datasets') {
      setOpenUploadSignal((n) => n + 1);
    } else if (route === 'analyst') {
      setRoute('datasets');
      setOpenUploadSignal((n) => n + 1);
    } else {
      setRoute('analyst');
    }
  };

  const primaryActionLabel =
    route === 'datasets' || route === 'analyst'
      ? 'Upload Dataset'
      : 'New Analysis';

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      user={user}
      onLogout={handleLogout}
      onPrimaryAction={handlePrimaryAction}
      primaryActionLabel={primaryActionLabel}
    >
      <Suspense
        fallback={
          <div className="flex min-h-75 items-center justify-center text-sm text-slate-600">
            Loading page...
          </div>
        }
      >
        {route === 'dashboard' && (
          <DashboardPage
            datasets={datasets}
            sessions={sessions}
            reports={reports}
            onNavigate={setRoute}
            onQuickAsk={handleRunQuestion}
            onOpenSession={(session) => {
              setSelectedDatasetId(session.datasetId);
              setActiveSession(session);
              setRoute('analyst');
            }}
            onInspectDataset={(id) => {
              setSelectedDatasetId(id);
              setRoute('datasets');
            }}
          />
        )}

        {route === 'datasets' && (
          <DatasetsPage
            datasets={datasets}
            selectedDatasetId={selectedDatasetId}
            onSelectDataset={setSelectedDatasetId}
            onUploadDataset={handleUploadDataset}
            onLoadSamples={handleLoadSamples}
            onRenameDataset={handleRenameDataset}
            onDeleteDataset={handleDeleteDataset}
            onDownloadDataset={(id, cleaned, format) =>
              datasetsApi.download(authToken, id, cleaned, format)
            }
            onAnalyzeDataset={(id) => {
              setSelectedDatasetId(id);
              setRoute('analyst');
            }}
            openUploadSignal={openUploadSignal}
          />
        )}

        {route === 'analyst' && (
          <AnalystPage
            datasets={datasets}
            selectedDatasetId={selectedDatasetId}
            onSelectDataset={setSelectedDatasetId}
            activeSession={activeSession}
            onRunQuestion={handleRunQuestion}
            onSaveReport={handleSaveReport}
          />
        )}

        {route === 'history' && (
          <HistoryPage
            sessions={sessions}
            onReopenSession={(session) => {
              setSelectedDatasetId(session.datasetId);
              setActiveSession(session);
              setRoute('analyst');
            }}
            onDeleteSession={handleDeleteSession}
          />
        )}

        {route === 'reports' && (
          <ReportsPage
            reports={reports}
            sessions={sessions}
            datasets={datasets}
            onDownloadReportPdf={(reportId) =>
              reportsApi.downloadPdf(authToken, reportId)
            }
            onDownloadDataset={(id, cleaned, format) =>
              datasetsApi.download(authToken, id, cleaned, format)
            }
          />
        )}

        {route === 'profile' && (
          <ProfilePage
            user={user}
            onUpdateProfile={async (updates) => {
              const resp = await profileApi.updateProfile(authToken, updates);
              setUser(resp.user);
            }}
            onChangePassword={async (currentPassword, newPassword) => {
              await profileApi.changePassword(authToken, {
                currentPassword,
                newPassword,
              });
            }}
            onLogout={handleLogout}
          />
        )}

        {route === 'farewell' && (
          <FarewellPage
            user={user}
            datasetCount={datasets.length}
            sessionCount={sessions.length}
            reportCount={reports.length}
            onNavigate={setRoute}
            onLogout={handleLogout}
          />
        )}
      </Suspense>
    </AppShell>
  );
}
