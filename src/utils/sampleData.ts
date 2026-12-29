import { AnalysisSession, DatasetRecord, ReportItem, UserProfile } from '../types/analytics';
import { buildDatasetProfile, runPreviewAnalysis } from './previewAnalytics';

export const DEMO_USER: UserProfile = {
  id: 'usr_demo_01',
  name: 'Elena Lin',
  email: 'elena.lin@northstar-analytics.io',
  role: 'Lead Data Analyst',
  verified: true,
  joinedAt: '2026-03-14',
  organization: 'Northstar Retail Intelligence',
};

const retailRows = [
  { Order_Date: '2026-01', Product: 'Horizon Standing Desk', Category: 'Workstation', Region: 'North America', City: 'New York', Quantity: 42, Revenue: 37800, Profit: 12852 },
  { Order_Date: '2026-01', Product: 'ErgoFlow Mesh Chair', Category: 'Seating', Region: 'Europe', City: 'London', Quantity: 64, Revenue: 28800, Profit: 9216 },
  { Order_Date: '2026-02', Product: 'Studio 4K Display Arm', Category: 'Accessories', Region: 'North America', City: 'Chicago', Quantity: 85, Revenue: 15300, Profit: 6120 },
  { Order_Date: '2026-02', Product: 'Horizon Standing Desk', Category: 'Workstation', Region: 'Asia Pacific', City: 'Singapore', Quantity: 31, Revenue: 27900, Profit: 9486 },
  { Order_Date: '2026-03', Product: 'Acoustic Pod Mini', Category: 'Workspace Pods', Region: 'North America', City: 'San Francisco', Quantity: 14, Revenue: 58800, Profit: 21168 },
  { Order_Date: '2026-03', Product: 'ErgoFlow Mesh Chair', Category: 'Seating', Region: 'North America', City: 'Austin', Quantity: 53, Revenue: 23850, Profit: 7632 },
  { Order_Date: '2026-04', Product: 'Modular Cable Tray', Category: 'Accessories', Region: 'Europe', City: 'Berlin', Quantity: 118, Revenue: 8260, Profit: 3469 },
  { Order_Date: '2026-04', Product: 'Acoustic Pod Mini', Category: 'Workspace Pods', Region: 'Europe', City: 'Amsterdam', Quantity: 11, Revenue: 46200, Profit: 16632 },
  { Order_Date: '2026-05', Product: 'Horizon Standing Desk', Category: 'Workstation', Region: 'North America', City: 'Seattle', Quantity: 49, Revenue: 44100, Profit: 14994 },
  { Order_Date: '2026-05', Product: 'Lumen Task Lamp', Category: 'Lighting', Region: 'Asia Pacific', City: 'Tokyo', Quantity: 92, Revenue: 12880, Profit: 4894 },
  { Order_Date: '2026-06', Product: 'Acoustic Pod Mini', Category: 'Workspace Pods', Region: 'North America', City: 'New York', Quantity: 18, Revenue: 75600, Profit: 27216 },
  { Order_Date: '2026-06', Product: 'ErgoFlow Mesh Chair', Category: 'Seating', Region: 'Asia Pacific', City: 'Sydney', Quantity: 47, Revenue: 21150, Profit: 6768 },
  { Order_Date: '2026-07', Product: 'Horizon Standing Desk', Category: 'Workstation', Region: 'Europe', City: 'Paris', Quantity: 38, Revenue: 34200, Profit: 11628 },
  { Order_Date: '2026-07', Product: 'Studio 4K Display Arm', Category: 'Accessories', Region: 'North America', City: 'Boston', Quantity: 76, Revenue: 13680, Profit: 5472 },
  { Order_Date: '2026-08', Product: 'Lumen Task Lamp', Category: 'Lighting', Region: 'Europe', City: 'London', Quantity: null, Revenue: 11200, Profit: 4256 },
  { Order_Date: '2026-09', Product: 'Acoustic Pod Mini', Category: 'Workspace Pods', Region: 'North America', City: 'Chicago', Quantity: 21, Revenue: 88200, Profit: 31752 },
  { Order_Date: '2026-10', Product: 'Horizon Standing Desk', Category: 'Workstation', Region: 'North America', City: 'New York', Quantity: 60, Revenue: 54000, Profit: 18360 },
  { Order_Date: '2026-11', Product: 'Acoustic Pod Mini', Category: 'Workspace Pods', Region: 'Asia Pacific', City: 'Singapore', Quantity: 24, Revenue: 100800, Profit: 36288 },
  { Order_Date: '2026-11', Product: 'ErgoFlow Mesh Chair', Category: 'Seating', Region: 'North America', City: 'Seattle', Quantity: 71, Revenue: 31950, Profit: 10224 },
  { Order_Date: '2026-12', Product: 'Horizon Standing Desk', Category: 'Workstation', Region: 'Europe', City: 'Berlin', Quantity: 55, Revenue: 49500, Profit: 16830 },
];

