import type {
  AnalysisSession,
  DatasetRecord,
  ReportItem,
  SystemHealthStatus,
  UserProfile,
} from '../types/analytics';

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(url, {
    ...options,
    headers,
  });

  const data = (await resp.json().catch(() => ({}))) as T & {
    success?: boolean;
    error?: string;
  };

  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }

  return data;
}

async function downloadFileBlob(url: string, token: string, fallbackName: string): Promise<void> {
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || `Download failed (${resp.status})`);
  }

  const blob = await resp.blob();
  const disposition = resp.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || fallbackName;

  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objUrl);
}

export const authApi = {
  register(payload: { name: string; email: string; password: string }) {
    return requestJson<{ success: boolean; message: string; previewOtp?: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  verifyOtp(payload: { email: string; otp: string }) {
    return requestJson<{ success: boolean; token: string; user: UserProfile }>(
      '/api/auth/verify-otp',
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  resendOtp(payload: { email: string; purpose: 'signup' | 'reset' }) {
    return requestJson<{ success: boolean; message: string; previewOtp?: string }>(
      '/api/auth/resend-otp',
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  login(payload: { email: string; password: string }) {
    return requestJson<{ success: boolean; token: string; user: UserProfile }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  forgotPassword(payload: { email: string }) {
    return requestJson<{ success: boolean; message: string; previewOtp?: string }>(
      '/api/auth/forgot-password',
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  resetPassword(payload: { email: string; otp: string; newPassword: string }) {
    return requestJson<{ success: boolean; message: string }>(
      '/api/auth/reset-password',
      { method: 'POST', body: JSON.stringify(payload) },
    );
  },

  demoLogin() {
    return requestJson<{ success: boolean; token: string; user: UserProfile }>(
      '/api/auth/demo',
      { method: 'POST' },
    );
  },
};

export const datasetsApi = {
  list(token: string) {
    return requestJson<{ success: boolean; datasets: DatasetRecord[] }>(
      '/api/datasets',
      { method: 'GET' },
      token,
    );
  },

  loadSamples(token: string) {
    return requestJson<{ success: boolean; datasets: DatasetRecord[] }>(
      '/api/datasets/load-samples',
      { method: 'POST' },
      token,
    );
  },

  upload(token: string, file: File, customName?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (customName?.trim()) {
      formData.append('name', customName.trim());
    }
    return requestJson<{ success: boolean; dataset: DatasetRecord }>(
      '/api/datasets/upload',
      { method: 'POST', body: formData },
      token,
    );
  },

  rename(token: string, id: string, name: string) {
    return requestJson<{ success: boolean; dataset: DatasetRecord }>(
      `/api/datasets/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ name }) },
      token,
    );
  },

  remove(token: string, id: string) {
    return requestJson<{ success: boolean }>(
      `/api/datasets/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },

  download(token: string, id: string, cleaned: boolean, format: 'csv' | 'xlsx') {
    return downloadFileBlob(
      `/api/datasets/${encodeURIComponent(id)}/download?cleaned=${cleaned}&format=${format}`,
      token,
      `dataset.${format}`,
    );
  },
};

export const analystApi = {
  ask(token: string, datasetId: string, question: string) {
    return requestJson<{ success: boolean; session: AnalysisSession }>(
      '/api/analyst/ask',
      { method: 'POST', body: JSON.stringify({ datasetId, question }) },
      token,
    );
  },
};

export const historyApi = {
  list(token: string) {
    return requestJson<{ success: boolean; sessions: AnalysisSession[] }>(
      '/api/history',
      { method: 'GET' },
      token,
    );
  },

  remove(token: string, id: string) {
    return requestJson<{ success: boolean }>(
      `/api/history/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },
};

export const reportsApi = {
  list(token: string) {
    return requestJson<{ success: boolean; reports: ReportItem[] }>(
      '/api/reports',
      { method: 'GET' },
      token,
    );
  },

  saveFromSession(token: string, sessionId: string) {
    return requestJson<{ success: boolean; report: ReportItem }>(
      '/api/reports',
      { method: 'POST', body: JSON.stringify({ sessionId }) },
      token,
    );
  },

  downloadPdf(token: string, reportId: string) {
    return downloadFileBlob(
      `/api/reports/${encodeURIComponent(reportId)}/pdf`,
      token,
      `report_${reportId}.pdf`,
    );
  },
};

export const profileApi = {
  updateProfile(token: string, updates: { name: string; role: string; organization: string }) {
    return requestJson<{ success: boolean; user: UserProfile }>(
      '/api/profile/me',
      { method: 'PATCH', body: JSON.stringify(updates) },
      token,
    );
  },

  changePassword(token: string, payload: { currentPassword: string; newPassword: string }) {
    return requestJson<{ success: boolean; message: string }>(
      '/api/profile/change-password',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
};

export const healthApi = {
  getHealth() {
    return requestJson<SystemHealthStatus>('/api/health', { method: 'GET' });
  },
};
