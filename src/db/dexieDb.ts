import Dexie, { Table } from 'dexie';

export type FileCategory = 'judicial' | 'professional' | 'general';

export interface LegalFile {
  id: string;
  office_id: string;
  file_code: string;         // e.g. "MJ-26-00042-K8M1"
  file_type: string;         // 'judicial' | 'real_estate' | 'prosecution_investigation' | 'contract_writing' etc.
  file_category: FileCategory;
  title: string;
  status: 'new' | 'submitting' | 'in_progress' | 'needs_action' | 'on_hold' | 'completed' | 'archived';
  client_name: string;
  client_phone: string;
  client_email?: string;
  client_national_id?: string;
  client_address?: string;
  client_role?: string;
  opponent_name?: string;
  opponent_role?: string;
  opponent_phone?: string;
  opponent_national_id?: string;
  opponent_address?: string;
  description?: string;
  /** الملف الإجرائي (جهة إدارية): العمل المطلوب إنهاؤه والمستندات والإجراءات — نصوص حرة */
  requested_work?: string;
  required_documents?: string;
  required_procedures?: string;
  metadata?: Record<string, any>;
  opened_at: string;
  created_at: string;
  updated_at: string;
}

/** الصفات الإجرائية المعتمدة للأطراف في النماذج */
export const PARTY_ROLES = ['مدعي', 'مدعى عليه', 'مستأنف', 'مستأنف ضده', 'طاعن', 'مطعون ضده', 'شاكي', 'مجني عليه', 'متهم'] as const;

/** رقم الدعوى للعرض: «1420 لسنة 2026» دون تكرار كلمة «لسنة» إن كانت مخزنة داخل الرقم */
export function formatCaseNo(c?: { case_number?: string; case_year?: string } | null): string {
  const n = (c?.case_number || '').trim();
  if (!n || n === 'قيد التسجيل' || n === 'قيد الرفع') return '';
  if (/لسنة/.test(n)) return n;
  return c?.case_year ? `${n} لسنة ${c.case_year}` : n;
}

export interface CaseStage {
  id: string;
  office_id: string;
  legal_file_id: string;
  main_file_code: string;
  case_code: string;
  stage_kind: 'registration' | 'first_instance' | 'appeal' | 'opposition' | 'retrial' | 'cassation' | 'enforcement' | 'execution_objection' | 'administrative_high';
  stage_order: number;
  case_number: string;       // e.g. "1245 لسنة 2026 ق"
  case_year: string;
  court_name: string;        // e.g. "محكمة جنوب القاهرة الابتدائية"
  circuit: string;           // e.g. "الدائرة 4 مدني كلي"
  city: string;
  case_type: string;         // 'مدنية' | 'تجاري' | 'عمالي' | 'أسرة' | 'جنائي' | 'مجلس دولة'
  case_subject: string;
  client_name: string;
  client_role: string;
  opponent_name: string;
  opponent_role: string;
  status: string;
  judgment_summary?: string;
  judgment_date?: string;
  created_at: string;
  updated_at: string;
}

