import { dbStore } from '../config/store';
import { INITIAL_DATASETS, INITIAL_REPORTS, INITIAL_SESSIONS } from '../../src/utils/sampleData';

export async function seedSampleWorkspaceForUser(userId: string): Promise<void> {
  const existing = await dbStore.listDatasetsByUser(userId);
  if (existing.length > 0) return;

  const idMap = new Map<string, string>();

  for (const ds of INITIAL_DATASETS) {
    const newId = `${ds.id}_${userId.slice(-6)}`;
    idMap.set(ds.id, newId);
    await dbStore.createDataset({
      ...ds,
      id: newId,
      userId,
    });
  }

  const sessionMap = new Map<string, string>();
  for (const session of INITIAL_SESSIONS) {
    const newSessionId = `${session.id}_${userId.slice(-6)}`;
    sessionMap.set(session.id, newSessionId);
    await dbStore.createSession({
      ...session,
      id: newSessionId,
      userId,
      datasetId: idMap.get(session.datasetId) ?? session.datasetId,
    });
  }

  for (const report of INITIAL_REPORTS) {
    await dbStore.createReport({
      ...report,
      id: `${report.id}_${userId.slice(-6)}`,
      userId,
      sessionId: sessionMap.get(report.sessionId) ?? report.sessionId,
      datasetId: idMap.get(report.datasetId) ?? report.datasetId,
    });
  }
}
