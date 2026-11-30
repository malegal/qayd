import React, { useState, useEffect } from 'react';
import {
  LegalFile,
  CaseStage,
  CourtSession,
  CaseParty,
  FeeRecord,
  LegalDeadline,
  OFFICE_INFO,
  db,
  getTodayDateString,
  PARTY_ROLES
} from '../db/dexieDb';
import { ParsedClientIntake } from '../services/intakeParser';
import { FeeEstimateResult } from '../services/feeCalculator';
import { DEADLINE_PRESETS, addDaysToDate } from '../services/deadlinesEngine';
import {
  X,
  Plus,
  Scale,
  Calendar,
  DollarSign,
  FileText,
  Hourglass,
  Sparkles,
  UserPlus,
  Trash2,
  Users
} from 'lucide-react';

interface ClientEntry {
  id: string;
  name: string;
  role: string;
  phone: string;
  nationalId: string;
  address: string;
  email: string;
  poaNumber: string;
  poaYear: string;
  poaNotaryOffice: string;
  poaType: string;
}

interface OpponentEntry {
  id: string;
  name: string;
  role: string;
  opponentLawyer: string;
  nationalId: string;
  phone: string;
  address: string;
  email: string;
}

interface CreateDocketModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'case' | 'service' | 'session' | 'deadline' | 'expense';
  prefilledIntake?: ParsedClientIntake | null;
  prefilledFee?: FeeEstimateResult | null;
  initialCaseId?: string | null;
  initialSessionRecordType?: 'upcoming' | 'historical';
  cases: CaseStage[];
  files: LegalFile[];
  onRefreshData: () => void;
}

