import React, { useState } from 'react';
import {
  LegalFile,
  CaseStage,
  CourtSession,
  CaseParty,
  FeeRecord,
  PaymentRecord,
  ExpenseRecord,
  CaseDocument,
  OFFICE_INFO,
  db,
  getTodayDateString
} from '../db/dexieDb';
import { Badge } from './Badge';
import {
  X,
  Scale,
  Calendar,
  DollarSign,
  Printer,
  Users,
  FileText,
  Clock,
  Layers,
  Plus,
  ArrowRight,
  ShieldCheck,
  Building,
  Paperclip,
  CheckCircle2,
  FolderOpen,
  ArrowDownLeft,
  Tag,
  Trash2,
  Eye,
  Download,
  AlertTriangle,
  Upload,
  RefreshCw,
  FileCheck,
  Edit2
} from 'lucide-react';
import { EditSessionModal } from './EditSessionModal';
import { EditFileModal } from './EditFileModal';
import { ServiceFileDetail } from './ServiceFileDetail';
import { openLocalCaseFolder } from '../services/desktopBridge';

interface MasterFileDetailDrawerProps {
  fileId: string | null;
  onClose: () => void;
  files: LegalFile[];
  cases: CaseStage[];
  sessions: CourtSession[];
  parties: CaseParty[];
  fees: FeeRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  documents: CaseDocument[];
  onOpenPrintPack: (fileId: string) => void;
  onOpenSessionSequence: (caseId: string) => void;
  onRefreshData: () => void;
}

