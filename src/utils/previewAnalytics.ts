import {
  AnalysisSession,
  CalculatedFact,
  ChartPayload,
  ChartType,
  ColumnDataType,
  DatasetColumn,
  DatasetRecord,
} from '../types/analytics';

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function validatePasswordStrength(password: string): {
  valid: boolean;
  message: string;
} {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      message: 'Include at least one uppercase letter, one lowercase letter, and one number.',
    };
  }
  return { valid: true, message: '' };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatNumber(value: number, prefix = '', suffix = ''): string {
  const abs = Math.abs(value);
  const formatted = Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : abs >= 100
      ? value.toLocaleString('en-US', { maximumFractionDigits: 1 })
      : value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${prefix}${formatted}${suffix}`;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function inferValue(raw: string): string | number | boolean | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'na' || trimmed.toLowerCase() === 'n/a') {
    return null;
  }
  if (trimmed.toLowerCase() === 'true') return true;
  if (trimmed.toLowerCase() === 'false') return false;
  const cleanedNum = trimmed.replace(/[$,]/g, '');
  if (/^-?\d+(\.\d+)?$/.test(cleanedNum)) {
    return Number(cleanedNum);
  }
  return trimmed;
}

function inferColumnType(values: Array<string | number | boolean | null>): ColumnDataType {
  const nonNull = values.filter((v) => v !== null && v !== '');
  if (nonNull.length === 0) return 'string';
  if (nonNull.every((v) => typeof v === 'number')) return 'number';
  if (nonNull.every((v) => typeof v === 'boolean')) return 'boolean';
  const datePattern = /^(\d{4}[-/]\d{1,2}([-/]\d{1,2})?|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})$/i;
  if (nonNull.every((v) => typeof v === 'string' && (datePattern.test(v) || !Number.isNaN(Date.parse(v))))) {
    return 'date';
  }
  return 'string';
}

export function buildDatasetProfile(
  id: string,
  name: string,
  fileName: string,
  format: 'CSV' | 'XLSX' | 'XLS',
  sizeBytes: number,
  headers: string[],
  rows: Array<Record<string, string | number | boolean | null>>,
): DatasetRecord {
  let missingCells = 0;
  const seenRows = new Set<string>();
  let duplicateRows = 0;

  for (const row of rows) {
    const sig = JSON.stringify(headers.map((h) => row[h] ?? null));
    if (seenRows.has(sig)) {
      duplicateRows += 1;
    } else {
      seenRows.add(sig);
    }
  }

  const columns: DatasetColumn[] = headers.map((header) => {
    const values = rows.map((r) => (r[header] === undefined ? null : r[header]));
    const missingCount = values.filter((v) => v === null || v === '').length;
    missingCells += missingCount;
    const nonNull = values.filter((v): v is string | number | boolean => v !== null && v !== '');
    const uniqueCount = new Set(nonNull.map((v) => String(v))).size;
    const type = inferColumnType(values);
    const sampleValues = nonNull.slice(0, 3).map((v) => (typeof v === 'boolean' ? String(v) : v));
    return {
      name: header,
      type,
      missingCount,
      uniqueCount,
      sampleValues,
    };
  });

  const nowIso = new Date().toISOString();

  return {
    id,
    name,
    fileName,
    format,
    sizeBytes,
    uploadedAt: nowIso,
    updatedAt: nowIso,
    rowCount: rows.length,
    columnCount: headers.length,
    duplicateRows,
    missingCells,
    cleanedAvailable: missingCells > 0 || duplicateRows > 0,
    columns,
    rows,
  };
}

export function parseCsvText(csvText: string, fileName: string, customName?: string): DatasetRecord {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    throw new Error('Dataset must include a header row and at least one data row.');
  }

  const headers = splitCsvLine(lines[0]).map((h, idx) => h || `column_${idx + 1}`);
  const rows: Array<Record<string, string | number | boolean | null>> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const row: Record<string, string | number | boolean | null> = {};
    headers.forEach((header, idx) => {
      row[header] = inferValue(cells[idx] ?? '');
    });
    rows.push(row);
  }

  const displayName =
    customName?.trim() ||
    fileName.replace(/\.(csv|xlsx|xls)$/i, '').replace(/[_-]+/g, ' ');

  return buildDatasetProfile(
    `ds_${Date.now()}`,
    displayName,
    fileName,
    'CSV',
    new Blob([csvText]).size,
    headers,
    rows,
  );
}

export function datasetToCsv(dataset: DatasetRecord, cleaned = false): string {
  const headers = dataset.columns.map((c) => c.name);
  let targetRows = dataset.rows;

  if (cleaned) {
    const seen = new Set<string>();
    const numericDefaults: Record<string, number> = {};
    for (const col of dataset.columns) {
      if (col.type === 'number') {
        const nums = dataset.rows
          .map((r) => r[col.name])
          .filter((v): v is number => typeof v === 'number');
        const mean = nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        numericDefaults[col.name] = Number(mean.toFixed(2));
      }
    }

    targetRows = dataset.rows
      .filter((row) => {
        const sig = JSON.stringify(headers.map((h) => row[h] ?? null));
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      })
      .map((row) => {
        const next: Record<string, string | number | boolean | null> = { ...row };
        for (const col of dataset.columns) {
          if (next[col.name] === null || next[col.name] === '') {
            next[col.name] = col.type === 'number' ? numericDefaults[col.name] : 'Unknown';
          }
        }
        return next;
      });
  }

  const escapeCell = (val: string | number | boolean | null | undefined) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...targetRows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ];

  return lines.join('\n');
}

function columnMentionedInQuestion(columnName: string, questionLower: string): boolean {
  const base = columnName.toLowerCase();
  if (questionLower.includes(base)) return true;
  if (questionLower.includes(`${base}s`)) return true;
  if (base.endsWith('y') && questionLower.includes(`${base.slice(0, -1)}ies`)) return true;
  return false;
}

function findMatchingColumn(
  columns: DatasetColumn[],
  questionLower: string,
  preferredTypes: ColumnDataType[],
  fallbackKeywords: string[],
): DatasetColumn | undefined {
  const exact = columns.find((col) => columnMentionedInQuestion(col.name, questionLower));
  if (exact && preferredTypes.includes(exact.type)) return exact;

  const byKeyword = columns.find(
    (col) =>
      preferredTypes.includes(col.type) &&
      fallbackKeywords.some((kw) => col.name.toLowerCase().includes(kw)),
  );
  if (byKeyword) return byKeyword;

  return columns.find((col) => preferredTypes.includes(col.type));
}

function inferPrefix(columnName: string): string {
  const lower = columnName.toLowerCase();
  if (
    lower.includes('revenue') ||
    lower.includes('sales') ||
    lower.includes('profit') ||
    lower.includes('price') ||
    lower.includes('cost') ||
    lower.includes('mrr') ||
    lower.includes('arr') ||
    lower.includes('spend')
  ) {
    return '$';
  }
  return '';
}

function inferSuffix(columnName: string): string {
  const lower = columnName.toLowerCase();
  if (lower.includes('rate') || lower.includes('margin') || lower.includes('pct') || lower.includes('percent')) {
    return '%';
  }
  return '';
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  return denom === 0 ? 0 : num / denom;
}

export function runPreviewAnalysis(dataset: DatasetRecord, question: string): AnalysisSession {
  const q = question.trim();
  const qLower = q.toLowerCase();
  const numericCols = dataset.columns.filter((c) => c.type === 'number');
  const stringCols = dataset.columns.filter((c) => c.type === 'string');
  const dateCols = dataset.columns.filter((c) => c.type === 'date' || /month|date|quarter|week|year/i.test(c.name));

  // 1. Missing values / quality inspection
  if (qLower.includes('missing') || qLower.includes('null') || qLower.includes('duplicate') || qLower.includes('quality')) {
    const data = dataset.columns.map((col) => ({
      column: col.name,
      missing: col.missingCount,
      completeness: Number((((dataset.rowCount - col.missingCount) / Math.max(dataset.rowCount, 1)) * 100).toFixed(1)),
    }));
    const sorted = [...data].sort((a, b) => b.missing - a.missing);
    const worst = sorted[0];
    const totalCells = dataset.rowCount * dataset.columnCount;
    const completenessPct = totalCells > 0 ? (((totalCells - dataset.missingCells) / totalCells) * 100).toFixed(1) : '100.0';

    const facts: CalculatedFact[] = [
      { label: 'Total Missing Cells', value: formatNumber(dataset.missingCells) },
      { label: 'Duplicate Rows', value: formatNumber(dataset.duplicateRows) },
      { label: 'Dataset Completeness', value: `${completenessPct}%` },
      { label: 'Most Incomplete Column', value: worst ? `${worst.column} (${worst.missing})` : 'None' },
    ];

    const chart: ChartPayload = {
      type: 'horizontal_bar',
      title: `Missing Values by Column — ${dataset.name}`,
      subtitle: `${dataset.rowCount.toLocaleString()} rows audited across ${dataset.columnCount} columns`,
      xKey: 'column',
      yKey: 'missing',
      xLabel: 'Column',
      yLabel: 'Missing Cells',
      data,
    };

    return {
      id: `session_${Date.now()}`,
      datasetId: dataset.id,
      datasetName: dataset.name,
      question: q,
      createdAt: new Date().toISOString(),
      provider: 'Preview Engine',
      operationSummary: 'Column-level null & duplicate row audit',
      answerSummary:
        dataset.missingCells === 0 && dataset.duplicateRows === 0
          ? `${dataset.name} has zero missing cells and zero duplicate rows across ${dataset.rowCount} records.`
          : `Detected ${dataset.missingCells} missing cells and ${dataset.duplicateRows} duplicate rows. ${worst.column} accounts for ${worst.missing} missing entries.`,
      facts,
      chart,
      notes: {
        whatItRepresents: 'Horizontal bar comparison of missing cell counts for every column in the selected dataset.',
        keyObservations: [
          `Overall cell completeness stands at ${completenessPct}% across ${totalCells.toLocaleString()} evaluated cells.`,
          `${dataset.duplicateRows} exact duplicate row${dataset.duplicateRows === 1 ? '' : 's'} detected.`,
          worst && worst.missing > 0
            ? `Column "${worst.column}" has the highest gap (${worst.missing} missing values).`
            : 'Every column has complete non-null entries.',
        ],
        highestValue: worst ? `${worst.column}: ${worst.missing} missing` : '0 missing',
        lowestValue: `${sorted[sorted.length - 1]?.column ?? 'N/A'}: ${sorted[sorted.length - 1]?.missing ?? 0} missing`,
        significantTrends: 'Data quality audit across schema fields (non-temporal snapshot).',
        unusualPatterns:
          dataset.missingCells > 0
            ? 'Missing values should be imputed or excluded before computing averages or regression slopes.'
            : 'No structural completeness anomalies detected.',
        businessImplications:
          'Download the cleaned dataset version from the Datasets workspace to apply deduplication and mean/unknown imputation automatically.',
        conclusion:
          dataset.missingCells === 0
            ? 'Dataset is clean and ready for downstream aggregation and modeling.'
            : 'Targeted cleaning on incomplete columns will improve aggregation accuracy.',
      },
    };
  }

  // 2. Relationship / scatter correlation
  const matchedNumericCols = numericCols.filter((c) => columnMentionedInQuestion(c.name, qLower));
  const hasCategoricalMention = stringCols.some((c) => columnMentionedInQuestion(c.name, qLower));
  const isCorrelationQuery =
    qLower.includes('relationship') ||
    qLower.includes('correlation') ||
    qLower.includes('scatter') ||
    (qLower.includes('between') && (matchedNumericCols.length >= 2 || !hasCategoricalMention));

  if (isCorrelationQuery && numericCols.length >= 2) {
    const matchedNums = matchedNumericCols;
    const xCol = matchedNums[0] ?? findMatchingColumn(numericCols, qLower, ['number'], ['quantity', 'units', 'price', 'spend']) ?? numericCols[0];
    const yCol =
      matchedNums[1] ??
      numericCols.find((c) => c.name !== xCol.name && ['revenue', 'sales', 'profit', 'mrr', 'margin'].some((k) => c.name.toLowerCase().includes(k))) ??
      numericCols.find((c) => c.name !== xCol.name) ??
      numericCols[0];

    const pairs = dataset.rows
      .map((r) => ({
        x: r[xCol.name],
        y: r[yCol.name],
        label: String(r[stringCols[0]?.name ?? ''] ?? ''),
      }))
      .filter((p): p is { x: number; y: number; label: string } => typeof p.x === 'number' && typeof p.y === 'number');

    const rVal = pearsonCorrelation(
      pairs.map((p) => p.x),
      pairs.map((p) => p.y),
    );
    const strength = Math.abs(rVal) >= 0.7 ? 'Strong' : Math.abs(rVal) >= 0.4 ? 'Moderate' : 'Weak';
    const direction = rVal >= 0 ? 'positive' : 'negative';

    const prefixY = inferPrefix(yCol.name);
    const maxPoint = [...pairs].sort((a, b) => b.y - a.y)[0];
    const minPoint = [...pairs].sort((a, b) => a.y - b.y)[0];

    const chart: ChartPayload = {
      type: 'scatter',
      title: `${yCol.name} vs. ${xCol.name}`,
      subtitle: `Pearson correlation r = ${rVal.toFixed(3)} (${strength} ${direction})`,
      xKey: 'x',
      yKey: 'y',
      xLabel: xCol.name,
      yLabel: yCol.name,
      valuePrefix: prefixY,
      data: pairs.slice(0, 120).map((p, idx) => ({
        name: p.label || `Row ${idx + 1}`,
        x: p.x,
        y: p.y,
      })),
    };

    return {
      id: `session_${Date.now()}`,
      datasetId: dataset.id,
      datasetName: dataset.name,
      question: q,
      createdAt: new Date().toISOString(),
      provider: 'Preview Engine',
      operationSummary: `Bivariate Pearson correlation between ${xCol.name} and ${yCol.name}`,
      answerSummary: `${xCol.name} and ${yCol.name} show a ${strength.toLowerCase()} ${direction} linear relationship (r = ${rVal.toFixed(3)}) across ${pairs.length} paired records.`,
      facts: [
        { label: 'Pearson r', value: rVal.toFixed(3) },
        { label: 'Relationship Strength', value: `${strength} ${direction}` },
        { label: 'Paired Observations', value: formatNumber(pairs.length) },
        { label: `Peak ${yCol.name}`, value: maxPoint ? formatNumber(maxPoint.y, prefixY) : 'N/A' },
      ],
      chart,
      notes: {
        whatItRepresents: `Each plotted point represents an observation comparing ${xCol.name} (horizontal axis) against ${yCol.name} (vertical axis).`,
        keyObservations: [
          `Computed Pearson correlation coefficient is r = ${rVal.toFixed(3)}.`,
          maxPoint ? `Highest ${yCol.name} observed is ${formatNumber(maxPoint.y, prefixY)} at ${xCol.name} = ${formatNumber(maxPoint.x)}.` : 'No valid peaks found.',
          minPoint ? `Lowest ${yCol.name} observed is ${formatNumber(minPoint.y, prefixY)} at ${xCol.name} = ${formatNumber(minPoint.x)}.` : 'No valid lows found.',
        ],
        highestValue: maxPoint ? `${formatNumber(maxPoint.y, prefixY)} (${xCol.name}: ${maxPoint.x})` : 'N/A',
        lowestValue: minPoint ? `${formatNumber(minPoint.y, prefixY)} (${xCol.name}: ${minPoint.x})` : 'N/A',
        significantTrends: `${strength} ${direction} co-movement between ${xCol.name} and ${yCol.name}.`,
        unusualPatterns: 'Points far from the central diagonal cluster represent high-leverage or atypical transactions.',
        businessImplications:
          rVal > 0.5
            ? `Increasing ${xCol.name} reliably aligns with higher ${yCol.name}; verify unit economics to confirm margin scales proportionally.`
            : `Low linear coupling suggests ${yCol.name} is driven by factors beyond ${xCol.name} alone.`,
        conclusion: `Statistical pairing confirms a ${strength.toLowerCase()} ${direction} correlation (r = ${rVal.toFixed(3)}).`,
      },
    };
  }

  // 3. Outliers / anomalies
  if (qLower.includes('outlier') || qLower.includes('anomal') || qLower.includes('unusual')) {
    const metricCol =
      findMatchingColumn(numericCols, qLower, ['number'], ['revenue', 'sales', 'profit', 'amount', 'delay', 'churn']) ??
      numericCols[0];

    const values = dataset.rows
      .map((r, idx) => ({
        val: r[metricCol.name],
        label: String(r[stringCols[0]?.name ?? ''] ?? `Row ${idx + 1}`),
      }))
      .filter((item): item is { val: number; label: string } => typeof item.val === 'number')
      .sort((a, b) => a.val - b.val);

    const q1 = values[Math.floor(values.length * 0.25)]?.val ?? 0;
    const q3 = values[Math.floor(values.length * 0.75)]?.val ?? 0;
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    const outliers = values.filter((v) => v.val < lowerFence || v.val > upperFence);
    const prefix = inferPrefix(metricCol.name);

    // Build histogram buckets
    const minV = values[0]?.val ?? 0;
    const maxV = values[values.length - 1]?.val ?? 0;
    const binCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(values.length))));
    const step = maxV > minV ? (maxV - minV) / binCount : 1;
    const bins = Array.from({ length: binCount }, (_, i) => {
      const start = minV + i * step;
      const end = start + step;
      const count = values.filter((v) => (i === binCount - 1 ? v.val >= start && v.val <= end : v.val >= start && v.val < end)).length;
      return {
        range: `${formatNumber(Math.round(start), prefix)}–${formatNumber(Math.round(end), prefix)}`,
        count,
      };
    });

    const chart: ChartPayload = {
      type: 'histogram',
      title: `Distribution & Outlier Range — ${metricCol.name}`,
      subtitle: `IQR fence: ${formatNumber(lowerFence, prefix)} to ${formatNumber(upperFence, prefix)}`,
      xKey: 'range',
      yKey: 'count',
      xLabel: `${metricCol.name} Bucket`,
      yLabel: 'Record Count',
      data: bins,
    };

    return {
      id: `session_${Date.now()}`,
      datasetId: dataset.id,
      datasetName: dataset.name,
      question: q,
      createdAt: new Date().toISOString(),
      provider: 'Preview Engine',
      operationSummary: `Interquartile range (1.5×IQR) outlier scan on ${metricCol.name}`,
      answerSummary:
        outliers.length > 0
          ? `Found ${outliers.length} statistical outlier${outliers.length === 1 ? '' : 's'} in ${metricCol.name} outside [${formatNumber(lowerFence, prefix)}, ${formatNumber(upperFence, prefix)}].`
          : `No extreme outliers detected in ${metricCol.name}; all ${values.length} observations fall inside standard 1.5×IQR bounds.`,
      facts: [
        { label: 'Outliers Detected', value: formatNumber(outliers.length) },
        { label: 'Q1 / Q3 Bounds', value: `${formatNumber(q1, prefix)} – ${formatNumber(q3, prefix)}` },
        { label: 'Upper Fence (1.5×IQR)', value: formatNumber(upperFence, prefix) },
        { label: 'Observed Maximum', value: formatNumber(maxV, prefix) },
      ],
      chart,
      notes: {
        whatItRepresents: `Frequency distribution of ${metricCol.name} across ${binCount} equal-width intervals to highlight tail anomalies.`,
        keyObservations: [
          `Middle 50% of records fall between ${formatNumber(q1, prefix)} and ${formatNumber(q3, prefix)}.`,
          outliers.length > 0
            ? `Top outlier record: ${outliers[outliers.length - 1].label} at ${formatNumber(outliers[outliers.length - 1].val, prefix)}.`
            : 'No records exceed the upper or lower IQR fences.',
        ],
        highestValue: `${values[values.length - 1]?.label ?? 'Max'}: ${formatNumber(maxV, prefix)}`,
        lowestValue: `${values[0]?.label ?? 'Min'}: ${formatNumber(minV, prefix)}`,
        significantTrends: 'Distribution spread around the interquartile core.',
        unusualPatterns:
          outliers.length > 0
            ? `${outliers.length} record${outliers.length === 1 ? '' : 's'} sit well above normal operating ranges and merit manual review.`
            : 'Tail behavior remains compact without extreme spikes.',
        businessImplications:
          'Verify whether flagged outliers represent high-value enterprise deals, seasonal surges, or data entry errors before forecasting.',
        conclusion: `IQR audit identified ${outliers.length} anomalous record${outliers.length === 1 ? '' : 's'} in ${metricCol.name}.`,
      },
    };
  }

  // 4. Time trend analysis
  const isTimeQuery =
    qLower.includes('month') ||
    qLower.includes('trend') ||
    qLower.includes('over time') ||
    qLower.includes('quarter') ||
    qLower.includes('growth');

  if (isTimeQuery && dateCols.length > 0 && numericCols.length > 0) {
    const timeCol = dateCols[0];
    const metricCol =
      findMatchingColumn(numericCols, qLower, ['number'], ['revenue', 'sales', 'profit', 'mrr', 'cost', 'units']) ??
      numericCols[0];
    const prefix = inferPrefix(metricCol.name);
    const suffix = inferSuffix(metricCol.name);

    const grouped = new Map<string, number>();
    for (const row of dataset.rows) {
      const key = String(row[timeCol.name] ?? 'Unknown');
      const val = row[metricCol.name];
      if (typeof val === 'number') {
        grouped.set(key, (grouped.get(key) ?? 0) + val);
      }
    }

    const data = Array.from(grouped.entries()).map(([period, value]) => ({
      period,
      value: Number(value.toFixed(2)),
    }));

    const sorted = [...data].sort((a, b) => b.value - a.value);
    const total = data.reduce((acc, d) => acc + d.value, 0);
    const avg = data.length > 0 ? total / data.length : 0;
    const firstVal = data[0]?.value ?? 0;
    const lastVal = data[data.length - 1]?.value ?? 0;
    const pctChange = firstVal !== 0 ? ((lastVal - firstVal) / Math.abs(firstVal)) * 100 : 0;

    const chart: ChartPayload = {
      type: 'area',
      title: `${metricCol.name} Over ${timeCol.name}`,
      subtitle: `Aggregated total across ${data.length} periods`,
      xKey: 'period',
      yKey: 'value',
      xLabel: timeCol.name,
      yLabel: metricCol.name,
      valuePrefix: prefix,
      valueSuffix: suffix,
      data,
    };

    return {
      id: `session_${Date.now()}`,
      datasetId: dataset.id,
      datasetName: dataset.name,
      question: q,
      createdAt: new Date().toISOString(),
      provider: 'Preview Engine',
      operationSummary: `Chronological sum aggregation of ${metricCol.name} grouped by ${timeCol.name}`,
      answerSummary: `${sorted[0]?.period ?? 'N/A'} generated the highest ${metricCol.name} at ${formatNumber(sorted[0]?.value ?? 0, prefix, suffix)}, while overall movement from start to end was ${pctChange >= 0 ? '+' : ''}${pctChange.toFixed(1)}%.`,
      facts: [
        { label: `Peak ${timeCol.name}`, value: `${sorted[0]?.period} (${formatNumber(sorted[0]?.value ?? 0, prefix, suffix)})` },
        { label: `Lowest ${timeCol.name}`, value: `${sorted[sorted.length - 1]?.period} (${formatNumber(sorted[sorted.length - 1]?.value ?? 0, prefix, suffix)})` },
        { label: `Total ${metricCol.name}`, value: formatNumber(total, prefix, suffix) },
        { label: 'Period Average', value: formatNumber(avg, prefix, suffix) },
      ],
      chart,
      notes: {
        whatItRepresents: `Time-series area chart tracking total ${metricCol.name} across each ${timeCol.name} interval.`,
        keyObservations: [
          `Peak period occurred in ${sorted[0]?.period} with ${formatNumber(sorted[0]?.value ?? 0, prefix, suffix)}.`,
          `Average ${metricCol.name} per period is ${formatNumber(avg, prefix, suffix)}.`,
          `Net change from ${data[0]?.period} to ${data[data.length - 1]?.period} is ${pctChange >= 0 ? '+' : ''}${pctChange.toFixed(1)}%.`,
        ],
        highestValue: `${sorted[0]?.period}: ${formatNumber(sorted[0]?.value ?? 0, prefix, suffix)}`,
        lowestValue: `${sorted[sorted.length - 1]?.period}: ${formatNumber(sorted[sorted.length - 1]?.value ?? 0, prefix, suffix)}`,
        significantTrends:
          pctChange >= 5
            ? `Upward expansion (+${pctChange.toFixed(1)}% over the observed span).`
            : pctChange <= -5
              ? `Downward contraction (${pctChange.toFixed(1)}% over the observed span).`
              : 'Relatively stable trajectory across periods.',
        unusualPatterns: 'Check sharp period-to-period inflection points for seasonal campaigns or inventory constraints.',
        businessImplications:
          `Allocating resources ahead of peak periods like ${sorted[0]?.period} can protect fulfillment capacity and capture demand.`,
        conclusion: `${sorted[0]?.period} led performance at ${formatNumber(sorted[0]?.value ?? 0, prefix, suffix)}.`,
      },
    };
  }

  // 5. Default / Group-By Categorical Aggregation
  const groupCol =
    findMatchingColumn(
      stringCols,
      qLower,
      ['string'],
      ['product', 'category', 'city', 'region', 'segment', 'supplier', 'channel'],
    ) ??
    stringCols[0] ??
    dataset.columns[0];

  const metricCol =
    findMatchingColumn(numericCols, qLower, ['number'], ['revenue', 'sales', 'profit', 'mrr', 'cost', 'quantity', 'units']) ??
    numericCols[0];

  const prefix = metricCol ? inferPrefix(metricCol.name) : '';
  const suffix = metricCol ? inferSuffix(metricCol.name) : '';

  const useAvg = qLower.includes('average') || qLower.includes('avg') || qLower.includes('mean');
  const grouped = new Map<string, { sum: number; count: number }>();

  for (const row of dataset.rows) {
    const key = String(row[groupCol.name] ?? 'Unknown');
    const val = metricCol ? row[metricCol.name] : 1;
    if (typeof val === 'number') {
      const prev = grouped.get(key) ?? { sum: 0, count: 0 };
      grouped.set(key, { sum: prev.sum + val, count: prev.count + 1 });
    }
  }

  let rowsAgg = Array.from(grouped.entries()).map(([label, stats]) => ({
    label,
    value: Number((useAvg ? stats.sum / Math.max(stats.count, 1) : stats.sum).toFixed(2)),
    records: stats.count,
  }));

  rowsAgg.sort((a, b) => b.value - a.value);
  const topMatch = qLower.match(/top\s+(\d+|five|three|ten)/);
  const topWordMap: Record<string, number> = { three: 3, five: 5, ten: 10 };
  const topN = topMatch ? topWordMap[topMatch[1]] ?? Number(topMatch[1]) : 10;
  const sliced = rowsAgg.slice(0, Math.max(3, Math.min(topN, 12)));

  const totalSum = rowsAgg.reduce((acc, r) => acc + r.value, 0);
  const leader = sliced[0];
  const trailer = rowsAgg[rowsAgg.length - 1];
  const leaderShare = totalSum > 0 && leader ? ((leader.value / totalSum) * 100).toFixed(1) : '0.0';

  let recommendedChart: ChartType = 'bar';
  if (qLower.includes('share') || qLower.includes('mix') || qLower.includes('breakdown')) {
    recommendedChart = 'donut';
  } else if (sliced.length >= 5 && sliced.some((d) => d.label.length > 10)) {
    recommendedChart = 'horizontal_bar';
  }

  const metricLabel = metricCol ? metricCol.name : 'Record Count';

  const chart: ChartPayload = {
    type: recommendedChart,
    title: `${useAvg ? 'Average' : 'Total'} ${metricLabel} by ${groupCol.name}`,
    subtitle: `Showing top ${sliced.length} of ${rowsAgg.length} distinct ${groupCol.name} groups`,
    xKey: 'label',
    yKey: 'value',
    xLabel: groupCol.name,
    yLabel: `${useAvg ? 'Avg ' : ''}${metricLabel}`,
    valuePrefix: prefix,
    valueSuffix: suffix,
    data: sliced,
  };

  return {
    id: `session_${Date.now()}`,
    datasetId: dataset.id,
    datasetName: dataset.name,
    question: q,
    createdAt: new Date().toISOString(),
    provider: 'Preview Engine',
    operationSummary: `Group by ${groupCol.name} computing ${useAvg ? 'mean' : 'sum'} of ${metricLabel}`,
    answerSummary: leader
      ? `${leader.label} leads ${groupCol.name} in ${metricLabel} at ${formatNumber(leader.value, prefix, suffix)} (${leaderShare}% of total across ${rowsAgg.length} groups).`
      : 'No numeric records matched the requested grouping.',
    facts: [
      { label: `Top ${groupCol.name}`, value: leader ? `${leader.label} (${formatNumber(leader.value, prefix, suffix)})` : 'N/A' },
      { label: `Lowest ${groupCol.name}`, value: trailer ? `${trailer.label} (${formatNumber(trailer.value, prefix, suffix)})` : 'N/A' },
      { label: `Combined ${metricLabel}`, value: formatNumber(totalSum, prefix, suffix) },
      { label: 'Groups Evaluated', value: formatNumber(rowsAgg.length) },
    ],
    chart,
    notes: {
      whatItRepresents: `Comparison of ${useAvg ? 'average' : 'total'} ${metricLabel} segmented by ${groupCol.name}, ranked highest to lowest.`,
      keyObservations: [
        leader ? `${leader.label} accounts for ${leaderShare}% of total ${metricLabel}.` : 'No leader available.',
        trailer && leader ? `The gap between highest (${leader.label}) and lowest (${trailer.label}) is ${formatNumber(leader.value - trailer.value, prefix, suffix)}.` : 'Single group evaluated.',
        `${dataset.rowCount} dataset rows were aggregated across ${rowsAgg.length} unique ${groupCol.name} values.`,
      ],
      highestValue: leader ? `${leader.label}: ${formatNumber(leader.value, prefix, suffix)}` : 'N/A',
      lowestValue: trailer ? `${trailer.label}: ${formatNumber(trailer.value, prefix, suffix)}` : 'N/A',
      significantTrends: `Concentration skews toward top-performing ${groupCol.name} segments.`,
      unusualPatterns:
        Number(leaderShare) > 40
          ? `High concentration risk: ${leader?.label} alone represents ${leaderShare}% of total ${metricLabel}.`
          : 'Contribution across leading segments is relatively balanced.',
      businessImplications: `Prioritizing retention and inventory in ${leader?.label ?? 'leading segments'} protects core ${metricLabel}, while targeted experiments can lift underperforming segments.`,
      conclusion: `${leader?.label ?? 'Top segment'} is the primary driver of ${metricLabel} at ${formatNumber(leader?.value ?? 0, prefix, suffix)}.`,
    },
  };
}
