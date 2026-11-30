import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  LegalFile,
  CaseStage,
  CourtSession,
  CaseParty,
  CaseDocument,
  OFFICE_INFO,
  db,
  formatCaseNo
} from '../db/dexieDb';
import {
  X,
  Printer,
  Scale,
  Calendar,
  Clock,
  Users,
  FileText,
  CheckCircle2,
  FileCheck,
  Download
} from 'lucide-react';

interface CourtPrintPackModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedFileId?: string | null;
  /** الورقة التي تُفتح أولاً (الافتراضي: ورقة التحضير) */
  initialSheet?: PrintSheetType;
  files: LegalFile[];
  cases: CaseStage[];
  sessions: CourtSession[];
  parties: CaseParty[];
  documents?: CaseDocument[];
}

import { PrintHeader } from './PrintHeader';

export type PrintSheetType =
  | 'prep_pleading'
  | 'sessions_timeline'
  | 'case_parties'
  | 'portfolio'
  | 'daily_roll'
  | 'all';

export const CourtPrintPackModal: React.FC<CourtPrintPackModalProps> = ({
  isOpen,
  onClose,
  selectedFileId,
  initialSheet,
  files,
  cases,
  sessions,
  parties,
  documents = []
}) => {
  // Default to hearing prep sheet as requested
  const [selectedSheet, setSelectedSheet] = useState<PrintSheetType>(initialSheet || 'prep_pleading');
  const [currentFileId, setCurrentFileId] = useState<string | null>(selectedFileId || null);
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);
  // يوم الرول المطبوع: الافتراضي اليوم، وبعد الثانية ظهرًا الغد (قاعدة المكتب)
  const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const defaultRollDay = () => {
    const d = new Date();
    if (d.getHours() >= 14) d.setDate(d.getDate() + 1);
    return dayKey(d);
  };
  const [rollDate, setRollDate] = useState<string>(defaultRollDay());
  // مهام الرول اليومية (تُحفظ لكل يوم على الجهاز)
  const [rollTasks, setRollTasks] = useState<string[]>([]);
  const [newTask, setNewTask] = useState('');
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`qayd_roll_tasks_${rollDate}`);
      setRollTasks(raw ? JSON.parse(raw) : []);
    } catch { setRollTasks([]); }
  }, [rollDate]);
  const saveTasks = (list: string[]) => {
    setRollTasks(list);
    try { localStorage.setItem(`qayd_roll_tasks_${rollDate}`, JSON.stringify(list)); } catch { /* التخزين غير متاح */ }
  };
  // «المطلوب في الجلسة» يُكتب هنا ويُحفظ في الجلسة نفسها
  const [requiredDraft, setRequiredDraft] = useState<Record<string, string>>({});

  // حافظة المستندات: تُحفظ لكل ملف على الجهاز (localStorage) وتبقى حتى بعد الإغلاق
  type PortfolioItem = { name: string; kind: 'أصل' | 'صورة'; note?: string };
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);
  const [portfolioNo, setPortfolioNo] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemKind, setNewItemKind] = useState<'أصل' | 'صورة'>('صورة');
  const [newItemNote, setNewItemNote] = useState('');
  const portfolioKey = currentFileId ? `qayd_portfolio_${currentFileId}` : null;

  useEffect(() => {
    try {
      const raw = portfolioKey ? localStorage.getItem(portfolioKey) : null;
      const o = raw ? JSON.parse(raw) : null;
      setPortfolioItems(Array.isArray(o?.items) ? o.items : []);
      setPortfolioNo(o?.no || '');
    } catch {
      setPortfolioItems([]);
      setPortfolioNo('');
    }
  }, [portfolioKey]);

  const savePortfolio = (items: PortfolioItem[], no: string) => {
    setPortfolioItems(items);
    setPortfolioNo(no);
    try {
      if (portfolioKey) localStorage.setItem(portfolioKey, JSON.stringify({ items, no }));
    } catch { /* التخزين غير متاح */ }
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedSheet(initialSheet || 'prep_pleading');
      setRollDate(defaultRollDay());
    }
  }, [isOpen, initialSheet]);

  useEffect(() => {
    if (selectedFileId) {
      setCurrentFileId(selectedFileId);
    } else if (files.length > 0 && !currentFileId) {
      setCurrentFileId(files[0].id);
    }
  }, [selectedFileId, files]);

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

  // نسخة الطباعة: تُرسَل الأوراق وحدها (بلا إطار مركز الطباعة) عبر عنصر مستقل خارج جذر التطبيق
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    let el = document.getElementById('qayd-print-root');
    if (!el) {
      el = document.createElement('div');
      el.id = 'qayd-print-root';
      document.body.appendChild(el);
    }
    setPrintRoot(el);
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleSavePdf = async () => {
    // في تطبيق سطح المكتب: حفظ PDF مباشرة في مجلد المكتب وفتحه. في المتصفح: حوار الطباعة.
    const api = window.electronAPI;
    if (api?.isElectron && api.printToPdf) {
      const name = `${activeFile?.file_code || 'ورقة'}-${selectedSheet}`;
      const res = await api.printToPdf(name);
      setCopiedNotification(res.success ? `تم حفظ الملف: ${res.path}` : `تعذر الحفظ: ${res.error || ''}`);
      setTimeout(() => setCopiedNotification(null), 4000);
      return;
    }
    window.print();
  };

  const activeFile = currentFileId
    ? files.find((f) => f.id === currentFileId)
    : files[0] || null;

  const fileStages = activeFile
    ? cases.filter((c) => c.legal_file_id === activeFile.id).sort((a, b) => a.stage_order - b.stage_order)
    : [];

  const latestStage = fileStages[fileStages.length - 1];
  const firstStage = fileStages[0];
  const caseNoText = formatCaseNo(latestStage) || 'قيد الرفع';
  const hasCaseNo = !!formatCaseNo(latestStage);
  const caseNumOnly = hasCaseNo ? (latestStage?.case_number || '').split('لسنة')[0].trim() : '';
  const caseYearOnly = hasCaseNo ? (latestStage?.case_year || ((latestStage?.case_number || '').split('لسنة')[1] || '').trim()) : '';
  // الصفة (للموكل والخصم) كما في آخر مرحلة
  const clientRoleText = (latestStage?.stage_kind === 'appeal' ? latestStage.client_role : activeFile?.client_role) || 'مدعي';
  const opponentRoleText = (latestStage?.stage_kind === 'appeal' ? latestStage.opponent_role : activeFile?.opponent_role) || 'مدعى عليه';
  // «وكيل المدعي»: إضافة «ال» لأول كلمة (مدعى عليه → المدعى عليه)
  const withAl = (role: string) => role.split(' ').map((w, i) => (i === 0 && !w.startsWith('ال') ? 'ال' + w : w)).join(' ');
  const clientRoleAl = withAl(clientRoleText);
  const dmy = (d?: string) => {
    const s = (d || '').slice(0, 10);
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]} / ${m[2]} / ${m[1]}` : s;
  };

  const stageIds = activeFile ? [activeFile.id, ...fileStages.map((c) => c.id)] : [];

  const fileSessions = activeFile
    ? sessions
        .filter((s) => stageIds.includes(s.case_id) || s.legal_file_id === activeFile.id)
        .sort((a, b) => (a.session_date || '').localeCompare(b.session_date || '')) // chronological
    : sessions;

  const clientParties = activeFile
    ? parties.filter(
        (p) => p.party_type === 'client' && (stageIds.includes(p.case_id || '') || p.legal_file_id === activeFile.id)
      )
    : [];

  const opponentParties = activeFile
    ? parties.filter(
        (p) => p.party_type === 'opponent' && (stageIds.includes(p.case_id || '') || p.legal_file_id === activeFile.id)
      )
    : [];

  const fileDocs = activeFile
    ? documents.filter((d) => d.legal_file_id === activeFile.id)
    : [];

  // Find next or today's session
  const now0 = new Date();
  const todayDateStr = `${now0.getFullYear()}-${String(now0.getMonth() + 1).padStart(2, '0')}-${String(now0.getDate()).padStart(2, '0')}`;
  const upcomingIndex = fileSessions.findIndex((s) => (s.session_date || '') >= todayDateStr);
  const upcomingSession = upcomingIndex >= 0 ? fileSessions[upcomingIndex] : fileSessions[fileSessions.length - 1];
  const previousSession =
    upcomingIndex > 0
      ? fileSessions[upcomingIndex - 1]
      : fileSessions.length > 1 && upcomingIndex === -1
      ? fileSessions[fileSessions.length - 2]
      : null;

  // اسم المحكمة/الدائرة: من الجلسة، وإلا من القضية (المرحلة) التي تتبعها الجلسة
  const courtOf = (s?: CourtSession | null) =>
    s?.court_name || cases.find((c) => c.id === s?.case_id)?.court_name || latestStage?.court_name || '';
  const circuitOf = (s?: CourtSession | null) =>
    s?.circuit || cases.find((c) => c.id === s?.case_id)?.circuit || latestStage?.circuit || '';

  const todayStr = new Date().toLocaleDateString('ar-EG-u-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const sheetsJsx = (
    <>

          {/* =========================================================================
              SHEET A: COURT HEARING PREPARATION SHEET (ورقة التحضير والمرافعة)
              - Contains ONLY:
                1. Case info & parties summary
                2. Previous Session & Decision
                3. Required action for current session & attached exhibits
                4. Court bench observations & decision space
              - Completely separated from the 10-20 sessions timeline
             ========================================================================= */}
          {(selectedSheet === 'all' || selectedSheet === 'prep_pleading') && activeFile && (
            <div className="print-sheet prep-sheet compact-sheet page-break-after">
              <PrintHeader file={activeFile} />

              <h2 className="text-center text-base font-bold underline underline-offset-4">ورقة تحضير الجلسة</h2>

              {/* بيانات المحكمة والقضية والرول والجلسة (مرة واحدة) */}
              <div className="border border-black text-xs grid grid-cols-3 bg-neutral-50">
                {[
                  ['المحكمة', courtOf(upcomingSession) || '—'],
                  ['الدائرة / القاعة', circuitOf(upcomingSession) || '—'],
                  ['رقم الدعوى', caseNoText],
                  ['الرول', upcomingSession?.roll ? `#${upcomingSession.roll}` : '—'],
                  ['تاريخ الجلسة', (upcomingSession?.session_date || todayDateStr).slice(0, 10)],
                  ['موضوع الدعوى', activeFile.title || '—']
                ].map(([k, v], i) => (
                  <div key={k} className={`p-1.5 ${i % 3 !== 2 ? 'border-l border-black' : ''} ${i >= 3 ? 'border-t border-black' : ''}`}>
                    <span className="block text-[0.625rem] text-neutral-600">{k}:</span>
                    <strong className={k === 'الرول' ? 'text-base font-mono' : k === 'تاريخ الجلسة' || k === 'رقم الدعوى' ? 'font-mono' : ''}>
                      {k === 'تاريخ الجلسة' ? <bdi dir="ltr">{v}</bdi> : v}
                    </strong>
                  </div>
                ))}
              </div>

              {/* الأطراف: بخط كبير يُقرأ من القاعة */}
              <div className="border-2 border-black grid grid-cols-2">
                <div className="p-2 border-l-2 border-black">
                  <div className="text-sm font-bold">
                    موكلنا <span className="border-2 border-black font-extrabold px-1.5 py-0.5 rounded-sm mr-1">{latestStage?.stage_kind === 'appeal' ? latestStage.client_role : activeFile.client_role || 'مدعي'}</span>
                  </div>
                  <div className="text-lg font-extrabold leading-tight mt-1">{activeFile.client_name}</div>
                  {clientParties[0]?.power_of_attorney_number && (
                    <div className="text-[0.6875rem] text-neutral-700 mt-0.5">توكيل {clientParties[0].power_of_attorney_number} لسنة {clientParties[0].power_of_attorney_year || '—'}</div>
                  )}
                </div>
                <div className="p-2">
                  <div className="text-sm font-bold">
                    الخصم <span className="border border-black px-1.5 py-0.5 rounded-sm mr-1">{latestStage?.stage_kind === 'appeal' ? latestStage.opponent_role : activeFile.opponent_role || 'مدعى عليه'}</span>
                  </div>
                  <div className="text-lg font-extrabold leading-tight mt-1">{activeFile.opponent_name || '—'}</div>
                  {opponentParties[0]?.notes && <div className="text-[0.6875rem] text-neutral-700 mt-0.5">وكيله: {opponentParties[0].notes}</div>}
                </div>
              </div>

              {/* الجلسة السابقة والمطلوب */}
              <div className="border border-black text-xs">
                <div className="p-1.5 border-b border-black">
                  <div className="flex items-center justify-between">
                    <strong>الجلسة السابقة: <bdi dir="ltr" className="font-mono">{previousSession ? (previousSession.session_date || '').slice(0, 10) : 'لا توجد (الجلسة الأولى)'}</bdi></strong>
                    {previousSession?.roll && <span className="font-mono">رول #{previousSession.roll}</span>}
                  </div>
                  {previousSession && (
                    <div className="mt-0.5"><span className="text-neutral-600">القرار: </span><strong>{previousSession.decision || previousSession.case_status || '—'}</strong></div>
                  )}
                </div>
                <div className="p-1.5">
                  <strong>المطلوب في هذه الجلسة:</strong>
                  {(() => {
                    const sid = upcomingSession?.id || '';
                    const val = requiredDraft[sid] ?? upcomingSession?.required_action ?? '';
                    return (
                      <>
                        {upcomingSession && (
                          <input
                            className="no-print mt-1 w-full h-9 px-2 text-sm border border-[#D3AD6E] rounded bg-[#FFFDF8]"
                            placeholder="اكتب المطلوب في الجلسة (يُحفظ ويُطبع)"
                            value={val}
                            onChange={(e) => setRequiredDraft((d) => ({ ...d, [sid]: e.target.value }))}
                            onBlur={async () => {
                              const v = (requiredDraft[sid] ?? '').trim();
                              if (requiredDraft[sid] === undefined || v === (upcomingSession.required_action || '')) return;
                              await db.transaction('rw', [db.sessions, db.pendingOperations], async () => {
                                await db.sessions.update(sid, { required_action: v || undefined, updated_at: new Date().toISOString() });
                                const updatedSession = await db.sessions.get(sid);
                                if (updatedSession) await db.pendingOperations.add({ operation: 'update_session', data: updatedSession, timestamp: Date.now() });
                              });
                            }}
                          />
                        )}
                        {val ? (
                          <div className="print-only mt-0.5 text-sm font-bold leading-relaxed">{val}</div>
                        ) : (
                          <div className="print-only mt-2 border-b border-dotted border-black h-4" />
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* حافظة المستندات: تظهر فقط إن أُضيفت، ولا يوجد جدول افتراضي */}
              {portfolioItems.length > 0 ? (
                <div className="border border-black p-1.5 text-xs avoid-break">
                  <strong>حافظة مستندات تُقدَّم بالجلسة{portfolioNo ? ` رقم (${portfolioNo})` : ''} — {portfolioItems.length}:</strong>{' '}
                  {portfolioItems.map((it, i) => `${i + 1}) ${it.name} (${it.kind})`).join(' ، ')}
                </div>
              ) : (
                <div className="no-print p-2 bg-[#FAF8F3] border border-dashed border-[#D3AD6E] rounded text-xs flex items-center justify-between gap-2">
                  <span className="text-[#5A6472]">لا مستندات لهذه الجلسة؟ اتركها هكذا. وإن كنت ستقدّم حافظة مستندات فأضفها:</span>
                  <button onClick={() => setSelectedSheet('portfolio')} className="h-8 px-3 text-xs font-bold text-white bg-[#0B1A2A] rounded cursor-pointer">＋ إضافة حافظة مستندات</button>
                </div>
              )}

              {/* تدوين القاعة: يملأ ما تبقى من الصفحة */}
              <div className="prep-notes border border-black p-1.5 text-xs flex flex-col">
                <strong>وقائع المرافعة وملاحظات القاعة:</strong>
                <div className="flex-1" />
              </div>

              <div className="border border-black text-xs grid grid-cols-3">
                <div className="col-span-2 p-1.5 border-l border-black" style={{ minHeight: '30mm' }}>
                  <strong>قرار المحكمة:</strong>
                </div>
                <div className="p-1.5" style={{ minHeight: '30mm' }}>
                  <strong>الجلسة القادمة:</strong>
                  <div className="mt-6 border-b border-dotted border-black h-4" />
                </div>
              </div>

              <div className="flex items-end justify-between text-xs pt-1">
                <span>المحامي الحاضر: <span className="inline-block w-56 border-b border-dotted border-black align-bottom">&nbsp;</span></span>
                <span>التوقيع: <span className="inline-block w-40 border-b border-dotted border-black align-bottom">&nbsp;</span></span>
              </div>
            </div>
          )}

          {/* =========================================================================
              حافظة مستندات مستقلة تُقدَّم للمحكمة (ورقة منفصلة عن ورقة التحضير)
             ========================================================================= */}
          {(selectedSheet === 'all' ? portfolioItems.length > 0 : selectedSheet === 'portfolio') && activeFile && (
            <div className="print-sheet compact-sheet space-y-4 page-break-after">
              {/* محرر الحافظة (لا يُطبع) */}
              <div className="no-print p-3 bg-[#FAF8F3] border-2 border-[#D3AD6E] rounded space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-xs text-[#0B1A2A]">محتويات الحافظة (تُحفظ تلقائيًا لهذا الملف):</strong>
                  <div className="flex items-center gap-2">
                    {fileDocs.some((d) => !portfolioItems.some((it) => it.name === d.name)) && (
                      <button
                        onClick={() =>
                          savePortfolio(
                            [
                              ...portfolioItems,
                              ...fileDocs
                                .filter((d) => !portfolioItems.some((it) => it.name === d.name))
                                .map((d) => ({ name: d.name, kind: (d.is_original ? 'أصل' : 'صورة') as 'أصل' | 'صورة' }))
                            ],
                            portfolioNo
                          )
                        }
                        className="h-8 px-3 text-xs font-semibold text-[#0B1A2A] bg-white border border-[#0B1A2A] rounded cursor-pointer"
                      >
                        استيراد من مستندات الملف
                      </button>
                    )}
                    <input
                      value={portfolioNo}
                      onChange={(e) => savePortfolio(portfolioItems, e.target.value)}
                      placeholder="رقم الحافظة (اختياري)"
                      className="h-8 w-40 px-2 text-xs border border-[#D5D0C5] rounded bg-white"
                    />
                  </div>
                </div>
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newItemName.trim()) return;
                    savePortfolio([...portfolioItems, { name: newItemName.trim(), kind: newItemKind, note: newItemNote.trim() || undefined }], portfolioNo);
                    setNewItemName('');
                    setNewItemNote('');
                  }}
                >
                  <input
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="بيان المستند (مثال: عقد إيجار مؤرخ 2024/1/1)"
                    className="h-8 flex-1 min-w-[220px] px-2 text-xs border border-[#D5D0C5] rounded bg-white"
                  />
                  <select value={newItemKind} onChange={(e) => setNewItemKind(e.target.value as 'أصل' | 'صورة')} className="h-8 px-2 text-xs border border-[#D5D0C5] rounded bg-white">
                    <option value="صورة">صورة</option>
                    <option value="أصل">أصل</option>
                  </select>
                  <input
                    value={newItemNote}
                    onChange={(e) => setNewItemNote(e.target.value)}
                    placeholder="ملاحظات (تُطبع بجوار المستند)"
                    className="h-8 w-full sm:w-56 px-2 text-xs border border-[#D5D0C5] rounded bg-white"
                  />
                  <button className="h-8 px-3 text-xs font-bold text-white bg-[#0B1A2A] rounded cursor-pointer">إضافة</button>
                </form>
                {portfolioItems.length > 0 && (
                  <ul className="text-xs space-y-1">
                    {portfolioItems.map((it, i) => (
                      <li key={i} className="flex items-center gap-2 bg-white border border-[#E5E1D8] rounded px-2 py-1">
                        <span className="flex-1">{i + 1}. {it.name} <em className="text-[#5A6472] not-italic">({it.kind})</em></span>
                        <input
                          value={it.note || ''}
                          onChange={(e) => savePortfolio(portfolioItems.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)), portfolioNo)}
                          placeholder="ملاحظات"
                          className="h-7 w-52 px-2 text-xs border border-[#E5E1D8] rounded"
                        />
                        <button onClick={() => savePortfolio(portfolioItems.filter((_, j) => j !== i), portfolioNo)} className="text-[#A6403A] cursor-pointer" title="حذف">✕</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <PrintHeader variant="court" />

              <h2 className="text-center text-xl font-extrabold">
                <span className="border-y-2 border-black px-8 py-1 inline-block">
                  حافظة مستندات{portfolioNo ? ` رقم (${portfolioNo})` : ''}
                </span>
              </h2>

              {/* بيانات الدعوى بصيغة نموذج المحكمة */}
              <div className="border-2 border-black text-sm">
                <div className="p-2 border-b border-black flex flex-wrap gap-x-6 gap-y-1">
                  <div className="flex-1 min-w-[55%]">مقدمة إلى: <strong>{courtOf(upcomingSession) || '..................................'}</strong></div>
                  <div>الدائرة: <strong>{circuitOf(upcomingSession) || '............'}</strong></div>
                </div>
                <div className="p-2 border-b border-black flex items-baseline gap-2">
                  <span>من:</span>
                  <strong className="flex-1 text-base">{activeFile.client_name}</strong>
                  <span className="font-bold">{clientRoleText}</span>
                </div>
                <div className="p-2 border-b border-black flex items-baseline gap-2">
                  <span>ضد:</span>
                  <strong className="flex-1 text-base">{activeFile.opponent_name || '..................................'}</strong>
                  <span className="font-bold">{opponentRoleText}</span>
                </div>
                <div className="p-2 flex flex-wrap items-baseline gap-x-8 gap-y-1">
                  <div>في الدعوى رقم: <strong className="font-mono">{caseNumOnly || '........'}</strong></div>
                  <div>لسنة: <strong className="font-mono">{caseYearOnly || '........'}</strong></div>
                  <div className="mr-auto">جلسة: <strong className="font-mono" dir="ltr">{upcomingSession?.session_date ? dmy(upcomingSession.session_date) : '....../....../..........'}</strong></div>
                </div>
              </div>

              <table className="w-full text-right border-collapse text-sm border-2 border-black">
                <thead>
                  <tr className="bg-neutral-100 font-bold border-b-2 border-black">
                    <th className="border border-black w-10 text-center">م</th>
                    <th className="border border-black">بيان المستند</th>
                    <th className="border border-black w-20 text-center">أصل / صورة</th>
                    <th className="border border-black w-[28%]">ملاحظات</th>
                  </tr>
                </thead>
                <tbody>
                  {(portfolioItems.length > 0
                    ? portfolioItems
                    : Array.from({ length: 10 }, () => ({ name: '', kind: '' as any, note: '' }))
                  ).map((it: any, i: number) => (
                    <tr key={i} className="border-b border-black">
                      <td className="border border-black text-center font-bold align-top">{i + 1}</td>
                      <td className="border border-black font-semibold align-top leading-relaxed" style={{ height: '9mm' }}>{it.name}</td>
                      <td className="border border-black text-center align-top">{it.kind}</td>
                      <td className="border border-black align-top text-xs leading-relaxed">{it.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* التوقيع */}
              <div className="pt-6 flex justify-end">
                <div className="w-72 text-center space-y-1">
                  <div className="font-bold text-base">وكيل {clientRoleAl}</div>
                  <div className="font-bold text-base whitespace-nowrap">{OFFICE_INFO.lawyerName.replace(/\s*المحامي.*$/, '')}</div>
                  <div className="font-semibold text-sm">المحامي بالنقض</div>
                  <div className="h-16 border-b border-dotted border-black" />
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              SHEET B: LITIGATION SESSIONS TIMELINE SHEET (تسلسل جلسات الدعوى الكامل)
              - Standalone sheet listing ALL sessions (even 10, 20 or more)
              - Each session with date, roll, court/circuit, decision, required action
             ========================================================================= */}
          {(selectedSheet === 'all' || selectedSheet === 'sessions_timeline') && activeFile && (
            <div className="print-sheet compact-sheet space-y-3 page-break-after">
              <PrintHeader file={activeFile} />

              <h2 className="text-center text-base font-bold underline underline-offset-4">تسلسل جلسات الدعوى</h2>

              {/* بيانات الدعوى مرة واحدة أعلى الورقة */}
              <div className="border border-black text-xs">
                <div className="grid grid-cols-3 border-b border-black">
                  <div className="p-1.5 border-l border-black"><span className="block text-[0.625rem] text-neutral-600">رقم الدعوى:</span><strong className="font-mono">{caseNoText}</strong></div>
                  <div className="p-1.5 border-l border-black"><span className="block text-[0.625rem] text-neutral-600">رقم الملف:</span><strong className="font-mono">{activeFile.file_code}</strong></div>
                  <div className="p-1.5"><span className="block text-[0.625rem] text-neutral-600">المحكمة والدائرة:</span><strong>{[latestStage?.court_name, latestStage?.circuit].filter(Boolean).join(' — ') || '—'}</strong></div>
                </div>
                <div className="grid grid-cols-2">
                  <div className="p-1.5 border-l border-black"><span className="block text-[0.625rem] text-neutral-600">الموكل ({clientRoleText}):</span><strong className="text-sm">{activeFile.client_name}</strong></div>
                  <div className="p-1.5"><span className="block text-[0.625rem] text-neutral-600">الخصم ({opponentRoleText}):</span><strong className="text-sm">{activeFile.opponent_name || '—'}</strong></div>
                </div>
              </div>

              <table className="w-full text-right border-collapse text-xs border border-black">
                <thead>
                  <tr className="bg-neutral-100 font-bold text-[0.6875rem] border-b-2 border-black">
                    <th className="border border-black p-1.5 w-8 text-center">م</th>
                    <th className="border border-black p-1.5 w-28">تاريخ الجلسة</th>
                    <th className="border border-black p-1.5 w-14 text-center">الرول</th>
                    <th className="border border-black p-1.5">القرار</th>
                    <th className="border border-black p-1.5 w-36">المحامي الحاضر</th>
                  </tr>
                </thead>
                <tbody>
                  {fileSessions.length === 0 ? (
                    <tr><td colSpan={5} className="border border-black p-4 text-center text-neutral-600">لا توجد جلسات مسجلة في هذا الملف بعد.</td></tr>
                  ) : (
                    fileSessions.map((s, idx) => (
                      <tr key={s.id || idx} className="border-b border-black">
                        <td className="border border-black p-1.5 text-center font-bold tabular-nums align-top">{idx + 1}</td>
                        <td className="border border-black p-1.5 font-bold tabular-nums whitespace-nowrap align-top"><bdi dir="ltr">{dmy(s.session_date)}</bdi></td>
                        <td className="border border-black p-1.5 text-center font-bold tabular-nums align-top">{s.roll || '—'}</td>
                        <td className="border border-black p-1.5 leading-relaxed align-top">{s.decision || s.case_status || '—'}</td>
                        <td className="border border-black p-1.5 align-top">{s.responsible_name || ''}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* =========================================================================
              SHEET C: CASE & PARTIES & POWER OF ATTORNEYS SHEET
             ========================================================================= */}
          {(selectedSheet === 'all' || selectedSheet === 'case_parties') && activeFile && (() => {
            const dots = '................................';
            const F = ({ k, v, wide }: { k: string; v?: string | null; wide?: boolean }) => (
              <div className={`flex items-baseline gap-2 py-1 ${wide ? 'col-span-2' : ''}`}>
                <span className="text-neutral-700 whitespace-nowrap">{k}:</span>
                <strong className={`flex-1 ${v ? '' : 'border-b border-dotted border-black text-transparent'}`}>{v || dots}</strong>
              </div>
            );
            const poa = clientParties[0]?.power_of_attorney_number
              ? `${clientParties[0].power_of_attorney_number}${clientParties[0].power_of_attorney_year ? ' لسنة ' + clientParties[0].power_of_attorney_year : ''}`
              : '';
            return (
              <div className="print-sheet compact-sheet space-y-4 page-break-after text-sm">
                <PrintHeader file={activeFile} />
                <h2 className="text-center text-base font-bold underline underline-offset-4">بيانات الدعوى</h2>

                <section>
                  <h3 className="font-bold border-b-2 border-black pb-0.5 mb-1">الدعوى</h3>
                  <div className="grid grid-cols-2 gap-x-8">
                    <F k="رقم الملف" v={activeFile.file_code} />
                    <F k="رقم الدعوى" v={formatCaseNo(latestStage) || ''} />
                    <F k="المحكمة" v={latestStage?.court_name} />
                    <F k="الدائرة" v={latestStage?.circuit} />
                    <F k="الموضوع" v={activeFile.title} wide />
                  </div>
                </section>

                <section>
                  <h3 className="font-bold border-b-2 border-black pb-0.5 mb-1">الموكل</h3>
                  <div className="grid grid-cols-2 gap-x-8">
                    <F k="الاسم" v={activeFile.client_name} />
                    <F k="الصفة" v={clientRoleText} />
                    <F k="رقم الهاتف" v={activeFile.client_phone} />
                    <F k="الرقم القومي" v={activeFile.client_national_id} />
                    <F k="رقم التوكيل وسنته" v={poa} />
                    <F k="العنوان" v={activeFile.client_address} />
                  </div>
                </section>

                <section>
                  <h3 className="font-bold border-b-2 border-black pb-0.5 mb-1">الخصم</h3>
                  <div className="grid grid-cols-2 gap-x-8">
                    <F k="الاسم" v={activeFile.opponent_name} />
                    <F k="الصفة" v={opponentRoleText} />
                    <F k="رقم الهاتف" v={activeFile.opponent_phone || opponentParties[0]?.phone} />
                    <F k="الرقم القومي" v={activeFile.opponent_national_id || opponentParties[0]?.national_id} />
                    <F k="العنوان" v={activeFile.opponent_address || opponentParties[0]?.address} />
                    <F k="اسم المحامي" v={opponentParties[0]?.notes} />
                  </div>
                </section>
              </div>
            );
          })()}

          {/* =========================================================================
              SHEET D: DAILY COURT ROLL (رول جلسات اليوم للمكتب)
             ========================================================================= */}
          {selectedSheet === 'daily_roll' && (() => {
            const rollSessions = sessions
              .filter((s) => (s.session_date || '').slice(0, 10) === rollDate)
              .sort((x, y) => (parseInt(x.roll || '', 10) || 9999) - (parseInt(y.roll || '', 10) || 9999));
            const prevSessionDate = (s: CourtSession) => {
              const c = cases.find((x) => x.id === s.case_id);
              const fid = s.legal_file_id || c?.legal_file_id;
              const prev = sessions
                .filter((o) => o.id !== s.id && (fid ? (o.legal_file_id || cases.find((x) => x.id === o.case_id)?.legal_file_id) === fid : o.case_id === s.case_id) && (o.session_date || '').slice(0, 10) < (s.session_date || '').slice(0, 10))
                .sort((a, b) => (b.session_date || '').localeCompare(a.session_date || ''))[0];
              return prev ? dmy(prev.session_date) : '';
            };
            const rollDateLong = new Date(`${rollDate}T12:00:00`).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            return (
              <div className="print-sheet roll-sheet space-y-4">
                <PrintHeader extra={`رول يوم ${rollDateLong} — ${rollSessions.length} جلسة`} />

                <h2 className="text-center text-base font-bold underline underline-offset-4">
                  رول الجلسات — {rollDateLong}
                </h2>

                <table className="w-full text-right border-collapse text-xs border border-black">
                  <thead>
                    <tr className="border-b-2 border-black bg-neutral-100 font-bold text-[0.6875rem]">
                      <th className="border border-black p-2 w-12 text-center">الرول</th>
                      <th className="border border-black p-2 w-28">رقم الدعوى</th>
                      <th className="border border-black p-2 w-36">المحكمة والدائرة</th>
                      <th className="border border-black p-2 w-36">الموكل</th>
                      <th className="border border-black p-2 w-32">الخصم</th>
                      <th className="border border-black p-2 w-28">الجلسة السابقة</th>
                      <th className="border border-black p-2">القرار (بخط اليد)</th>
                      <th className="border border-black p-2 w-24">المحامي الحاضر</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rollSessions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="border border-black p-6 text-center text-neutral-600">لا توجد جلسات مسجلة في هذا اليوم.</td>
                      </tr>
                    ) : (
                      rollSessions.map((s, idx) => {
                        const matchedCase = cases.find((c) => c.id === s.case_id);
                        const matchedFile = files.find((f) => f.id === s.legal_file_id || f.id === matchedCase?.legal_file_id);
                        return (
                          <tr key={s.id || idx} className="border-b border-black" style={{ height: '14mm' }}>
                            <td className="border border-black p-2 text-center font-bold text-sm font-mono align-top">{s.roll ? `#${s.roll}` : '—'}</td>
                            <td className="border border-black p-2 font-mono font-bold align-top">{formatCaseNo(matchedCase) || 'قيد الرفع'}</td>
                            <td className="border border-black p-2 text-[0.6875rem] align-top">
                              <div className="font-bold">{s.court_name || matchedCase?.court_name}</div>
                              <div className="text-[0.625rem] text-neutral-600">{s.circuit || matchedCase?.circuit}</div>
                            </td>
                            <td className="border border-black p-2 font-bold align-top">{matchedFile?.client_name || matchedCase?.client_name}</td>
                            <td className="border border-black p-2 text-[0.6875rem] align-top">{matchedFile?.opponent_name || '—'}</td>
                            <td className="border border-black p-2 text-[0.6875rem] align-top tabular-nums"><bdi dir="ltr">{prevSessionDate(s) || 'أول جلسة'}</bdi></td>
                            <td className="border border-black p-2"></td>
                            <td className="border border-black p-2"></td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                {/* مهام اليوم: تُدخل هنا وتُكتب نتيجتها بخط اليد بعد الطباعة */}
                <div className="no-print p-3 bg-[#FAF8F3] border border-dashed border-[#D3AD6E] rounded space-y-2">
                  <strong className="text-xs text-[#0B1A2A]">مهام هذا اليوم (مثل: تسجيل دعوى، السؤال عن ملف…):</strong>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newTask.trim()) return;
                      saveTasks([...rollTasks, newTask.trim()]);
                      setNewTask('');
                    }}
                  >
                    <input
                      value={newTask}
                      onChange={(e) => setNewTask(e.target.value)}
                      placeholder="اكتب المهمة ثم اضغط إضافة"
                      className="h-8 flex-1 px-2 text-xs border border-[#D5D0C5] rounded bg-white"
                    />
                    <button className="h-8 px-3 text-xs font-bold text-white bg-[#0B1A2A] rounded cursor-pointer">＋ إضافة مهمة</button>
                  </form>
                  {rollTasks.length > 0 && (
                    <ul className="text-xs space-y-1">
                      {rollTasks.map((tk, i) => (
                        <li key={i} className="flex items-center justify-between bg-white border border-[#E5E1D8] rounded px-2 py-1">
                          <span>{i + 1}. {tk}</span>
                          <button onClick={() => saveTasks(rollTasks.filter((_, j) => j !== i))} className="text-[#A6403A] cursor-pointer" title="حذف">✕</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {rollTasks.length > 0 && (
                  <div className="avoid-break">
                    <h3 className="font-bold text-sm border-b-2 border-black pb-0.5 mb-1">المهام</h3>
                    <table className="w-full border-collapse text-xs border border-black">
                      <thead>
                        <tr className="bg-neutral-100 font-bold border-b border-black">
                          <th className="border border-black p-1.5 w-8 text-center">م</th>
                          <th className="border border-black p-1.5 w-[38%]">المهمة</th>
                          <th className="border border-black p-1.5">ما تم (بخط اليد)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rollTasks.map((tk, i) => (
                          <tr key={i} style={{ height: '11mm' }}>
                            <td className="border border-black p-1.5 text-center font-bold align-top">{i + 1}</td>
                            <td className="border border-black p-1.5 font-semibold align-top">{tk}</td>
                            <td className="border border-black p-1.5"></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}
    </>
  );

  return (
    <div className="court-print-modal-overlay fixed inset-0 z-50 bg-[#0B1A2A]/60 backdrop-blur-xs flex justify-center items-start p-2 sm:p-4 md:p-6 overflow-y-auto">
      <div className="court-print-modal-card relative w-full max-w-4xl bg-white border border-[#E5E1D8] rounded-lg shadow-2xl flex flex-col my-2 sm:my-4 max-h-[95vh] overflow-hidden animate-in fade-in zoom-in-95 duration-100">
        
        {/* Sticky Top Bar (Contains Header, Print/PDF Buttons, Tabs, & Quick Action Bar) */}
        <div className="no-print sticky top-0 z-40 shrink-0 bg-[#FBFAF7] border-b border-[#E5E1D8] shadow-sm">
          {/* Main Controls Row */}
          <div className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded bg-[#0B1A2A] text-[#D3AD6E] flex items-center justify-center shadow-xs">
                  <Printer size={18} />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#0B1A2A] block">
                    مركز الطباعة والحفظ القضائي المعتمد (A4)
                  </span>
                  <span className="text-[0.6875rem] text-[#5A6472]">
                    ورقة التحضير، حافظة المستندات، تسلسل الجلسات، وبيانات الأطراف
                  </span>
                </div>
              </div>

              {/* أزرار الإخراج: مجموعة واحدة (طباعة | PDF) + إغلاق */}
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded overflow-hidden shadow-xs border border-[#0B1A2A]">
                  <button
                    onClick={handlePrint}
                    className="h-9 px-4 flex items-center gap-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] cursor-pointer"
                    title="إرسال الورقة إلى الطابعة"
                  >
                    <Printer size={15} className="text-[#D3AD6E]" />
                    <span>طباعة</span>
                  </button>
                  <button
                    onClick={handleSavePdf}
                    className="h-9 px-3 flex items-center gap-1.5 text-xs font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] border-r border-[#0B1A2A] cursor-pointer"
                    title="حفظ الورقة ملف PDF في مجلد المكتب"
                  >
                    <Download size={15} />
                    <span>PDF</span>
                  </button>
                </div>

                <button
                  onClick={onClose}
                  className="p-1.5 rounded text-[#5A6472] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
                  title="إغلاق (Esc)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {copiedNotification && (
              <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded text-center font-medium">
                ✓ {copiedNotification}
              </div>
            )}

            {/* Sheet Selector + File Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E1D8]">
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                {[
                  {
                    id: 'prep_pleading' as PrintSheetType,
                    label: '📄 ورقة تحضير الجلسة',
                    desc: 'مخصصة للقاعة'
                  },
                  {
                    id: 'portfolio' as PrintSheetType,
                    label: `📁 حافظة مستندات${portfolioItems.length ? ` (${portfolioItems.length})` : ''}`,
                    desc: 'تُقدَّم للمحكمة'
                  },
                  {
                    id: 'sessions_timeline' as PrintSheetType,
                    label: '📅 تسلسل جلسات الدعوى',
                    desc: 'ورقة منفصلة'
                  },
                  {
                    id: 'case_parties' as PrintSheetType,
                    label: '👥 الدعوى والأطراف',
                    desc: 'حصر الخصوم'
                  },
                  {
                    id: 'daily_roll' as PrintSheetType,
                    label: '⚖️ رول جلسات اليوم',
                    desc: 'توزيع القاعات'
                  },
                  {
                    id: 'all' as PrintSheetType,
                    label: '📑 الحزمة الكاملة',
                    desc: 'كل الأوراق'
                  }
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSheet(s.id)}
                    className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                      selectedSheet === s.id
                        ? 'bg-[#0B1A2A] text-white shadow-xs'
                        : 'bg-white border border-[#E5E1D8] text-[#5A6472] hover:text-[#0B1A2A]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* اختيار يوم الرول */}
              {selectedSheet === 'daily_roll' && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#5A6472] font-medium">يوم الرول:</span>
                  <input
                    type="date"
                    value={rollDate}
                    onChange={(e) => e.target.value && setRollDate(e.target.value)}
                    className="h-8 px-2 text-xs bg-white border border-[#D5D0C5] rounded font-mono font-semibold text-[#0B1A2A]"
                  />
                  <button
                    onClick={() => setRollDate(dayKey(new Date()))}
                    className="h-8 px-2.5 text-xs font-bold bg-white border border-[#D5D0C5] rounded hover:bg-[#F3EFE6] cursor-pointer"
                  >اليوم</button>
                  <button
                    onClick={() => { const d = new Date(); d.setDate(d.getDate() + 1); setRollDate(dayKey(d)); }}
                    className="h-8 px-2.5 text-xs font-bold bg-white border border-[#D5D0C5] rounded hover:bg-[#F3EFE6] cursor-pointer"
                  >غدًا</button>
                </div>
              )}

              {/* Change Selected File */}
              {selectedSheet !== 'daily_roll' && files.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#5A6472] font-medium">الملف المعروض:</span>
                  <select
                    value={currentFileId || ''}
                    onChange={(e) => setCurrentFileId(e.target.value)}
                    className="h-8 px-2 text-xs bg-white border border-[#D5D0C5] rounded font-semibold text-[#0B1A2A]"
                  >
                    {files.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.file_code} - {f.client_name} ({(f.title || '').slice(0, 25)}...)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Document Container with dedicated scrollbar */}
        <div className="court-print-scroll-body flex-1 overflow-y-auto p-4 sm:p-6 bg-[#E9E6DF] text-black font-sans space-y-6 leading-normal">
          {sheetsJsx}
        </div>

      </div>
      {printRoot && createPortal(<div className="qayd-print-only">{sheetsJsx}</div>, printRoot)}
    </div>
  );
};
