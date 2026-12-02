import React, { useState } from 'react';
import { LegalFile, CaseStage, FeeRecord, PaymentRecord, ExpenseRecord, OFFICE_INFO, db, getTodayDateString } from '../db/dexieDb';

/* ===== نموذج بيانات الملف الخدمي (يُحفظ في metadata.service ويُزامَن مع الملف) ===== */
type ServiceType = 'property' | 'company' | 'license' | 'other';
interface Stage { id: string; title: string; date?: string; status: 'done' | 'current' | 'upcoming'; note?: string }
interface DocItem { id: string; name: string; status: 'مكتمل' | 'ناقص' | 'سيطلب لاحقًا'; kind: 'أصل' | 'صورة'; location?: string }
interface Appt { id: string; date?: string; text: string; who?: string; status: 'مطلوب' | 'قادم' | 'تم' }
interface Call { id: string; date: string; text: string }
interface ServiceData {
  type: ServiceType;
  fields: Record<string, string>;
  authority?: string;
  employee?: string;
  status: string;
  priority: string;
  stages: Stage[];
  docs: DocItem[];
  appointments: Appt[];
  calls: Call[];
  notes: string;
}

const TYPE_LABEL: Record<ServiceType, string> = {
  property: 'تسجيل شقة / وحدة عقارية',
  company: 'إنشاء شركة',
  license: 'استخراج رخصة',
  other: 'خدمة / معاملة أخرى'
};

type FieldDef = { key: string; label: string; options?: string[]; date?: boolean; wide?: boolean };
const TYPE_FIELDS: Record<ServiceType, FieldDef[]> = {
  property: [
    { key: 'kind', label: 'نوع العقار', options: ['شقة', 'فيلا', 'محل', 'وحدة إدارية', 'قطعة أرض'] },
    { key: 'gov', label: 'المحافظة' },
    { key: 'area_name', label: 'الحي / المدينة' },
    { key: 'address', label: 'العنوان التفصيلي', wide: true },
    { key: 'building', label: 'رقم العمارة' },
    { key: 'floor', label: 'رقم الدور' },
    { key: 'unit', label: 'رقم الوحدة' },
    { key: 'size', label: 'المساحة' },
    { key: 'usage', label: 'الاستخدام', options: ['سكني', 'إداري', 'تجاري'] },
    { key: 'title_deed', label: 'سند الملكية', options: ['عقد ابتدائي', 'عقد نهائي', 'تخصيص', 'حكم', 'توكيل'] },
    { key: 'contract_no', label: 'رقم العقد' },
    { key: 'contract_date', label: 'تاريخ العقد', date: true }
  ],
  company: [
    { key: 'name', label: 'الاسم المقترح' },
    { key: 'form', label: 'الشكل القانوني', options: ['ذات مسؤولية محدودة', 'مساهمة', 'شركة الشخص الواحد', 'منشأة فردية'] },
    { key: 'activity', label: 'النشاط' },
    { key: 'capital', label: 'رأس المال' },
    { key: 'hq', label: 'المقر' },
    { key: 'trade_name', label: 'الاسم التجاري' }
  ],
  license: [
    { key: 'kind', label: 'نوع الرخصة', options: ['رخصة محل', 'رخصة نشاط تجاري', 'رخصة تشغيل', 'رخصة لافتة', 'رخصة بناء'] },
    { key: 'activity', label: 'النشاط المطلوب' },
    { key: 'issuer', label: 'الجهة المانحة' },
    { key: 'address', label: 'عنوان المنشأة' },
    { key: 'request_no', label: 'رقم الطلب' },
    { key: 'inspection', label: 'موعد المعاينة', date: true }
  ],
  other: [{ key: 'work', label: 'العمل المطلوب', wide: true }]
};

const STATUSES = ['طلب جديد', 'بانتظار مستند', 'تحت الفحص', 'بانتظار جهة حكومية', 'تم الإنجاز', 'متوقف'];
const PRIORITIES = ['عادية', 'عاجلة', 'مرتبطة بموعد'];
const uid = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const lines = (s?: string) => (s || '').split('\n').map((x) => x.trim()).filter(Boolean);

