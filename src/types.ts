export type NavigationTab = 'today' | 'cases' | 'sessions' | 'clients' | 'finance' | 'design-audit';

export type CaseStatus = 'جارية' | 'محكوم_فيها' | 'مستأنفة' | 'منتهية' | 'معلقة';
export type CaseUrgency = 'طبيعي' | 'تحذير' | 'خطر_متأخر';

export interface LegalCase {
  id: string;
  caseNumber: string;        // e.g. "45/1446/ق"
  title: string;             // e.g. "دعوى مطالبة مالية وتعويض عقد توريد"
  court: string;             // e.g. "المحكمة التجارية بالرياض - الدائرة الرابعة"
  clientName: string;        // e.g. "شركة المدى للاستثمار التجاري"
  clientRole: 'مدّعٍ' | 'مدّعى عليه';
  opponentName: string;      // e.g. "مؤسسة الأفق للإنشاءات"
  nextSessionDate: string;   // e.g. "2026-10-29"
  nextSessionTime?: string;
  status: CaseStatus;
  urgency: CaseUrgency;
  urgencyLabel?: string;     // e.g. "مهلة رد 48 ساعة" or "طعن متأخر"
  assignedLawyer: string;    // e.g. "أ. عبد الرحمن السعد"
  financials: {
    agreedFee: number;
    paidAmount: number;
    remaining: number;
  };
  lastUpdate: string;
}

export interface CourtSession {
  id: string;
  caseId: string;
  caseNumber: string;
  court: string;
  hall: string;              // e.g. "قاعة 3 - الدور الثاني"
  rollNumber: number;        // رول الجلسة
  date: string;
  time: string;              // "09:30 ص"
  lawyer: string;
  clientName: string;
  objective: string;         // المطلوب: تقديم مذكرة رد / سماع بينة
  status: 'قادمة' | 'منعقدة' | 'مؤجلة' | 'صدر_حكم';
  urgency: CaseUrgency;
  urgencyReason?: string;
}

export interface Client {
  id: string;
  name: string;
  type: 'شركة' | 'فرد';
  idNumber: string;          // السجل التجاري أو الهوية
  phone: string;
  poaNumber: string;         // رقم الوكالة
  poaExpiryDate: string;     // تاريخ انتهاء الوكالة
  isPoaExpiringSoon: boolean;
  activeCasesCount: number;
  totalBalance: number;
}

export interface FinancialRecord {
  id: string;
  type: 'سند_قبض' | 'سند_صرف' | 'مطالبة';
  referenceNo: string;
  date: string;
  caseNumber: string;
  clientName: string;
  description: string;
  amount: number;
  status: 'مسدد' | 'معلق' | 'متأخر';
}
