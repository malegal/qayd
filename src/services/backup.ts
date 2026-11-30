import { db, OFFICE_INFO } from '../db/dexieDb';

/** يجمع كل جداول التطبيق في كائن واحد (نفس الصيغة التي يقرؤها «استعادة»). */
export async function buildBackupData() {
  return {
    app: 'Qayd-LawFirm',
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    office: OFFICE_INFO,
    tables: {
      legalFiles: await db.legalFiles.toArray(),
      cases: await db.cases.toArray(),
      sessions: await db.sessions.toArray(),
      caseParties: await db.caseParties.toArray(),
      fees: await db.fees.toArray(),
      payments: await db.payments.toArray(),
      expenses: await db.expenses.toArray(),
      deadlines: await db.deadlines.toArray(),
      financialTransactions: await db.financialTransactions.toArray(),
      documentDeliveries: await db.documentDeliveries.toArray(),
      // الملفات المحفوظة على القرص لا تُدرج بياناتها (file_url) في النسخة؛ يكفي مسارها.
      fileDocuments: (await db.fileDocuments.toArray()).map((d: any) => (d.file_path ? { ...d, file_url: undefined } : d))
    }
  };
}

/** نسخة احتياطية يومية تلقائية إلى «~/مكتب المحامي/نسخ احتياطية» (تُزامَن مع ميجا إن رُبط المجلد). */
export async function maybeAutoBackup(): Promise<void> {
  const api = window.electronAPI;
  if (!api?.isElectron || !api.writeBackup) return;
  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  try {
    if (localStorage.getItem('qayd_last_auto_backup') === key) return;
    const count = await db.legalFiles.count();
    if (count === 0) return; // لا نسخ لقاعدة فارغة
    const data = await buildBackupData();
    const res = await api.writeBackup(`qayd-backup-${key}`, JSON.stringify(data));
    if (res.success) localStorage.setItem('qayd_last_auto_backup', key);
  } catch (e) {
    console.warn('تعذر النسخ الاحتياطي التلقائي', e);
  }
}