const saasRows = [
  { Month: '2026-01', Segment: 'Enterprise', Region: 'North America', Active_Accounts: 148, MRR: 184200, Churn_Rate: 1.4, Support_Tickets: 62 },
  { Month: '2026-02', Segment: 'Mid-Market', Region: 'Europe', Active_Accounts: 312, MRR: 124800, Churn_Rate: 2.3, Support_Tickets: 115 },
  { Month: '2026-03', Segment: 'SMB', Region: 'North America', Active_Accounts: 640, MRR: 76800, Churn_Rate: 4.1, Support_Tickets: 218 },
  { Month: '2026-04', Segment: 'Enterprise', Region: 'Europe', Active_Accounts: 156, MRR: 196500, Churn_Rate: 1.2, Support_Tickets: 58 },
  { Month: '2026-05', Segment: 'Mid-Market', Region: 'Asia Pacific', Active_Accounts: 290, MRR: 116000, Churn_Rate: 2.6, Support_Tickets: 104 },
  { Month: '2026-06', Segment: 'Enterprise', Region: 'North America', Active_Accounts: 169, MRR: 214600, Churn_Rate: 1.1, Support_Tickets: 54 },
  { Month: '2026-07', Segment: 'SMB', Region: 'Europe', Active_Accounts: 598, MRR: 71760, Churn_Rate: 4.4, Support_Tickets: 229 },
  { Month: '2026-08', Segment: 'Mid-Market', Region: 'North America', Active_Accounts: 334, MRR: 136900, Churn_Rate: 2.1, Support_Tickets: 98 },
  { Month: '2026-09', Segment: 'Enterprise', Region: 'Asia Pacific', Active_Accounts: 124, MRR: 155000, Churn_Rate: 1.5, Support_Tickets: 49 },
  { Month: '2026-10', Segment: 'Mid-Market', Region: 'North America', Active_Accounts: 348, MRR: 142680, Churn_Rate: 1.9, Support_Tickets: 91 },
  { Month: '2026-11', Segment: 'Enterprise', Region: 'North America', Active_Accounts: 181, MRR: 235300, Churn_Rate: 1.0, Support_Tickets: 51 },
  { Month: '2026-12', Segment: 'SMB', Region: 'Asia Pacific', Active_Accounts: 520, MRR: 62400, Churn_Rate: 3.9, Support_Tickets: 186 },
];

