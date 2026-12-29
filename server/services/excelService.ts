import ExcelJS from 'exceljs';
import type { DatasetRecord } from '../../src/types/analytics';
import { buildDatasetProfile } from '../../src/utils/previewAnalytics';

function normalizeCellValue(val: ExcelJS.CellValue): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'string') {
    return val === '' ? null : val;
  }
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined) {
      return normalizeCellValue(val.result as ExcelJS.CellValue);
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim() || null;
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      const joined = val.richText.map((part) => part.text).join('').trim();
      return joined || null;
    }
  }
  return String(val);
}

export async function parseXlsxBuffer(
  buffer: Buffer,
  fileName: string,
  customName?: string,
): Promise<DatasetRecord> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw new Error('Excel workbook must include a header row and at least one data row.');
  }

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    const label = normalizeCellValue(cell.value);
    headers[colNumber - 1] = label !== null ? String(label).trim() : `column_${colNumber}`;
  });

  if (headers.length === 0) {
    throw new Error('Excel sheet header row is empty.');
  }

  const rows: Array<Record<string, string | number | boolean | null>> = [];
  for (let rowIdx = 2; rowIdx <= sheet.rowCount; rowIdx += 1) {
    const row = sheet.getRow(rowIdx);
    const record: Record<string, string | number | boolean | null> = {};
    let hasValue = false;
    headers.forEach((header, idx) => {
      const val = normalizeCellValue(row.getCell(idx + 1).value);
      if (val !== null) hasValue = true;
      record[header] = val;
    });
    if (hasValue) rows.push(record);
  }

  if (rows.length === 0) {
    throw new Error('Excel sheet contains no non-empty data rows.');
  }

  const displayName =
    customName?.trim() ||
    fileName.replace(/\.(xlsx|xls)$/i, '').replace(/[_-]+/g, ' ');

  return buildDatasetProfile(
    `ds_${Date.now()}`,
    displayName,
    fileName,
    fileName.toLowerCase().endsWith('.xls') ? 'XLS' : 'XLSX',
    buffer.byteLength,
    headers,
    rows,
  );
}

export function getCleanedRows(dataset: DatasetRecord): Array<Record<string, string | number | boolean | null>> {
  const headers = dataset.columns.map((c) => c.name);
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

  return dataset.rows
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

export async function exportDatasetToXlsx(dataset: DatasetRecord, cleaned = false): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(cleaned ? 'Cleaned Data' : 'Original Data');
  const headers = dataset.columns.map((c) => c.name);

  sheet.addRow(headers);
  sheet.getRow(1).font = { bold: true };

  const targetRows = cleaned ? getCleanedRows(dataset) : dataset.rows;
  for (const row of targetRows) {
    sheet.addRow(headers.map((h) => row[h] ?? null));
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}
