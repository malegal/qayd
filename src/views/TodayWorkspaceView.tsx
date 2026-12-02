import React, { useState } from 'react';
import {
  CourtSession,
  LegalFile,
  CaseStage,
  LegalDeadline,
  db,
  getTodayDateString,
  formatCaseNo
} from '../db/dexieDb';
import { calculateRemainingDays } from '../services/deadlinesEngine';
import { Badge } from '../components/Badge';
import { EditSessionModal } from '../components/EditSessionModal';
import {
  Calendar,
  Clock,
  Printer,
  AlertTriangle,
  AlertCircle,
  FileCheck,
  Scale,
  ChevronLeft,
  Plus,
  CheckCircle2,
  Edit2,
  Hourglass,
  CalendarDays,
  CheckSquare,
  Users,
  Briefcase,
  ArrowRight,
  Info
} from 'lucide-react';

import { isTerminalStatus } from '../services/sessionSequence';

interface TodayWorkspaceViewProps {
  sessions: CourtSession[];
  files: LegalFile[];
  cases: CaseStage[];
  deadlines: LegalDeadline[];
  onSelectFile: (fileId: string) => void;
  onOpenNewSession: () => void;
  onOpenFeeCalc: () => void;
  onOpenIntakeParser: () => void;
  onOpenCalendar?: () => void;
  onOpenPrintBundle: (fileId?: string, sheet?: 'daily_roll') => void;
  onRefreshData: () => void;
}

type PeriodFilter = 'today' | 'tomorrow' | 'week' | 'all';