const logisticsRows = [
  { Ship_Month: '2026-07', Carrier: 'Pacific Freight', Hub: 'Los Angeles', Shipment_Count: 410, Freight_Cost: 69700, Avg_Delay_Hours: 3.2 },
  { Ship_Month: '2026-07', Carrier: 'Nordic Air Cargo', Hub: 'Rotterdam', Shipment_Count: 280, Freight_Cost: 92400, Avg_Delay_Hours: 1.4 },
  { Ship_Month: '2026-08', Carrier: 'Continental Rail', Hub: 'Chicago', Shipment_Count: 530, Freight_Cost: 47700, Avg_Delay_Hours: 5.8 },
  { Ship_Month: '2026-09', Carrier: 'Pacific Freight', Hub: 'Singapore', Shipment_Count: 390, Freight_Cost: 66300, Avg_Delay_Hours: 2.9 },
  { Ship_Month: '2026-10', Carrier: 'Nordic Air Cargo', Hub: 'Frankfurt', Shipment_Count: 315, Freight_Cost: 103950, Avg_Delay_Hours: 1.1 },
  { Ship_Month: '2026-11', Carrier: 'Continental Rail', Hub: 'Dallas', Shipment_Count: 610, Freight_Cost: 54900, Avg_Delay_Hours: 6.4 },
  { Ship_Month: '2026-12', Carrier: 'Pacific Freight', Hub: 'Seattle', Shipment_Count: 445, Freight_Cost: 75650, Avg_Delay_Hours: 3.5 },
  { Ship_Month: '2026-12', Carrier: 'Continental Rail', Hub: 'Chicago', Shipment_Count: 530, Freight_Cost: 47700, Avg_Delay_Hours: 5.8 },
];

export const INITIAL_DATASETS: DatasetRecord[] = [
  buildDatasetProfile(
    'ds_retail_2026',
    'Global Office Furniture Sales 2026',
    'global_retail_sales_2026.csv',
    'CSV',
    184320,
    ['Order_Date', 'Product', 'Category', 'Region', 'City', 'Quantity', 'Revenue', 'Profit'],
    retailRows,
  ),
  buildDatasetProfile(
    'ds_saas_mrr_2026',
    'SaaS Subscription & Churn Metrics',
    'saas_mrr_cohort_2026.xlsx',
    'XLSX',
    248600,
    ['Month', 'Segment', 'Region', 'Active_Accounts', 'MRR', 'Churn_Rate', 'Support_Tickets'],
    saasRows,
  ),
  buildDatasetProfile(
    'ds_logistics_2026',
    'Supply Chain Freight & Delay Audit',
    'freight_carrier_audit.csv',
    'CSV',
    92160,
    ['Ship_Month', 'Carrier', 'Hub', 'Shipment_Count', 'Freight_Cost', 'Avg_Delay_Hours'],
    logisticsRows,
  ),
];

const s1 = runPreviewAnalysis(INITIAL_DATASETS[0], 'What are the top five products by revenue?');
s1.id = 'session_sample_1';
s1.createdAt = '2026-12-24T16:40:00.000Z';

const s2 = runPreviewAnalysis(INITIAL_DATASETS[0], 'Which month generated the highest sales?');
s2.id = 'session_sample_2';
s2.createdAt = '2026-12-24T14:15:00.000Z';

const s3 = runPreviewAnalysis(INITIAL_DATASETS[1], 'Compare MRR between different segments');
s3.id = 'session_sample_3';
s3.createdAt = '2026-12-23T19:05:00.000Z';

export const INITIAL_SESSIONS: AnalysisSession[] = [s1, s2, s3];

export const INITIAL_REPORTS: ReportItem[] = [
  {
    id: 'rep_1',
    title: 'Top Revenue Products — Executive Summary',
    sessionId: s1.id,
    datasetId: INITIAL_DATASETS[0].id,
    datasetName: INITIAL_DATASETS[0].name,
    createdAt: '2026-12-24T16:45:00.000Z',
    format: 'PDF',
    summary: s1.answerSummary,
  },
  {
    id: 'rep_2',
    title: 'Monthly Revenue Trajectory & Peak Seasonality',
    sessionId: s2.id,
    datasetId: INITIAL_DATASETS[0].id,
    datasetName: INITIAL_DATASETS[0].name,
    createdAt: '2026-12-24T14:20:00.000Z',
    format: 'PDF',
    summary: s2.answerSummary,
  },
];

export const EXAMPLE_QUESTIONS: string[] = [
  'What are the top five products by revenue?',
  'Which month generated the highest sales?',
  'Show total sales by city',
  'Which category has the highest profit?',
  'Identify unusual patterns in the dataset',
  'Compare revenue between different regions',
  'Find missing values in my dataset',
  'Show the relationship between Quantity and Revenue',
];
