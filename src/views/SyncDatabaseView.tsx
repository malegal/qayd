import React, { useState, useEffect } from 'react';
import { db, OFFICE_INFO, getTodayDateString } from '../db/dexieDb';
import {
  testSupabaseConnection,
  syncLocalToSupabase,
  SyncStatus,
  SUPABASE_URL
} from '../db/supabaseClient';
import { Badge } from '../components/Badge';
import { buildBackupData } from '../services/backup';
import { OfficeConnectionsPanel } from '../components/OfficeConnectionsPanel';
import {
  Database,
  Cloud,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Server,
  HardDrive,
  FileCheck
} from 'lucide-react';

interface SyncDatabaseViewProps {
  syncStatus: SyncStatus;
  onTriggerSync: () => void;
  onRefreshData: () => void;
}

export const SyncDatabaseView: React.FC<SyncDatabaseViewProps> = ({
  syncStatus,
  onTriggerSync,
  onRefreshData
}) => {
  const [counts, setCounts] = useState<{
    files: number;
    cases: number;
    sessions: number;
    parties: number;
    fees: number;
    payments: number;
    expenses: number;
    deadlines: number;
    pending: number;
  }>({
    files: 0,
    cases: 0,
    sessions: 0,
    parties: 0,
    fees: 0,
    payments: 0,
    expenses: 0,
    deadlines: 0,
    pending: 0
  });

  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const loadCounts = async () => {
    const [files, cases, sessions, parties, fees, payments, expenses, deadlines, pending] =
      await Promise.all([
        db.legalFiles.count(),
        db.cases.count(),
        db.sessions.count(),
        db.caseParties.count(),
        db.fees.count(),
        db.payments.count(),
        db.expenses.count(),
        db.deadlines.count(),
        db.pendingOperations.count()
      ]);

    setCounts({
      files,
      cases,
      sessions,
      parties,
      fees,
      payments,
      expenses,
      deadlines,
      pending
    });
  };

  useEffect(() => {
    loadCounts();
  }, [syncStatus]);

  const handleTestConnection = async () => {
    setIsTesting(true);
    const res = await testSupabaseConnection();
    setTestResult(res);
    setIsTesting(false);
  };

  const handleExportBackup = async () => {
    const backupData = await buildBackupData();

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qayd-backup-${getTodayDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!json.tables) throw new Error('تنسيق ملف النسخة الاحتياطية غير متطابق');

        const tableData = json.tables as Record<string, unknown>;
        if (tableData.legalFiles && !Array.isArray(tableData.legalFiles)) throw new Error('جدول الملفات الرئيسية غير صالح');
        if (tableData.cases && !Array.isArray(tableData.cases)) throw new Error('جدول القضايا غير صالح');
        if (tableData.sessions && !Array.isArray(tableData.sessions)) throw new Error('جدول الجلسات غير صالح');
        await db.transaction('rw', [
          db.legalFiles, db.cases, db.sessions, db.caseParties, db.fees, db.payments,
          db.expenses, db.deadlines, db.financialTransactions, db.documentDeliveries, db.fileDocuments
        ], async () => {
          if (Array.isArray(tableData.legalFiles)) await db.legalFiles.bulkPut(tableData.legalFiles);
          if (Array.isArray(tableData.cases)) await db.cases.bulkPut(tableData.cases);
          if (Array.isArray(tableData.sessions)) await db.sessions.bulkPut(tableData.sessions);
          if (Array.isArray(tableData.caseParties)) await db.caseParties.bulkPut(tableData.caseParties);
          if (Array.isArray(tableData.fees)) await db.fees.bulkPut(tableData.fees);
          if (Array.isArray(tableData.payments)) await db.payments.bulkPut(tableData.payments);
          if (Array.isArray(tableData.expenses)) await db.expenses.bulkPut(tableData.expenses);
          if (Array.isArray(tableData.deadlines)) await db.deadlines.bulkPut(tableData.deadlines);
          if (Array.isArray(tableData.financialTransactions)) await db.financialTransactions.bulkPut(tableData.financialTransactions);
          if (Array.isArray(tableData.documentDeliveries)) await db.documentDeliveries.bulkPut(tableData.documentDeliveries);
          if (Array.isArray(tableData.fileDocuments)) await db.fileDocuments.bulkPut(tableData.fileDocuments);
        });

        await loadCounts();
        onRefreshData();
        alert('تمت استعادة النسخة الاحتياطية إلى قاعدة البيانات المحلية.\nملاحظة: المهام والأحداث (الأجندة القديمة) غير مدعومة في هذا الإصدار ولم تُستورد.');
      } catch (err: any) {
        alert(`فشلت الاستعادة: ${err?.message || 'خطأ'}`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            المزامنة والبيانات
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            معمارية عدم الاعتماد على الاتصال (Offline-First): بياناتك تُحفظ محليًا على جهازك (Dexie IndexedDB)، وتُرفع العمليات المدعومة إلى Supabase عند توفر الاتصال
          </p>
        </div>

        <button
          onClick={onTriggerSync}
          disabled={syncStatus.isSyncing}
          className="h-9 px-4 flex items-center gap-2 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] rounded transition-colors cursor-pointer shadow-xs"
        >
          <RefreshCw size={14} className={syncStatus.isSyncing ? 'animate-spin text-[#D3AD6E]' : 'text-[#D3AD6E]'} />
          <span>مزامنة البيانات الآن</span>
        </button>
      </div>

      <OfficeConnectionsPanel />

      {/* Cloud & Local Dual Architecture Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Local Storage Card (Dexie) */}
        <div className="bg-white border border-[#E5E1D8] p-5 rounded shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
            <div className="flex items-center gap-2">
              <HardDrive size={18} className="text-[#0B1A2A]" />
              <h2 className="text-xs font-bold text-[#0B1A2A]">
                قاعدة البيانات المحلية (IndexedDB / Dexie)
              </h2>
            </div>
            <Badge variant="success">نشطة ومتاحة دون اتصال</Badge>
          </div>

          <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
            تُخزن جميع القضايا والجلسات والأتعاب محليًا في متصفحك أو جهازك مباشرة، مما يضمن سرعة استجابة فائقة (أقل من 20 ملي ثانية) والعمل بدون إنترنت تمامًا.
          </p>

          <div className="grid grid-cols-2 gap-3 text-xs bg-[#FBFAF7] p-3 rounded border border-[#E5E1D8]">
            <div>الملفات الرئيسية: <strong className="tabular-nums font-bold text-[#0B1A2A]">{counts.files}</strong></div>
            <div>القضايا والمراحل: <strong className="tabular-nums font-bold text-[#0B1A2A]">{counts.cases}</strong></div>
            <div>رول الجلسات: <strong className="tabular-nums font-bold text-[#0B1A2A]">{counts.sessions}</strong></div>
            <div>الأطراف والتوكيلات: <strong className="tabular-nums font-bold text-[#0B1A2A]">{counts.parties}</strong></div>
            <div>سجلات الأتعاب: <strong className="tabular-nums font-bold text-[#0B1A2A]">{counts.fees}</strong></div>
            <div>المدفوعات والمصروفات: <strong className="tabular-nums font-bold text-[#0B1A2A]">{counts.payments + counts.expenses}</strong></div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={handleExportBackup}
              className="flex-1 py-2 text-xs font-bold text-[#0B1A2A] bg-[#FBFAF7] border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>تصدير نسخة احتياطية (JSON)</span>
            </button>

            <label className="flex-1 py-2 text-xs font-bold text-[#0B1A2A] bg-[#FBFAF7] border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload size={14} />
              <span>استعادة نسخة احتياطية</span>
              <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
            </label>
          </div>
        </div>

        {/* Remote Supabase Card */}
        <div className="bg-white border border-[#E5E1D8] p-5 rounded shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
            <div className="flex items-center gap-2">
              <Cloud size={18} className="text-[#2C5C8F]" />
              <h2 className="text-xs font-bold text-[#0B1A2A]">
                سحابة Supabase ومزامنة المكتب
              </h2>
            </div>
            <Badge variant={syncStatus.isOnline ? 'success' : 'danger'}>
              {syncStatus.isOnline ? 'الخادم السحابي متصل' : 'دون اتصال بالإنترنت'}
            </Badge>
          </div>

          <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
            تُرفع القضايا والملفات والجلسات التي تظهر في طابور المزامنة تلقائيًا عند توفر الاتصال. راجع عدد العمليات المعلقة ورسالة الخطأ قبل اعتبار البيانات محفوظة سحابيًا.
          </p>

          <div className="space-y-2 text-xs bg-[#FBFAF7] p-3 rounded border border-[#E5E1D8]">
            <div className="flex items-center justify-between">
              <span className="text-[#5A6472]">معرف مشروع السحابة:</span>
              <span className="font-mono text-[0.6875rem] text-[#0B1A2A]">mgvyieyismzzvdejsvcv</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5A6472]">العمليات المعلقة في الطابور:</span>
              <strong className="tabular-nums font-bold text-[#C2410C]">{counts.pending} عملية</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5A6472]">حالة الاتصال:</span>
              <span className={syncStatus.lastError ? 'text-[#A6403A] font-bold' : 'text-[#17734E] font-bold'}>
                {syncStatus.lastError ? 'تحتاج إلى مراجعة' : syncStatus.isOnline ? 'متاح للفحص' : 'غير متصل'}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="w-full py-2 text-xs font-semibold text-[#0B1A2A] bg-white border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Server size={14} />
              <span>{isTesting ? 'جارٍ الفحص...' : 'فحص استجابة خادم Supabase'}</span>
            </button>

            {testResult && (
              <div
                className={`mt-2 p-2 rounded text-xs font-medium ${
                  testResult.ok
                    ? 'bg-[#F0FDF4] text-[#17734E] border border-[#DCFCE7]'
                    : 'bg-[#FEF2F2] text-[#A6403A] border border-[#FEE2E2]'
                }`}
              >
                {testResult.message}
              </div>
            )}
          </div>
        </div>

        {/* Fedora Linux Desktop Application Build Card */}
        <div className="md:col-span-2 bg-[#FAF8F3] border-2 border-[#D3AD6E] p-5 rounded shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#D5D0C5]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded bg-[#0B1A2A] text-[#D3AD6E] flex items-center justify-center font-bold text-base shrink-0 shadow-xs">
                🐧
              </div>
              <div>
                <h2 className="text-xs font-bold text-[#0B1A2A]">
                  حزمة سطح المكتب لنظام لينكس فيدورا (Fedora Linux Desktop App)
                </h2>
                <span className="text-[0.625rem] text-[#5A6472]">
                  حزمة متكاملة جاهزة لبناء ملفات التثبيت (RPM و AppImage) مع دعم فتح المجلدات المحلية
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded text-[0.6875rem] font-bold bg-[#0B1A2A] text-[#D3AD6E] self-start sm:self-auto">
              ✓ حزمة جاهزة للبناء
            </span>
          </div>

          <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed">
            تحتوي هذه الحزمة المضغوطة على محرك Electron لنظام لينكس، وجسور التواصل مع نظام الملفات المحلي عبر <code className="bg-white px-1 py-0.5 rounded border border-[#E5E1D8] text-[#0B1A2A] font-mono">xdg-open</code> لفتح مجلدات القضايا في ملفات جنوم (Nautilus)، وملف الإطلاق المكتبي <code className="bg-white px-1 py-0.5 rounded border border-[#E5E1D8] text-[#0B1A2A] font-mono">qayd.desktop</code>، مع دليل أوامر البناء <code className="bg-white px-1 py-0.5 rounded border border-[#E5E1D8] text-[#0B1A2A] font-mono">README-FEDORA-BUILD.md</code>.
          </p>

          <div className="flex items-center gap-3 pt-1">
            <a
              href="/qayd-desktop-linux.zip"
              download="qayd-desktop-linux.zip"
              className="h-9 px-4 text-xs font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded shadow-xs transition-all flex items-center gap-2 cursor-pointer no-underline"
            >
              <Download size={15} />
              <span>تحميل حزمة فيدورا المضغوطة (qayd-desktop-linux.zip)</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
