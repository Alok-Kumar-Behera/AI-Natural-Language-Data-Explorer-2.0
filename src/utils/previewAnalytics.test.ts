import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmail,
  validatePasswordStrength,
  parseCsvText,
  datasetToCsv,
  runPreviewAnalysis,
} from './previewAnalytics';

test('email and password validation enforce security constraints', () => {
  assert.equal(isValidEmail('analyst@company.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('missing@tld'), false);

  assert.equal(validatePasswordStrength('short').valid, false);
  assert.equal(validatePasswordStrength('alllowercase1').valid, false);
  assert.equal(validatePasswordStrength('StrongPass1').valid, true);
});

test('CSV parser detects types, missing values, duplicates, and cleans CSV', () => {
  const rawCsv = [
    'Product,Region,Month,Revenue,Quantity',
    'Atlas Pro,North America,2026-01,12000,40',
    'Atlas Pro,North America,2026-01,12000,40',
    'Beacon Lite,Europe,2026-02,,25',
    'Core Desk,Asia Pacific,2026-03,8500,30',
  ].join('\n');

  const ds = parseCsvText(rawCsv, 'sales_test.csv');
  assert.equal(ds.rowCount, 4);
  assert.equal(ds.columnCount, 5);
  assert.equal(ds.duplicateRows, 1);
  assert.equal(ds.missingCells, 1);
  assert.equal(ds.columns.find((c) => c.name === 'Revenue')?.type, 'number');

  const cleanedCsv = datasetToCsv(ds, true);
  const cleanedLines = cleanedCsv.split('\n');
  assert.equal(cleanedLines.length, 4); // header + 3 deduplicated rows
});

test('runPreviewAnalysis computes deterministic aggregations and correlations', () => {
  const rawCsv = [
    'Product,City,Month,Revenue,Profit,Quantity',
    'Atlas Pro,New York,2026-01,10000,3200,20',
    'Beacon Lite,Chicago,2026-02,4000,1100,10',
    'Core Desk,Austin,2026-03,16000,5400,35',
  ].join('\n');
  const ds = parseCsvText(rawCsv, 'q1.csv');

  const topRes = runPreviewAnalysis(ds, 'What are the top products by revenue?');
  assert.equal(topRes.chart.data[0].label, 'Core Desk');
  assert.equal(topRes.chart.data[0].value, 16000);

  const corrRes = runPreviewAnalysis(ds, 'Show the relationship between Quantity and Revenue');
  assert.equal(corrRes.chart.type, 'scatter');
  const rFact = corrRes.facts.find((f) => f.label === 'Pearson r');
  assert.ok(rFact && Number(rFact.value) > 0.99);

  const segRes = runPreviewAnalysis(ds, 'Compare Revenue between different cities');
  assert.equal(segRes.chart.type, 'bar');
  assert.equal(segRes.chart.xLabel, 'City');
  assert.equal(segRes.chart.data[0].label, 'Austin');
});