export const TodayWorkspaceView: React.FC<TodayWorkspaceViewProps> = ({
  sessions,
  files,
  cases,
  deadlines,
  onSelectFile,
  onOpenNewSession,
  onOpenFeeCalc,
  onOpenIntakeParser,
  onOpenCalendar,
  onOpenPrintBundle,
  onRefreshData
}) => {
  const currentHour = new Date().getHours();
  // In Egyptian law firms (v1.4.1 feature): after 2:00 PM lawyers prepare tomorrow's roll
  const defaultPeriod: PeriodFilter = currentHour >= 14 ? 'tomorrow' : 'today';
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodFilter>(defaultPeriod);

  const [editingRollId, setEditingRollId] = useState<string | null>(null);
  const [tempRollValue, setTempRollValue] = useState<string>('');

  // Active session for full modal editing
  const [sessionToEdit, setSessionToEdit] = useState<CourtSession | null>(null);
  // نافذة «جلسات لم تُرحَّل»
  const [showUnrescheduled, setShowUnrescheduled] = useState(false);

  // Dynamic today and tomorrow calculations
  const todayStr = getTodayDateString();
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tomorrowStr = localKey(tomorrowObj);

  const endOfWeekObj = new Date();
  endOfWeekObj.setDate(endOfWeekObj.getDate() + 7);
  const endOfWeekStr = localKey(endOfWeekObj);

  // Filter sessions according to period
  const filteredSessions = sessions.filter((s) => {
    const sDate = s.session_date.slice(0, 10);
    if (selectedPeriod === 'today') return sDate === todayStr;
    if (selectedPeriod === 'tomorrow') return sDate === tomorrowStr;
    if (selectedPeriod === 'week') return sDate >= todayStr && sDate <= endOfWeekStr;
    return true; // all
  });

  const todaySessionsCount = sessions.filter(
    (s) => s.session_date.slice(0, 10) === todayStr
  ).length;

  const tomorrowSessionsCount = sessions.filter(
    (s) => s.session_date.slice(0, 10) === tomorrowStr
  ).length;

  // Unrescheduled past sessions (الجوهرة المستوحاة من 1.4.1):
  // Hearings that took place in the past (< today) where either no decision was entered,
  // or no subsequent hearing has been registered for this file.
  const pastSessionsWithoutNext = (() => {
    const fileOf = (s: CourtSession) => s.legal_file_id || cases.find((c) => c.id === s.case_id)?.legal_file_id || s.case_id;
    const latestByFile = new Map<string, CourtSession>();
    sessions.forEach((s) => {
      const k = fileOf(s);
      const cur = latestByFile.get(k);
      if (!cur || (s.session_date || '') > (cur.session_date || '')) latestByFile.set(k, s);
    });
    return Array.from(latestByFile.entries())
      .filter(([k, s]) => {
        const sDate = (s.session_date || '').slice(0, 10);
        if (!sDate || sDate >= todayStr) return false; // آخر جلسة للملف قادمة أو اليوم: لا يلزم ترحيل
        if (isTerminalStatus(s.case_status)) return false; // انتهت الدعوى (حكم أو شطب بكل الصيغ)
        const file = files.find((f) => f.id === k);
        if (file && (file.status === 'completed' || file.status === 'archived')) return false;
        return true;
      })
      .map(([, s]) => s)
      .sort((x, y) => (x.session_date || '').localeCompare(y.session_date || ''));
  })();

  // Filter urgent statutory deadlines
  const urgentDeadlines = deadlines
    .filter((d) => !d.completed && !d.cancelled)
    .map((d) => ({
      ...d,
      daysLeft: calculateRemainingDays(d.due_date)
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // Files needing action
  const filesNeedingAction = files.filter(
    (f) => f.status === 'needs_action' || f.status === 'submitting' || f.status === 'on_hold'
  );

  // Quick Inline Roll Update handler
  const handleSaveRoll = async (sessionId: string) => {
    if (tempRollValue.trim()) {
      await db.transaction('rw', [db.sessions, db.pendingOperations], async () => {
        await db.sessions.update(sessionId, { roll: tempRollValue.trim(), updated_at: new Date().toISOString() });
        const updatedSession = await db.sessions.get(sessionId);
        if (updatedSession) await db.pendingOperations.add({ operation: 'update_session', data: updatedSession, timestamp: Date.now() });
      });
      onRefreshData();
    }
    setEditingRollId(null);
  };

  // Toggle deadline completion
  const handleToggleDeadline = async (deadlineId: string, currentCompleted: boolean) => {
    await db.transaction('rw', [db.deadlines, db.pendingOperations], async () => {
      await db.deadlines.update(deadlineId, {
        completed: !currentCompleted,
        updated_at: new Date().toISOString()
      });
      const updated = await db.deadlines.get(deadlineId);
      if (updated) await db.pendingOperations.add({ operation: 'update_deadline', data: updated, timestamp: Date.now() });
    });
    onRefreshData();
  };

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 (خط عنوان الصفحة: 40×3px ذهبي حصري) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            الرئيسية والرول
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            مكتب جاد الرب للمحاماة · رول الجلسات، الترحيل القضائي، مهل الطعون القانونية، وتحضير المرافعة
          </p>
        </div>

        {/* Rapid Operation Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenCalendar && (
            <button
              onClick={onOpenCalendar}
              className="h-8.5 px-3 flex items-center gap-1.5 text-xs font-semibold text-[#0B1A2A] bg-white border border-[#0B1A2A] hover:bg-[#0B1A2A] hover:text-white rounded transition-colors cursor-pointer"
            >
              <Calendar size={14} className="text-[#D3AD6E]" />
              <span>شبكة التقويم القضائي الكامل</span>
            </button>
          )}

          <button
            onClick={() => onOpenPrintBundle(undefined, 'daily_roll')}
            className="h-8.5 px-3.5 flex items-center gap-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] rounded shadow-xs transition-colors cursor-pointer"
          >
            <Printer size={14} className="text-[#D3AD6E]" />
            <span>طباعة الرول (اختيار اليوم)</span>
          </button>
        </div>
      </div>

      {/* After 2:00 PM Contextual Advisory (from v1.4.1 workflow) */}
      {currentHour >= 14 && (
        <div className="p-3 bg-[#FAF8F3] border-r-4 border-r-[#D3AD6E] border border-[#E5E1D8] rounded flex items-center justify-between text-xs text-[#0B1A2A]">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-[#D3AD6E] shrink-0" />
            <span>
              <strong>توقيت ما بعد الظهيرة (انتهت جلسات اليوم):</strong> يمكنك الآن مراجعة وتحضير رول جلسات الغد ({tomorrowStr}) ومعرفة أرقام الرول مسبقاً.
            </span>
          </div>
          <button
            onClick={() => setSelectedPeriod('tomorrow')}
            className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
              selectedPeriod === 'tomorrow'
                ? 'bg-[#0B1A2A] text-white'
                : 'bg-white border border-[#D5D0C5] text-[#0B1A2A] hover:bg-[#F3EFE6]'
            }`}
          >
            عرض رول الغد ({tomorrowSessionsCount})
          </button>
        </div>
      )}

      {/* 4 Essential Operational Metric Cards (Best of Both Versions) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today / Tomorrow Sessions */}
        <div
          onClick={() => setSelectedPeriod(currentHour >= 14 ? 'tomorrow' : 'today')}
          className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs hover:border-[#0B1A2A] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">
              {currentHour >= 14 ? 'جلسات الغد المرتقبة' : 'جلسات اليوم بالمحاكم'}
            </span>
            <Scale size={16} className="text-[#0B1A2A]" />
          </div>
          <div className="text-2xl font-bold text-[#0B1A2A] tabular-nums">
            {currentHour >= 14 ? tomorrowSessionsCount : todaySessionsCount}
          </div>
          <div className="text-[0.6875rem] text-[#5A6472] mt-1 flex items-center justify-between">
            <span>اليوم: {todaySessionsCount} · الغد: {tomorrowSessionsCount}</span>
            <span className="text-[#D3AD6E] font-bold">عرض الرول ←</span>
          </div>
        </div>

        {/* Card 2: Unrescheduled Past Sessions (v1.4.1 key feature) */}
        <div
          onClick={() => setShowUnrescheduled(true)}
          className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs hover:border-[#A6403A] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">جلسات لم تُرحَّل</span>
            <CalendarDays size={16} className={pastSessionsWithoutNext.length > 0 ? 'text-[#A6403A]' : 'text-[#17734E]'} />
          </div>
          <div className={`text-2xl font-bold tabular-nums ${pastSessionsWithoutNext.length > 0 ? 'text-[#A6403A]' : 'text-[#17734E]'}`}>
            {pastSessionsWithoutNext.length}
          </div>
          <div className="text-[0.6875rem] text-[#5A6472] mt-1">
            {pastSessionsWithoutNext.length > 0 ? (
              <span className="text-[#A6403A] font-semibold">⚠ اضغط لعرضها ورصد القرار وتحديد الجلسة</span>
            ) : (
              <span className="text-[#17734E]">✓ كافة الجلسات مُرحّلة تماماً</span>
            )}
          </div>
        </div>

        {/* Card 3: Urgent Deadlines */}
        <div className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">مهل طعون حرجة (تتطلب تصرفاً)</span>
            <AlertTriangle size={16} className="text-[#C2410C]" />
          </div>
          <div className="text-2xl font-bold text-[#C2410C] tabular-nums">
            {urgentDeadlines.length}
          </div>
          <div className="text-[0.6875rem] text-[#C2410C] mt-1 font-medium">
            مواعيد استئناف ونقض وشطب سارية
          </div>
        </div>

        {/* Card 4: Files Needing Action */}
        <div className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">ملفات تحت الإجراء الفوري</span>
            <AlertCircle size={16} className="text-[#0B1A2A]" />
          </div>
          <div className="text-2xl font-bold text-[#0B1A2A] tabular-nums">
            {filesNeedingAction.length}
          </div>
          <div className="text-[0.6875rem] text-[#5A6472] mt-1">
            من إجمالي {files.filter((f) => f.status !== 'archived').length} ملف نشط
          </div>
        </div>
      </div>

      {/* Main Grid: Left: Court Roll Table with Time Periods | Right: Unrescheduled + Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6">
        {/* Left 2 Cols: Hearing Roll Table with Period Switcher */}
        <div className="min-w-0 bg-white border border-[#E5E1D8] rounded p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E1D8]">
            <div className="flex items-center gap-2">
              <Scale size={18} className="text-[#0B1A2A]" />
              <h2 className="text-sm font-bold text-[#0B1A2A]">
                جدول رول الجلسات والمرافعات
              </h2>
              <span className="text-xs text-[#5A6472] hidden sm:inline">
                ({filteredSessions.length} جلسة)
              </span>
            </div>

            {/* Period Filters (Inspired by v1.4.1) */}
            <div className="flex items-center gap-1.5 p-1 bg-[#FAF8F3] border border-[#D5D0C5] rounded text-xs">
              {[
                { id: 'today' as PeriodFilter, label: `اليوم (${todaySessionsCount})` },
                { id: 'tomorrow' as PeriodFilter, label: `الغد (${tomorrowSessionsCount})` },
                { id: 'week' as PeriodFilter, label: 'هذا الأسبوع' },
                { id: 'all' as PeriodFilter, label: 'الكل' }
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPeriod(p.id)}
                  className={`px-2.5 py-1 rounded font-bold transition-all cursor-pointer ${
                    selectedPeriod === p.id
                      ? 'bg-[#0B1A2A] text-white shadow-xs'
                      : 'text-[#5A6472] hover:text-[#0B1A2A]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* 44px Fixed Row Height Table with Direct Actions */}
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[0.8125rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                  <th className="px-3 w-20 text-center">الرول</th>
                  <th className="px-3 w-24">التاريخ</th>
                  <th className="px-3 w-28">رقم الدعوى</th>
                  <th className="px-3">المحكمة والدائرة</th>
                  <th className="px-3">الموكل والخصم</th>
                  <th className="px-3">قرار المحكمة والمطلوب</th>
                  <th className="px-3 w-44 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredSessions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-[#5A6472]">
                      لا توجد جلسات مدرجة في هذه الفترة الزمنية.
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((session) => {
                    const matchedCase = cases.find((c) => c.id === session.case_id);
                    const matchedFile = files.find(
                      (f) => f.id === session.legal_file_id || f.id === matchedCase?.legal_file_id
                    );

                    return (
                      <tr
                        key={session.id}
                        className="qayd-table-row h-14 border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-sm text-[#0B1A2A]"
                      >
                        {/* Roll Number with instant inline edit */}
                        <td className="px-3 text-center">
                          {editingRollId === session.id ? (
                            <div className="flex items-center gap-1 justify-center">
                              <input
                                type="text"
                                autoFocus
                                value={tempRollValue}
                                onChange={(e) => setTempRollValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRoll(session.id);
                                  if (e.key === 'Escape') setEditingRollId(null);
                                }}
                                onBlur={() => handleSaveRoll(session.id)}
                                className="w-12 h-7 text-center font-bold text-xs bg-white border border-[#0B1A2A] rounded focus:outline-none"
                              />
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingRollId(session.id);
                                setTempRollValue(session.roll || '');
                              }}
                              className="px-2 py-0.5 rounded font-bold tabular-nums text-[#0B1A2A] bg-[#FBFAF7] border border-[#E5E1D8] hover:border-[#0B1A2A] transition-colors flex items-center justify-center gap-1 mx-auto cursor-pointer"
                              title="اضغط لتعديل رقم الرول مباشرة"
                            >
                              <span>#{session.roll || '—'}</span>
                              <Edit2 size={10} className="text-[#8CA0B5]" />
                            </button>
                          )}
                        </td>

                        {/* Date & Time */}
                        <td className="px-3 font-mono tabular-nums text-[0.8125rem] whitespace-nowrap">
                          <div className="font-semibold">{session.session_date}</div>
                          <div className="text-xs text-[#5A6472]">{session.session_time || '09:00'}</div>
                        </td>

                        {/* Case Number */}
                        <td className="px-3 font-bold tabular-nums text-[#0B1A2A]">
                          {formatCaseNo(matchedCase) || 'قيد الرفع'}
                        </td>

                        {/* Court & Circuit */}
                        <td className="px-3">
                          <div className="font-semibold text-[#0B1A2A] truncate max-w-[220px]">
                            {session.court_name || matchedCase?.court_name}
                          </div>
                          <div className="text-xs text-[#5A6472] truncate max-w-[220px]">
                            {session.circuit || matchedCase?.circuit}
                          </div>
                        </td>

                        {/* Client & Opponent */}
                        <td className="px-3">
                          <div
                            onClick={() => matchedFile && onSelectFile(matchedFile.id)}
                            className="font-medium text-[#0B1A2A] truncate max-w-[200px] hover:underline cursor-pointer"
                          >
                            {matchedFile?.client_name || matchedCase?.client_name}
                          </div>
                          <div className="text-xs text-[#5A6472] truncate max-w-[200px]">
                            ضد: {matchedFile?.opponent_name || '—'}
                          </div>
                        </td>

                        {/* Decision & Action */}
                        <td className="px-3">
                          <div
                            className="text-[0.8125rem] font-medium text-[#0B1A2A] truncate max-w-[260px]"
                            title={session.decision || session.case_status}
                          >
                            {session.decision || session.case_status || 'بانتظار رصد قرار الهيئة'}
                          </div>
                          {session.required_action && (
                            <div className="text-xs text-[#C2410C] font-semibold flex items-center gap-1 truncate max-w-[260px]">
                              <span>⚠</span>
                              <span>المطلوب: {session.required_action}</span>
                            </div>
                          )}
                        </td>

                        {/* Actions: Edit Session Modal + Print Hearing Prep Sheet */}
                        <td className="px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setSessionToEdit(session)}
                              className="h-8 px-2.5 text-[0.8125rem] font-bold text-[#0B1A2A] bg-white border border-[#0B1A2A] hover:bg-[#0B1A2A] hover:text-white rounded transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title="تعديل بيانات الجلسة، القرار، والتأجيل"
                            >
                              <Edit2 size={11} />
                              <span>تعديل</span>
                            </button>

                            <button
                              onClick={() => matchedFile && onOpenPrintBundle(matchedFile.id)}
                              className="h-8 px-3 text-[0.8125rem] font-bold text-[#0B1A2A] bg-[#FAF8F3] border border-[#D3AD6E] hover:bg-[#D3AD6E] hover:text-[#0B1A2A] rounded transition-colors inline-flex items-center gap-1 cursor-pointer shadow-xs"
                              title="فتح ورقة تحضير هذه الجلسة للقاعة وطباعتها أو حفظها كـ PDF"
                            >
                              <FileCheck size={12} className="text-[#0B1A2A]" />
                              <span>ورقة التحضير</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Col: Unrescheduled Sessions Alert Card + Statutory Appeals Countdown */}
        <div className="space-y-6">
          {/* Card B: Statutory Appeals & Deadlines Engine */}
          <div className="bg-white border border-[#E5E1D8] rounded p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
              <div className="flex items-center gap-2">
                <Hourglass size={16} className="text-[#C2410C]" />
                <h3 className="text-xs font-bold text-[#0B1A2A]">
                  مهل الطعون والإجراءات القانونية
                </h3>
              </div>
              <span className="text-[0.625rem] text-[#A6403A] font-bold tabular-nums">
                حساب تلقائي
              </span>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {urgentDeadlines.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#5A6472]">
                  لا توجد مهل طعن مفتوحة حاليًا.
                </div>
              ) : (
                urgentDeadlines.map((dl) => {
                  const isOverdue = dl.daysLeft < 0;
                  const isCritical = dl.daysLeft <= 7;

                  return (
                    <div
                      key={dl.id}
                      className={`p-2.5 rounded border transition-all text-xs ${
                        isOverdue
                          ? 'bg-[#FEF2F2] border-[#FEE2E2]'
                          : isCritical
                          ? 'bg-[#FFF7ED] border-[#FFEDD5]'
                          : 'bg-[#FBFAF7] border-[#E5E1D8]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1 mb-1">
                        <span className="font-bold text-[#0B1A2A]">{dl.label}</span>
                        {isOverdue ? (
                          <Badge variant="danger">⚠ فات الميعاد</Badge>
                        ) : isCritical ? (
                          <Badge variant="warning">⚠ يتبقى {dl.daysLeft} يوم</Badge>
                        ) : (
                          <Badge variant="info">{dl.daysLeft} يوم متبقٍ</Badge>
                        )}
                      </div>

                      <div className="text-[0.6875rem] text-[#5A6472] mb-1 leading-snug">
                        {dl.note || 'متابعة الميعاد الإجرائي المنصوص عليه قانونًا'}
                      </div>

                      <div className="flex items-center justify-between text-[0.6875rem] pt-1.5 border-t border-[#E5E1D8]/60">
                        <span className="text-[#5A6472]">
                          آخر ميعاد: <strong className="text-[#0B1A2A] tabular-nums">{dl.due_date}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleToggleDeadline(dl.id, dl.completed)}
                            className="text-[#17734E] hover:underline font-semibold cursor-pointer"
                            title="تحديد كمكتمل"
                          >
                            ✓ تم الإجراء
                          </button>
                          {dl.legal_file_id && (
                            <button
                              onClick={() => onSelectFile(dl.legal_file_id!)}
                              className="font-bold text-[#0B1A2A] hover:underline flex items-center gap-0.5"
                            >
                              <span>الملف</span>
                              <ChevronLeft size={11} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-[#E5E1D8] text-[0.6875rem] text-[#5A6472]">
              يتم احتساب مهل الاستئناف (40 يومًا) والنقض (60 يومًا) وتجديد الشطب آليًا وفق تقويم محاكم الاستئناف.
            </div>
          </div>
        </div>
      </div>

      {showUnrescheduled && (
        <div className="fixed inset-0 z-50 bg-[#0B1A2A]/40 flex items-center justify-center p-4" onClick={() => setShowUnrescheduled(false)}>
          <div className="w-full max-w-3xl bg-white border border-[#E5E1D8] rounded shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="h-14 px-5 border-b border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays size={18} className="text-[#A6403A]" />
                <h3 className="text-sm font-bold text-[#0B1A2A]">
                  جلسات لم تُرحَّل ({pastSessionsWithoutNext.length})
                </h3>
              </div>
              <button onClick={() => setShowUnrescheduled(false)} className="text-sm text-[#5A6472] hover:text-[#0B1A2A] cursor-pointer">إغلاق</button>
            </div>
            <p className="px-5 pt-3 text-xs text-[#5A6472]">
              قضايا مضى تاريخ آخر جلسة لها ولم تُسجَّل لها جلسة قادمة. افتح «رصد القرار» لتدوين القرار وتحديد الجلسة التالية.
            </p>
            <div className="p-5 max-h-[60vh] overflow-y-auto">
              {pastSessionsWithoutNext.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#17734E] flex flex-col items-center gap-2">
                  <CheckCircle2 size={28} />
                  <span>كل القضايا التي مضت جلساتها لها جلسة قادمة.</span>
                </div>
              ) : (
                <table className="w-full text-right border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E1D8] text-xs font-semibold text-[#5A6472] h-9">
                      <th className="px-2">الموكل</th>
                      <th className="px-2">رقم الدعوى</th>
                      <th className="px-2">المحكمة</th>
                      <th className="px-2">آخر جلسة</th>
                      <th className="px-2">القرار</th>
                      <th className="px-2 w-36"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastSessionsWithoutNext.map((ps) => {
                      const c = cases.find((x) => x.id === ps.case_id);
                      const f = files.find((x) => x.id === ps.legal_file_id || x.id === c?.legal_file_id);
                      return (
                        <tr key={ps.id} className="border-b border-[#E5E1D8] h-12">
                          <td className="px-2 font-semibold">
                            {f ? (
                              <button onClick={() => { setShowUnrescheduled(false); onSelectFile(f.id); }} className="hover:underline cursor-pointer text-right">
                                {f.client_name}
                              </button>
                            ) : '—'}
                          </td>
                          <td className="px-2 tabular-nums">{formatCaseNo(c) || '—'}</td>
                          <td className="px-2 text-[#5A6472]">{ps.court_name || c?.court_name || '—'}</td>
                          <td className="px-2 tabular-nums font-mono text-[#A6403A]">{(ps.session_date || '').slice(0, 10)}</td>
                          <td className="px-2 text-[#5A6472] max-w-[160px] truncate" title={ps.decision || ''}>{ps.decision || ps.case_status || 'لم يُرصد'}</td>
                          <td className="px-2 text-center">
                            <button
                              onClick={() => { setShowUnrescheduled(false); setSessionToEdit(ps); }}
                              className="h-8 px-3 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] rounded cursor-pointer"
                            >
                              رصد القرار وتحديد الجلسة
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Session Modal when lawyer clicks 'تعديل' or 'رصد القرار' */}
      <EditSessionModal
        isOpen={!!sessionToEdit}
        session={sessionToEdit}
        onClose={() => setSessionToEdit(null)}
        onSaved={onRefreshData}
      />
    </div>
  );
};