export const MasterFileDetailDrawer: React.FC<MasterFileDetailDrawerProps> = ({
  fileId,
  onClose,
  files,
  cases,
  sessions,
  parties,
  fees,
  payments,
  expenses,
  documents,
  onOpenPrintPack,
  onOpenSessionSequence,
  onRefreshData
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'stages' | 'sessions' | 'documents' | 'parties' | 'finance'>('overview');

  // Edit file & session state
  const [isEditingFile, setIsEditingFile] = useState(false);
  const [editingSession, setEditingSession] = useState<CourtSession | null>(null);
  const [folderNotification, setFolderNotification] = useState<string | null>(null);
  
  // Add stage form state
  const [isAddingStage, setIsAddingStage] = useState(false);
  const [newStageKind, setNewStageKind] = useState<CaseStage['stage_kind']>('appeal');
  const [newStageCourt, setNewStageCourt] = useState('محكمة استئناف القاهرة');
  const [newStageNumber, setNewStageNumber] = useState('');
  const [newStageYear, setNewStageYear] = useState('2026');
  const [newStageClientRole, setNewStageClientRole] = useState('مستأنف ضده');
  const [newStageOpponentRole, setNewStageOpponentRole] = useState('مستأنف');

  // Add document form state
  const [isAddingDoc, setIsAddingDoc] = useState(false);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<CaseDocument['document_type']>('contract');
  const [docIsOriginal, setDocIsOriginal] = useState(true);
  const [docCopyType, setDocCopyType] = useState<CaseDocument['copy_type']>('original');
  const [docCustody, setDocCustody] = useState('أصل بالمكتب');
  const [docPaperLocation, setDocPaperLocation] = useState('ملف القضية - الخزينة درج 1');
  const [docBringNext, setDocBringNext] = useState(true);
  const [docSubmittedToCourt, setDocSubmittedToCourt] = useState(false);
  const [docSessionId, setDocSessionId] = useState<string>('');
  const [docSessionDate, setDocSessionDate] = useState('2026-10-29');
  const [docPortfolioNumber, setDocPortfolioNumber] = useState('مستند رقم 1 بحافظة المستندات');
  const [docNotes, setDocNotes] = useState('');
  const [uploadedFileData, setUploadedFileData] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileSize, setUploadedFileSize] = useState<number | null>(null);
  const [uploadedFileMime, setUploadedFileMime] = useState<string | null>(null);

  // Document preview modal state
  const [previewDoc, setPreviewDoc] = useState<CaseDocument | null>(null);

  // Document filter in tab
  const [docFilter, setDocFilter] = useState<'all' | 'court' | 'safe' | 'original'>('all');

  if (!fileId) return null;

  const file = files.find((f) => f.id === fileId);
  if (!file) return null;

  const fileStages = cases
    .filter((c) => c.legal_file_id === file.id)
    .sort((a, b) => a.stage_order - b.stage_order);

  const stageIds = [file.id, ...fileStages.map((c) => c.id)];

  const fileSessions = sessions
    .filter((s) => stageIds.includes(s.case_id) || s.legal_file_id === file.id)
    .sort((a, b) => a.session_date.localeCompare(b.session_date)); // chronological order for timeline

  const fileParties = parties.filter(
    (p) => stageIds.includes(p.case_id || '') || p.legal_file_id === file.id
  );

  const fileDocuments = documents.filter((d) => d.legal_file_id === file.id);

  const fileFees = fees.filter((f) => stageIds.includes(f.case_id));
  const totalAgreed = fileFees.reduce((sum, f) => sum + (f.total || 0), 0);

  const filePayments = payments.filter((p) => stageIds.includes(p.case_id));
  const totalPaid = filePayments.reduce((sum, p) => sum + (p.amount || 0), 0);

  const fileExpenses = expenses.filter((e) => stageIds.includes(e.case_id || ''));
  const totalExpenses = fileExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const remaining = Math.max(0, totalAgreed - totalPaid);

  // Handle stage creation with specific client/opponent roles
  const handleCreateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageNumber.trim()) return;

    const prevStage = fileStages[fileStages.length - 1];
    const newStage: CaseStage = {
      id: `CASE-STAGE-${Date.now()}`,
      office_id: file.office_id,
      legal_file_id: file.id,
      main_file_code: file.file_code,
      case_code: file.file_code,
      stage_kind: newStageKind,
      stage_order: newStageKind === 'cassation' ? 4 : newStageKind === 'appeal' ? 2 : 3,
      case_number: `${newStageNumber.trim()} لسنة ${newStageYear.trim()}`,
      case_year: newStageYear.trim(),
      court_name: newStageCourt.trim(),
      circuit: 'الدائرة المختصة',
      city: prevStage?.city || 'القاهرة',
      case_type: prevStage?.case_type || 'مدنية',
      case_subject: file.title,
      client_name: file.client_name,
      client_role: newStageClientRole,
      opponent_name: file.opponent_name || '',
      opponent_role: newStageOpponentRole,
      status: 'قيد النظر',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await db.cases.add(newStage);
    await db.pendingOperations.add({
      operation: 'insert_case',
      data: newStage,
      timestamp: Date.now()
    });

    setIsAddingStage(false);
    setNewStageNumber('');
    onRefreshData();
  };

  // Switch client/opponent capacity in a stage (e.g. from مستأنف to مستأنف ضده)
  const handleToggleStageRoles = async (stageId: string, currentClientRole: string) => {
    const isNowAppellee = currentClientRole === 'مستأنف';
    const updatedClient = isNowAppellee ? 'مستأنف ضده' : 'مستأنف';
    const updatedOpponent = isNowAppellee ? 'مستأنف' : 'مستأنف ضده';

    const patch = {
      client_role: updatedClient,
      opponent_role: updatedOpponent,
      updated_at: new Date().toISOString()
    };
    await db.transaction('rw', [db.cases, db.pendingOperations], async () => {
      await db.cases.update(stageId, patch);
      const updatedCase = await db.cases.get(stageId);
      if (updatedCase) await db.pendingOperations.add({ operation: 'update_case', data: updatedCase, timestamp: Date.now() });
    });

    onRefreshData();
  };

  // Handle file attachment upload locally into base64
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setUploadedFileName(selectedFile.name);
    setUploadedFileSize(selectedFile.size);
    setUploadedFileMime(selectedFile.type);

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedFileData(reader.result as string);
    };
    reader.readAsDataURL(selectedFile);
  };

  // Handle adding a document with court filing tracking
  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;

    const linkedSession = fileSessions.find((s) => s.id === docSessionId);
    const resolvedSessionDate = linkedSession ? linkedSession.session_date : (docSubmittedToCourt ? docSessionDate : undefined);

    // في سطح المكتب: يُحفظ الملف على القرص داخل مجلد المكتب (فيزامنه ميجا)، ولا يُخزَّن Base64 في القاعدة
    let savedPath: string | undefined;
    const api = window.electronAPI;
    if (api?.isElectron && api.saveDocument && uploadedFileData) {
      const res = await api.saveDocument({
        fileCode: file.file_code,
        clientName: file.client_name,
        folder: 'مستندات الموكل',
        fileName: uploadedFileName || `${docName.trim()}`,
        dataUrl: uploadedFileData
      });
      if (res?.success && res.path) savedPath = res.path;
      else alert('تعذر حفظ الملف على القرص: ' + (res?.error || 'خطأ غير معروف'));
    }

    const newDoc: CaseDocument = {
      id: `DOC-${Date.now()}`,
      office_id: file.office_id,
      legal_file_id: file.id,
      case_id: fileStages[0]?.id,
      session_id: docSessionId || undefined,
      session_date: resolvedSessionDate,
      submitted_to_court: docSubmittedToCourt,
      submission_date: docSubmittedToCourt ? (resolvedSessionDate || getTodayDateString()) : undefined,
      name: docName.trim(),
      document_type: docType,
      is_original: docIsOriginal,
      copy_type: docCopyType,
      custody_status: docSubmittedToCourt ? 'مُودع بالمحكمة بحافظة مستندات' : docCustody,
      portfolio_number: docSubmittedToCourt ? docPortfolioNumber.trim() : undefined,
      bring_to_session: docBringNext,
      paper_location: docPaperLocation.trim(),
      file_url: savedPath ? undefined : (uploadedFileData || undefined),
      file_path: savedPath,
      file_name: uploadedFileName || undefined,
      file_size: uploadedFileSize || undefined,
      mime_type: uploadedFileMime || undefined,
      notes: docNotes.trim() || undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await db.fileDocuments.add(newDoc);
    await db.pendingOperations.add({ operation: 'insert_file_document', data: newDoc, timestamp: Date.now() });
    setIsAddingDoc(false);
    setDocName('');
    setDocNotes('');
    setDocSessionId('');
    setUploadedFileData(null);
    setUploadedFileName(null);
    onRefreshData();
  };

  const handleToggleCourtSubmission = async (doc: CaseDocument) => {
    const isNowSubmitted = !doc.submitted_to_court;
    const today = getTodayDateString();
    await db.fileDocuments.update(doc.id, {
      submitted_to_court: isNowSubmitted,
      custody_status: isNowSubmitted ? 'مُودع بالمحكمة بحافظة مستندات' : 'أصل بالمكتب',
      submission_date: isNowSubmitted ? today : undefined,
      session_date: isNowSubmitted ? (doc.session_date || today) : doc.session_date,
      updated_at: new Date().toISOString()
    });
    const updated = await db.fileDocuments.get(doc.id);
    if (updated) await db.pendingOperations.add({ operation: 'update_file_document', data: updated, timestamp: Date.now() });
    onRefreshData();
  };

  const handleToggleBring = async (docId: string, currentVal: boolean) => {
    await db.fileDocuments.update(docId, {
      bring_to_session: !currentVal,
      updated_at: new Date().toISOString()
    });
    const updated = await db.fileDocuments.get(docId);
    if (updated) await db.pendingOperations.add({ operation: 'update_file_document', data: updated, timestamp: Date.now() });
    onRefreshData();
  };

  const handleUpdateCustody = async (docId: string, newCustody: string) => {
    const isCourt = newCustody.includes('المحكمة');
    await db.fileDocuments.update(docId, {
      custody_status: newCustody,
      submitted_to_court: isCourt,
      updated_at: new Date().toISOString()
    });
    const updated = await db.fileDocuments.get(docId);
    if (updated) await db.pendingOperations.add({ operation: 'update_file_document', data: updated, timestamp: Date.now() });
    onRefreshData();
  };

  const handleDeleteDocument = async (docId: string) => {
    if (confirm('هل أنت متأكد من إزالة هذا المستند من سجل الملف؟')) {
      await db.fileDocuments.delete(docId);
      onRefreshData();
    }
  };

  const docTypeLabels: Record<string, string> = {
    contract: 'عقد اتفاق / بيع',
    pleading: 'صحيفة دعوى / استئناف',
    memorandum: 'مذكرة دفاع ودفوع',
    power_of_attorney: 'توكيل رسمي موثق',
    exhibit_bundle: 'حافظة مستندات',
    receipt: 'إيصال سداد / شيك',
    expert_report: 'تقرير خبير',
    official_certificate: 'شهادة رسمية معتمدة',
    other: 'مستند رسمي آخر'
  };

  // Filtered documents
  const filteredDocs = fileDocuments.filter((d) => {
    if (docFilter === 'court') return d.submitted_to_court || d.custody_status.includes('المحكمة');
    if (docFilter === 'safe') return d.custody_status.includes('المكتب') || d.custody_status.includes('الخزينة');
    if (docFilter === 'original') return d.is_original;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A2A]/40 backdrop-blur-xs flex justify-start">
      <div
        className="w-full max-w-4xl bg-white border-l border-[#E5E1D8] h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-left duration-200"
        role="dialog"
      >
        {/* Top Header */}
        <div className="h-16 px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#0B1A2A] text-[#D3AD6E] flex items-center justify-center border border-[#D3AD6E]/40 shrink-0">
              <Scale size={20} className="text-[#D3AD6E]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm text-[#0B1A2A]">
                  {file.file_code}
                </span>
                <span className="text-xs px-1.5 py-0.2 rounded font-semibold bg-[#EAE6DE] text-[#0B1A2A]">
                  {file.file_category === 'professional' ? 'خدمي / إجرائي' : 'ملف قضائي موحد'}
                </span>
              </div>
              <span className="text-[0.8125rem] text-[#5A6472] truncate block max-w-md">
                الموكل: {file.client_name} {file.opponent_name ? `ضد ${file.opponent_name}` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                const res = await openLocalCaseFolder(file.file_code, file.client_name);
                setFolderNotification(res.message);
                setTimeout(() => setFolderNotification(null), 4000);
              }}
              className="h-8.5 px-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#0B1A2A] bg-white border border-[#D5D0C5] hover:bg-[#F3EFE6] rounded transition-colors cursor-pointer"
              title="فتح مجلد القضية المحلي في نظام فيدورا لينكس"
            >
              <FolderOpen size={13} className="text-[#D3AD6E]" />
              <span className="hidden sm:inline">المجلد المحلي</span>
            </button>

            <button
              onClick={() => setIsEditingFile(true)}
              className="h-8.5 px-3 flex items-center gap-1.5 text-xs font-bold text-[#0B1A2A] bg-white border border-[#0B1A2A] hover:bg-[#F3EFE6] rounded transition-colors cursor-pointer"
              title="تعديل اسم الموكل، الخصم، المحكمة، أو رقم الدعوى"
            >
              <Edit2 size={13} className="text-[#8A6B3A]" />
              <span>تعديل</span>
            </button>

            <button
              onClick={() => onOpenPrintPack(file.id)}
              className="h-8.5 px-3 flex items-center gap-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#16273B] rounded transition-colors cursor-pointer"
              title="طباعة أوراق القضية وتحضير الجلسات"
            >
              <Printer size={13} className="text-[#D3AD6E]" />
              <span>طباعة الحزمة (A4)</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded text-[#5A6472] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {folderNotification && (
          <div className="px-6 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
            <span>✓ {folderNotification}</span>
            <button onClick={() => setFolderNotification(null)} className="text-emerald-700 font-bold">×</button>
          </div>
        )}

        {file.file_category === 'professional' ? (
          <ServiceFileDetail
            key={file.id}
            file={file}
            stages={fileStages}
            fees={fees}
            payments={payments}
            expenses={expenses}
            onEditFile={() => setIsEditingFile(true)}
            onRefreshData={onRefreshData}
          />
        ) : (
          <>
        {/* Tab Navigation */}
        <div className="px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex gap-4 overflow-x-auto shrink-0 text-xs">
          {[
            { id: 'overview', label: 'نظرة عامة والخط الزمني' },
            { id: 'documents', label: `مستندات وأوراق الملف (${fileDocuments.length})` },
            { id: 'stages', label: `مراحل التقاضي والصفات (${fileStages.length})` },
            { id: 'sessions', label: `رول الجلسات (${fileSessions.length})` },
            { id: 'parties', label: 'الخصوم والتوكيلات' },
            { id: 'finance', label: 'الحسابات والأتعاب' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`pb-2.5 pt-2 font-bold cursor-pointer border-b-2 transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'border-[#0B1A2A] text-[#0B1A2A]'
                  : 'border-transparent text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-[#0B1A2A]">
          {/* TAB 1: Overview with Court Hearings Timeline */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* File Title and Summary */}
              <div>
                <span className="text-[0.8125rem] text-[#5A6472] block mb-1 font-semibold">
                  موضوع الملف والدعوى:
                </span>
                <h2 className="text-base font-bold text-[#0B1A2A] leading-snug">
                  {file.title}
                </h2>
                {file.description && (
                  <p className="mt-2 text-xs text-[#5A6472] leading-relaxed p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                    {file.description}
                  </p>
                )}
              </div>

              {/* Attributes Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                <div>
                  <span className="text-[#5A6472] block text-xs">الموكل الرئيسي:</span>
                  <strong className="text-sm">{file.client_name}</strong>
                  <span className="text-[0.8125rem] text-[#5A6472] block">({file.client_role || 'مدعي'})</span>
                </div>

                <div>
                  <span className="text-[#5A6472] block text-xs">الخصم المقابل:</span>
                  <strong className="text-sm text-[#A6403A]">{file.opponent_name || '—'}</strong>
                  <span className="text-[0.8125rem] text-[#5A6472] block">({file.opponent_role || 'مدعى عليه'})</span>
                  {file.opponent_national_id && (
                    <span className="text-xs text-[#5A6472] font-mono block mt-0.5">
                      الرقم القومي: {file.opponent_national_id}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[#5A6472] block text-xs">الموقف الحالي:</span>
                  <Badge variant="info">{file.status}</Badge>
                </div>

                <div className="pt-2 border-t border-[#E5E1D8]">
                  <span className="text-[#5A6472] block text-xs">هاتف الموكل:</span>
                  <span className="font-semibold tabular-nums">{file.client_phone || '—'}</span>
                </div>

                <div className="pt-2 border-t border-[#E5E1D8]">
                  <span className="text-[#5A6472] block text-xs">المرحلة الحالية:</span>
                  <strong className="text-[#0B1A2A]">
                    {fileStages[fileStages.length - 1]?.stage_kind === 'appeal'
                      ? 'الاستئناف العالي'
                      : fileStages[fileStages.length - 1]?.stage_kind === 'cassation'
                      ? 'محكمة النقض'
                      : 'محكمة أول درجة'}
                  </strong>
                </div>

                <div className="pt-2 border-t border-[#E5E1D8]">
                  <span className="text-[#5A6472] block text-xs">تاريخ القيد:</span>
                  <span className="tabular-nums font-medium">{file.opened_at}</span>
                </div>
              </div>

              {/* =========================================================================
                   تسلسل الجلسات كخط زمني قضائي (Hearings Chronology Timeline in Overview)
                 ========================================================================= */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-[#0B1A2A]" />
                    <span className="font-bold text-sm text-[#0B1A2A]">
                      تسلسل الجلسات كخط زمني قضائي ({fileSessions.length} جلسة):
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#5A6472] hidden md:inline">
                      تتبع قرارات المحكمة من الجلسة الافتتاحية وحتى الآن
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenSessionSequence(fileStages[0]?.id || '')}
                      disabled={!fileStages[0]}
                      className="px-2.5 py-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#16273B] disabled:opacity-50 disabled:cursor-not-allowed rounded flex items-center gap-1.5 cursor-pointer"
                      title="إضافة جلسة سابقة أو جلسة لاحقة لهذا الملف"
                    >
                      <Plus size={13} className="text-[#D3AD6E]" />
                      <span>إضافة تسلسل جلسات</span>
                    </button>
                  </div>
                </div>

                {fileSessions.length === 0 ? (
                  <div className="p-6 text-center text-[#5A6472] bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                    لم تُدرج جلسات لهذا الملف بعد. يمكنك إدراج جلسة من زر «+ جديد».
                  </div>
                ) : (
                  <div className="relative border-r-2 border-[#0B1A2A]/20 mr-3 pr-5 space-y-4 py-2">
                    {fileSessions.map((s, idx) => {
                      const isTodayOrFuture = s.session_date >= '2026-10-28';
                      return (
                        <div key={s.id || idx} className="relative group">
                          {/* Node Bullet */}
                          <div
                            className={`absolute -right-[27px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                              isTodayOrFuture
                                ? 'bg-[#0B1A2A] ring-4 ring-[#D3AD6E]/30 animate-pulse'
                                : 'bg-[#17734E]'
                            }`}
                          />

                          <div className="p-3.5 bg-[#FAF8F3] hover:bg-white border border-[#E5E1D8] rounded shadow-xs space-y-2 transition-all">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-xs text-[#0B1A2A] font-mono tabular-nums">
                                  {s.session_date} {s.session_time || ''}
                                </span>
                                {s.roll && (
                                  <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-white border border-[#D5D0C5] text-[#0B1A2A]">
                                    رول #{s.roll}
                                  </span>
                                )}
                                <span className="text-[0.8125rem] text-[#5A6472]">
                                  {s.court_name} {s.circuit ? `(${s.circuit})` : ''}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingSession(s)}
                                  className="px-2 py-0.5 text-xs font-bold text-[#0B1A2A] bg-white border border-[#D5D0C5] hover:bg-[#EAE6DE] rounded flex items-center gap-1 cursor-pointer transition-colors"
                                  title="تعديل تاريخ ورقم وقرار الجلسة"
                                >
                                  <Edit2 size={10} className="text-[#8A6B3A]" />
                                  <span>تعديل</span>
                                </button>
                                <Badge variant={isTodayOrFuture ? 'warning' : 'info'}>
                                  {s.case_status}
                                </Badge>
                              </div>
                            </div>

                            {/* Court Decree / Decision */}
                            <div className="text-xs">
                              <span className="text-[#5A6472] block text-xs">قرار المحكمة والتأجيل:</span>
                              <p className="font-bold text-[#0B1A2A] leading-relaxed mt-0.5">
                                {s.decision || 'حضور المرافعة وتقديم المستندات'}
                              </p>
                            </div>

                            {/* Required Action */}
                            {s.required_action && (
                              <div className="text-[0.8125rem] bg-white p-2 border border-[#E5E1D8] rounded flex items-center justify-between">
                                <div>
                                  <span className="font-semibold text-[#C2410C]">المطلوب بالجلسة: </span>
                                  <span>{s.required_action}</span>
                                </div>
                                <span className="text-xs text-[#5A6472]">
                                  المحامي: {s.responsible_name || OFFICE_INFO.lawyerName}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Case Documents Management (Enhanced with Court Filing & Local Upload) */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                <div>
                  <span className="font-bold text-sm block">مستندات وأوراق الملف وحوافظ المحكمة:</span>
                  <span className="text-[0.8125rem] text-[#5A6472]">
                    سجل حصر الأوراق المقدمة بالجلسات، الأصول المحفوظة بالخزينة، وملفات المرفقات
                  </span>
                </div>

                <button
                  onClick={() => setIsAddingDoc(true)}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#16273B] rounded flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus size={14} className="text-[#D3AD6E]" />
                  <span>+ إضافة مستند أو حافظة</span>
                </button>
              </div>

              {/* Filter Tabs for Documents */}
              <div className="flex items-center gap-2 text-xs">
                {[
                  { id: 'all' as const, label: `جميع المستندات (${fileDocuments.length})` },
                  { id: 'court' as const, label: `🏛️ قُدمت للمحكمة بالجلسات (${fileDocuments.filter(d => d.submitted_to_court || d.custody_status.includes('المحكمة')).length})` },
                  { id: 'safe' as const, label: `🔒 أصول بالخزينة (${fileDocuments.filter(d => d.custody_status.includes('المكتب') || d.custody_status.includes('الخزينة')).length})` },
                  { id: 'original' as const, label: `أصل رسمي (${fileDocuments.filter(d => d.is_original).length})` }
                ].map((ft) => (
                  <button
                    key={ft.id}
                    onClick={() => setDocFilter(ft.id)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      docFilter === ft.id
                        ? 'bg-[#0B1A2A] text-white'
                        : 'bg-white border border-[#E5E1D8] text-[#5A6472] hover:text-[#0B1A2A]'
                    }`}
                  >
                    {ft.label}
                  </button>
                ))}
              </div>

              {/* Add Document Form */}
              {isAddingDoc && (
                <form onSubmit={handleAddDocument} className="p-4 bg-[#FAF8F3] border-2 border-[#0B1A2A] rounded space-y-3.5">
                  <div className="flex items-center justify-between pb-1 border-b border-[#E5E1D8]">
                    <span className="font-bold text-xs text-[#0B1A2A]">إدراج مستند أو حافظة أوراق جديدة:</span>
                    <span className="text-xs text-[#5A6472]">محفوظ محلياً في قاعدة بيانات المكتب</span>
                  </div>
                  
                  <div>
                    <label className="block text-[0.8125rem] font-semibold mb-1">
                      اسم وتوصيف المستند <span className="text-[#A6403A]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: أصل عقد الإيجار المحرر في 1-5-2021 أو إيصال أمانة بمبلغ 500 ألف"
                      value={docName}
                      onChange={(e) => setDocName(e.target.value)}
                      className="w-full h-8 px-2.5 bg-white border border-[#D5D0C5] rounded focus:border-[#0B1A2A] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">نوع المستند:</label>
                      <select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as any)}
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs"
                      >
                        {Object.entries(docTypeLabels).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">الصفة المادية:</label>
                      <select
                        value={docCopyType}
                        onChange={(e) => {
                          const val = e.target.value as CaseDocument['copy_type'];
                          setDocCopyType(val);
                          setDocIsOriginal(val === 'original');
                        }}
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs font-semibold"
                      >
                        <option value="original">أصل رسمي (Original)</option>
                        <option value="official_copy">صورة رسمية معتمدة (طبق الأصل)</option>
                        <option value="photocopy">صورة ضوئية (Photocopy)</option>
                        <option value="carbon_copy">صورة كربونية</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">مكان الحفظ بالخزينة:</label>
                      <input
                        type="text"
                        value={docPaperLocation}
                        onChange={(e) => setDocPaperLocation(e.target.value)}
                        placeholder="الخزينة - الدرج 2 - دوسيه 4"
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs"
                      />
                    </div>
                  </div>

                  {/* Linked Session Selector */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">
                        الجلسة المرتبطة بالمستند (اختياري):
                      </label>
                      <select
                        value={docSessionId}
                        onChange={(e) => {
                          const sid = e.target.value;
                          setDocSessionId(sid);
                          const sess = fileSessions.find((s) => s.id === sid);
                          if (sess) {
                            setDocSessionDate(sess.session_date);
                          }
                        }}
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs"
                      >
                        <option value="">-- مستند عام للملف (غير مقيد بجلسة) --</option>
                        {fileSessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            جلسة {s.session_date} {s.roll ? `(رول #${s.roll})` : ''} - {s.court_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">حالة الحيازة الافتراضية:</label>
                      <select
                        value={docCustody}
                        onChange={(e) => setDocCustody(e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs"
                      >
                        <option value="أصل بالمكتب">محفوظ بخزينة المكتب</option>
                        <option value="صورة بالمكتب">صورة ضوئية بالمكتب</option>
                        <option value="مُودع بالمحكمة بحافظة مستندات">مُودع بالمحكمة بحافظة مستندات</option>
                        <option value="سُلّم للمحضرين">سُلّم لقلم المحضرين</option>
                      </select>
                    </div>
                  </div>

                  {/* Court Submission Checkbox & Specifics */}
                  <div className="p-3 bg-white border border-[#E5E1D8] rounded space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={docSubmittedToCourt}
                        onChange={(e) => {
                          setDocSubmittedToCourt(e.target.checked);
                          if (e.target.checked && docCustody !== 'مُودع بالمحكمة بحافظة مستندات') {
                            setDocCustody('مُودع بالمحكمة بحافظة مستندات');
                          }
                        }}
                        className="accent-[#0B1A2A] rounded w-4 h-4"
                      />
                      <strong className="text-xs text-[#0B1A2A]">
                        تم تقديم هذا المستند للمحكمة طي حافظة مستندات بالجلسة
                      </strong>
                    </label>

                    {docSubmittedToCourt && (
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E5E1D8]">
                        <div>
                          <label className="block text-xs font-semibold text-[#5A6472] mb-1">
                            تاريخ الجلسة التي قُدم فيها المستند:
                          </label>
                          <input
                            type="date"
                            value={docSessionDate}
                            onChange={(e) => setDocSessionDate(e.target.value)}
                            className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs font-mono font-bold"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#5A6472] mb-1">
                            رقم المستند بالحافظة وبيانها:
                          </label>
                          <input
                            type="text"
                            value={docPortfolioNumber}
                            onChange={(e) => setDocPortfolioNumber(e.target.value)}
                            placeholder="مثال: مستند رقم 1 بحافظة جلسة 29-10-2026"
                            className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded text-xs font-semibold"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Local File Attachment */}
                  <div className="p-3 bg-white border border-[#E5E1D8] rounded space-y-2">
                    <label className="block text-[0.8125rem] font-bold text-[#0B1A2A]">
                      إرفاق نسخة إلكترونية أو صورة ضوئية (PDF أو صورة):
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="file"
                        accept=".pdf,image/*,.doc,.docx"
                        onChange={handleFileUpload}
                        className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[#0B1A2A] file:text-white hover:file:bg-[#16273B] cursor-pointer"
                      />
                      {uploadedFileName && (
                        <span className="text-[0.8125rem] text-[#17734E] font-medium flex items-center gap-1">
                          <CheckCircle2 size={13} />
                          <span>تم تجهيز: {uploadedFileName}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E5E1D8]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={docBringNext}
                        onChange={(e) => setDocBringNext(e.target.checked)}
                        className="accent-[#0B1A2A] rounded"
                      />
                      <span className="text-[0.8125rem] font-bold text-[#C2410C]">
                        ⚠ مطلوب حمله وإحضاره في الجلسة القادمة
                      </span>
                    </label>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsAddingDoc(false)}
                        className="px-3 py-1 bg-white border border-[#E5E1D8] rounded text-xs cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 font-bold text-white bg-[#0B1A2A] hover:bg-[#16273B] rounded text-xs cursor-pointer"
                      >
                        حفظ المستند بالسجل
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Documents List */}
              {filteredDocs.length === 0 ? (
                <div className="py-12 text-center text-[#5A6472] bg-[#FBFAF7] rounded border border-[#E5E1D8] space-y-2">
                  <FileText size={28} className="mx-auto text-[#8CA0B5]" />
                  <p>لا توجد مستندات تطابق هذا التصنيف حالياً.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-4 bg-white border border-[#E5E1D8] hover:border-[#0B1A2A]/40 rounded shadow-xs space-y-2.5 transition-all"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded bg-[#FBFAF7] border border-[#E5E1D8] flex items-center justify-center text-[#0B1A2A] shrink-0 mt-0.5">
                            <Paperclip size={16} />
                          </div>
                          <div>
                            <strong className="text-sm text-[#0B1A2A] block leading-snug">
                              {doc.name}
                            </strong>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-xs px-1.5 py-0.2 rounded font-semibold bg-[#FBFAF7] border border-[#E5E1D8] text-[#5A6472]">
                                {docTypeLabels[doc.document_type] || doc.document_type}
                              </span>

                              {/* Document Type (Original vs Copy) */}
                              {doc.is_original ? (
                                <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-[#FEF2F2] text-[#A6403A] border border-[#FEE2E2]">
                                  أصل رسمي
                                </span>
                              ) : (
                                <span className="text-xs font-medium px-1.5 py-0.2 rounded bg-[#F3EFE6] text-[#5A6472]">
                                  {doc.copy_type === 'official_copy' ? 'صورة رسمية معتمدة' : 'صورة ضوئية'}
                                </span>
                              )}

                              {/* Addition Date */}
                              <span className="text-xs text-[#5A6472] tabular-nums">
                                تاريخ الإضافة: {doc.created_at ? new Date(doc.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric' }) : '29-10-2026'}
                              </span>

                              {/* Associated Session */}
                              {doc.session_date ? (
                                <span className="text-xs font-bold px-2 py-0.2 rounded bg-[#EFF6FF] text-[#1E40AF] border border-[#DBEAFE] flex items-center gap-1">
                                  <span>⚖️ مرتبطة بجلسة:</span>
                                  <span className="tabular-nums font-mono">{doc.session_date}</span>
                                </span>
                              ) : (
                                <span className="text-xs text-[#8CA0B5]">
                                  (غير مقيد بجلسة محددة)
                                </span>
                              )}

                              {/* Court Submission Status */}
                              {doc.submitted_to_court ? (
                                <span className="text-xs font-bold px-2 py-0.2 rounded bg-[#ECFDF5] text-[#17734E] border border-[#A7F3D0] flex items-center gap-1">
                                  <span>🏛️ قُدم للمحكمة</span>
                                  {doc.submission_date && <span className="tabular-nums">({doc.submission_date})</span>}
                                </span>
                              ) : (
                                <span className="text-xs font-medium px-1.5 py-0.2 rounded bg-[#FAF8F3] text-[#5A6472] border border-[#E5E1D8]">
                                  🔒 لم يُقدم للمحكمة بعد
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Top Action Buttons */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(doc.file_url || doc.file_path) && (
                            <button
                              onClick={() => (doc.file_path && window.electronAPI?.openFile ? window.electronAPI.openFile(doc.file_path) : setPreviewDoc(doc))}
                              className="px-2.5 py-1 text-xs font-bold text-[#0B1A2A] bg-[#FAF8F3] hover:bg-[#EAE6DE] border border-[#D5D0C5] rounded flex items-center gap-1 cursor-pointer"
                              title="عرض المستند المحفوظ محلياً"
                            >
                              <Eye size={13} className="text-[#0B1A2A]" />
                              <span>معاينة وفتح</span>
                            </button>
                          )}

                          <button
                            onClick={() => handleDeleteDocument(doc.id)}
                            className="p-1.5 text-[#A6403A] hover:bg-[#FEE2E2] rounded transition-colors cursor-pointer"
                            title="حذف المستند من السجل"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Details row: Submission & Custody */}
                      <div className="p-2.5 bg-[#FBFAF7] border border-[#E5E1D8] rounded text-[0.8125rem] grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div>
                          <span className="text-[#5A6472]">حالة الحيازة: </span>
                          <strong className="text-[#0B1A2A]">{doc.custody_status}</strong>
                          {doc.paper_location && (
                            <span className="text-[#5A6472] block text-xs">
                              مكان الحفظ: {doc.paper_location}
                            </span>
                          )}
                        </div>

                        <div>
                          {doc.portfolio_number ? (
                            <div>
                              <span className="text-[#5A6472]">بيان الحافظة: </span>
                              <strong className="text-[#0B1A2A]">{doc.portfolio_number}</strong>
                            </div>
                          ) : (
                            <span className="text-neutral-500 text-xs">لم يُقيد برقم حافظة بعد</span>
                          )}
                          {doc.notes && (
                            <div className="text-xs text-[#5A6472] mt-0.5">{doc.notes}</div>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between text-[0.8125rem] pt-1">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleToggleCourtSubmission(doc)}
                            className={`text-xs font-bold px-2.5 py-1 rounded cursor-pointer border transition-colors ${
                              doc.submitted_to_court
                                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                                : 'bg-[#0B1A2A] text-white hover:bg-[#16273B] border-[#0B1A2A]'
                            }`}
                          >
                            {doc.submitted_to_court ? '✓ مُودع بالمحكمة (اضغط للاسترداد)' : '🏛️ إثبات تقديمه للمحكمة الآن'}
                          </button>

                          <button
                            onClick={() => handleToggleBring(doc.id, doc.bring_to_session)}
                            className={`text-xs font-bold px-2 py-0.5 rounded cursor-pointer border ${
                              doc.bring_to_session
                                ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FFEDD5]'
                                : 'bg-white text-[#5A6472] border-[#E5E1D8]'
                            }`}
                          >
                            {doc.bring_to_session ? '✓ مطلوب بالجلسة القادمة' : '+ تعليم للإحضار بالجلسة'}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#5A6472]">تغيير الحيازة:</span>
                          <select
                            value={doc.custody_status}
                            onChange={(e) => handleUpdateCustody(doc.id, e.target.value)}
                            className="h-6 px-1.5 text-xs bg-white border border-[#D5D0C5] rounded font-medium text-[#0B1A2A]"
                          >
                            <option value="أصل بالمكتب">محفوظ بخزينة المكتب</option>
                            <option value="صورة بالمكتب">صورة بالمكتب</option>
                            <option value="مُودع بالمحكمة بحافظة مستندات">مُودع بالمحكمة بحافظة مستندات</option>
                            <option value="سُلّم للمحضرين">سُلّم لقلم المحضرين</option>
                            <option value="مسترد من المحكمة">مسترد من المحكمة بمحضر</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Litigation Stages with Role Evolution (تغير صفة الموكل في الاستئناف والنقض) */}
          {activeTab === 'stages' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                <div>
                  <span className="font-bold text-sm block">تسلسل درجات التقاضي وتغير صفات الأطراف:</span>
                  <span className="text-[0.8125rem] text-[#5A6472]">
                    (قد يتغير الموكل من مدعٍ بأول درجة إلى مستأنف ضده أو مطعون ضده بالاستئناف والنقض)
                  </span>
                </div>
                <button
                  onClick={() => setIsAddingStage(true)}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#16273B] rounded flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={14} className="text-[#D3AD6E]" />
                  <span>+ قيد مرحلة جديدة</span>
                </button>
              </div>

              {/* Add Stage Form */}
              {isAddingStage && (
                <form onSubmit={handleCreateStage} className="p-4 bg-[#FAF8F3] border border-[#0B1A2A] rounded space-y-3">
                  <span className="font-bold text-xs text-[#0B1A2A] block">قيد مرحلة استئناف أو نقض جديدة:</span>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">نوع المرحلة</label>
                      <select
                        value={newStageKind}
                        onChange={(e) => {
                          const kind = e.target.value as any;
                          setNewStageKind(kind);
                          if (kind === 'appeal') {
                            setNewStageCourt('محكمة استئناف القاهرة');
                            setNewStageClientRole('مستأنف ضده');
                            setNewStageOpponentRole('مستأنف');
                          } else if (kind === 'cassation') {
                            setNewStageCourt('محكمة النقض بالقاهرة');
                            setNewStageClientRole('مطعون ضده');
                            setNewStageOpponentRole('طاعن');
                          }
                        }}
                        className="w-full h-8 px-2 bg-white border border-[#E5E1D8] rounded text-xs"
                      >
                        <option value="appeal">استئناف عالي</option>
                        <option value="cassation">محكمة النقض</option>
                        <option value="opposition">معارضة استئنافية</option>
                        <option value="enforcement">تنفيذ وإشكالات</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">المحكمة</label>
                      <input
                        type="text"
                        value={newStageCourt}
                        onChange={(e) => setNewStageCourt(e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#E5E1D8] rounded text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">رقم القضية</label>
                      <input
                        type="text"
                        required
                        placeholder="مثال: 512"
                        value={newStageNumber}
                        onChange={(e) => setNewStageNumber(e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#E5E1D8] rounded text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-semibold mb-1">السنة القضائية</label>
                      <input
                        type="text"
                        value={newStageYear}
                        onChange={(e) => setNewStageYear(e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#E5E1D8] rounded text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Legal Capacities in this stage */}
                  <div className="p-3 bg-white border border-[#E5E1D8] rounded grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[0.8125rem] font-bold text-[#0B1A2A] mb-1">
                        صفة الموكل في هذه المرحلة:
                      </label>
                      <select
                        value={newStageClientRole}
                        onChange={(e) => setNewStageClientRole(e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded font-bold"
                      >
                        <option value="مستأنف">مستأنف (رافع الاستئناف)</option>
                        <option value="مستأنف ضده">مستأنف ضده (المرفوع ضده الاستئناف)</option>
                        <option value="طاعن">طاعن (بالنقض)</option>
                        <option value="مطعون ضده">مطعون ضده (بالنقض)</option>
                        <option value="مدعي">مدعي</option>
                        <option value="مدعى عليه">مدعى عليه</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.8125rem] font-bold text-[#0B1A2A] mb-1">
                        صفة الخصم المقابل:
                      </label>
                      <select
                        value={newStageOpponentRole}
                        onChange={(e) => setNewStageOpponentRole(e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#D5D0C5] rounded font-bold"
                      >
                        <option value="مستأنف">مستأنف</option>
                        <option value="مستأنف ضده">مستأنف ضده</option>
                        <option value="طاعن">طاعن</option>
                        <option value="مطعون ضده">مطعون ضده</option>
                        <option value="مدعى عليه">مدعى عليه</option>
                        <option value="مدعي">مدعي</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E1D8]">
                    <button
                      type="button"
                      onClick={() => setIsAddingStage(false)}
                      className="px-3 py-1 bg-white border border-[#E5E1D8] rounded text-xs cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 font-bold text-white bg-[#0B1A2A] rounded text-xs cursor-pointer"
                    >
                      حفظ المرحلة
                    </button>
                  </div>
                </form>
              )}

              {/* Existing Stages List */}
              <div className="space-y-3">
                {fileStages.map((st, i) => (
                  <div
                    key={st.id}
                    className="p-4 bg-white border border-[#E5E1D8] rounded space-y-3 relative"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#0B1A2A] text-white flex items-center justify-center text-xs font-bold">
                          {i + 1}
                        </span>
                        <span className="font-bold text-sm text-[#0B1A2A]">
                          {st.stage_kind === 'appeal'
                            ? 'محكمة الاستئناف العالي'
                            : st.stage_kind === 'cassation'
                            ? 'محكمة النقض'
                            : 'محكمة أول درجة'}
                        </span>
                        <span className="text-xs text-[#5A6472] font-mono tabular-nums font-bold">
                          ({st.case_number})
                        </span>
                      </div>
                      <Badge variant="info">{st.status}</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[0.8125rem] text-[#5A6472]">
                      <div>المحكمة: <strong className="text-[#0B1A2A]">{st.court_name}</strong></div>
                      <div>الدائرة: <span>{st.circuit}</span></div>
                    </div>

                    {/* Stage Parties Capacities & Quick Switcher */}
                    <div className="p-2.5 bg-[#FBFAF7] border border-[#E5E1D8] rounded flex items-center justify-between text-xs">
                      <div className="flex items-center gap-4">
                        <div>
                          <span className="text-[#5A6472] text-xs block">الموكل:</span>
                          <span className="font-bold text-[#0B1A2A]">{st.client_name}</span>
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-[#FAF8F3] border border-[#D5D0C5] text-[#0B1A2A] mr-1.5">
                            {st.client_role}
                          </span>
                        </div>

                        <div>
                          <span className="text-[#5A6472] text-xs block">الخصم:</span>
                          <span className="font-bold text-[#A6403A]">{st.opponent_name || '—'}</span>
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-[#FEF2F2] border border-[#FEE2E2] text-[#A6403A] mr-1.5">
                            {st.opponent_role}
                          </span>
                        </div>
                      </div>

                      {/* Quick toggle capacity for appeals */}
                      {st.stage_kind === 'appeal' && (
                        <button
                          onClick={() => handleToggleStageRoles(st.id, st.client_role)}
                          className="px-2 py-1 text-[0.8125rem] font-bold bg-white hover:bg-[#EAE6DE] border border-[#D5D0C5] rounded flex items-center gap-1 cursor-pointer transition-colors"
                          title="تبديل صفة الموكل بين مستأنف ومستأنف ضده"
                        >
                          <RefreshCw size={12} className="text-[#0B1A2A]" />
                          <span>تبديل الصفة ({st.client_role === 'مستأنف' ? 'اجعله مستأنف ضده' : 'اجعله مستأنف'})</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: Court Sessions */}
          {activeTab === 'sessions' && (
            <div className="space-y-4">
              <span className="font-bold text-sm block">جدول جلسات المحكمة:</span>
              <div className="space-y-3">
                {fileSessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Clock size={13} className="text-[#5A6472]" />
                        <strong className="text-xs tabular-nums text-[#0B1A2A]">
                          {session.session_date} {session.session_time || ''}
                        </strong>
                        {session.roll && (
                          <span className="px-1.5 py-0.2 bg-white border border-[#E5E1D8] rounded text-xs font-bold">
                            رول #{session.roll}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSession(session)}
                          className="px-2 py-0.5 text-[0.8125rem] font-bold text-[#0B1A2A] bg-white border border-[#D5D0C5] hover:bg-[#EAE6DE] rounded flex items-center gap-1 cursor-pointer transition-colors"
                          title="تعديل تاريخ ورقم وقرار الجلسة"
                        >
                          <Edit2 size={11} className="text-[#8A6B3A]" />
                          <span>تعديل الجلسة</span>
                        </button>
                        <Badge variant="info">{session.case_status}</Badge>
                      </div>
                    </div>

                    <div>
                      <span className="text-[#5A6472] block text-xs">قرار الجلسة:</span>
                      <p className="font-medium text-[#0B1A2A]">{session.decision || 'لا يوجد قرار مسجل'}</p>
                    </div>

                    {session.required_action && (
                      <div className="text-[0.8125rem] text-[#C2410C]">
                        المطلوب: {session.required_action}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: Parties & POA */}
          {activeTab === 'parties' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-3">
                <span className="font-bold text-xs text-[#0B1A2A] block">بيانات الموكلين المسجلين:</span>
                <div className="space-y-2">
                  {fileParties.filter((p) => p.party_type === 'client').map((client) => (
                    <div key={client.id} className="p-3 bg-white border border-[#E5E1D8] rounded grid grid-cols-2 gap-2 text-xs">
                      <div>الاسم: <strong>{client.name}</strong> ({client.role})</div>
                      <div>الهاتف: <span className="tabular-nums font-mono">{client.phone}</span></div>
                      <div>الرقم القومي: <span className="font-mono">{client.national_id || '—'}</span></div>
                      <div>التوكيل: <strong>{client.power_of_attorney_number ? `${client.power_of_attorney_number} لسنة ${client.power_of_attorney_year || '2026'}` : '—'}</strong></div>
                      <div className="col-span-2 text-[0.8125rem] text-[#5A6472]">مكتب التوثيق: {client.notary_office || '—'} · العنوان: {client.address || '—'}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-[#FEF2F2] border border-[#FEE2E2] rounded space-y-3">
                <span className="font-bold text-xs text-[#A6403A] block">بيانات الخصوم والوكلاء:</span>
                <div className="space-y-2">
                  {fileParties.filter((p) => p.party_type === 'opponent').map((opp) => (
                    <div key={opp.id} className="p-3 bg-white border border-[#E5E1D8] rounded grid grid-cols-2 gap-2 text-xs">
                      <div>الاسم: <strong className="text-[#A6403A]">{opp.name}</strong> ({opp.role})</div>
                      <div>الهاتف: <span className="tabular-nums font-mono">{opp.phone || file.opponent_phone || '—'}</span></div>
                      <div>الرقم القومي: <span className="font-mono">{opp.national_id || file.opponent_national_id || '—'}</span></div>
                      <div>العنوان / الإعلان: <span className="text-[#5A6472]">{opp.address || file.opponent_address || '—'}</span></div>
                      <div className="col-span-2">محامي الخصم: <span className="font-medium">{opp.notes || '—'}</span></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: Finance */}
          {activeTab === 'finance' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#0B1A2A] text-white rounded text-center space-y-1">
                <span className="text-xs text-[#D3AD6E]">الموقف المالي الإجمالي</span>
                <div className="text-xl font-bold tabular-nums">
                  {totalAgreed.toLocaleString('ar-EG')} <span className="text-xs font-normal">ج.م متفق عليه</span>
                </div>
                <div className="text-xs text-[#A2B4C7]">
                  المستلم: {totalPaid.toLocaleString('ar-EG')} ج.م · المتبقي: {remaining.toLocaleString('ar-EG')} ج.م
                </div>
              </div>

              <span className="font-bold text-xs block">سجل المقبوضات والمصروفات:</span>
              <div className="space-y-2">
                {filePayments.map((p) => (
                  <div key={p.id} className="p-2.5 bg-[#F0FDF4] border border-[#DCFCE7] rounded flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-[#17734E] block">+{p.amount.toLocaleString('ar-EG')} ج.م</span>
                      <span className="text-xs text-[#5A6472]">{p.note || 'دفعة أتعاب'}</span>
                    </div>
                    <span className="font-mono text-xs text-[#5A6472]">{p.date}</span>
                  </div>
                ))}

                {fileExpenses.map((e) => (
                  <div key={e.id} className="p-2.5 bg-[#FEF2F2] border border-[#FEE2E2] rounded flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-[#A6403A] block">-{e.amount.toLocaleString('ar-EG')} ج.م</span>
                      <span className="text-xs text-[#5A6472]">{e.category}</span>
                    </div>
                    <span className="font-mono text-xs text-[#5A6472]">{e.date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

          </>
        )}

        {/* Footer */}
        <div className="h-14 px-6 border-t border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between shrink-0">
          <span className="text-[0.8125rem] text-[#5A6472]">
            رقم الملف المعتمد: <strong className="font-mono text-[#0B1A2A]">{file.file_code}</strong>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-[#0B1A2A] bg-white border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>

      {/* Local Document Viewer Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E1D8]">
              <div>
                <strong className="text-sm text-[#0B1A2A] block">{previewDoc.name}</strong>
                <span className="text-xs text-[#5A6472]">
                  {previewDoc.custody_status} · {previewDoc.is_original ? 'أصل رسمي' : 'صورة ضوئية'}
                </span>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded text-[#5A6472] hover:bg-[#F3EFE6]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto flex items-center justify-center bg-[#FBFAF7] p-4 rounded border border-[#E5E1D8]">
              {previewDoc.file_url ? (
                previewDoc.mime_type?.startsWith('image/') || previewDoc.file_url.startsWith('data:image/') ? (
                  <img
                    src={previewDoc.file_url}
                    alt={previewDoc.name}
                    className="max-h-[50vh] max-w-full object-contain rounded shadow-xs"
                  />
                ) : (
                  <div className="text-center space-y-3 py-6">
                    <FileText size={48} className="mx-auto text-[#0B1A2A]" />
                    <p className="text-xs text-[#5A6472]">
                      المستند محفوظ محلياً: {previewDoc.file_name || 'ملف رقمي'}
                    </p>
                    <a
                      href={previewDoc.file_url}
                      download={previewDoc.file_name || `${previewDoc.name}.pdf`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B1A2A] text-white rounded text-xs font-bold"
                    >
                      <Download size={14} />
                      <span>تنزيل وفتح الملف كاملاً</span>
                    </a>
                  </div>
                )
              ) : (
                <div className="py-8 text-center text-[#5A6472]">
                  <FileText size={32} className="mx-auto mb-2 text-[#8CA0B5]" />
                  <span>لا يوجد ملف إلكتروني مرفق مع هذا السند الورقي. مكان الحفظ: {previewDoc.paper_location || 'الخزينة'}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[0.8125rem] text-[#5A6472]">
                {previewDoc.portfolio_number ? `بيان المحكمة: ${previewDoc.portfolio_number}` : 'مستند محفوظ بالملف'}
              </span>
              <button
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-1.5 text-xs font-bold bg-[#0B1A2A] text-white rounded"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit File and Primary Case Modal */}
      <EditFileModal
        isOpen={isEditingFile}
        onClose={() => setIsEditingFile(false)}
        file={file}
        primaryCase={fileStages[0] || null}
        onSaved={onRefreshData}
      />

      {/* Edit Session Modal */}
      <EditSessionModal
        isOpen={editingSession !== null}
        onClose={() => setEditingSession(null)}
        session={editingSession}
        onSaved={onRefreshData}
      />
    </div>
  );
};