export const CreateDocketModal: React.FC<CreateDocketModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'case',
  prefilledIntake,
  prefilledFee,
  initialCaseId,
  initialSessionRecordType = 'upcoming',
  cases,
  files,
  onRefreshData
}) => {
  const [activeTab, setActiveTab] = useState<'case' | 'service' | 'session' | 'deadline' | 'expense'>(initialTab);

  // Close immediately on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Multiple Clients State
  const [clients, setClients] = useState<ClientEntry[]>([
    {
      id: 'c-1',
      name: '',
      role: 'مدعي',
      phone: '',
      nationalId: '',
      address: '',
      email: '',
      poaNumber: '',
      poaYear: '2026',
      poaNotaryOffice: '',
      poaType: 'عام قضايا'
    }
  ]);

  // Multiple Opponents State
  const [opponents, setOpponents] = useState<OpponentEntry[]>([
    {
      id: 'o-1',
      name: '',
      role: 'مدعى عليه',
      opponentLawyer: '',
      nationalId: '',
      phone: '',
      address: '',
      email: ''
    }
  ]);

  // Case & Court Fields
  const [title, setTitle] = useState('');
  const [caseSubject, setCaseSubject] = useState('');
  const [caseType, setCaseType] = useState('مدنية');
  const [stageKind, setStageKind] = useState<CaseStage['stage_kind']>('first_instance');
  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [city, setCity] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [caseYear, setCaseYear] = useState(String(new Date().getFullYear()));
  const [importance, setImportance] = useState('normal');
  const [caseNotes, setCaseNotes] = useState('');
  const [alertNotes, setAlertNotes] = useState('');

  // ملف إجرائي (جهة إدارية): نصوص حرة
  const [requestedWork, setRequestedWork] = useState('');
  const [requiredDocs, setRequiredDocs] = useState('');
  const [requiredProcedures, setRequiredProcedures] = useState('');

  // Initial Hearing Session
  const [firstSessionDate, setFirstSessionDate] = useState('');
  const [firstSessionIsHistorical, setFirstSessionIsHistorical] = useState(false);
  const [firstSessionTime, setFirstSessionTime] = useState('09:30');
  const [firstSessionRoll, setFirstSessionRoll] = useState('');
  const [firstSessionRequired, setFirstSessionRequired] = useState('');
  const [firstSessionRequiredWhen, setFirstSessionRequiredWhen] = useState<'before' | 'after'>('before');

  // Retainer Fees & Initial Expenses
  const [agreedFee, setAgreedFee] = useState('');
  const [paidAdvance, setPaidAdvance] = useState('');
  const [feeNotes, setFeeNotes] = useState('');
  const [initialExpense, setInitialExpense] = useState('');
  const [initialExpenseCat, setInitialExpenseCat] = useState('رسوم قضائية ودمغات قيد');

  // Single Session Tab
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [sessionDate, setSessionDate] = useState('');
  const [sessionTime, setSessionTime] = useState('09:30');
  const [sessionRoll, setSessionRoll] = useState('');
  const [sessionDecision, setSessionDecision] = useState('');
  const [sessionRequired, setSessionRequired] = useState('');
  const [sessionRecordType, setSessionRecordType] = useState<'upcoming' | 'historical'>('upcoming');

  // Single Deadline Tab
  const [deadlinePreset, setDeadlinePreset] = useState('appeal');
  const [deadlineStartDate, setDeadlineStartDate] = useState(getTodayDateString());

  // Single Expense Tab
  const [standaloneExpenseAmount, setStandaloneExpenseAmount] = useState('');
  const [standaloneExpenseDate, setStandaloneExpenseDate] = useState(getTodayDateString());
  const [standaloneExpenseCat, setStandaloneExpenseCat] = useState('رسوم قضائية ودمغات');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (isOpen && initialCaseId) {
      setActiveTab('session');
      setSelectedCaseId(initialCaseId);
      setSessionRecordType(initialSessionRecordType);
    }
  }, [isOpen, initialCaseId, initialSessionRecordType]);

  useEffect(() => {
    if (prefilledIntake) {
      setClients([
        {
          id: 'c-1',
          name: prefilledIntake.clientName || '',
          role: prefilledIntake.clientRole || 'مدعي',
          phone: prefilledIntake.clientPhone || '',
          nationalId: prefilledIntake.clientNationalId || '',
          address: prefilledIntake.clientAddress || '',
          email: prefilledIntake.clientEmail || '',
          poaNumber: prefilledIntake.poaNumber || '',
          poaYear: prefilledIntake.poaYear || '2026',
          poaNotaryOffice: prefilledIntake.poaNotaryOffice || '',
          poaType: prefilledIntake.poaType || 'عام قضايا'
        }
      ]);

      setOpponents([
        {
          id: 'o-1',
          name: prefilledIntake.opponentName || '',
          role: 'مدعى عليه',
          opponentLawyer: '',
          nationalId: '',
          phone: prefilledIntake.opponentPhone || '',
          address: prefilledIntake.opponentAddress || '',
          email: ''
        }
      ]);

      if (prefilledIntake.title) setTitle(prefilledIntake.title);
      if (prefilledIntake.subject) setCaseSubject(prefilledIntake.subject);
      if (prefilledIntake.courtName) setCourtName(prefilledIntake.courtName);
    }
  }, [prefilledIntake]);

  useEffect(() => {
    if (prefilledFee) {
      setAgreedFee(String(prefilledFee.suggestedFee));
      setPaidAdvance(String(prefilledFee.advancePayment));
      setFeeNotes(prefilledFee.paymentPlan);
    }
  }, [prefilledFee]);

  if (!isOpen) return null;

  // Add extra Client row
  const handleAddClientRow = () => {
    setClients((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        name: '',
        role: prev[0]?.role || 'مدعي',
        phone: '',
        nationalId: '',
        address: prev[0]?.address || '',
        email: '',
        poaNumber: '',
        poaYear: '2026',
        poaNotaryOffice: prev[0]?.poaNotaryOffice || '',
        poaType: 'عام قضايا'
      }
    ]);
  };

  const handleRemoveClientRow = (id: string) => {
    if (clients.length <= 1) return;
    setClients((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdateClient = (id: string, field: keyof ClientEntry, val: string) => {
    setClients((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: val } : c)));
  };

  // Add extra Opponent row
  const handleAddOpponentRow = () => {
    setOpponents((prev) => [
      ...prev,
      {
        id: `o-${Date.now()}`,
        name: '',
        role: prev[0]?.role || 'مدعى عليه',
        opponentLawyer: '',
        nationalId: '',
        phone: '',
        address: '',
        email: ''
      }
    ]);
  };

  const handleRemoveOpponentRow = (id: string) => {
    if (opponents.length <= 1) return;
    setOpponents((prev) => prev.filter((o) => o.id !== id));
  };

  const handleUpdateOpponent = (id: string, field: keyof OpponentEntry, val: string) => {
    setOpponents((prev) => prev.map((o) => (o.id === id ? { ...o, [field]: val } : o)));
  };

  // Generate unique valid MJ file code: MJ-26-XXXXX-XXXX
  const generateMJCode = () => {
    const yr = '26';
    const randNum = String(Math.floor(10000 + Math.random() * 90000));
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randCode = '';
    for (let i = 0; i < 4; i++) {
      randCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `MJ-${yr}-${randNum}-${randCode}`;
  };

  const handleCreateCaseDocket = async (e: React.FormEvent) => {
    e.preventDefault();
    const primaryClient = clients[0];
    const isProcedural = activeTab === 'service';
    if (!primaryClient || !primaryClient.name.trim() || !title.trim()) {
      alert('يرجى إدخال اسم الموكل الأول وعنوان الملف كحقول إلزامية');
      return;
    }
    if (isProcedural && !opponents[0]?.name.trim()) {
      alert('يرجى إدخال اسم الجهة الإدارية');
      return;
    }

    const fileCode = generateMJCode();
    const now = new Date().toISOString();
    const today = getTodayDateString();
    const fileId = `LF-${Date.now()}`;
    const caseId = `CASE-${Date.now()}`;
    const sessionId = `SESS-${Date.now()}`;
    const allClientNames = clients.map((c) => c.name.trim()).filter(Boolean).join(' و ');
    const allOpponentNames = opponents.map((o) => o.name.trim()).filter(Boolean).join(' و ');

    const legalFile: LegalFile = {
      id: fileId,
      office_id: OFFICE_INFO.id,
      file_code: fileCode,
      file_type: isProcedural ? 'procedural' : 'judicial',
      file_category: isProcedural ? 'professional' : 'judicial',
      title: title.trim(),
      status: 'in_progress',
      client_name: allClientNames,
      client_phone: primaryClient.phone.trim(),
      client_national_id: primaryClient.nationalId.trim(),
      client_address: primaryClient.address.trim(),
      client_role: isProcedural ? 'موكل' : primaryClient.role,
      opponent_name: allOpponentNames,
      opponent_role: isProcedural ? 'جهة إدارية' : opponents[0]?.role || 'مدعى عليه',
      opponent_phone: opponents[0]?.phone?.trim() || undefined,
      opponent_national_id: opponents[0]?.nationalId?.trim() || undefined,
      opponent_address: opponents[0]?.address?.trim() || undefined,
      description: isProcedural ? requestedWork.trim() || title.trim() : caseSubject.trim() || title.trim(),
      ...(isProcedural ? {
        requested_work: requestedWork.trim(),
        required_documents: requiredDocs.trim(),
        required_procedures: requiredProcedures.trim(),
        metadata: { requested_work: requestedWork.trim(), required_documents: requiredDocs.trim(), required_procedures: requiredProcedures.trim() }
      } : {}),
      opened_at: today,
      created_at: now,
      updated_at: now
    };

    const caseStage: CaseStage = {
      id: caseId,
      office_id: OFFICE_INFO.id,
      legal_file_id: fileId,
      main_file_code: fileCode,
      case_code: fileCode,
      stage_kind: isProcedural ? 'registration' : stageKind,
      stage_order: isProcedural ? 1 : stageKind === 'cassation' ? 4 : stageKind === 'appeal' ? 2 : 1,
      case_number: !isProcedural && caseNumber ? caseNumber.trim() : '',
      case_year: caseYear.trim(),
      court_name: isProcedural ? opponents[0].name.trim() : courtName.trim(),
      circuit: isProcedural ? '' : circuit.trim(),
      city: isProcedural ? '' : city.trim(),
      case_type: isProcedural ? 'إجرائي' : caseType,
      case_subject: isProcedural ? requestedWork.trim() || title.trim() : caseSubject.trim() || title.trim(),
      client_name: allClientNames,
      client_role: isProcedural ? 'موكل' : primaryClient.role,
      opponent_name: allOpponentNames,
      opponent_role: isProcedural ? 'جهة إدارية' : opponents[0]?.role || 'مدعى عليه',
      status: 'قيد النظر',
      created_at: now,
      updated_at: now
    };

    const session: CourtSession | null = !isProcedural && firstSessionDate ? {
      id: sessionId,
      office_id: OFFICE_INFO.id,
      case_id: caseId,
      legal_file_id: fileId,
      session_date: firstSessionDate,
      session_time: firstSessionTime,
      roll: firstSessionRoll || undefined,
      case_status: 'أول جلسة',
      court_name: courtName.trim(),
      circuit: circuit.trim(),
      city: city.trim(),
      required_action: firstSessionRequired,
      required_when: firstSessionRequiredWhen,
      responsible_name: OFFICE_INFO.lawyerName,
      created_at: now,
      updated_at: now
    } : null;

    const feeVal = parseFloat(agreedFee) || 0;
    const paidVal = parseFloat(paidAdvance) || 0;
    const expenseVal = parseFloat(initialExpense) || 0;
    const fee: FeeRecord | null = feeVal > 0 ? {
      case_id: caseId, legal_file_id: fileId, scope: 'stage', total: feeVal,
      paid: paidVal, remaining: Math.max(0, feeVal - paidVal), notes: feeNotes, updated_at: now
    } : null;
    const payment = paidVal > 0 ? {
      id: Date.now(), case_id: caseId, legal_file_id: fileId, amount: paidVal, date: today,
      note: 'دفعة مقدمة عند قيد الملف'
    } : null;
    const expense = expenseVal > 0 ? {
      id: Date.now() + 1, office_id: OFFICE_INFO.id, case_id: caseId, legal_file_id: fileId,
      amount: expenseVal, date: today, category: initialExpenseCat, description: 'رسوم قيد أولية وإعلانات محضرين'
    } : null;
    const parties: CaseParty[] = [
      ...clients.filter((c) => c.name.trim()).map((c, i) => ({
        id: `PARTY-${Date.now()}-C${i + 1}`, office_id: OFFICE_INFO.id, case_id: caseId, legal_file_id: fileId,
        party_type: 'client' as const, name: c.name.trim(), role: c.role, phone: c.phone.trim(), national_id: c.nationalId.trim(),
        address: c.address.trim(), email: c.email.trim(), power_of_attorney_number: c.poaNumber.trim(), power_of_attorney_year: c.poaYear.trim(),
        notary_office: c.poaNotaryOffice.trim(), poa_type: c.poaType, created_at: now, updated_at: now
      })),
      ...opponents.filter((o) => o.name.trim()).map((o, i) => ({
        id: `PARTY-${Date.now()}-O${i + 1}`, office_id: OFFICE_INFO.id, case_id: caseId, legal_file_id: fileId,
        party_type: 'opponent' as const, name: o.name.trim(), role: o.role, phone: o.phone.trim(), national_id: o.nationalId.trim(),
        address: o.address.trim(), email: o.email.trim(), notes: o.opponentLawyer.trim(), created_at: now, updated_at: now
      }))
    ];

    try {
      await db.transaction('rw', [db.legalFiles, db.cases, db.caseParties, db.sessions, db.fees, db.payments, db.expenses, db.pendingOperations], async () => {
        await db.legalFiles.add(legalFile);
        await db.cases.add(caseStage);
        if (parties.length) await db.caseParties.bulkAdd(parties);
        if (session) await db.sessions.add(session);
        if (fee) await db.fees.add(fee);
        if (payment) await db.payments.add(payment);
        if (expense) await db.expenses.add(expense);
        await db.pendingOperations.add({ operation: 'upsert_legal_file', data: legalFile, timestamp: Date.now() });
        await db.pendingOperations.add({ operation: 'insert_case', data: caseStage, timestamp: Date.now() });
        if (session) await db.pendingOperations.add({ operation: 'insert_session', data: session, timestamp: Date.now() });
      });
      onRefreshData();
      onClose();
    } catch (err: any) {
      console.error('فشل إنشاء الملف:', err);
      alert(`تعذر حفظ الملف بالكامل: ${err?.message || 'خطأ في قاعدة البيانات المحلية'}`);
    }
  };

  const handleCreateSessionOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !sessionDate) return;

    const matchedCase = cases.find((c) => c.id === selectedCaseId);
    const now = new Date().toISOString();
    const session: CourtSession = {
      id: `SESS-${Date.now()}`,
      office_id: OFFICE_INFO.id,
      case_id: selectedCaseId,
      legal_file_id: matchedCase?.legal_file_id,
      session_date: sessionDate,
      session_time: sessionTime,
      roll: sessionRoll || '1',
      case_status: sessionRecordType === 'historical' ? 'منعقدة' : 'مؤجلة',
      court_name: matchedCase?.court_name || 'محكمة كلي',
      decision: sessionDecision || (sessionRecordType === 'historical' ? undefined : 'حضور ومتابعة سير الدعوى'),
      required_action: sessionRequired || '',
      required_when: 'before',
      responsible_name: OFFICE_INFO.lawyerName,
      created_at: now,
      updated_at: now
    };

    try {
      await db.transaction('rw', [db.sessions, db.pendingOperations], async () => {
        await db.sessions.add(session);
        await db.pendingOperations.add({ operation: 'insert_session', data: session, timestamp: Date.now() });
      });
    } catch (err: any) {
      alert(`تعذر حفظ الجلسة: ${err?.message || 'خطأ في قاعدة البيانات المحلية'}`);
      return;
    }

    onRefreshData();
    if (sessionRecordType === 'historical') {
      // إبقاء النموذج مفتوحًا لتسجيل التسلسل التاريخي جلسةً بعد جلسة.
      setSessionDate('');
      setSessionTime('09:30');
      setSessionRoll('');
      setSessionDecision('');
      setSessionRequired('');
    } else {
      onClose();
    }
  };

  const handleCreateDeadlineOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    const presetInfo = DEADLINE_PRESETS[deadlinePreset] || DEADLINE_PRESETS.appeal;
    const dueDate = addDaysToDate(deadlineStartDate, presetInfo.days);
    const matchedCase = cases.find((c) => c.id === selectedCaseId);

    await db.deadlines.add({
      id: `DL-${Date.now()}`,
      office_id: OFFICE_INFO.id,
      case_id: selectedCaseId || undefined,
      legal_file_id: matchedCase?.legal_file_id,
      preset: deadlinePreset as any,
      label: presetInfo.label,
      start_date: deadlineStartDate,
      days: presetInfo.days,
      lead_days: presetInfo.leadWarningDays,
      due_date: dueDate,
      note: presetInfo.description,
      completed: false,
      created_at: new Date().toISOString()
    });

    onRefreshData();
    onClose();
  };

  const handleCreateExpenseOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(standaloneExpenseAmount) || 0;
    if (val <= 0) return;

    await db.expenses.add({
      id: Date.now(),
      office_id: OFFICE_INFO.id,
      case_id: selectedCaseId || undefined,
      amount: val,
      date: standaloneExpenseDate,
      category: standaloneExpenseCat,
      description: 'سداد رسمي موثق'
    });

    onRefreshData();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A2A]/60 backdrop-blur-xs flex justify-center items-start p-2 sm:p-4 md:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white border border-[#E5E1D8] rounded shadow-2xl flex flex-col my-2 sm:my-5 max-h-[94vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Sticky Header & Tabs Container */}
        <div className="sticky top-0 z-30 shrink-0 bg-[#FBFAF7] border-b border-[#E5E1D8] shadow-xs">
          {/* Header */}
          <div className="h-13 px-5 sm:px-6 flex items-center justify-between border-b border-[#E5E1D8]/70">
            <div className="flex items-center gap-2">
              <Scale size={18} className="text-[#0B1A2A]" />
              <span className="font-bold text-sm text-[#0B1A2A]">
                إضافة قيد قضائي وإدراج بيانات في نظام «قيد»
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-[#5A6472] hover:bg-[#F3EFE6] hover:text-[#0B1A2A] transition-colors cursor-pointer"
              title="إغلاق (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="px-5 sm:px-6 flex gap-3 overflow-x-auto text-xs">
            {[
              { id: 'case', label: 'قيد ملف قضائي شامل' },
              { id: 'service', label: 'ملف إجرائي / خدمي' },
              { id: 'session', label: 'إدراج جلسة في الرول' },
              { id: 'deadline', label: 'ميعاد طعن وإجراء' },
              { id: 'expense', label: 'مصروف أو سند مالي' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`pb-2.5 pt-2.5 font-bold cursor-pointer border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'border-[#0B1A2A] text-[#0B1A2A]'
                    : 'border-transparent text-[#5A6472] hover:text-[#0B1A2A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Form Body with dedicated scrollbar */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          {(activeTab === 'case' || activeTab === 'service') && (
            <form onSubmit={handleCreateCaseDocket} className="space-y-5 text-xs">
              {/* SECTION 1: Multiple Clients */}
              <div className="p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-[#0B1A2A]" />
                    <span className="font-bold text-xs text-[#0B1A2A]">
                      1) بيانات الموكلين والتوكيلات الرسمية ({clients.length}):
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddClientRow}
                    className="px-2.5 py-1 text-[0.6875rem] font-bold text-[#0B1A2A] bg-white border border-[#E5E1D8] hover:bg-[#E8E2D4] rounded flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus size={13} />
                    <span>+ إضافة موكل آخر</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {clients.map((c, idx) => (
                    <div
                      key={c.id}
                      className="p-3 bg-white border border-[#E5E1D8] rounded space-y-2 relative"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[0.6875rem] text-[#0B1A2A]">
                          الموكل رقم #{idx + 1}
                        </span>

                        {clients.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveClientRow(c.id)}
                            className="text-[#A6403A] hover:underline flex items-center gap-0.5 text-[0.625rem]"
                          >
                            <Trash2 size={12} />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div className="col-span-2">
                          <label className="block font-semibold mb-1">
                            اسم الموكل بالكامل <span className="text-[#A6403A]">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={c.name}
                            onChange={(e) => handleUpdateClient(c.id, 'name', e.target.value)}
                            placeholder="اسم الموكل"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">الصفة في الدعوى</label>
                          {activeTab === 'service' ? (
                            <div className="h-8 px-2 flex items-center bg-[#FBFAF7] border border-[#E5E1D8] rounded text-[#5A6472]">موكل</div>
                          ) : (
                            <select
                              value={c.role}
                              onChange={(e) => handleUpdateClient(c.id, 'role', e.target.value)}
                              className="w-full h-8 px-2 bg-white border border-[#E5E1D8] rounded"
                            >
                              {PARTY_ROLES.map((r) => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">
                            رقم الهاتف <span className="text-[#A6403A]">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={c.phone}
                            onChange={(e) => handleUpdateClient(c.id, 'phone', e.target.value)}
                            placeholder="01012345678"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">الرقم القومي (14 رقم)</label>
                          <input
                            type="text"
                            value={c.nationalId}
                            onChange={(e) => handleUpdateClient(c.id, 'nationalId', e.target.value)}
                            placeholder="28405100102345"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded font-mono tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">محل الإقامة / العنوان</label>
                          <input
                            type="text"
                            value={c.address}
                            onChange={(e) => handleUpdateClient(c.id, 'address', e.target.value)}
                            placeholder="شارع قصر العيني، القاهرة"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded"
                          />
                        </div>
                      </div>

                      {/* Power of Attorney specific fields */}
                      <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#E5E1D8] bg-[#FBFAF7] p-2 rounded">
                        <div>
                          <label className="block font-semibold text-[0.625rem] mb-1">رقم التوكيل والحرف</label>
                          <input
                            type="text"
                            value={c.poaNumber}
                            onChange={(e) => handleUpdateClient(c.id, 'poaNumber', e.target.value)}
                            placeholder="1420 ب"
                            className="w-full h-7.5 px-2 bg-white border border-[#E5E1D8] rounded tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-[0.625rem] mb-1">سنة التوكيل</label>
                          <input
                            type="text"
                            value={c.poaYear}
                            onChange={(e) => handleUpdateClient(c.id, 'poaYear', e.target.value)}
                            placeholder="2026"
                            className="w-full h-7.5 px-2 bg-white border border-[#E5E1D8] rounded tabular-nums"
                          />
                        </div>

                        <div className="col-span-2">
                          <label className="block font-semibold text-[0.625rem] mb-1">مكتب التوثيق (الشهر العقاري)</label>
                          <input
                            type="text"
                            value={c.poaNotaryOffice}
                            onChange={(e) => handleUpdateClient(c.id, 'poaNotaryOffice', e.target.value)}
                            placeholder="توثيق الأهرام النموذجي"
                            className="w-full h-7.5 px-2 bg-white border border-[#E5E1D8] rounded"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {activeTab === 'case' && (
              <>
              {/* SECTION 2: Multiple Opponents */}
              <div className="p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-[#A6403A]" />
                    <span className="font-bold text-xs text-[#0B1A2A]">
                      2) بيانات الخصوم والأطراف المقابلة ({opponents.length}):
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddOpponentRow}
                    className="px-2.5 py-1 text-[0.6875rem] font-bold text-[#A6403A] bg-white border border-[#E5E1D8] hover:bg-[#FEE2E2] rounded flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus size={13} />
                    <span>+ إضافة خصم آخر</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {opponents.map((o, idx) => (
                    <div
                      key={o.id}
                      className="p-3 bg-white border border-[#E5E1D8] rounded space-y-2 relative"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[0.6875rem] text-[#A6403A]">
                          الخصم رقم #{idx + 1}
                        </span>

                        {opponents.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOpponentRow(o.id)}
                            className="text-[#A6403A] hover:underline flex items-center gap-0.5 text-[0.625rem]"
                          >
                            <Trash2 size={12} />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">اسم الخصم / الشركة</label>
                          <input
                            type="text"
                            value={o.name}
                            onChange={(e) => handleUpdateOpponent(o.id, 'name', e.target.value)}
                            placeholder="اسم الخصم أو الهيئة المشكو في حقها"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">الصفة في الدعوى</label>
                          <select
                            value={o.role}
                            onChange={(e) => handleUpdateOpponent(o.id, 'role', e.target.value)}
                            className="w-full h-8 px-2 bg-white border border-[#E5E1D8] rounded"
                          >
                            {PARTY_ROLES.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">محامي الخصم الوكيل</label>
                          <input
                            type="text"
                            value={o.opponentLawyer}
                            onChange={(e) => handleUpdateOpponent(o.id, 'opponentLawyer', e.target.value)}
                            placeholder="الأستاذ محامي الخصم"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">الرقم القومي للخصم (إن وجد)</label>
                          <input
                            type="text"
                            maxLength={14}
                            value={o.nationalId}
                            onChange={(e) => handleUpdateOpponent(o.id, 'nationalId', e.target.value)}
                            placeholder="الرقم القومي 14 رقم"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded font-mono tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">هاتف الخصم (إن وجد)</label>
                          <input
                            type="text"
                            value={o.phone}
                            onChange={(e) => handleUpdateOpponent(o.id, 'phone', e.target.value)}
                            placeholder="هاتف للتواصل"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1">محل إقامة الخصم للإعلان</label>
                          <input
                            type="text"
                            value={o.address}
                            onChange={(e) => handleUpdateOpponent(o.id, 'address', e.target.value)}
                            placeholder="العنوان بالتفصيل لقلم المحضرين"
                            className="w-full h-8 px-2.5 bg-white border border-[#E5E1D8] rounded"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SECTION 3: Case & Court Details */}
              <div className="p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-3">
                <span className="font-bold text-[#0B1A2A] block text-xs">
                  3) بيانات الدعوى والمحكمة ودرجة التقاضي:
                </span>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">نوع الدعوى</label>
                    <select
                      value={caseType}
                      onChange={(e) => setCaseType(e.target.value)}
                      className="w-full h-8.5 px-2 bg-white border border-[#E5E1D8] rounded"
                    >
                      <option value="مدنية">مدنية</option>
                      <option value="تجاري">تجاري وشركات</option>
                      <option value="أحوال شخصية">أحوال شخصية وأسرة</option>
                      <option value="مجلس دولة">قضاء إداري ومجلس دولة</option>
                      <option value="عمالي">عمالية</option>
                      <option value="جنائي">جنائية وجنح</option>
                      <option value="تنفيذ">تنفيذ وإشكالات</option>
                      <option value="ضرائب">ضرائب وجمارك</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">درجة التقاضي</label>
                    <select
                      value={stageKind}
                      onChange={(e) => setStageKind(e.target.value as any)}
                      className="w-full h-8.5 px-2 bg-white border border-[#E5E1D8] rounded"
                    >
                      <option value="first_instance">أول درجة (ابتدائي)</option>
                      <option value="appeal">استئناف عالي</option>
                      <option value="cassation">نقض</option>
                      <option value="administrative_high">إدارية عليا</option>
                      <option value="retrial">التماس إعادة نظر</option>
                      <option value="opposition">معارضة</option>
                      <option value="enforcement">تنفيذ</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">درجة الأهمية</label>
                    <select
                      value={importance}
                      onChange={(e) => setImportance(e.target.value)}
                      className="w-full h-8.5 px-2 bg-white border border-[#E5E1D8] rounded"
                    >
                      <option value="normal">عادية</option>
                      <option value="high">مهمة</option>
                      <option value="urgent">عاجلة ومستعجلة</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    عنوان الملف وموضوع الدعوى الرئيسي <span className="text-[#A6403A]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: دعوى فسخ عقد مقاولة واسترداد الدفعة المقدمة مع التعويض"
                    className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded font-medium"
                  />
                </div>

                <div className="grid grid-cols-4 gap-3">
                  <div className="col-span-2">
                    <label className="block font-semibold mb-1">المحكمة المختصة</label>
                    <input
                      type="text"
                      value={courtName}
                      onChange={(e) => setCourtName(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">الدائرة</label>
                    <input
                      type="text"
                      value={circuit}
                      onChange={(e) => setCircuit(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">المدينة</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">رقم القضية (إن وجد)</label>
                    <input
                      type="text"
                      value={caseNumber}
                      onChange={(e) => setCaseNumber(e.target.value)}
                      placeholder="1420"
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">السنة</label>
                    <input
                      type="text"
                      value={caseYear}
                      onChange={(e) => setCaseYear(e.target.value)}
                      placeholder="2026"
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">تاريخ أول جلسة لنظر الدعوى</label>
                    <label className="flex items-center gap-2 mb-1 text-[0.6875rem] text-[#5A6472]">
                      <input
                        type="checkbox"
                        checked={firstSessionIsHistorical}
                        onChange={(e) => setFirstSessionIsHistorical(e.target.checked)}
                      />
                      هذه جلسة سابقة — اكتب التاريخ يدويًا
                    </label>
                    <input
                      type={firstSessionIsHistorical ? 'text' : 'date'}
                      value={firstSessionDate}
                      onChange={(e) => setFirstSessionDate(e.target.value)}
                      placeholder={firstSessionIsHistorical ? 'YYYY-MM-DD' : undefined}
                      inputMode={firstSessionIsHistorical ? 'numeric' : undefined}
                      className="w-full h-8.5 px-2 bg-white border border-[#E5E1D8] rounded"
                    />
                    {firstSessionIsHistorical && <p className="mt-1 text-[0.625rem] text-[#5A6472]">مثال: 2024-05-16</p>}
                  </div>
                </div>
              </div>

              </>
              )}

              {activeTab === 'service' && (
                <div className="p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-3">
                  <span className="font-bold text-[#0B1A2A] block text-xs">
                    2) الجهة الإدارية والعمل المطلوب إنهاؤه:
                  </span>

                  <div>
                    <label className="block font-semibold mb-1">
                      عنوان الملف <span className="text-[#A6403A]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: استخراج ترخيص بناء / نقل ملكية سيارة"
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">
                        الجهة الإدارية <span className="text-[#A6403A]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={opponents[0]?.name || ''}
                        onChange={(e) => handleUpdateOpponent(opponents[0].id, 'name', e.target.value)}
                        placeholder="مثال: مجلس مدينة المحلة الكبرى — إدارة التراخيص"
                        className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">عنوان الجهة</label>
                      <input
                        type="text"
                        value={opponents[0]?.address || ''}
                        onChange={(e) => handleUpdateOpponent(opponents[0].id, 'address', e.target.value)}
                        className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">العمل المطلوب</label>
                    <textarea
                      rows={2}
                      value={requestedWork}
                      onChange={(e) => setRequestedWork(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E5E1D8] rounded leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">المستندات المطلوبة</label>
                      <textarea
                        rows={3}
                        value={requiredDocs}
                        onChange={(e) => setRequiredDocs(e.target.value)}
                        className="w-full p-2.5 bg-white border border-[#E5E1D8] rounded leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">الإجراءات المطلوبة</label>
                      <textarea
                        rows={3}
                        value={requiredProcedures}
                        onChange={(e) => setRequiredProcedures(e.target.value)}
                        className="w-full p-2.5 bg-white border border-[#E5E1D8] rounded leading-relaxed"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 4: Retainer Fees & Initial Court Expenses */}
              <div className="p-4 bg-white border border-[#E5E1D8] rounded space-y-3">
                <span className="font-bold text-[#0B1A2A] block text-xs">
                  4) الأتعاب والمصروفات القضائية الأولية:
                </span>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold mb-1">إجمالي الأتعاب المتفق عليها (ج.م)</label>
                    <input
                      type="number"
                      value={agreedFee}
                      onChange={(e) => setAgreedFee(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">المدفوع مقدمًا (سند قبض أتعاب)</label>
                    <input
                      type="number"
                      value={paidAdvance}
                      onChange={(e) => setPaidAdvance(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded font-bold text-[#17734E] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#E5E1D8]">
                  <div>
                    <label className="block font-semibold mb-1">مصروفات ابتدائية ورسوم قيد (ج.م)</label>
                    <input
                      type="number"
                      value={initialExpense}
                      onChange={(e) => setInitialExpense(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded font-bold text-[#A6403A] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">بند المصروف القضائي</label>
                    <input
                      type="text"
                      value={initialExpenseCat}
                      onChange={(e) => setInitialExpenseCat(e.target.value)}
                      className="w-full h-8.5 px-3 bg-white border border-[#E5E1D8] rounded"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-[#E5E1D8]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 font-semibold text-[#5A6472] hover:bg-[#F3EFE6] rounded cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded shadow-xs cursor-pointer"
                >
                  قيد وحفظ الملف والأطراف في النظام
                </button>
              </div>
            </form>
          )}

          {activeTab === 'session' && (
            <form onSubmit={handleCreateSessionOnly} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">اختر القضية أو الملف المرتبط <span className="text-[#A6403A]">*</span></label>
                <select
                  required
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                >
                  <option value="">— اضغط لاختيار ملف القضية —</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.main_file_code} · {c.client_name} ({c.court_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                <label className="block font-semibold mb-1">نوع السجل</label>
                <select
                  value={sessionRecordType}
                  onChange={(e) => setSessionRecordType(e.target.value as 'upcoming' | 'historical')}
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                >
                  <option value="upcoming">جلسة قادمة / مؤجلة</option>
                  <option value="historical">جلسة سابقة / منعقدة</option>
                </select>
                <p className="mt-1 text-[0.6875rem] text-[#5A6472]">
                  {sessionRecordType === 'historical'
                    ? 'يمكن اختيار أي تاريخ سابق. بعد الحفظ سيبقى النموذج مفتوحًا لإدخال الجلسة السابقة التالية.'
                    : 'لا يوجد قيد يمنع تصحيح أو تسجيل تاريخ الجلسة يدويًا.'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">تاريخ الجلسة</label>
                  <input
                    type={sessionRecordType === 'historical' ? 'text' : 'date'}
                    required
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                    placeholder={sessionRecordType === 'historical' ? 'YYYY-MM-DD' : undefined}
                    inputMode={sessionRecordType === 'historical' ? 'numeric' : undefined}
                    className="w-full h-9 px-2 bg-white border border-[#E5E1D8] rounded"
                  />
                  {sessionRecordType === 'historical' && <p className="mt-1 text-[0.625rem] text-[#5A6472]">اكتب التاريخ بصيغة 2024-05-16</p>}
                </div>
                <div>
                  <label className="block font-semibold mb-1">الساعة</label>
                  <input
                    type="text"
                    value={sessionTime}
                    onChange={(e) => setSessionTime(e.target.value)}
                    placeholder="09:30"
                    className="w-full h-9 px-2 bg-white border border-[#E5E1D8] rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">رقم الرول</label>
                  <input
                    type="text"
                    value={sessionRoll}
                    onChange={(e) => setSessionRoll(e.target.value)}
                    placeholder="رول 5"
                    className="w-full h-9 px-2 bg-white border border-[#E5E1D8] rounded tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">قرار الجلسة / ما تم</label>
                <textarea
                  rows={2}
                  value={sessionDecision}
                  onChange={(e) => setSessionDecision(e.target.value)}
                  placeholder="حضور أمام الدائرة وسداد رسم خبير..."
                  className="w-full p-2.5 bg-white border border-[#E5E1D8] rounded"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">المطلوب بالجلسة (إعلان، مستند، أمانة...)</label>
                <input
                  type="text"
                  value={sessionRequired}
                  onChange={(e) => setSessionRequired(e.target.value)}
                  placeholder="إعلان قلم المحضرين وإيداع المذكرة"
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-[#E5E1D8]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 font-semibold text-[#5A6472]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded"
                >
                  {sessionRecordType === 'historical' ? 'إدراج الجلسة السابقة وإضافة جلسة أخرى' : 'إدراج الجلسة في الرول'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'deadline' && (
            <form onSubmit={handleCreateDeadlineOnly} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">اختر القضية المرتبطة</label>
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                >
                  <option value="">— بدون ارتباط محدد أو اختر قضية —</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.main_file_code} · {c.client_name} ({c.case_number})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">نوع الميعاد القانوني</label>
                  <select
                    value={deadlinePreset}
                    onChange={(e) => setDeadlinePreset(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                  >
                    {Object.entries(DEADLINE_PRESETS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label} ({v.days} يومًا)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">يبدأ من تاريخ صدور الحكم / القرار</label>
                  <input
                    type="date"
                    required
                    value={deadlineStartDate}
                    onChange={(e) => setDeadlineStartDate(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-[#E5E1D8]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 font-semibold text-[#5A6472]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded"
                >
                  حفظ وتفعيل عداد الميعاد
                </button>
              </div>
            </form>
          )}

          {activeTab === 'expense' && (
            <form onSubmit={handleCreateExpenseOnly} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">اختر القضية المرتبطة بالمصروف</label>
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                >
                  <option value="">— مصروف عام للمكتب (غير مخصص لقضية) —</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.main_file_code} · {c.client_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">قيمة المصروف (ج.م) <span className="text-[#A6403A]">*</span></label>
                  <input
                    type="number"
                    required
                    value={standaloneExpenseAmount}
                    onChange={(e) => setStandaloneExpenseAmount(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">تاريخ الصرف</label>
                  <input
                    type="date"
                    required
                    value={standaloneExpenseDate}
                    onChange={(e) => setStandaloneExpenseDate(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">بند المصروف</label>
                <input
                  type="text"
                  required
                  value={standaloneExpenseCat}
                  onChange={(e) => setStandaloneExpenseCat(e.target.value)}
                  placeholder="مثال: رسوم محكمة، إعلان قلم المحضرين، أمانة خبير"
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-[#E5E1D8]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 font-semibold text-[#5A6472]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded"
                >
                  قيد المصروف في الدفتر
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
