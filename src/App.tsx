/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthChange } from './services/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { maybeAutoBackup } from './services/backup';
import React, { useState, useEffect, useCallback } from 'react';
import {
  db,
  seedInitialDataIfEmpty,
  LegalFile,
  CaseStage,
  CourtSession,
  CaseParty,
  LegalDeadline,
  FeeRecord,
  PaymentRecord,
  ExpenseRecord,
  FinancialTransaction,
  CaseDocument,
  getTodayDateString
} from './db/dexieDb';
import {
  testSupabaseConnection,
  syncLocalToSupabase,
  SyncStatus
} from './db/supabaseClient';
import { ParsedClientIntake } from './services/intakeParser';
import { FeeEstimateResult } from './services/feeCalculator';
import { calculateRemainingDays } from './services/deadlinesEngine';

// Components
import { Topbar } from './components/Topbar';
import { NavigationSidebar, MainViewTab } from './components/NavigationSidebar';
import { MasterFileDetailDrawer } from './components/MasterFileDetailDrawer';
import { CreateDocketModal } from './components/CreateDocketModal';
import { CourtPrintPackModal } from './components/CourtPrintPackModal';
import { OfficeToolkitModal } from './components/OfficeToolkitModal';

// Views
import { TodayWorkspaceView } from './views/TodayWorkspaceView';
import { MasterFilesView } from './views/MasterFilesView';
import { CourtSessionsView } from './views/CourtSessionsView';
import { FinanceLedgerView } from './views/FinanceLedgerView';
import { DeadlinesAppealsView } from './views/DeadlinesAppealsView';
import { SyncDatabaseView } from './views/SyncDatabaseView';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainViewTab>('today');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Local Database Entities
  const [files, setFiles] = useState<LegalFile[]>([]);
  const [cases, setCases] = useState<CaseStage[]>([]);
  const [sessions, setSessions] = useState<CourtSession[]>([]);
  const [parties, setParties] = useState<CaseParty[]>([]);
  const [deadlines, setDeadlines] = useState<LegalDeadline[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [documents, setDocuments] = useState<CaseDocument[]>([]);

  // Sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isOnline: navigator.onLine,
    isSyncing: false,
    pendingCount: 0,
    lastSyncTime: null,
    lastError: null
  });

  // Modals & Drawers state
  const [selectedFileIdForDrawer, setSelectedFileIdForDrawer] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newModalTab, setNewModalTab] = useState<'case' | 'service' | 'session' | 'deadline' | 'expense'>('case');
  const [initialSessionCaseId, setInitialSessionCaseId] = useState<string | null>(null);
  const [initialSessionRecordType, setInitialSessionRecordType] = useState<'upcoming' | 'historical'>('upcoming');
  const [isPrintBundleOpen, setIsPrintBundleOpen] = useState(false);
  const [printFileId, setPrintFileId] = useState<string | null>(null);
  const [printSheet, setPrintSheet] = useState<'daily_roll' | undefined>(undefined);
  const [isToolkitModalOpen, setIsToolkitModalOpen] = useState(false);

  // Prefilled AI/Intake states
  const [prefilledIntake, setPrefilledIntake] = useState<ParsedClientIntake | null>(null);
  const [prefilledFee, setPrefilledFee] = useState<FeeEstimateResult | null>(null);

  // Load All Entities from Dexie
  const loadAllDatabaseData = useCallback(async () => {
    try {
      await seedInitialDataIfEmpty();

      const [f, c, s, p, d, fe, pa, ex, tx, docs, pendingCount] = await Promise.all([
        db.legalFiles.toArray(),
        db.cases.toArray(),
        db.sessions.toArray(),
        db.caseParties.toArray(),
        db.deadlines.toArray(),
        db.fees.toArray(),
        db.payments.toArray(),
        db.expenses.toArray(),
        db.financialTransactions.toArray(),
        db.fileDocuments.toArray(),
        db.pendingOperations.count()
      ]);

      setFiles(f);
      setCases(c);
      setSessions(s);
      setParties(p);
      setDeadlines(d);
      setFees(fe);
      setPayments(pa);
      setExpenses(ex);
      setTransactions(tx);
      setDocuments(docs);

      setSyncStatus((prev) => ({
        ...prev,
        pendingCount,
        isOnline: navigator.onLine
      }));
    } catch (err: any) {
      console.error('فشل تحميل قاعدة البيانات:', err);
      setSyncStatus((prev) => ({
        ...prev,
        lastError: `تعذر فتح قاعدة البيانات المحلية: ${err?.message || 'خطأ غير معروف'}`
      }));
    }
  }, []);

  useEffect(() => {
    loadAllDatabaseData();
    maybeAutoBackup();

    // الاتصال والمزامنة تلقائيًا عند بدء التطبيق إذا كانت هناك جلسة محفوظة.
    void runAutomaticSync();

    const handleOnline = () => {
      setSyncStatus((prev) => ({ ...prev, isOnline: true }));
      void runAutomaticSync();
    };
    const handleOffline = () => setSyncStatus((prev) => ({ ...prev, isOnline: false }));

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Keyboard Shortcuts: Ctrl+K, Escape, Alt+1..8
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Meta+K: Focus global search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('header input[type="text"]') as HTMLInputElement;
        if (searchInput) searchInput.focus();
      }
      
      // Escape: Close any open modal or drawer
      if (e.key === 'Escape') {
        setSelectedFileIdForDrawer(null);
        setIsNewModalOpen(false);
        setIsPrintBundleOpen(false);
        setIsToolkitModalOpen(false);
      }

      // Alt+1..8: Quick Tab Navigation & Toolkit
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === '1') { e.preventDefault(); setActiveTab('today'); }
        else if (e.key === '2') { e.preventDefault(); setActiveTab('files'); }
        else if (e.key === '3') { e.preventDefault(); setActiveTab('sessions'); }
        else if (e.key === '4') { e.preventDefault(); setActiveTab('deadlines'); }
        else if (e.key === '5') { e.preventDefault(); setActiveTab('finance'); }
        else if (e.key === '6') { e.preventDefault(); setActiveTab('database'); }
        else if (e.key === '7' || e.key.toLowerCase() === 't') {
          e.preventDefault();
          setIsToolkitModalOpen((prev) => !prev);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [loadAllDatabaseData]);

  // Trigger Sync with Supabase
  const handleTriggerSync = useCallback(async () => {
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));
    const res = await syncLocalToSupabase();
    setSyncStatus((prev) => ({
      ...prev,
      isSyncing: false,
      lastSyncTime: new Date().toLocaleTimeString('ar-EG'),
      lastError: res.error
    }));
    await loadAllDatabaseData();
  }, [loadAllDatabaseData]);

  // عند تسجيل الدخول (أو استعادة جلسة محفوظة): فعّل حالة الاتصال وزامن تلقائيًا
  const autoSyncBusy = React.useRef(false);
  const runAutomaticSync = useCallback(async () => {
    if (!navigator.onLine || autoSyncBusy.current) return;
    autoSyncBusy.current = true;
    try {
      const connection = await testSupabaseConnection();
      setSyncStatus((prev) => ({
        ...prev,
        isOnline: connection.ok,
        lastError: connection.ok ? null : connection.message
      }));
      if (connection.ok) await handleTriggerSync();
    } finally {
      autoSyncBusy.current = false;
    }
  }, [handleTriggerSync]);

  useEffect(() => {
    const off = onAuthChange((s) => {
      if (s.signedIn) void runAutomaticSync();
    });
    return off;
  }, [runAutomaticSync]);

  // Urgent deadlines count calculation
  const urgentDeadlinesCount = deadlines.filter((d) => {
    if (d.completed || d.cancelled) return false;
    const remaining = calculateRemainingDays(d.due_date);
    return remaining <= d.lead_days;
  }).length;

  const todayStr = getTodayDateString();
  const todaySessionsCount = sessions.filter(
    (s) => s.session_date.slice(0, 10) === todayStr
  ).length;

  // Open New Modal with specific initial tab
  const handleOpenNewModal = (tab: 'case' | 'service' | 'session' | 'deadline' | 'expense' = 'case') => {
    setInitialSessionCaseId(null);
    setInitialSessionRecordType('upcoming');
    setNewModalTab(tab);
    setIsNewModalOpen(true);
  };

  const handleOpenSessionSequence = (caseId: string) => {
    if (!caseId) return;
    setInitialSessionCaseId(caseId);
    setInitialSessionRecordType('historical');
    setNewModalTab('session');
    setIsNewModalOpen(true);
  };

  const handleUseIntakeInNewCase = (intake: ParsedClientIntake) => {
    setPrefilledIntake(intake);
    setNewModalTab('case');
    setIsNewModalOpen(true);
  };

  const handleUseFeeInNewCase = (fee: FeeEstimateResult) => {
    setPrefilledFee(fee);
    setNewModalTab('case');
    setIsNewModalOpen(true);
  };

  const handleOpenPrintBundle = (fileId?: string, sheet?: 'daily_roll') => {
    setPrintFileId(fileId || null);
    setPrintSheet(sheet);
    setIsPrintBundleOpen(true);
  };

  return (
    <div className="h-screen overflow-hidden bg-[#FBFAF7] text-[#0B1A2A] flex flex-col font-sans selection:bg-[#E8E2D4]">
      {/* Universal Topbar */}
      <Topbar
        searchQuery={searchQuery}
        onSearchChange={(q) => { setSearchQuery(q); if (q.trim() && activeTab !== 'files') setActiveTab('files'); }}
        syncStatus={syncStatus}
        onTriggerSync={handleTriggerSync}
        onOpenNewModal={handleOpenNewModal}
        urgentAlertsCount={urgentDeadlinesCount}
        onOpenAlerts={() => setActiveTab('deadlines')}
        onOpenToolkit={() => setIsToolkitModalOpen(true)}
      />

      {/* Main Workspace Split (Sidebar + Viewport) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Navigation Sidebar */}
        <NavigationSidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          todaySessionsCount={todaySessionsCount}
          urgentDeadlinesCount={urgentDeadlinesCount}
        />

        {/* Viewport Content Area */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#FBFAF7]">
          <ErrorBoundary key={activeTab}>
          {activeTab === 'today' && (
            <TodayWorkspaceView
              sessions={sessions}
              files={files}
              cases={cases}
              deadlines={deadlines}
              onSelectFile={(fId) => setSelectedFileIdForDrawer(fId)}
              onOpenNewSession={() => handleOpenNewModal('session')}
              onOpenFeeCalc={() => setIsToolkitModalOpen(true)}
              onOpenIntakeParser={() => setIsToolkitModalOpen(true)}
              onOpenCalendar={() => setActiveTab('sessions')}
              onOpenPrintBundle={handleOpenPrintBundle}
              onRefreshData={loadAllDatabaseData}
            />
          )}

          {activeTab === 'files' && (
            <MasterFilesView
              files={files}
              cases={cases}
              fees={fees}
              parties={parties}
              searchQuery={searchQuery}
              onSelectFile={(fId) => setSelectedFileIdForDrawer(fId)}
              onOpenNewCase={() => handleOpenNewModal('case')}
              onOpenPrintPack={handleOpenPrintBundle}
            />
          )}

          {activeTab === 'sessions' && (
            <CourtSessionsView
              sessions={sessions}
              files={files}
              cases={cases}
              deadlines={deadlines}
              onOpenNewSession={() => handleOpenNewModal('session')}
              onOpenPrintBundle={handleOpenPrintBundle}
              onRefreshData={loadAllDatabaseData}
              onSelectFile={(fId) => setSelectedFileIdForDrawer(fId)}
            />
          )}

          {activeTab === 'finance' && (
            <FinanceLedgerView
              fees={fees}
              payments={payments}
              expenses={expenses}
              transactions={transactions}
              files={files}
              cases={cases}
              onOpenNewExpense={() => handleOpenNewModal('expense')}
              onSelectFile={(fId) => setSelectedFileIdForDrawer(fId)}
            />
          )}

          {activeTab === 'deadlines' && (
            <DeadlinesAppealsView
              deadlines={deadlines}
              files={files}
              cases={cases}
              onOpenNewDeadlineModal={() => handleOpenNewModal('deadline')}
              onRefreshData={loadAllDatabaseData}
              onSelectFile={(fId) => setSelectedFileIdForDrawer(fId)}
            />
          )}

          {activeTab === 'database' && (
            <SyncDatabaseView
              syncStatus={syncStatus}
              onTriggerSync={handleTriggerSync}
              onRefreshData={loadAllDatabaseData}
            />
          )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Case/File Detail Inspection Drawer */}
      <MasterFileDetailDrawer
        fileId={selectedFileIdForDrawer}
        onClose={() => setSelectedFileIdForDrawer(null)}
        files={files}
        cases={cases}
        sessions={sessions}
        parties={parties}
        fees={fees}
        payments={payments}
        expenses={expenses}
        documents={documents}
        onOpenPrintPack={handleOpenPrintBundle}
        onOpenSessionSequence={handleOpenSessionSequence}
        onRefreshData={loadAllDatabaseData}
      />

      {/* Unified Docket Creation Modal */}
      <CreateDocketModal
        isOpen={isNewModalOpen}
        onClose={() => {
          setIsNewModalOpen(false);
          setInitialSessionCaseId(null);
          setInitialSessionRecordType('upcoming');
          setPrefilledIntake(null);
          setPrefilledFee(null);
        }}
        initialTab={newModalTab}
        initialCaseId={initialSessionCaseId}
        initialSessionRecordType={initialSessionRecordType}
        prefilledIntake={prefilledIntake}
        prefilledFee={prefilledFee}
        cases={cases}
        files={files}
        onRefreshData={loadAllDatabaseData}
      />

      {/* Printable Court Document Bundle Modal */}
      <ErrorBoundary key={isPrintBundleOpen ? 'print-open' : 'print-closed'}>
      <CourtPrintPackModal
        isOpen={isPrintBundleOpen}
        onClose={() => setIsPrintBundleOpen(false)}
        selectedFileId={printFileId}
        initialSheet={printSheet}
        files={files}
        cases={cases}
        sessions={sessions}
        parties={parties}
        documents={documents}
      />
      </ErrorBoundary>

      {/* Smart Office Toolkit Modal (Fee Calculator, WhatsApp Intake, Procedural Deadlines, Notary Directory) */}
      <OfficeToolkitModal
        isOpen={isToolkitModalOpen}
        onClose={() => setIsToolkitModalOpen(false)}
        onUseIntakeInNewCase={handleUseIntakeInNewCase}
        onUseFeeInNewCase={handleUseFeeInNewCase}
      />
    </div>
  );
}
