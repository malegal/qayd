import React, { useState } from 'react';
import { CourtSession, LegalFile, CaseStage, LegalDeadline, db, getTodayDateString, formatCaseNo } from '../db/dexieDb';
import { Badge } from '../components/Badge';
import { EditSessionModal } from '../components/EditSessionModal';
import { calculateRemainingDays } from '../services/deadlinesEngine';
import {
  Clock,
  Calendar as CalendarIcon,
  Scale,
  Printer,
  Plus,
  Filter,
  Edit2,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  Table as TableIcon,
  Columns,
  Hourglass,
  CalendarCheck2,
  FileCheck
} from 'lucide-react';

interface CourtSessionsViewProps {
  sessions: CourtSession[];
  files: LegalFile[];
  cases: CaseStage[];
  deadlines: LegalDeadline[];
  onOpenNewSession: () => void;
  onOpenPrintBundle: (fileId?: string, sheet?: 'daily_roll') => void;
  onRefreshData: () => void;
  onSelectFile: (fileId: string) => void;
}

export const CourtSessionsView: React.FC<CourtSessionsViewProps> = ({
  sessions,
  files,
  cases,
  deadlines,
  onOpenNewSession,
  onOpenPrintBundle,
  onRefreshData,
  onSelectFile
}) => {
  // Calendar View Mode: 'month' | 'week' | 'table'
  const [calendarMode, setCalendarMode] = useState<'month' | 'week' | 'table'>('month');

  // Calendar Navigation date
  const [currentDate, setCurrentDate] = useState<Date>(new Date());

  // Selected Day for Inspection
  const [selectedDayStr, setSelectedDayStr] = useState<string | null>(null);

  // Table specific state
  const [editingRollId, setEditingRollId] = useState<string | null>(null);
  const [tempRollValue, setTempRollValue] = useState<string>('');
  const [courtFilter, setCourtFilter] = useState<string>('all');
  const [editingSession, setEditingSession] = useState<CourtSession | null>(null);

  const todayStr = getTodayDateString();

  // Past sessions strictly before today with missing decision
  const pastSessionsWithoutDecision = sessions.filter(
    (s) => (s.session_date || '').slice(0, 10) < todayStr && (!s.decision || s.decision.trim() === '')
  );

  // Arabic Months
  const arabicMonths = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const weekDays = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

  // Month Math
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  // Saturday start: Saturday = 0, Sunday = 1, ... Friday = 6
  const startDayOffset = (firstDayOfMonth.getDay() + 1) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Navigation handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handlePrevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
  };

  const handleNextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
  };

  const handleGoToday = () => {
    setCurrentDate(new Date());
  };

  // Inline Roll Save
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

  // Group Sessions and Deadlines by Date string (YYYY-MM-DD)
  const itemsByDate = new Map<string, { sessions: CourtSession[]; deadlines: LegalDeadline[] }>();

  sessions.forEach((s) => {
    const key = s.session_date.slice(0, 10);
    if (!itemsByDate.has(key)) itemsByDate.set(key, { sessions: [], deadlines: [] });
    itemsByDate.get(key)!.sessions.push(s);
  });

  deadlines.forEach((d) => {
    if (d.completed || d.cancelled) return;
    const key = d.due_date;
    if (!itemsByDate.has(key)) itemsByDate.set(key, { sessions: [], deadlines: [] });
    itemsByDate.get(key)!.deadlines.push(d);
  });

  // بيانات عرض الجلسة: المحكمة والدائرة تُؤخذ من الجلسة أو من مرحلة القضية، والموكل ورقم الدعوى من الملف
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const fileById = new Map(files.map((f) => [f.id, f]));
  const sessionInfo = (s: CourtSession) => {
    const c = caseById.get(s.case_id);
    const f = (s.legal_file_id ? fileById.get(s.legal_file_id) : undefined) ||
      (c?.legal_file_id ? fileById.get(c.legal_file_id) : undefined);
    return {
      court: s.court_name || c?.court_name || '',
      circuit: s.circuit || c?.circuit || '',
      caseNo: formatCaseNo(c),
      client: f?.client_name || '',
      fileId: f?.id
    };
  };
  const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Calculate Week Dates for 'week' mode
  const getWeekDates = () => {
    const curr = new Date(currentDate);
    const dayOfWeek = (curr.getDay() + 1) % 7; // distance from Saturday
    const sat = new Date(curr);
    sat.setDate(curr.getDate() - dayOfWeek);

    const weekArr: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sat);
      d.setDate(sat.getDate() + i);
      weekArr.push(d);
    }
    return weekArr;
  };

  const weekDates = getWeekDates();

  // Selected Day Details
  const selectedDayItems = selectedDayStr ? itemsByDate.get(selectedDayStr) : null;

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            التقويم والجلسات
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            التقويم القضائي الكامل للجلسات والمهل والطعون، مع إمكانية التقليب بين الشهور والأسابيع وعرض الرول
          </p>
        </div>

        {/* View Mode Switcher + Add Session Button */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E1D8] rounded">
            <button
              onClick={() => setCalendarMode('month')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                calendarMode === 'month'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              <LayoutGrid size={14} />
              <span>التقويم الشهري</span>
            </button>

            <button
              onClick={() => setCalendarMode('week')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                calendarMode === 'week'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              <Columns size={14} />
              <span>التقويم الأسبوعي</span>
            </button>

            <button
              onClick={() => setCalendarMode('table')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                calendarMode === 'table'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              <TableIcon size={14} />
              <span>جدول الرول (44px)</span>
            </button>
          </div>

          <button
            onClick={onOpenNewSession}
            className="h-9 px-4 flex items-center gap-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] rounded transition-colors cursor-pointer shadow-xs"
          >
            <Plus size={15} className="text-[#D3AD6E]" />
            <span>إدراج جلسة في الرول</span>
          </button>
        </div>
      </div>

      {/* MONTHLY CALENDAR VIEW */}
      {calendarMode === 'month' && (
        <div className="space-y-4">
          {/* Calendar Header Navigation */}
          <div className="bg-white border border-[#E5E1D8] p-3 rounded flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevMonth}
                className="px-2.5 py-1 text-xs font-semibold bg-[#FBFAF7] border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight size={15} />
                <span>الشهر السابق</span>
              </button>

              <button
                onClick={handleGoToday}
                className="px-3 py-1 text-xs font-bold text-[#0B1A2A] bg-white border border-[#0B1A2A] hover:bg-[#0B1A2A] hover:text-white rounded transition-colors cursor-pointer"
              >
                اليوم
              </button>

              <button
                onClick={handleNextMonth}
                className="px-2.5 py-1 text-xs font-semibold bg-[#FBFAF7] border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded flex items-center gap-1 cursor-pointer"
              >
                <span>الشهر التالي</span>
                <ChevronLeft size={15} />
              </button>
            </div>

            <div className="text-base font-bold text-[#0B1A2A] tracking-tight">
              {arabicMonths[month]} {year}
            </div>

            <div className="flex items-center gap-3 text-xs text-[#5A6472]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E3A8A]" />
                <span>جلسة محكمة</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C2410C]" />
                <span>ميعاد طعن / إجراء</span>
              </span>
            </div>
          </div>

          {/* 7-Columns Calendar Grid */}
          <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
            {/* Weekdays header */}
            <div className="grid grid-cols-7 border-b border-[#E5E1D8] bg-[#FBFAF7] text-center text-xs font-bold text-[#0B1A2A] py-2.5">
              {weekDays.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 border-collapse">
              {/* Offset empty days */}
              {Array.from({ length: startDayOffset }).map((_, i) => (
                <div
                  key={`offset-${i}`}
                  className="min-h-[115px] p-2 bg-[#FAF8F5]/40 border-b border-l border-[#E5E1D8]/60"
                />
              ))}

              {/* Month Days */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const isToday = dateKey === todayStr;
                const isSelected = selectedDayStr === dateKey;
                const dayItems = itemsByDate.get(dateKey);

                return (
                  <div
                    key={dateKey}
                    onClick={() => setSelectedDayStr(dateKey)}
                    className={`min-h-[115px] p-2 border-b border-l border-[#E5E1D8] transition-colors cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#E8E2D4]'
                        : isToday
                        ? 'bg-[#FFF9EE] border-2 border-[#D3AD6E]'
                        : 'hover:bg-[#F3EFE6]/50 bg-white'
                    }`}
                  >
                    <div>
                      {/* Day Number */}
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                            isToday
                              ? 'bg-[#0B1A2A] text-[#D3AD6E]'
                              : 'text-[#0B1A2A]'
                          }`}
                        >
                          {dayNum}
                        </span>

                        {dayItems && (dayItems.sessions.length > 0 || dayItems.deadlines.length > 0) && (
                          <span className="text-xs font-bold text-[#5A6472] tabular-nums">
                            {dayItems.sessions.length + dayItems.deadlines.length} أحداث
                          </span>
                        )}
                      </div>

                      {/* Items previews in cell */}
                      <div className="space-y-1 overflow-hidden">
                        {dayItems?.sessions.slice(0, 2).map((s) => {
                          const info = sessionInfo(s);
                          return (
                            <div
                              key={s.id}
                              className="p-1 rounded text-xs bg-[#1E3A8A] text-white font-medium truncate"
                              title={`${info.client} · دعوى ${info.caseNo || '—'} · ${info.court} · رول #${s.roll || '—'}`}
                            >
                              ⚖️ {s.roll ? `#${s.roll} ` : ''}{info.client || info.caseNo || info.court || 'جلسة'}
                            </div>
                          );
                        })}

                        {dayItems?.deadlines.slice(0, 2).map((d) => (
                          <div
                            key={d.id}
                            className="p-1 rounded text-xs bg-[#FFF7ED] text-[#C2410C] border border-[#FFEDD5] font-bold truncate"
                            title={d.label}
                          >
                            ⏳ {d.label}
                          </div>
                        ))}

                        {dayItems && dayItems.sessions.length + dayItems.deadlines.length > 4 && (
                          <div className="text-[0.5625rem] text-[#5A6472] text-center font-bold">
                            +{dayItems.sessions.length + dayItems.deadlines.length - 4} المزيد
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY CALENDAR VIEW */}
      {calendarMode === 'week' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E1D8] p-3 rounded flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevWeek}
                className="px-2.5 py-1 text-xs font-semibold bg-[#FBFAF7] border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight size={15} />
                <span>الأسبوع السابق</span>
              </button>

              <button
                onClick={handleGoToday}
                className="px-3 py-1 text-xs font-bold text-[#0B1A2A] bg-white border border-[#0B1A2A] hover:bg-[#0B1A2A] hover:text-white rounded transition-colors cursor-pointer"
              >
                هذا الأسبوع
              </button>

              <button
                onClick={handleNextWeek}
                className="px-2.5 py-1 text-xs font-semibold bg-[#FBFAF7] border border-[#E5E1D8] hover:bg-[#F3EFE6] rounded flex items-center gap-1 cursor-pointer"
              >
                <span>الأسبوع التالي</span>
                <ChevronLeft size={15} />
              </button>
            </div>

            <div className="text-base font-bold text-[#0B1A2A]">
              أسبوع {weekDates[0].toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })} — {weekDates[6].toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>

            <span className="text-xs text-[#5A6472]">عرض تفصيلي عالي الكثافة</span>
          </div>

          <div className="grid grid-cols-7 gap-3">
            {weekDates.map((d, idx) => {
              const dateKey = localKey(d);
              const isToday = dateKey === todayStr;
              const isSelected = selectedDayStr === dateKey;
              const dayItems = itemsByDate.get(dateKey);

              return (
                <div
                  key={dateKey}
                  onClick={() => setSelectedDayStr(dateKey)}
                  className={`bg-white border rounded p-3 min-h-[380px] flex flex-col justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0B1A2A] shadow-md ring-1 ring-[#0B1A2A]'
                      : isToday
                      ? 'border-2 border-[#D3AD6E] bg-[#FFF9EE]'
                      : 'border-[#E5E1D8] hover:border-[#0B1A2A]/40'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="pb-2 border-b border-[#E5E1D8] flex items-center justify-between">
                      <span className="font-bold text-xs text-[#0B1A2A]">{weekDays[idx]}</span>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                          isToday ? 'bg-[#0B1A2A] text-[#D3AD6E]' : 'text-[#5A6472]'
                        }`}
                      >
                        {d.getDate()}
                      </span>
                    </div>

                    {/* Day sessions */}
                    <div className="space-y-2">
                      {dayItems?.sessions.map((s) => {
                        const info = sessionInfo(s);
                        return (
                          <div
                            key={s.id}
                            className="p-2 rounded bg-[#16273B] text-white text-[0.8125rem] space-y-1 shadow-xs"
                          >
                            <div className="flex items-center justify-between font-bold text-[#D3AD6E]">
                              <span>رول #{s.roll || '—'}</span>
                              <span className="text-xs text-white tabular-nums">{s.session_time || '09:00'}</span>
                            </div>
                            <div className="truncate font-semibold">{info.client || 'موكل غير مسجل'}</div>
                            <div className="truncate text-xs text-[#C9D5E2]">
                              {info.caseNo ? `دعوى ${info.caseNo}` : ''}{info.caseNo && info.court ? ' · ' : ''}{info.court}
                            </div>
                            {s.decision && <div className="text-xs text-[#A2B4C7] line-clamp-2">{s.decision}</div>}
                          </div>
                        );
                      })}

                      {dayItems?.deadlines.map((dl) => (
                        <div
                          key={dl.id}
                          className="p-2 rounded bg-[#FFF7ED] text-[#C2410C] border border-[#FFEDD5] text-[0.8125rem] space-y-0.5"
                        >
                          <div className="font-bold">⏳ {dl.label}</div>
                          <div className="text-xs text-[#9A3412] line-clamp-1">{dl.note}</div>
                        </div>
                      ))}

                      {!dayItems?.sessions.length && !dayItems?.deadlines.length && (
                        <div className="py-12 text-center text-[0.8125rem] text-[#8CA0B5]">
                          لا جلسات
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DENSE 44px TABLE VIEW */}
      {calendarMode === 'table' && (
        <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[0.8125rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                  <th className="px-4 w-16 text-center">الرول</th>
                  <th className="px-4 w-28">التاريخ</th>
                  <th className="px-4 w-20">الساعة</th>
                  <th className="px-4 w-32">رقم الدعوى</th>
                  <th className="px-4">المحكمة والدائرة</th>
                  <th className="px-4">الموكل</th>
                  <th className="px-4">القرار وما تم بالجلسة</th>
                  <th className="px-4 w-32">المطلوب بالجلسة</th>
                  <th className="px-4 w-24 text-center">ورقة التحضير</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const matchedCase = cases.find((c) => c.id === session.case_id);
                  const matchedFile = files.find((f) => f.id === session.legal_file_id || f.id === matchedCase?.legal_file_id);

                  return (
                    <tr
                      key={session.id}
                      className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-sm text-[#0B1A2A]"
                    >
                      <td className="px-4 text-center">
                        {editingRollId === session.id ? (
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
                        ) : (
                          <button
                            onClick={() => {
                              setEditingRollId(session.id);
                              setTempRollValue(session.roll || '');
                            }}
                            className="font-bold tabular-nums text-[#0B1A2A] bg-[#FBFAF7] px-2 py-0.5 rounded border border-[#E5E1D8] hover:border-[#0B1A2A] transition-colors cursor-pointer"
                          >
                            #{session.roll || '—'}
                          </button>
                        )}
                      </td>

                      <td className="px-4 font-bold tabular-nums text-[#0B1A2A]">
                        {session.session_date.slice(0, 10)}
                      </td>

                      <td className="px-4 tabular-nums text-[#5A6472] flex items-center gap-1 h-[44px]">
                        <Clock size={12} className="text-[#5A6472] shrink-0" />
                        <span>{session.session_time || '09:00'}</span>
                      </td>

                      <td className="px-4 font-bold tabular-nums text-[#0B1A2A]">
                        {formatCaseNo(matchedCase) || '—'}
                      </td>

                      <td className="px-4">
                        <div className="font-semibold text-[#0B1A2A] truncate max-w-[170px]">
                          {session.court_name}
                        </div>
                        <div className="text-xs text-[#5A6472] truncate max-w-[170px]">
                          {session.circuit}
                        </div>
                      </td>

                      <td className="px-4">
                        <div
                          onClick={() => matchedFile && onSelectFile(matchedFile.id)}
                          className="font-semibold text-[#0B1A2A] truncate max-w-[140px] hover:underline cursor-pointer"
                        >
                          {matchedFile?.client_name || matchedCase?.client_name}
                        </div>
                      </td>

                      <td className="px-4">
                        <div className="text-[0.8125rem] text-[#0B1A2A] truncate max-w-[210px]">
                          {session.decision || 'لا يوجد قرار مسجل'}
                        </div>
                      </td>

                      <td className="px-4">
                        {session.required_action ? (
                          <span className="text-xs font-bold text-[#C2410C] truncate max-w-[180px] block">
                            ⚠ {session.required_action}
                          </span>
                        ) : (
                          <span className="text-xs text-[#5A6472]">لا يوجد مطلوب</span>
                        )}
                      </td>

                      <td className="px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setEditingSession(session)}
                            className="p-1 hover:bg-[#E8E2D4] rounded text-[#0B1A2A] transition-colors cursor-pointer"
                            title="تعديل تاريخ ورقم وقرار الجلسة"
                          >
                            <Edit2 size={14} className="text-[#8A6B3A]" />
                          </button>
                          <button
                            onClick={() => matchedFile && onOpenPrintBundle(matchedFile.id)}
                            className="h-6 px-2 text-xs font-bold text-[#0B1A2A] bg-[#FAF8F3] border border-[#D3AD6E] hover:bg-[#D3AD6E] rounded transition-colors inline-flex items-center gap-1 cursor-pointer"
                            title="فتح ورقة تحضير الجلسة وطباعتها أو حفظها كـ PDF"
                          >
                            <FileCheck size={11} />
                            <span>ورقة التحضير</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Day Inspection Modal/Drawer */}
      {selectedDayStr && (
        <div className="fixed inset-0 z-50 bg-[#0B1A2A]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white border border-[#E5E1D8] rounded shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="h-14 px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon size={18} className="text-[#0B1A2A]" />
                <span className="font-bold text-sm text-[#0B1A2A]">
                  أجندة يوم {selectedDayStr}
                </span>
              </div>
              <button
                onClick={() => setSelectedDayStr(null)}
                className="text-xs text-[#5A6472] hover:text-[#0B1A2A]"
              >
                إغلاق
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
              {/* Sessions */}
              <div>
                <span className="font-bold text-xs text-[#0B1A2A] block mb-2">
                  جلسات المحاكم في هذا اليوم:
                </span>
                {selectedDayItems?.sessions.length ? (
                  <div className="space-y-2">
                    {selectedDayItems.sessions.map((s) => {
                      const info = sessionInfo(s);
                      return (
                      <div key={s.id} className="p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-1">
                        <div className="flex items-center justify-between font-bold">
                          <span>{info.client || 'موكل غير مسجل'}{info.caseNo ? ` — دعوى ${info.caseNo}` : ''}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[#0B1A2A]">رول #{s.roll || '—'} ({s.session_time || '09:00'})</span>
                            <button
                              onClick={() => setEditingSession(s)}
                              className="px-2 py-0.5 text-xs font-bold text-[#0B1A2A] bg-white border border-[#D5D0C5] hover:bg-[#EAE6DE] rounded flex items-center gap-1 cursor-pointer"
                              title="تعديل تاريخ ورقم وقرار الجلسة"
                            >
                              <Edit2 size={10} className="text-[#8A6B3A]" />
                              <span>تعديل</span>
                            </button>
                          </div>
                        </div>
                        <div className="text-[#5A6472]">{[info.court, info.circuit].filter(Boolean).join(' — ')}</div>
                        <div className="text-[#5A6472]">{s.decision || 'لا يوجد قرار مسجل'}</div>
                      </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 text-center text-[#8CA0B5] bg-[#FBFAF7] rounded border border-[#E5E1D8]">
                    لا توجد جلسات محكمة مسجلة لهذا التاريخ.
                  </div>
                )}
              </div>

              {/* Deadlines */}
              <div>
                <span className="font-bold text-xs text-[#0B1A2A] block mb-2">
                  مهل ومواعيد الطعن المنتهية بهذا التاريخ:
                </span>
                {selectedDayItems?.deadlines.length ? (
                  <div className="space-y-2">
                    {selectedDayItems.deadlines.map((d) => (
                      <div key={d.id} className="p-3 bg-[#FFF7ED] border border-[#FFEDD5] rounded text-[#C2410C]">
                        <strong>⏳ {d.label}</strong>
                        <p className="mt-0.5 text-[0.8125rem]">{d.note}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 text-center text-[#8CA0B5] bg-[#FBFAF7] rounded border border-[#E5E1D8]">
                    لا توجد مهل طعن حتمية تنتهي بهذا اليوم.
                  </div>
                )}
              </div>
            </div>

            <div className="h-12 px-6 border-t border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between">
              <button
                onClick={() => onOpenPrintBundle(undefined, 'daily_roll')}
                className="px-3 py-1 font-bold text-white bg-[#0B1A2A] rounded text-xs flex items-center gap-1.5"
              >
                <Printer size={13} className="text-[#D3AD6E]" />
                <span>طباعة رول هذا اليوم</span>
              </button>

              <button
                onClick={() => setSelectedDayStr(null)}
                className="px-3 py-1 text-xs text-[#5A6472] hover:bg-[#E5E1D8] rounded"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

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
