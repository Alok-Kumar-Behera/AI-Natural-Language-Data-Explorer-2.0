import mongoose from 'mongoose';
import type {
  AnalysisSession,
  DatasetRecord,
  ReportItem,
  UserProfile,
} from '../../src/types/analytics';
import {
  AnalysisSessionModel,
  DatasetModel,
  OtpTokenModel,
  ReportModel,
  UserModel,
} from '../models/schemas';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface StoredOtpToken {
  id: string;
  email: string;
  purpose: 'signup' | 'reset';
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  resendCount: number;
  lastSentAt: Date;
  used: boolean;
}

export interface StoredDataset extends DatasetRecord {
  userId: string;
}

export interface StoredSession extends AnalysisSession {
  userId: string;
}

export interface StoredReport extends ReportItem {
  userId: string;
}

let storageMode: 'mongodb' | 'memory-preview' = 'memory-preview';
let connectPromise: Promise<'mongodb' | 'memory-preview'> | null = null;

// Ephemeral in-memory fallback store used ONLY when MONGODB_URI is not configured
const memUsers = new Map<string, StoredUser>();
const memUsersByEmail = new Map<string, string>();
const memOtps = new Map<string, StoredOtpToken>();
const memDatasets = new Map<string, StoredDataset>();
const memSessions = new Map<string, StoredSession>();
const memReports = new Map<string, StoredReport>();

export async function initializeDatabase(): Promise<'mongodb' | 'memory-preview'> {
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
      storageMode = 'memory-preview';
      return storageMode;
    }

    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 6000,
      });
      storageMode = 'mongodb';
      console.log('Connected to MongoDB Atlas.');
    } catch (err) {
      console.error('MongoDB Atlas connection failed; running in memory-preview fallback:', (err as Error).message);
      storageMode = 'memory-preview';
    }
    return storageMode;
  })();

  return connectPromise;
}

export function getStorageMode(): 'mongodb' | 'memory-preview' {
  return storageMode;
}

export function toPublicUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    verified: user.verified,
    joinedAt: user.joinedAt,
    organization: user.organization,
  };
}