export interface CourtSession {
  id: string;
  office_id: string;
  case_id: string;
  legal_file_id?: string;
  session_date: string;      // "2026-10-30" or ISO
  session_time?: string;      // "09:30"
  roll?: string;             // رقم الرول في جدول الجلسة
  case_status: string;       // "أول جلسة", "مؤجلة", "محجوزة للحكم", "تم الحكم", "مشطوبة", "موقوفة"
  court_name: string;
  circuit?: string;
  city?: string;
  decision?: string;         // قرار الجلسة
  required_action?: string;  // المطلوب (إعلان، مستند، أمانة خبير...)
  required_when?: 'before' | 'after';
  responsible_name?: string; // المحامي الحاضر
  followup_date?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CaseParty {
  id: string;
  office_id: string;
  case_id?: string;
  legal_file_id?: string;
  party_type: 'client' | 'opponent';
  name: string;
  role: string;
  first_instance_role?: string; // 'مدعي' | 'مدعى عليه'
  appeal_role?: string;         // 'مستأنف' | 'مستأنف ضده'
  cassation_role?: string;      // 'طاعن' | 'مطعون ضده'
  stage_capacities?: Record<string, string>; // stageId -> capacity
  phone?: string;
  national_id?: string;
  email?: string;
  address?: string;
  power_of_attorney_number?: string;
  power_of_attorney_year?: string;
  notary_office?: string;
  poa_type?: string;
  notes?: string;            // e.g. محامي الخصم
  created_at: string;
  updated_at: string;
}

export interface LegalDeadline {
  id: string;
  office_id: string;
  case_id?: string;
  legal_file_id?: string;
  preset: 'appeal' | 'appeal_summary' | 'cassation' | 'decision_appeal' | 'renew_struck' | 'expedite_stay' | 'custom';
  label: string;
  start_date: string;
  days: number;
  lead_days: number;
  due_date: string;
  note?: string;
  completed: boolean;
  cancelled?: boolean;
  appeal_info?: {
    report_date: string;
    number: string;
    year: string;
    court: string;
    session_date?: string;
  };
  created_at: string;
  updated_at?: string;
}

export interface FeeRecord {
  case_id: string;
  legal_file_id?: string;
  stage_id?: string;
  scope: 'stage' | 'file';
  total: number;
  paid: number;
  remaining: number;
  notes?: string;
  updated_at?: string;
}

export interface PaymentRecord {
  id: number;
  remote_id?: string;
  case_id: string;
  legal_file_id?: string;
  amount: number;
  date: string;
  note?: string;
}

export interface ExpenseRecord {
  id: number;
  remote_id?: string;
  office_id: string;
  case_id?: string;
  legal_file_id?: string;
  amount: number;
  date: string;
  category: string;
  description?: string;
}

export interface FinancialTransaction {
  id: string;
  office_id: string;
  transaction_type: 'income' | 'expense';
  transaction_scope: 'office' | 'case' | 'file';
  case_id?: string | null;
  office_file_id?: string | null;
  amount: number;
  transaction_date: string;
  category: string;
  description?: string;
  created_at?: string;
}

export interface DocumentDelivery {
  id: string;
  office_id: string;
  legal_file_id: string;
  document_name: string;
  delivery_date: string;
  recipient_type: 'court' | 'process_server' | 'clerk' | 'opponent' | 'authority' | 'other';
  recipient_label: string;
  delivery_method: string;
  delivery_method_label: string;
  reference?: string;
  notes?: string;
  add_to_timeline: boolean;
  created_at: string;
}

export interface CaseDocument {
  id: string;
  office_id: string;
  legal_file_id: string;
  case_id?: string;
  session_id?: string;
  session_date?: string;          // تاريخ الجلسة التي قُدم فيها المستند للمحكمة
  submitted_to_court: boolean;    // هل تم تقديمه للمحكمة؟
  submission_date?: string;       // تاريخ التقديم الفعلي
  name: string;
  document_type: 'memorandum' | 'pleading' | 'power_of_attorney' | 'exhibit_bundle' | 'contract' | 'receipt' | 'expert_report' | 'official_certificate' | 'other';
  is_original: boolean;
  copy_type: 'original' | 'official_copy' | 'photocopy' | 'carbon_copy'; // أصل | صورة طبق الأصل | صورة ضوئية
  custody_status: string;         // 'مُودع بالمحكمة بحافظة مستندات' | 'أصل بالمكتب' | 'صورة بالمكتب' | 'سُلّم للمحضرين' | 'مسترد من المحكمة'
  portfolio_number?: string;      // رقم المستند بالحافظة (مثلاً: مستند رقم 1 بحافظة جلسة 29-10-2026)
  bring_to_session: boolean;
  paper_location?: string;
  file_url?: string;              // Data URL (Base64) — للمتصفح فقط؛ في سطح المكتب يُحفظ الملف على القرص ويُخزَّن file_path
  file_path?: string;             // المسار الكامل للملف داخل مجلد المكتب (يُزامَن بميجا)
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface PendingOperation {
  id?: number;
  operation: string;
  data: any;
  timestamp: number;
}

class QaydDatabase extends Dexie {
  legalFiles!: Table<LegalFile, string>;
  cases!: Table<CaseStage, string>;
  sessions!: Table<CourtSession, string>;
  caseParties!: Table<CaseParty, string>;
  deadlines!: Table<LegalDeadline, string>;
  fees!: Table<FeeRecord, string>;
  payments!: Table<PaymentRecord, number>;
  expenses!: Table<ExpenseRecord, number>;
  financialTransactions!: Table<FinancialTransaction, string>;
  documentDeliveries!: Table<DocumentDelivery, string>;
  fileDocuments!: Table<CaseDocument, string>;
  pendingOperations!: Table<PendingOperation, number>;

