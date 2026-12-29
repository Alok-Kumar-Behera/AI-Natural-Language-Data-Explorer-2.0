import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DatasetRecord } from '../types/analytics';
import { formatBytes } from '../utils/previewAnalytics';

interface DatasetsPageProps {
  datasets: DatasetRecord[];
  selectedDatasetId: string | null;
  onSelectDataset: (id: string) => void;
  onUploadDataset: (file: File, customTitle?: string) => Promise<void>;
  onLoadSamples: () => Promise<void>;
  onRenameDataset: (id: string, nextName: string) => Promise<void>;
  onDeleteDataset: (id: string) => Promise<void>;
  onDownloadDataset: (id: string, cleaned: boolean, format: 'csv' | 'xlsx') => Promise<void>;
  onAnalyzeDataset: (id: string) => void;
  openUploadSignal: number;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const DatasetsPage: React.FC<DatasetsPageProps> = ({
  datasets,
  selectedDatasetId,
  onSelectDataset,
  onUploadDataset,
  onLoadSamples,
  onRenameDataset,
  onDeleteDataset,
  onDownloadDataset,
  onAnalyzeDataset,
  openUploadSignal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'CSV' | 'XLSX'>('ALL');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'preview' | 'schema'>('preview');
  const [actionError, setActionError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (openUploadSignal > 0) {
      setUploadError('');
      setUploadOpen(true);
    }
  }, [openUploadSignal]);

  const filteredDatasets = useMemo(() => {
    return datasets.filter((ds) => {
      const matchesFormat =
        formatFilter === 'ALL' ||
        (formatFilter === 'XLSX' ? ds.format === 'XLSX' || ds.format === 'XLS' : ds.format === formatFilter);
      const q = searchQuery.trim().toLowerCase();
      const matchesText =
        !q || ds.name.toLowerCase().includes(q) || ds.fileName.toLowerCase().includes(q);
      return matchesFormat && matchesText;
    });
  }, [datasets, formatFilter, searchQuery]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === selectedDatasetId) ?? filteredDatasets[0] ?? null,
    [datasets, filteredDatasets, selectedDatasetId],
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setUploadError('File exceeds the 10 MB upload limit.');
      return;
    }

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      setUploadError('Unsupported format. Please select a .csv, .xls, or .xlsx file.');
      return;
    }

    setUploading(true);
    try {
      await onUploadDataset(file, customTitle);
      setCustomTitle('');
      setUploadOpen(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload dataset.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownload = async (id: string, cleaned: boolean, format: 'csv' | 'xlsx') => {
    setActionError('');
    try {
      await onDownloadDataset(id, cleaned, format);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const commitRename = async (id: string) => {
    if (editingName.trim().length >= 2) {
      try {
        await onRenameDataset(id, editingName.trim());
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Rename failed.');
      }
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <label htmlFor="dataset-search" className="sr-only">
              Search datasets
            </label>
            <input
              id="dataset-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search datasets..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Filter by format">
            {(['ALL', 'CSV', 'XLSX'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  formatFilter === fmt ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fmt === 'ALL' ? 'All Formats' : fmt}
              </button>
            ))}
          </div>
        </div>

        <p className="font-mono text-xs tabular-nums text-slate-500">
          {filteredDatasets.length} dataset{filteredDatasets.length === 1 ? '' : 's'}
        </p>
      </div>

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {actionError}
        </div>
      )}

      {/* Upload Panel */}
      {uploadOpen && (
        <section aria-label="Upload dataset" className="rounded-xl border border-blue-200 bg-white p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Upload New Dataset</h2>
              <p className="mt-1 text-sm text-slate-500">
                Supports CSV, XLS, and XLSX workbooks up to 10 MB. Uploaded files are profiled server-side and scoped to your account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              aria-label="Close upload panel"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {uploadError && (
            <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {uploadError}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="dataset-custom-title" className="block text-sm font-medium text-slate-700">
                Dataset title (optional)
              </label>
              <input
                id="dataset-custom-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., Q4 Regional Revenue"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label htmlFor="dataset-file-input" className="block text-sm font-medium text-slate-700">
                Select file (.csv, .xls, .xlsx)
              </label>
              <div className="mt-1.5 flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  id="dataset-file-input"
                  type="file"
                  accept=".csv,.xls,.xlsx"
                  disabled={uploading}
                  onChange={handleFileChange}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
                />
              </div>
              {uploading && <p className="mt-1.5 text-xs text-blue-700">Uploading and inspecting dataset...</p>}
            </div>
          </div>
        </section>
      )}

      {/* Dataset List + Inspector Split */}
      {filteredDatasets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            {datasets.length === 0 ? 'No datasets uploaded yet' : 'No matching datasets'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {datasets.length === 0
              ? 'Upload your own CSV or Excel workbook, or load our sample datasets to try the AI Data Analyst.'
              : 'Clear your search filter or upload a new file.'}
          </p>
          {datasets.length === 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                Upload Dataset
              </button>
              <button
                type="button"
                onClick={() => onLoadSamples()}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Load Sample Datasets
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left Dataset List */}
          <div className="space-y-3 xl:col-span-4">
            {filteredDatasets.map((ds) => {
              const isSelected = activeDataset?.id === ds.id;
              return (
                <div
                  key={ds.id}
                  className={`rounded-xl border bg-white p-4 transition-colors ${
                    isSelected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    {editingId === ds.id ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          aria-label="Dataset name"
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(ds.id)}
                          aria-label={`Save name for ${ds.name}`}
                          className="rounded-md bg-blue-700 p-1.5 text-white hover:bg-blue-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectDataset(ds.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-semibold text-slate-900">{ds.name}</p>
                        <p className="mt-0.5 truncate font-mono text-xs text-slate-500">{ds.fileName}</p>
                      </button>
                    )}

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ds.id);
                          setEditingName(ds.name);
                        }}
                        aria-label={`Rename ${ds.name}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDataset(ds.id)}
                        aria-label={`Delete ${ds.name}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 font-mono text-xs tabular-nums text-slate-500">
                    {ds.rowCount.toLocaleString()} rows · {ds.columnCount} cols · {ds.format} · {formatBytes(ds.sizeBytes)}
                  </p>

                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onAnalyzeDataset(ds.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ask AI Analyst</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(ds.id, false, 'csv')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Dataset Inspector */}
          {activeDataset && (
            <section className="rounded-xl border border-slate-200 bg-white xl:col-span-8">
              <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-slate-900">{activeDataset.name}</h2>
                  </div>
                  <p className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                    {activeDataset.rowCount.toLocaleString()} rows · {activeDataset.columnCount} columns ·{' '}
                    {activeDataset.missingCells} missing {activeDataset.missingCells === 1 ? 'cell' : 'cells'} · {activeDataset.duplicateRows} duplicate {activeDataset.duplicateRows === 1 ? 'row' : 'rows'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(activeDataset.id, false, 'csv')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Original CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(activeDataset.id, true, 'csv')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cleaned CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(activeDataset.id, true, 'xlsx')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cleaned Excel</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3">
                <div className="inline-flex rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setInspectorTab('preview')}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      inspectorTab === 'preview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Row Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('schema')}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      inspectorTab === 'schema' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Column Schema & Health
                  </button>
                </div>
                <span className="text-xs text-slate-500">
                  Showing up to 15 rows
                </span>
              </div>

              {inspectorTab === 'preview' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        {activeDataset.columns.map((col) => (
                          <th key={col.name} className="whitespace-nowrap px-4 py-3 font-semibold">
                            {col.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeDataset.rows.slice(0, 15).map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          {activeDataset.columns.map((col) => {
                            const val = row[col.name];
                            const isMissing = val === null || val === undefined || val === '';
                            return (
                              <td
                                key={col.name}
                                className={`whitespace-nowrap px-4 py-2.5 ${
                                  col.type === 'number' ? 'font-mono tabular-nums text-slate-800' : 'text-slate-700'
                                }`}
                              >
                                {isMissing ? (
                                  <span className="font-mono text-amber-700">null</span>
                                ) : (
                                  String(val)
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-4 py-3 font-semibold">Column Name</th>
                        <th className="px-4 py-3 font-semibold">Inferred Type</th>
                        <th className="px-4 py-3 text-right font-semibold">Unique Values</th>
                        <th className="px-4 py-3 text-right font-semibold">Missing</th>
                        <th className="px-4 py-3 font-semibold">Sample Values</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeDataset.columns.map((col) => (
                        <tr key={col.name} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-medium text-slate-900">{col.name}</td>
                          <td className="px-4 py-3 font-mono text-slate-600">{col.type}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {col.uniqueCount}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            <span className={col.missingCount > 0 ? 'font-semibold text-amber-700' : 'text-slate-600'}>
                              {col.missingCount}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-500">
                            {col.sampleValues.join(', ') || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