export const dbStore = {
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const norm = email.trim().toLowerCase();
    if (storageMode === 'mongodb') {
      const doc = await UserModel.findOne({ email: norm }).lean<Record<string, unknown> | null>();
      if (!doc) return null;
      return {
        id: String(doc._id),
        name: String(doc.name),
        email: String(doc.email),
        passwordHash: String(doc.passwordHash),
        role: String(doc.role),
        organization: String(doc.organization),
        verified: Boolean(doc.verified),
        joinedAt: String(doc.joinedAt),
      };
    }
    const id = memUsersByEmail.get(norm);
    return id ? memUsers.get(id) ?? null : null;
  },

  async findUserById(userId: string): Promise<StoredUser | null> {
    if (storageMode === 'mongodb') {
      const doc = await UserModel.findById(userId).lean<Record<string, unknown> | null>();
      if (!doc) return null;
      return {
        id: String(doc._id),
        name: String(doc.name),
        email: String(doc.email),
        passwordHash: String(doc.passwordHash),
        role: String(doc.role),
        organization: String(doc.organization),
        verified: Boolean(doc.verified),
        joinedAt: String(doc.joinedAt),
      };
    }
    return memUsers.get(userId) ?? null;
  },

  async createUser(user: StoredUser): Promise<StoredUser> {
    const normEmail = user.email.trim().toLowerCase();
    const record: StoredUser = { ...user, email: normEmail };
    if (storageMode === 'mongodb') {
      await UserModel.create({
        _id: record.id,
        name: record.name,
        email: record.email,
        passwordHash: record.passwordHash,
        role: record.role,
        organization: record.organization,
        verified: record.verified,
        joinedAt: record.joinedAt,
      });
      return record;
    }
    memUsers.set(record.id, record);
    memUsersByEmail.set(normEmail, record.id);
    return record;
  },

  async updateUser(userId: string, updates: Partial<StoredUser>): Promise<StoredUser | null> {
    if (storageMode === 'mongodb') {
      const doc = await UserModel.findByIdAndUpdate(userId, { $set: updates }, { new: true }).lean<Record<string, unknown> | null>();
      if (!doc) return null;
      return {
        id: String(doc._id),
        name: String(doc.name),
        email: String(doc.email),
        passwordHash: String(doc.passwordHash),
        role: String(doc.role),
        organization: String(doc.organization),
        verified: Boolean(doc.verified),
        joinedAt: String(doc.joinedAt),
      };
    }
    const existing = memUsers.get(userId);
    if (!existing) return null;
    const next = { ...existing, ...updates };
    memUsers.set(userId, next);
    return next;
  },

  async upsertOtp(token: StoredOtpToken): Promise<void> {
    const key = `${token.email.trim().toLowerCase()}:${token.purpose}`;
    if (storageMode === 'mongodb') {
      await OtpTokenModel.findByIdAndUpdate(
        key,
        {
          _id: key,
          email: token.email.trim().toLowerCase(),
          purpose: token.purpose,
          codeHash: token.codeHash,
          expiresAt: token.expiresAt,
          attempts: token.attempts,
          resendCount: token.resendCount,
          lastSentAt: token.lastSentAt,
          used: token.used,
        },
        { upsert: true, new: true },
      );
      return;
    }
    memOtps.set(key, { ...token, id: key, email: token.email.trim().toLowerCase() });
  },

  async getOtp(email: string, purpose: 'signup' | 'reset'): Promise<StoredOtpToken | null> {
    const key = `${email.trim().toLowerCase()}:${purpose}`;
    if (storageMode === 'mongodb') {
      const doc = await OtpTokenModel.findById(key).lean<Record<string, unknown> | null>();
      if (!doc) return null;
      return {
        id: String(doc._id),
        email: String(doc.email),
        purpose: doc.purpose as 'signup' | 'reset',
        codeHash: String(doc.codeHash),
        expiresAt: new Date(String(doc.expiresAt)),
        attempts: Number(doc.attempts),
        resendCount: Number(doc.resendCount),
        lastSentAt: new Date(String(doc.lastSentAt)),
        used: Boolean(doc.used),
      };
    }
    return memOtps.get(key) ?? null;
  },

  async updateOtp(email: string, purpose: 'signup' | 'reset', updates: Partial<StoredOtpToken>): Promise<void> {
    const key = `${email.trim().toLowerCase()}:${purpose}`;
    if (storageMode === 'mongodb') {
      await OtpTokenModel.findByIdAndUpdate(key, { $set: updates });
      return;
    }
    const existing = memOtps.get(key);
    if (existing) {
      memOtps.set(key, { ...existing, ...updates });
    }
  },

  async listDatasetsByUser(userId: string): Promise<StoredDataset[]> {
    if (storageMode === 'mongodb') {
      const docs = await DatasetModel.find({ userId }).sort({ uploadedAt: -1 }).lean<Array<Record<string, unknown>>>();
      return docs.map((d) => ({
        id: String(d._id),
        userId: String(d.userId),
        name: String(d.name),
        fileName: String(d.fileName),
        format: d.format as 'CSV' | 'XLSX' | 'XLS',
        sizeBytes: Number(d.sizeBytes),
        uploadedAt: String(d.uploadedAt),
        updatedAt: String(d.updatedAt),
        rowCount: Number(d.rowCount),
        columnCount: Number(d.columnCount),
        duplicateRows: Number(d.duplicateRows),
        missingCells: Number(d.missingCells),
        cleanedAvailable: Boolean(d.cleanedAvailable),
        columns: d.columns as DatasetRecord['columns'],
        rows: d.rows as DatasetRecord['rows'],
      }));
    }
    return Array.from(memDatasets.values())
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  },

  async findDatasetForUser(datasetId: string, userId: string): Promise<StoredDataset | null> {
    if (storageMode === 'mongodb') {
      const d = await DatasetModel.findOne({ _id: datasetId, userId }).lean<Record<string, unknown> | null>();
      if (!d) return null;
      return {
        id: String(d._id),
        userId: String(d.userId),
        name: String(d.name),
        fileName: String(d.fileName),
        format: d.format as 'CSV' | 'XLSX' | 'XLS',
        sizeBytes: Number(d.sizeBytes),
        uploadedAt: String(d.uploadedAt),
        updatedAt: String(d.updatedAt),
        rowCount: Number(d.rowCount),
        columnCount: Number(d.columnCount),
        duplicateRows: Number(d.duplicateRows),
        missingCells: Number(d.missingCells),
        cleanedAvailable: Boolean(d.cleanedAvailable),
        columns: d.columns as DatasetRecord['columns'],
        rows: d.rows as DatasetRecord['rows'],
      };
    }
    const ds = memDatasets.get(datasetId);
    if (!ds || ds.userId !== userId) return null;
    return ds;
  },

  async createDataset(dataset: StoredDataset): Promise<StoredDataset> {
    if (storageMode === 'mongodb') {
      await DatasetModel.create({
        _id: dataset.id,
        ...dataset,
      });
      return dataset;
    }
    memDatasets.set(dataset.id, dataset);
    return dataset;
  },

  async renameDatasetForUser(datasetId: string, userId: string, name: string): Promise<StoredDataset | null> {
    const updatedAt = new Date().toISOString();
    if (storageMode === 'mongodb') {
      const d = await DatasetModel.findOneAndUpdate(
        { _id: datasetId, userId },
        { $set: { name, updatedAt } },
        { new: true },
      ).lean<Record<string, unknown> | null>();
      if (!d) return null;
      return {
        id: String(d._id),
        userId: String(d.userId),
        name: String(d.name),
        fileName: String(d.fileName),
        format: d.format as 'CSV' | 'XLSX' | 'XLS',
        sizeBytes: Number(d.sizeBytes),
        uploadedAt: String(d.uploadedAt),
        updatedAt: String(d.updatedAt),
        rowCount: Number(d.rowCount),
        columnCount: Number(d.columnCount),
        duplicateRows: Number(d.duplicateRows),
        missingCells: Number(d.missingCells),
        cleanedAvailable: Boolean(d.cleanedAvailable),
        columns: d.columns as DatasetRecord['columns'],
        rows: d.rows as DatasetRecord['rows'],
      };
    }
    const ds = memDatasets.get(datasetId);
    if (!ds || ds.userId !== userId) return null;
    const next = { ...ds, name, updatedAt };
    memDatasets.set(datasetId, next);
    return next;
  },

  async deleteDatasetForUser(datasetId: string, userId: string): Promise<boolean> {
    if (storageMode === 'mongodb') {
      const res = await DatasetModel.deleteOne({ _id: datasetId, userId });
      return res.deletedCount > 0;
    }
    const ds = memDatasets.get(datasetId);
    if (!ds || ds.userId !== userId) return false;
    memDatasets.delete(datasetId);
    return true;
  },

  async listSessionsByUser(userId: string): Promise<StoredSession[]> {
    if (storageMode === 'mongodb') {
      const docs = await AnalysisSessionModel.find({ userId }).sort({ createdAt: -1 }).lean<Array<Record<string, unknown>>>();
      return docs.map((s) => ({
        id: String(s._id),
        userId: String(s.userId),
        datasetId: String(s.datasetId),
        datasetName: String(s.datasetName),
        question: String(s.question),
        createdAt: String(s.createdAt),
        provider: s.provider as AnalysisSession['provider'],
        analyticsEngine: s.analyticsEngine as AnalysisSession['analyticsEngine'],
        operationSummary: String(s.operationSummary),
        answerSummary: String(s.answerSummary),
        facts: s.facts as AnalysisSession['facts'],
        chart: s.chart as AnalysisSession['chart'],
        notes: s.notes as AnalysisSession['notes'],
      }));
    }
    return Array.from(memSessions.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findSessionForUser(sessionId: string, userId: string): Promise<StoredSession | null> {
    if (storageMode === 'mongodb') {
      const s = await AnalysisSessionModel.findOne({ _id: sessionId, userId }).lean<Record<string, unknown> | null>();
      if (!s) return null;
      return {
        id: String(s._id),
        userId: String(s.userId),
        datasetId: String(s.datasetId),
        datasetName: String(s.datasetName),
        question: String(s.question),
        createdAt: String(s.createdAt),
        provider: s.provider as AnalysisSession['provider'],
        analyticsEngine: s.analyticsEngine as AnalysisSession['analyticsEngine'],
        operationSummary: String(s.operationSummary),
        answerSummary: String(s.answerSummary),
        facts: s.facts as AnalysisSession['facts'],
        chart: s.chart as AnalysisSession['chart'],
        notes: s.notes as AnalysisSession['notes'],
      };
    }
    const session = memSessions.get(sessionId);
    if (!session || session.userId !== userId) return null;
    return session;
  },

  async createSession(session: StoredSession): Promise<StoredSession> {
    if (storageMode === 'mongodb') {
      await AnalysisSessionModel.create({ _id: session.id, ...session });
      return session;
    }
    memSessions.set(session.id, session);
    return session;
  },

  async deleteSessionForUser(sessionId: string, userId: string): Promise<boolean> {
    if (storageMode === 'mongodb') {
      const res = await AnalysisSessionModel.deleteOne({ _id: sessionId, userId });
      return res.deletedCount > 0;
    }
    const s = memSessions.get(sessionId);
    if (!s || s.userId !== userId) return false;
    memSessions.delete(sessionId);
    return true;
  },

  async listReportsByUser(userId: string): Promise<StoredReport[]> {
    if (storageMode === 'mongodb') {
      const docs = await ReportModel.find({ userId }).sort({ createdAt: -1 }).lean<Array<Record<string, unknown>>>();
      return docs.map((r) => ({
        id: String(r._id),
        userId: String(r.userId),
        title: String(r.title),
        sessionId: String(r.sessionId),
        datasetId: String(r.datasetId),
        datasetName: String(r.datasetName),
        createdAt: String(r.createdAt),
        format: r.format as ReportItem['format'],
        summary: String(r.summary),
      }));
    }
    return Array.from(memReports.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findReportForUser(reportId: string, userId: string): Promise<StoredReport | null> {
    if (storageMode === 'mongodb') {
      const r = await ReportModel.findOne({ _id: reportId, userId }).lean<Record<string, unknown> | null>();
      if (!r) return null;
      return {
        id: String(r._id),
        userId: String(r.userId),
        title: String(r.title),
        sessionId: String(r.sessionId),
        datasetId: String(r.datasetId),
        datasetName: String(r.datasetName),
        createdAt: String(r.createdAt),
        format: r.format as ReportItem['format'],
        summary: String(r.summary),
      };
    }
    const r = memReports.get(reportId);
    if (!r || r.userId !== userId) return null;
    return r;
  },

  async createReport(report: StoredReport): Promise<StoredReport> {
    if (storageMode === 'mongodb') {
      await ReportModel.create({ _id: report.id, ...report });
      return report;
    }
    memReports.set(report.id, report);
    return report;
  },
};