/** يبني بيانات الخدمة من الملف؛ وللملفات المقيدة سابقًا يحوّل حقول النصوص الحرة إلى مراحل ومستندات. */
function loadService(file: LegalFile): ServiceData {
  const saved = file.metadata?.service as ServiceData | undefined;
  if (saved) return saved;
  return {
    type: 'other',
    fields: { work: file.requested_work || file.description || '' },
    authority: file.opponent_name || '',
    employee: '',
    status: file.status === 'completed' ? 'تم الإنجاز' : 'طلب جديد',
    priority: 'عادية',
    stages: lines(file.required_procedures).map((t, i) => ({ id: uid() + i, title: t, status: i === 0 ? 'current' : 'upcoming' })),
    docs: lines(file.required_documents).map((t, i) => ({ id: uid() + 'd' + i, name: t, status: 'ناقص', kind: 'أصل' })),
    appointments: [],
    calls: [],
    notes: ''
  };
}

interface Props {
  file: LegalFile;
  stages: CaseStage[];
  fees: FeeRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  onEditFile: () => void;
  onRefreshData: () => void;
}

const money = (n: number) => `${(n || 0).toLocaleString('ar-EG')} ج.م`;
const input = 'w-full h-9 px-2.5 text-xs bg-white border border-[#D5D0C5] rounded focus:border-[#0B1A2A] focus:outline-none';
const btn = 'h-8 px-3 text-xs font-bold rounded cursor-pointer inline-flex items-center gap-1';
const card = 'bg-white border border-[#E5E1D8] rounded';
const tag = (c: string) => `px-2 py-0.5 rounded text-[0.6875rem] font-bold ${c}`;

