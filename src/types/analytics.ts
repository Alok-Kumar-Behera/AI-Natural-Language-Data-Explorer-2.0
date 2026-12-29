
export type AppRoute =
  | 'dashboard'
  | 'datasets'
  | 'analyst'
  | 'history'
  | 'reports'
  | 'profile'
  | 'farewell';

export type AuthMode =
  | 'login'
  | 'register'
  | 'verify-otp'
  | 'forgot-password'
  | 'reset-otp';

export type ChartType =
  | 'bar'
  | 'horizontal_bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'donut'
  | 'scatter'
  | 'histogram'
  | 'heatmap';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  verified: boolean;
  joinedAt: string;
  organization: string;
}

export type ColumnDataType =
  | 'number'
  | 'string'
  | 'date'
  | 'boolean';

export interface DatasetColumn {
  name: string;
  type: ColumnDataType;
  missingCount: number;
  uniqueCount: number;
  sampleValues: Array<string | number>;
}

export interface DatasetRecord {
  id: string;
  name: string;
  fileName: string;
  format: 'CSV' | 'XLSX' | 'XLS';
  sizeBytes: number;
  uploadedAt: string;
  updatedAt: string;
  rowCount: number;
  columnCount: number;
  duplicateRows: number;
  missingCells: number;
  cleanedAvailable: boolean;
  columns: DatasetColumn[];
  rows: Array<Record<string, string | number | boolean | null>>;
}

export interface ChartSeriesSpec {
  key: string;
  label: string;
  color: string;
}

export interface ChartPayload {
  type: ChartType;
  title: string;
  subtitle: string;
  xKey: string;
  yKey: string;
  xLabel: string;
  yLabel: string;
  valuePrefix?: string;
  valueSuffix?: string;
  data: Array<Record<string, string | number>>;
  series?: ChartSeriesSpec[];
  heatmapRows?: string[];
  heatmapCols?: string[];
  heatmapMatrix?: Array<{
    row: string;
    col: string;
    value: number;
  }>;
}

export interface CalculatedFact {
  label: string;
  value: string;
  detail?: string;
}

export interface AnalyticalNotes {
  whatItRepresents: string;
  keyObservations: string[];
  highestValue: string;
  lowestValue: string;
  significantTrends: string;
  unusualPatterns: string;
  businessImplications: string;
  conclusion: string;
}

export interface AnalysisTable {
  columns: string[];
  rows: Array<
    Record<string, string | number | boolean | null>
  >;
}

export interface AnalysisSession {
  id: string;
  datasetId: string;
  datasetName: string;
  question: string;
  createdAt: string;
  provider:
    | 'Preview Engine'
    | 'Gemini'
    | 'Groq'
    | 'Deterministic Fallback';

  analyticsEngine?:
    | 'python-pandas'
    | 'node-deterministic';

  operationSummary: string;
  answerSummary: string;
  facts: CalculatedFact[];
  chart: ChartPayload;

  // Optional tabular output from Python Pandas.
  table?: AnalysisTable;

  notes: AnalyticalNotes;
}

export interface SystemHealthStatus {
  storageMode: 'mongodb' | 'memory-preview';
  analyticsEngine: 'python-pandas' | 'node-deterministic';
  aiProviders: {
    geminiConfigured: boolean;
    groqConfigured: boolean;
  };
  emailConfigured: boolean;
}

export interface ReportItem {
  id: string;
  title: string;
  sessionId: string;
  datasetId: string;
  datasetName: string;
  createdAt: string;
  format: 'PDF' | 'CSV' | 'XLSX';
  summary: string;
}