  constructor() {
    super('LawDeskDB_v2');
    this.version(2).stores({
      legalFiles: 'id, office_id, file_code, file_type, status, client_name, updated_at',
      cases: 'id, office_id, legal_file_id, main_file_code, case_number, court_name, client_name, stage_kind',
      sessions: 'id, office_id, case_id, legal_file_id, session_date, case_status',
      caseParties: 'id, office_id, case_id, legal_file_id, party_type, name, phone',
      deadlines: 'id, office_id, case_id, legal_file_id, due_date, completed, preset',
      fees: 'case_id, legal_file_id, total, paid, remaining',
      payments: '++id, remote_id, case_id, date',
      expenses: '++id, remote_id, office_id, case_id, date, category',
      financialTransactions: 'id, office_id, transaction_type, transaction_scope, case_id, transaction_date',
      documentDeliveries: 'id, office_id, legal_file_id, delivery_date',
      fileDocuments: 'id, office_id, legal_file_id, case_id, document_type, is_original, custody_status',
      pendingOperations: '++id, operation, timestamp'
    });
  }
}

export const db = new QaydDatabase();

// Office identity
export const OFFICE_INFO = {
  id: '0c62b461-fe1f-49e3-98bf-1bb080bed80b',
  firmName: 'مكتب جاد الرب للمحاماة والاستشارات القانونية',
  lawyerName: 'محمود عبد الحميد جاد الرب المحامي بالنقض',
  email: 'mahmoud.abdelhamyd@gmail.com',
  phone: '01101076000',
  license: 'ترخيص المحاماة بالنقض والدستورية العليا'
};

// Seed initial realistic Egyptian legal dockets if empty
export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function seedInitialDataIfEmpty() {
  // بيانات العرض التجريبية لا تُضاف تلقائياً حتى لا تختلط ببيانات المكتب الحقيقية؛
  // تُفعَّل فقط عند ضبط localStorage.qayd_demo = '1' (للتجربة).
  try { if (localStorage.getItem('qayd_demo') !== '1') return; } catch { return; }
  const count = await db.legalFiles.count();
  const todayStr = getTodayDateString();

  if (count > 0) {
    // If database was already seeded with old static date, bring the demonstration sessions to today
    const oldSessions = await db.sessions.where('id').anyOf(['SESS-201', 'SESS-202']).toArray();
    for (const s of oldSessions) {
      if (s.session_date === '2026-10-29' || s.session_date === '2026-10-28') {
        await db.sessions.update(s.id, { session_date: todayStr, followup_date: todayStr });
      }
    }
    return;
  }

  const now = new Date().toISOString();

  // Master Files
  const file1: LegalFile = {
    id: 'LF-101',
    office_id: OFFICE_INFO.id,
    file_code: 'MJ-26-00042-K8M1',
    file_type: 'judicial',
    file_category: 'judicial',
    title: 'دعوى فسخ عقد بيع ابتدائي واسترداد مقدم الثمن مع التعويض',
    status: 'in_progress',
    client_name: 'الحاج إبراهيم حسن الصاوي',
    client_phone: '01012345678',
    client_role: 'مدعي',
    client_national_id: '27804150102345',
    client_address: '١٤ شارع قصر العيني، القاهرة',
    opponent_name: 'شركة الصفا للاستثمار العقاري والمقاولات',
    opponent_role: 'مدعى عليها',
    opponent_phone: '01229876543',
    description: 'شراء وحدة سكنية بالتجمع الخامس والتخلف عن موعد التسليم لأكثر من سنتين',
    opened_at: '2026-02-10',
    created_at: now,
    updated_at: now
  };

  const file2: LegalFile = {
    id: 'LF-102',
    office_id: OFFICE_INFO.id,
    file_code: 'MJ-26-00043-N9P2',
    file_type: 'judicial',
    file_category: 'judicial',
    title: 'استئناف حكم صادر برفض دعوى حساب وتصفية شراكة تجارية',
    status: 'needs_action',
    client_name: 'شركة النيل للحلول اللوجستية ش.م.م',
    client_phone: '01122334455',
    client_role: 'مستأنف',
    client_national_id: '10293847561029',
    client_address: 'مبنى ٤ القرية الذكية، طريق مصر إسكندرية الصحراوي',
    opponent_name: 'مجموعة الفؤاد للتوزيع والتوريدات',
    opponent_role: 'مستأنف ضدها',
    opponent_phone: '01009988776',
    description: 'الطعن بالاستئناف على الحكم الابتدائي رقم 891 لسنة 2025 تجاري كلي جنوب القاهرة',
    opened_at: '2026-05-18',
    created_at: now,
    updated_at: now
  };

  const file3: LegalFile = {
    id: 'LF-103',
    office_id: OFFICE_INFO.id,
    file_code: 'MJ-26-00044-T4X7',
    file_type: 'real_estate',
    file_category: 'professional',
    title: 'طلب تسجيل وشهر عقاري لقطعة أرض فضاء بالمعادي بموجب القانون رقم 9 لسنة 2022',
    status: 'submitting',
    client_name: 'الدكتور محمد عادل المهدي',
    client_phone: '01556677889',
    client_role: 'طالب التسجيل',
    client_national_id: '28209120109876',
    client_address: 'شارع النصر، المعادي الجديدة',
    description: 'إنهاء إجراءات الرفع المساحي والتحقق من أصل الملكية والمراجعة الفنية بالشهر العقاري',
    opened_at: '2026-09-01',
    created_at: now,
    updated_at: now
  };

  const file4: LegalFile = {
    id: 'LF-104',
    office_id: OFFICE_INFO.id,
    file_code: 'MJ-26-00045-B1R9',
    file_type: 'judicial',
    file_category: 'judicial',
    title: 'دعوى إلغاء قرار إداري بإنهاء خدمة وطلب التعويض أمام محكمة القضاء الإداري',
    status: 'in_progress',
    client_name: 'الأستاذة ميرفت فؤاد عبد الخالق',
    client_phone: '01287654321',
    client_role: 'طاعنة',
    client_national_id: '28503110103456',
    client_address: '٦ شارع الدقي، الجيزة',
    opponent_name: 'السيد رئيس الهيئة العامة للأبنية التعليمية بصفته',
    opponent_role: 'مطعون ضده',
    description: 'الطعن في القرار الإداري رقم 312 لعدم مشروعيته ومخالفته لقانون الخدمة المدنية',
    opened_at: '2026-07-20',
    created_at: now,
    updated_at: now
  };

  await db.legalFiles.bulkAdd([file1, file2, file3, file4]);

  // Case Stages
  const stage1: CaseStage = {
    id: 'CASE-101-1',
    office_id: OFFICE_INFO.id,
    legal_file_id: file1.id,
    main_file_code: file1.file_code,
    case_code: file1.file_code,
    stage_kind: 'first_instance',
    stage_order: 1,
    case_number: '1420 لسنة 2026',
    case_year: '2026',
    court_name: 'محكمة جنوب القاهرة الابتدائية',
    circuit: 'الدائرة 7 مدني كلي',
    city: 'القاهرة',
    case_type: 'مدنية',
    case_subject: file1.title,
    client_name: file1.client_name,
    client_role: 'مدعي',
    opponent_name: file1.opponent_name || '',
    opponent_role: 'مدعى عليها',
    status: 'قيد النظر',
    created_at: now,
    updated_at: now
  };

  const stage2: CaseStage = {
    id: 'CASE-102-1',
    office_id: OFFICE_INFO.id,
    legal_file_id: file2.id,
    main_file_code: file2.file_code,
    case_code: file2.file_code,
    stage_kind: 'appeal',
    stage_order: 2,
    case_number: '318 لسنة 143 ق',
    case_year: '143 ق',
    court_name: 'محكمة استئناف القاهرة',
    circuit: 'الدائرة 12 استئناف تجاري',
    city: 'القاهرة',
    case_type: 'تجاري',
    case_subject: file2.title,
    client_name: file2.client_name,
    client_role: 'مستأنف',
    opponent_name: file2.opponent_name || '',
    opponent_role: 'مستأنف ضدها',
    status: 'قيد النظر',
    created_at: now,
    updated_at: now
  };

  const stage4: CaseStage = {
    id: 'CASE-104-1',
    office_id: OFFICE_INFO.id,
    legal_file_id: file4.id,
    main_file_code: file4.file_code,
    case_code: file4.file_code,
    stage_kind: 'administrative_high',
    stage_order: 1,
    case_number: '20490 لسنة 78 ق',
    case_year: '78 ق',
    court_name: 'مجلس الدولة - محكمة القضاء الإداري',
    circuit: 'الدائرة الثانية - أفراد وترقيات',
    city: 'القاهرة',
    case_type: 'مجلس دولة',
    case_subject: file4.title,
    client_name: file4.client_name,
    client_role: 'طاعنة',
    opponent_name: file4.opponent_name || '',
    opponent_role: 'مطعون ضده',
    status: 'قيد النظر',
    created_at: now,
    updated_at: now
  };

  await db.cases.bulkAdd([stage1, stage2, stage4]);

  // Hearings / Sessions
  const session1: CourtSession = {
    id: 'SESS-201',
    office_id: OFFICE_INFO.id,
    case_id: stage1.id,
    legal_file_id: file1.id,
    session_date: todayStr,
    session_time: '09:30',
    roll: '4',
    case_status: 'مؤجلة للاطلاع',
    court_name: stage1.court_name,
    circuit: stage1.circuit,
    city: stage1.city,
    decision: 'حضور وتقديم أصل عقد البيع وإيصالات السداد البنكية مع حجز الدعوى لتقرير الخبير الهندسي',
    required_action: 'إيداع حافظة المستندات المسدد عنها الرسم وصورة التوكيل الرسمي',
    required_when: 'before',
    responsible_name: 'أ. محمود جاد الرب',
    followup_date: todayStr
  };

  const session2: CourtSession = {
    id: 'SESS-202',
    office_id: OFFICE_INFO.id,
    case_id: stage2.id,
    legal_file_id: file2.id,
    session_date: todayStr,
    session_time: '11:15',
    roll: '9',
    case_status: 'محجوزة للحكم',
    court_name: stage2.court_name,
    circuit: stage2.circuit,
    city: stage2.city,
    decision: 'النطق بالحكم في الطعن بالاستئناف بعد قفل باب المرافعة',
    required_action: 'متابعة صدور منطوق الحكم لاستخراج الصيغة التنفيذية فورًا',
    required_when: 'after',
    responsible_name: 'أ. محمود جاد الرب',
    followup_date: '2026-10-30'
  };

  const session3: CourtSession = {
    id: 'SESS-203',
    office_id: OFFICE_INFO.id,
    case_id: stage4.id,
    legal_file_id: file4.id,
    session_date: '2026-11-04',
    session_time: '10:00',
    roll: '15',
    case_status: 'أول جلسة بعد التعجيل',
    court_name: stage4.court_name,
    circuit: stage4.circuit,
    city: stage4.city,
    decision: 'جلسة تمهيدية لورود تقرير هيئة مفوضي الدولة بالرأي القانوني',
    required_action: 'سحب تقرير هيئة المفوضين والرد عليه بمذكرة تفنيد كتابية',
    required_when: 'before',
    responsible_name: 'أ. محمود جاد الرب',
    followup_date: '2026-11-04'
  };

  await db.sessions.bulkAdd([session1, session2, session3]);

  // Parties & Power of Attorneys
  const party1: CaseParty = {
    id: 'PARTY-301',
    office_id: OFFICE_INFO.id,
    case_id: stage1.id,
    legal_file_id: file1.id,
    party_type: 'client',
    name: file1.client_name,
    role: 'مدعي',
    phone: file1.client_phone,
    national_id: file1.client_national_id,
    address: file1.client_address,
    power_of_attorney_number: '1428 ب',
    power_of_attorney_year: '2025',
    notary_office: 'توثيق الأهرام النموذجي',
    poa_type: 'عام قضايا وتوكيل خاص بالتعويضات',
    created_at: now,
    updated_at: now
  };

  const party2: CaseParty = {
    id: 'PARTY-302',
    office_id: OFFICE_INFO.id,
    case_id: stage1.id,
    legal_file_id: file1.id,
    party_type: 'opponent',
    name: file1.opponent_name || '',
    role: 'مدعى عليها',
    phone: file1.opponent_phone,
    notes: 'الأستاذ سامح عبد العزيز المحامي بالاستئناف وكيل الشركة',
    created_at: now,
    updated_at: now
  };

  await db.caseParties.bulkAdd([party1, party2]);

  // Critical Deadlines
  const deadline1: LegalDeadline = {
    id: 'DL-401',
    office_id: OFFICE_INFO.id,
    case_id: stage2.id,
    legal_file_id: file2.id,
    preset: 'cassation',
    label: 'طعن بالنقض',
    start_date: todayStr,
    days: 60,
    lead_days: 15,
    due_date: '2026-12-28',
    note: 'مهلة الطعن بالنقض تبدأ من تاريخ صدور حكم الاستئناف التجاري',
    completed: false,
    created_at: now
  };

  const deadline2: LegalDeadline = {
    id: 'DL-402',
    office_id: OFFICE_INFO.id,
    case_id: stage1.id,
    legal_file_id: file1.id,
    preset: 'appeal',
    label: 'استئناف',
    start_date: '2026-10-15',
    days: 40,
    lead_days: 10,
    due_date: '2026-11-24',
    note: 'متابعة مهلة استئناف الحكم التمهيدي لندب الخبير الهندسي',
    completed: false,
    created_at: now
  };

  await db.deadlines.bulkAdd([deadline1, deadline2]);

  // Fees & Ledgers
  await db.fees.bulkAdd([
    {
      case_id: stage1.id,
      legal_file_id: file1.id,
      stage_id: stage1.id,
      scope: 'stage',
      total: 35000,
      paid: 20000,
      remaining: 15000,
      notes: 'مقدم عقد 20 ألف، والباقي عند صدور الحكم النهائي',
      updated_at: now
    },
    {
      case_id: stage2.id,
      legal_file_id: file2.id,
      stage_id: stage2.id,
      scope: 'stage',
      total: 45000,
      paid: 45000,
      remaining: 0,
      notes: 'مسدد بالكامل شامل ضريبة القيمة المضافة',
      updated_at: now
    },
    {
      case_id: file3.id,
      legal_file_id: file3.id,
      scope: 'file',
      total: 25000,
      paid: 10000,
      remaining: 15000,
      notes: 'أتعاب تسجيل الشهر العقاري والمساحة',
      updated_at: now
    }
  ]);

  await db.payments.bulkAdd([
    { id: 1, case_id: stage1.id, legal_file_id: file1.id, amount: 20000, date: '2026-02-12', note: 'دفعة مقدمة عند توقيع العقد' },
    { id: 2, case_id: stage2.id, legal_file_id: file2.id, amount: 25000, date: '2026-05-20', note: 'مقدم استئناف' },
    { id: 3, case_id: stage2.id, legal_file_id: file2.id, amount: 20000, date: '2026-09-10', note: 'دفعة ختامية قبل حجز الدعوى للحكم' },
    { id: 4, case_id: file3.id, legal_file_id: file3.id, amount: 10000, date: '2026-09-02', note: 'دفعة قيد الطلب بالشهر العقاري' }
  ]);

  await db.expenses.bulkAdd([
    { id: 1, office_id: OFFICE_INFO.id, case_id: stage1.id, legal_file_id: file1.id, amount: 2500, date: '2026-02-14', category: 'رسوم قضائية ودمغات قيد صحيفة الدعوى' },
    { id: 2, office_id: OFFICE_INFO.id, case_id: stage1.id, legal_file_id: file1.id, amount: 1200, date: '2026-03-01', category: 'مصروفات انتقال وإعلان قلم المحضرين' },
    { id: 3, office_id: OFFICE_INFO.id, case_id: stage2.id, legal_file_id: file2.id, amount: 3800, date: '2026-05-22', category: 'رسوم طعن بالاستئناف وكفالة' }
  ]);

  await db.financialTransactions.bulkAdd([
    {
      id: 'TX-01',
      office_id: OFFICE_INFO.id,
      transaction_type: 'income',
      transaction_scope: 'case',
      case_id: stage1.id,
      amount: 20000,
      transaction_date: '2026-02-12',
      category: 'دفعة أتعاب',
      description: 'دفعة نقدية مسددة من الموكل الحاج إبراهيم الصاوي'
    },
    {
      id: 'TX-02',
      office_id: OFFICE_INFO.id,
      transaction_type: 'expense',
      transaction_scope: 'case',
      case_id: stage1.id,
      amount: 2500,
      transaction_date: '2026-02-14',
      category: 'رسوم قضائية',
      description: 'سداد دمغات ورسوم قيد بمحكمة جنوب القاهرة'
    },
    {
      id: 'TX-03',
      office_id: OFFICE_INFO.id,
      transaction_type: 'income',
      transaction_scope: 'case',
      case_id: stage2.id,
      amount: 45000,
      transaction_date: '2026-05-20',
      category: 'دفعة أتعاب',
      description: 'تحويل بنكي من شركة النيل للحلول اللوجستية'
    }
  ]);

  // Seed sample documents with realistic court submission and safe storage tracking
  await db.fileDocuments.bulkAdd([
    {
      id: 'DOC-1',
      office_id: OFFICE_INFO.id,
      legal_file_id: file1.id,
      case_id: stage1.id,
      session_id: session1.id,
      session_date: todayStr,
      submitted_to_court: true,
      submission_date: todayStr,
      name: 'أصل عقد البيع الابتدائي المؤرخ في 15-01-2024',
      document_type: 'contract',
      is_original: true,
      copy_type: 'original',
      custody_status: 'مُودع بالمحكمة بحافظة مستندات',
      portfolio_number: 'مستند رقم 1 بحافظة جلسة اليوم',
      bring_to_session: true,
      paper_location: 'ملف القضية بالجلسة',
      notes: 'تم تقديمه طي حافظة مستندات مسدد عنها الرسم، ووقع الخصم بالاطلاع',
      created_at: now,
      updated_at: now
    },
    {
      id: 'DOC-2',
      office_id: OFFICE_INFO.id,
      legal_file_id: file1.id,
      case_id: stage1.id,
      session_id: session1.id,
      session_date: todayStr,
      submitted_to_court: true,
      submission_date: '2026-02-14',
      name: 'أصل صحيفة افتتاح الدعوى معلنة قلم المحضرين',
      document_type: 'pleading',
      is_original: true,
      copy_type: 'original',
      custody_status: 'مُودع بالمحكمة بحافظة مستندات',
      portfolio_number: 'مستند رقم 2 بالحافظة الافتتاحية',
      bring_to_session: false,
      paper_location: 'مرفق بدوسيه المحكمة',
      created_at: now,
      updated_at: now
    },
    {
      id: 'DOC-3',
      office_id: OFFICE_INFO.id,
      legal_file_id: file1.id,
      case_id: stage1.id,
      submitted_to_court: false,
      name: 'صورة إيصالات السداد والتحويلات البنكية (بنك مصر)',
      document_type: 'receipt',
      is_original: false,
      copy_type: 'photocopy',
      custody_status: 'صورة بالمكتب',
      bring_to_session: true,
      paper_location: 'ملف القضية - الخزينة درج 1',
      notes: 'مطلوب إرفاقها بالجلسة القادمة في حافظة ثانوية',
      created_at: now,
      updated_at: now
    },
    {
      id: 'DOC-4',
      office_id: OFFICE_INFO.id,
      legal_file_id: file2.id,
      case_id: stage2.id,
      submitted_to_court: true,
      session_date: '2026-06-15',
      submission_date: '2026-06-15',
      name: 'صورة رسمية معتمدة من الحكم الابتدائي المستأنف رقم 891 لسنة 2025',
      document_type: 'official_certificate',
      is_original: false,
      copy_type: 'official_copy',
      custody_status: 'مُودع بالمحكمة بحافظة مستندات',
      portfolio_number: 'مستند رقم 1 بحافظة استئناف القاهرة',
      bring_to_session: false,
      paper_location: 'ملف الاستئناف لدى الدائرة 12',
      notes: 'صورة تنفيذية ممهورة بخاتم شعار الجمهورية (النسر)',
      created_at: now,
      updated_at: now
    },
    {
      id: 'DOC-5',
      office_id: OFFICE_INFO.id,
      legal_file_id: file1.id,
      case_id: stage1.id,
      submitted_to_court: false,
      name: 'أصل التوكيل الرسمي العام 1428 ب توثيق الأهرام النموذجي',
      document_type: 'power_of_attorney',
      is_original: true,
      copy_type: 'original',
      custody_status: 'أصل بالمكتب',
      bring_to_session: true,
      paper_location: 'خزينة الأصول - دوسيه توكيلات 2025',
      notes: 'أصل التوكيل في عهدة المكتب ويُحمل للجلسة للاطلاع وإثبات الحضور بالرول',
      created_at: now,
      updated_at: now
    }
  ]);
}
