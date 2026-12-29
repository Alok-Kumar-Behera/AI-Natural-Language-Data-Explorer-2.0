import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, default: 'Data Analyst' },
    organization: { type: String, default: 'Personal Workspace' },
    avatarUrl: { type: String, default: '/src/assets/images/avatar_analyst_user_1798197653835.jpg' },
    verified: { type: Boolean, default: false },
    joinedAt: { type: String, required: true },
  },
  { timestamps: true, _id: false },
);

const OtpTokenSchema = new Schema(
  {
    _id: { type: String, required: true },
    email: { type: String, required: true, index: true },
    purpose: { type: String, enum: ['signup', 'reset'], required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    attempts: { type: Number, default: 0 },
    resendCount: { type: Number, default: 0 },
    lastSentAt: { type: Date, required: true },
    used: { type: Boolean, default: false },
  },
  { timestamps: true, _id: false },
);

const DatasetSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    fileName: { type: String, required: true },
    format: { type: String, enum: ['CSV', 'XLSX', 'XLS'], required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    rowCount: { type: Number, required: true },
    columnCount: { type: Number, required: true },
    duplicateRows: { type: Number, default: 0 },
    missingCells: { type: Number, default: 0 },
    cleanedAvailable: { type: Boolean, default: false },
    columns: { type: Schema.Types.Mixed, required: true },
    rows: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, _id: false },
);

const AnalysisSessionSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    datasetId: { type: String, required: true, index: true },
    datasetName: { type: String, required: true },
    question: { type: String, required: true },
    createdAt: { type: String, required: true },
    provider: { type: String, required: true },
    analyticsEngine: { type: String, default: 'node-deterministic' },
    operationSummary: { type: String, required: true },
    answerSummary: { type: String, required: true },
    facts: { type: Schema.Types.Mixed, required: true },
    chart: { type: Schema.Types.Mixed, required: true },
    notes: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, _id: false },
);

const ReportSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    sessionId: { type: String, required: true },
    datasetId: { type: String, required: true },
    datasetName: { type: String, required: true },
    createdAt: { type: String, required: true },
    format: { type: String, enum: ['PDF', 'CSV', 'XLSX'], default: 'PDF' },
    summary: { type: String, required: true },
  },
  { timestamps: true, _id: false },
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const OtpTokenModel = mongoose.models.OtpToken || mongoose.model('OtpToken', OtpTokenSchema);
export const DatasetModel = mongoose.models.Dataset || mongoose.model('Dataset', DatasetSchema);
export const AnalysisSessionModel =
  mongoose.models.AnalysisSession || mongoose.model('AnalysisSession', AnalysisSessionSchema);
export const ReportModel = mongoose.models.Report || mongoose.model('Report', ReportSchema);