export const ServiceFileDetail: React.FC<Props> = ({ file, stages, fees, payments, expenses, onEditFile, onRefreshData }) => {
  const [svc, setSvc] = useState<ServiceData>(() => loadService(file));
  const [tab, setTab] = useState<'overview' | 'data' | 'stages' | 'docs' | 'appts' | 'finance' | 'notes'>('overview');
  const [flash, setFlash] = useState('');

  const caseId = stages[0]?.id || '';
  const fee = fees.find((f) => f.legal_file_id === file.id || f.case_id === caseId);
  const filePayments = payments.filter((p) => p.legal_file_id === file.id || p.case_id === caseId);
  const fileExpenses = expenses.filter((e) => e.legal_file_id === file.id || e.case_id === caseId);

  const persist = async (next: ServiceData, msg = 'تم الحفظ') => {
    setSvc(next);
    const metadata = { ...(file.metadata || {}), service: next };
    const patch = {
      metadata,
      requested_work: next.type === 'other' ? next.fields.work || file.requested_work : TYPE_LABEL[next.type],
      status: next.status === 'تم الإنجاز' ? ('completed' as const) : next.status === 'متوقف' ? ('on_hold' as const) : file.status === 'completed' || file.status === 'on_hold' ? ('in_progress' as const) : file.status,
      updated_at: new Date().toISOString()
    };
    await db.legalFiles.update(file.id, patch);
    await db.pendingOperations.add({ operation: 'upsert_legal_file', data: { ...file, ...patch }, timestamp: Date.now() });
    setFlash(msg);
    setTimeout(() => setFlash(''), 1800);
    onRefreshData();
  };

  const done = svc.stages.filter((s) => s.status === 'done').length;
  const progress = svc.stages.length ? Math.round((done / svc.stages.length) * 100) : 0;
  const currentStage = svc.stages.find((s) => s.status === 'current') || svc.stages.find((s) => s.status === 'upcoming');
  const nextAppt = svc.appointments.filter((a) => a.status !== 'تم' && a.date).sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0];
  const docsDone = svc.docs.filter((d) => d.status === 'مكتمل').length;
  const totalFee = fee?.total || 0;
  const paid = filePayments.reduce((s, p) => s + p.amount, 0);
  const spent = fileExpenses.reduce((s, e) => s + e.amount, 0);

  // ---- نماذج الإضافة السريعة ----
  const [stageTitle, setStageTitle] = useState('');
  const [stageDate, setStageDate] = useState('');
  const [docName, setDocName] = useState('');
  const [docKind, setDocKind] = useState<'أصل' | 'صورة'>('أصل');
  const [apptText, setApptText] = useState('');
  const [apptDate, setApptDate] = useState('');
  const [apptWho, setApptWho] = useState('');
  const [callText, setCallText] = useState('');
  const [moveKind, setMoveKind] = useState<'payment' | 'expense'>('payment');
  const [moveAmount, setMoveAmount] = useState('');
  const [moveNote, setMoveNote] = useState('');
  const [feeInput, setFeeInput] = useState('');

  const setStageStatus = (id: string, status: Stage['status']) => {
    let stagesNext = svc.stages.map((s) => (s.id === id ? { ...s, status } : s));
    if (status === 'done' && !stagesNext.some((s) => s.status === 'current')) {
      const nxt = stagesNext.find((s) => s.status === 'upcoming');
      if (nxt) stagesNext = stagesNext.map((s) => (s.id === nxt.id ? { ...s, status: 'current' as const } : s));
    }
    persist({ ...svc, stages: stagesNext });
  };

  const addMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(moveAmount);
    if (!amount || amount <= 0 || !caseId) return;
    const date = getTodayDateString();
    if (moveKind === 'payment') {
      const paymentId = await db.payments.add({ case_id: caseId, legal_file_id: file.id, amount, date, note: moveNote.trim() || 'دفعة أتعاب' } as PaymentRecord);
      const payment = await db.payments.get(paymentId);
      if (payment) await db.pendingOperations.add({ operation: 'insert_payment', data: payment, timestamp: Date.now() });
      if (fee) {
        const updatedFee = { ...fee, paid: fee.paid + amount, remaining: Math.max(0, fee.total - fee.paid - amount), updated_at: new Date().toISOString() };
        await db.fees.put(updatedFee);
        await db.pendingOperations.add({ operation: 'upsert_fee', data: updatedFee, timestamp: Date.now() });
      }
    } else {
      const expenseId = await db.expenses.add({ office_id: OFFICE_INFO.id, case_id: caseId, legal_file_id: file.id, amount, date, category: 'مصروف معاملة', description: moveNote.trim() } as ExpenseRecord);
      const expense = await db.expenses.get(expenseId);
      if (expense) await db.pendingOperations.add({ operation: 'insert_expense', data: expense, timestamp: Date.now() });
    }
    setMoveAmount('');
    setMoveNote('');
    onRefreshData();
  };

  const saveFee = async () => {
    const total = parseFloat(feeInput);
    if (!total || !caseId) return;
    const feeRecord = { case_id: caseId, legal_file_id: file.id, scope: 'stage' as const, total, paid, remaining: Math.max(0, total - paid), updated_at: new Date().toISOString() };
    await db.fees.put(feeRecord);
    await db.pendingOperations.add({ operation: 'upsert_fee', data: feeRecord, timestamp: Date.now() });
    setFeeInput('');
    onRefreshData();
  };

  const tabs = [
    ['overview', 'نظرة عامة'], ['data', 'بيانات المعاملة'], ['stages', 'المراحل والإجراءات'],
    ['docs', `المستندات (${svc.docs.length})`], ['appts', 'المواعيد والمتابعات'], ['finance', 'الماليات'], ['notes', 'الملاحظات والاتصالات']
  ] as const;

  const statusColor = svc.status === 'تم الإنجاز' ? 'bg-[#E6F5ED] text-[#17734E]' : svc.status === 'متوقف' ? 'bg-[#FEE2E2] text-[#A6403A]' : 'bg-[#FFF1DC] text-[#B45309]';

  return (
    <>
      <div className="px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex gap-4 overflow-x-auto shrink-0 text-xs">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`pb-2.5 pt-2 font-bold cursor-pointer border-b-2 whitespace-nowrap ${tab === id ? 'border-[#D3AD6E] text-[#0B1A2A]' : 'border-transparent text-[#5A6472] hover:text-[#0B1A2A]'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-[#0B1A2A]">
        {flash && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#0B1A2A] text-white px-4 py-2 rounded border border-[#D3AD6E] z-50">{flash}</div>}

        {/* شريط الملخص الثابت */}
        <div className={`${card} p-4 grid grid-cols-2 md:grid-cols-4 gap-4`}>
          <div><span className="text-[#5A6472] block">نوع الخدمة</span><strong className="text-sm">{TYPE_LABEL[svc.type]}</strong></div>
          <div><span className="text-[#5A6472] block">العميل</span><strong className="text-sm">{file.client_name}</strong></div>
          <div><span className="text-[#5A6472] block">الجهة الحالية</span><strong className="text-sm">{svc.authority || '—'}</strong></div>
          <div><span className="text-[#5A6472] block">الحالة</span><span className={tag(statusColor)}>{svc.status}</span></div>
        </div>

        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className={`${card} p-3`}><span className="text-[#5A6472]">نسبة الإنجاز</span><b className="block text-xl">{progress}%</b><div className="h-2 bg-[#E7E1D6] rounded mt-1 overflow-hidden"><i className="block h-full bg-[#D3AD6E]" style={{ width: `${progress}%` }} /></div></div>
              <div className={`${card} p-3`}><span className="text-[#5A6472]">المستندات المكتملة</span><b className="block text-xl">{docsDone} / {svc.docs.length}</b></div>
              <div className={`${card} p-3`}><span className="text-[#5A6472]">إجمالي الأتعاب</span><b className="block text-xl">{money(totalFee)}</b></div>
              <div className={`${card} p-3`}><span className="text-[#5A6472]">المتابعة القادمة</span><b className="block text-xl">{nextAppt?.date || '—'}</b></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`${card} p-4 space-y-2`}>
                <div className="font-bold">الإجراء الحالي</div>
                {currentStage ? (
                  <>
                    <div className="text-sm font-bold">{currentStage.title}</div>
                    {currentStage.note && <p className="text-[#5A6472]">{currentStage.note}</p>}
                    <button onClick={() => setStageStatus(currentStage.id, 'done')} className={`${btn} bg-[#D3AD6E] text-[#0B1A2A]`}>تعليم كمكتمل</button>
                  </>
                ) : <p className="text-[#5A6472]">لا توجد مراحل مسجلة. أضفها من تبويب «المراحل والإجراءات».</p>}
              </div>
              <div className={`${card} p-4 space-y-2`}>
                <div className="font-bold">الخطوة القادمة</div>
                {nextAppt ? (
                  <>
                    <div className="text-sm font-bold">{nextAppt.text}</div>
                    <p className="text-[#5A6472]">{nextAppt.date}{nextAppt.who ? ` · ${nextAppt.who}` : ''}</p>
                  </>
                ) : <p className="text-[#5A6472]">لا توجد متابعة قادمة. أضف موعدًا من «المواعيد والمتابعات».</p>}
              </div>
            </div>
            {(file.requested_work || file.description) && (
              <div className={`${card} p-4`}><div className="font-bold mb-1">وصف المعاملة</div><p className="text-[#5A6472] whitespace-pre-wrap leading-relaxed">{file.requested_work || file.description}</p></div>
            )}
          </div>
        )}

        {tab === 'data' && (
          <div className={`${card} p-4 space-y-4`}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div><label className="block text-[#5A6472] mb-1">نوع الخدمة</label>
                <select className={input} value={svc.type} onChange={(e) => persist({ ...svc, type: e.target.value as ServiceType }, 'تم تغيير نوع الخدمة')}>
                  {(Object.keys(TYPE_LABEL) as ServiceType[]).map((k) => <option key={k} value={k}>{TYPE_LABEL[k]}</option>)}
                </select></div>
              <div><label className="block text-[#5A6472] mb-1">حالة الملف</label>
                <select className={input} value={svc.status} onChange={(e) => persist({ ...svc, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select></div>
              <div><label className="block text-[#5A6472] mb-1">الأولوية</label>
                <select className={input} value={svc.priority} onChange={(e) => persist({ ...svc, priority: e.target.value })}>
                  {PRIORITIES.map((s) => <option key={s}>{s}</option>)}
                </select></div>
            </div>

            <div className="border-r-4 border-[#D3AD6E] pr-2 font-bold">بيانات {TYPE_LABEL[svc.type]}</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {TYPE_FIELDS[svc.type].map((f) => (
                <div key={f.key} className={f.wide ? 'md:col-span-3' : ''}>
                  <label className="block text-[#5A6472] mb-1">{f.label}</label>
                  {f.options ? (
                    <select className={input} value={svc.fields[f.key] || ''} onChange={(e) => persist({ ...svc, fields: { ...svc.fields, [f.key]: e.target.value } })}>
                      <option value="">—</option>
                      {f.options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input className={input} type={f.date ? 'date' : 'text'} defaultValue={svc.fields[f.key] || ''}
                      onBlur={(e) => e.target.value !== (svc.fields[f.key] || '') && persist({ ...svc, fields: { ...svc.fields, [f.key]: e.target.value } })} />
                  )}
                </div>
              ))}
            </div>

            <div className="border-r-4 border-[#D3AD6E] pr-2 font-bold">العميل والجهة</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div><label className="block text-[#5A6472] mb-1">اسم العميل</label><div className={`${input} flex items-center bg-[#FBFAF7]`}>{file.client_name}</div></div>
              <div><label className="block text-[#5A6472] mb-1">الهاتف</label><div className={`${input} flex items-center bg-[#FBFAF7]`} dir="ltr">{file.client_phone || '—'}</div></div>
              <div><label className="block text-[#5A6472] mb-1">الرقم القومي</label><div className={`${input} flex items-center bg-[#FBFAF7]`} dir="ltr">{file.client_national_id || '—'}</div></div>
              <div><label className="block text-[#5A6472] mb-1">الجهة الحالية</label>
                <input className={input} defaultValue={svc.authority || ''} onBlur={(e) => e.target.value !== (svc.authority || '') && persist({ ...svc, authority: e.target.value })} /></div>
              <div><label className="block text-[#5A6472] mb-1">موظف الجهة</label>
                <input className={input} defaultValue={svc.employee || ''} placeholder="إن وجد" onBlur={(e) => e.target.value !== (svc.employee || '') && persist({ ...svc, employee: e.target.value })} /></div>
            </div>
            <button onClick={onEditFile} className={`${btn} border border-[#0B1A2A] bg-white`}>تعديل بيانات العميل والتوكيل</button>
          </div>
        )}

        {tab === 'stages' && (
          <div className="space-y-4">
            <div className={`${card} p-4 space-y-2`}>
              <div className="flex items-center justify-between"><b>تقدم المعاملة</b><b>{done} / {svc.stages.length}</b></div>
              <div className="h-3 bg-[#E7E1D6] rounded overflow-hidden"><i className="block h-full bg-[#D3AD6E]" style={{ width: `${progress}%` }} /></div>
            </div>
            <form className={`${card} p-4 grid grid-cols-1 md:grid-cols-[1fr_160px_auto] gap-2 items-end`} onSubmit={(e) => {
              e.preventDefault();
              if (!stageTitle.trim()) return;
              persist({ ...svc, stages: [...svc.stages, { id: uid(), title: stageTitle.trim(), date: stageDate || undefined, status: svc.stages.some((s) => s.status === 'current') ? 'upcoming' : 'current' }] }, 'تمت إضافة المرحلة');
              setStageTitle(''); setStageDate('');
            }}>
              <div><label className="block text-[#5A6472] mb-1">اسم المرحلة / الإجراء</label><input className={input} value={stageTitle} onChange={(e) => setStageTitle(e.target.value)} placeholder="مثال: استلام أصل المستند" /></div>
              <div><label className="block text-[#5A6472] mb-1">تاريخ الاستحقاق</label><input className={input} type="date" value={stageDate} onChange={(e) => setStageDate(e.target.value)} /></div>
              <button className={`${btn} bg-[#0B1A2A] text-white`}>إضافة</button>
            </form>
            <div className={`${card} p-4`}>
              {svc.stages.length === 0 && <p className="text-[#5A6472]">لا توجد مراحل بعد.</p>}
              <div className="space-y-2">
                {svc.stages.map((s) => (
                  <div key={s.id} className={`border rounded p-3 flex items-center gap-3 ${s.status === 'current' ? 'border-[#D3AD6E] bg-[#FFF9EE]' : 'border-[#E5E1D8]'}`}>
                    <span className={tag(s.status === 'done' ? 'bg-[#E6F5ED] text-[#17734E]' : s.status === 'current' ? 'bg-[#FFF1DC] text-[#B45309]' : 'bg-[#E8F1FA] text-[#2D628F]')}>
                      {s.status === 'done' ? 'مكتمل' : s.status === 'current' ? 'الحالية' : 'قادمة'}
                    </span>
                    <span className="flex-1 font-semibold">{s.title}{s.date ? <span className="text-[#5A6472] font-normal"> · {s.date}</span> : null}</span>
                    {s.status !== 'done' && <button onClick={() => setStageStatus(s.id, 'done')} className={`${btn} border border-[#D5D0C5] bg-white`}>إنجاز</button>}
                    {s.status === 'upcoming' && <button onClick={() => persist({ ...svc, stages: svc.stages.map((x) => ({ ...x, status: x.id === s.id ? 'current' : x.status === 'current' ? 'upcoming' : x.status })) })} className={`${btn} border border-[#D5D0C5] bg-white`}>جعلها الحالية</button>}
                    <button onClick={() => persist({ ...svc, stages: svc.stages.filter((x) => x.id !== s.id) })} className="text-[#A6403A] cursor-pointer" title="حذف">✕</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'docs' && (
          <div className="space-y-4">
            <form className={`${card} p-4 grid grid-cols-1 md:grid-cols-[1fr_120px_auto] gap-2 items-end`} onSubmit={(e) => {
              e.preventDefault();
              if (!docName.trim()) return;
              persist({ ...svc, docs: [...svc.docs, { id: uid(), name: docName.trim(), status: 'ناقص', kind: docKind }] }, 'تمت إضافة المستند');
              setDocName('');
            }}>
              <div><label className="block text-[#5A6472] mb-1">مستند مطلوب</label><input className={input} value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="مثال: أصل عقد البيع" /></div>
              <div><label className="block text-[#5A6472] mb-1">أصل / صورة</label>
                <select className={input} value={docKind} onChange={(e) => setDocKind(e.target.value as any)}><option>أصل</option><option>صورة</option></select></div>
              <button className={`${btn} bg-[#0B1A2A] text-white`}>＋ إضافة</button>
            </form>
            <div className={`${card} overflow-hidden`}>
              <table className="w-full text-right border-collapse text-xs">
                <thead><tr className="bg-[#FAF8F4] text-[#5A6472] h-9"><th className="px-3">المستند</th><th className="px-3">الحالة</th><th className="px-3">أصل / صورة</th><th className="px-3">مكان الحفظ</th><th className="px-3 w-10"></th></tr></thead>
                <tbody>
                  {svc.docs.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-[#5A6472]">لا توجد مستندات مسجلة.</td></tr>}
                  {svc.docs.map((d) => (
                    <tr key={d.id} className="border-t border-[#E5E1D8] h-11">
                      <td className="px-3 font-semibold">{d.name}</td>
                      <td className="px-3">
                        <select className="h-8 px-1 border border-[#D5D0C5] rounded bg-white" value={d.status} onChange={(e) => persist({ ...svc, docs: svc.docs.map((x) => (x.id === d.id ? { ...x, status: e.target.value as DocItem['status'] } : x)) })}>
                          <option>مكتمل</option><option>ناقص</option><option>سيطلب لاحقًا</option>
                        </select>
                      </td>
                      <td className="px-3">{d.kind}</td>
                      <td className="px-3"><input className="h-8 px-2 border border-[#E5E1D8] rounded w-full" defaultValue={d.location || ''} placeholder="لدى العميل / الأرشيف…" onBlur={(e) => e.target.value !== (d.location || '') && persist({ ...svc, docs: svc.docs.map((x) => (x.id === d.id ? { ...x, location: e.target.value } : x)) })} /></td>
                      <td className="px-3"><button onClick={() => persist({ ...svc, docs: svc.docs.filter((x) => x.id !== d.id) })} className="text-[#A6403A] cursor-pointer">✕</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[#5A6472]">لحفظ ملفات المستندات نفسها (صور/PDF) استخدم مجلد المكتب من زر «المجلد المحلي».</p>
          </div>
        )}

        {tab === 'appts' && (
          <div className="space-y-4">
            <form className={`${card} p-4 grid grid-cols-1 md:grid-cols-[1fr_150px_180px_auto] gap-2 items-end`} onSubmit={(e) => {
              e.preventDefault();
              if (!apptText.trim()) return;
              persist({ ...svc, appointments: [...svc.appointments, { id: uid(), text: apptText.trim(), date: apptDate || undefined, who: apptWho.trim() || undefined, status: 'قادم' }] }, 'تمت إضافة الموعد');
              setApptText(''); setApptDate(''); setApptWho('');
            }}>
              <div><label className="block text-[#5A6472] mb-1">المتابعة</label><input className={input} value={apptText} onChange={(e) => setApptText(e.target.value)} /></div>
              <div><label className="block text-[#5A6472] mb-1">التاريخ</label><input className={input} type="date" value={apptDate} onChange={(e) => setApptDate(e.target.value)} /></div>
              <div><label className="block text-[#5A6472] mb-1">الجهة / المسؤول</label><input className={input} value={apptWho} onChange={(e) => setApptWho(e.target.value)} /></div>
              <button className={`${btn} bg-[#0B1A2A] text-white`}>＋ موعد</button>
            </form>
            <div className={`${card} overflow-hidden`}>
              <table className="w-full text-right border-collapse text-xs">
                <thead><tr className="bg-[#FAF8F4] text-[#5A6472] h-9"><th className="px-3">التاريخ</th><th className="px-3">المتابعة</th><th className="px-3">الجهة / المسؤول</th><th className="px-3">الحالة</th><th className="px-3 w-20"></th></tr></thead>
                <tbody>
                  {svc.appointments.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-[#5A6472]">لا توجد مواعيد.</td></tr>}
                  {[...svc.appointments].sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map((a) => (
                    <tr key={a.id} className="border-t border-[#E5E1D8] h-11">
                      <td className="px-3 font-mono tabular-nums">{a.date || '—'}</td>
                      <td className="px-3 font-semibold">{a.text}</td>
                      <td className="px-3">{a.who || '—'}</td>
                      <td className="px-3"><span className={tag(a.status === 'تم' ? 'bg-[#E6F5ED] text-[#17734E]' : 'bg-[#E8F1FA] text-[#2D628F]')}>{a.status}</span></td>
                      <td className="px-3 whitespace-nowrap">
                        {a.status !== 'تم' && <button onClick={() => persist({ ...svc, appointments: svc.appointments.map((x) => (x.id === a.id ? { ...x, status: 'تم' } : x)) })} className="text-[#17734E] ml-2 cursor-pointer">تم</button>}
                        <button onClick={() => persist({ ...svc, appointments: svc.appointments.filter((x) => x.id !== a.id) })} className="text-[#A6403A] cursor-pointer">✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'finance' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className={`${card} p-3`}><span className="text-[#5A6472]">الأتعاب المتفق عليها</span><b className="block text-lg">{money(totalFee)}</b></div>
              <div className={`${card} p-3`}><span className="text-[#5A6472]">المدفوع</span><b className="block text-lg text-[#17734E]">{money(paid)}</b></div>
              <div className={`${card} p-3`}><span className="text-[#5A6472]">المتبقي</span><b className="block text-lg">{money(Math.max(0, totalFee - paid))}</b></div>
              <div className={`${card} p-3`}><span className="text-[#5A6472]">المصروفات</span><b className="block text-lg text-[#A6403A]">{money(spent)}</b></div>
            </div>
            {!fee && (
              <div className={`${card} p-4 flex items-end gap-2`}>
                <div className="flex-1"><label className="block text-[#5A6472] mb-1">تحديد الأتعاب المتفق عليها (ج.م)</label><input className={input} type="number" value={feeInput} onChange={(e) => setFeeInput(e.target.value)} /></div>
                <button onClick={saveFee} className={`${btn} bg-[#0B1A2A] text-white`}>حفظ</button>
              </div>
            )}
            <form className={`${card} p-4 grid grid-cols-1 md:grid-cols-[140px_140px_1fr_auto] gap-2 items-end`} onSubmit={addMovement}>
              <div><label className="block text-[#5A6472] mb-1">النوع</label>
                <select className={input} value={moveKind} onChange={(e) => setMoveKind(e.target.value as any)}><option value="payment">دفعة أتعاب (إيراد)</option><option value="expense">مصروف</option></select></div>
              <div><label className="block text-[#5A6472] mb-1">المبلغ (ج.م)</label><input className={input} type="number" value={moveAmount} onChange={(e) => setMoveAmount(e.target.value)} /></div>
              <div><label className="block text-[#5A6472] mb-1">البيان</label><input className={input} value={moveNote} onChange={(e) => setMoveNote(e.target.value)} /></div>
              <button className={`${btn} bg-[#0B1A2A] text-white`}>＋ حركة</button>
            </form>
            <div className={`${card} overflow-hidden`}>
              <table className="w-full text-right border-collapse text-xs">
                <thead><tr className="bg-[#FAF8F4] text-[#5A6472] h-9"><th className="px-3">التاريخ</th><th className="px-3">البيان</th><th className="px-3">النوع</th><th className="px-3">المبلغ</th></tr></thead>
                <tbody>
                  {filePayments.length + fileExpenses.length === 0 && <tr><td colSpan={4} className="p-4 text-center text-[#5A6472]">لا توجد حركات مالية.</td></tr>}
                  {[
                    ...filePayments.map((p) => ({ date: p.date, text: p.note || 'دفعة', kind: 'إيراد', amount: p.amount })),
                    ...fileExpenses.map((x) => ({ date: x.date, text: x.description || x.category, kind: 'مصروف', amount: x.amount }))
                  ].sort((a, b) => b.date.localeCompare(a.date)).map((m, i) => (
                    <tr key={i} className="border-t border-[#E5E1D8] h-10">
                      <td className="px-3 font-mono tabular-nums">{m.date}</td>
                      <td className="px-3">{m.text}</td>
                      <td className="px-3"><span className={tag(m.kind === 'إيراد' ? 'bg-[#E6F5ED] text-[#17734E]' : 'bg-[#FFF1DC] text-[#B45309]')}>{m.kind}</span></td>
                      <td className="px-3 tabular-nums">{money(m.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'notes' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`${card} p-4 space-y-2`}>
              <b>الملاحظات الداخلية</b>
              <textarea className="w-full min-h-[180px] p-2.5 border border-[#D5D0C5] rounded leading-relaxed" defaultValue={svc.notes} onBlur={(e) => e.target.value !== svc.notes && persist({ ...svc, notes: e.target.value }, 'تم حفظ الملاحظة')} />
            </div>
            <div className={`${card} p-4 space-y-2`}>
              <b>سجل الاتصالات</b>
              <form className="flex gap-2" onSubmit={(e) => {
                e.preventDefault();
                if (!callText.trim()) return;
                persist({ ...svc, calls: [{ id: uid(), date: getTodayDateString(), text: callText.trim() }, ...svc.calls] }, 'تم تسجيل الاتصال');
                setCallText('');
              }}>
                <input className={input} value={callText} onChange={(e) => setCallText(e.target.value)} placeholder="مثال: اتصال بالعميل لطلب أصل العقد" />
                <button className={`${btn} bg-[#0B1A2A] text-white`}>＋ تسجيل</button>
              </form>
              <div className="divide-y divide-[#E5E1D8]">
                {svc.calls.length === 0 && <p className="text-[#5A6472] py-2">لا توجد اتصالات مسجلة.</p>}
                {svc.calls.map((c) => (
                  <div key={c.id} className="py-2 flex items-start gap-2">
                    <div className="flex-1"><b className="font-mono tabular-nums">{c.date}</b><p className="text-[#5A6472]">{c.text}</p></div>
                    <button onClick={() => persist({ ...svc, calls: svc.calls.filter((x) => x.id !== c.id) })} className="text-[#A6403A] cursor-pointer">✕</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
