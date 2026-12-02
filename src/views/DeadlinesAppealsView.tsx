import React, { useState } from 'react';
import { LegalDeadline, LegalFile, CaseStage, db,
  getTodayDateString
} from '../db/dexieDb';
import { calculateRemainingDays, DEADLINE_PRESETS } from '../services/deadlinesEngine';
import { Badge } from '../components/Badge';
import {
  Hourglass,
  Scale,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  ArrowRight,
  Printer
} from 'lucide-react';

interface DeadlinesAppealsViewProps {
  deadlines: LegalDeadline[];
  files: LegalFile[];
  cases: CaseStage[];
  onOpenNewDeadlineModal: () => void;
  onRefreshData: () => void;
  onSelectFile: (fileId: string) => void;
}

export const DeadlinesAppealsView: React.FC<DeadlinesAppealsViewProps> = ({
  deadlines,
  files,
  cases,
  onOpenNewDeadlineModal,
  onRefreshData,
  onSelectFile
}) => {
  const [activeFilter, setActiveFilter] = useState<'open' | 'completed' | 'all'>('open');

  // Modal state for "تم الطعن"
  const [appealingDeadline, setAppealingDeadline] = useState<LegalDeadline | null>(null);
  const [appealCourt, setAppealCourt] = useState('محكمة استئناف القاهرة');
  const [appealNumber, setAppealNumber] = useState('');
  const [appealYear, setAppealYear] = useState('143 ق');
  const [appealFirstSession, setAppealFirstSession] = useState('');

  const filteredDeadlines = deadlines.filter((d) => {
    if (activeFilter === 'open') return !d.completed && !d.cancelled;
    if (activeFilter === 'completed') return d.completed || d.cancelled;
    return true;
  });

  const handleConfirmAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealingDeadline || !appealNumber.trim()) return;

    try {
    await db.transaction('rw', [db.deadlines, db.cases, db.sessions, db.pendingOperations], async () => {
    // 1. Update the deadline as appealed
    await db.deadlines.update(appealingDeadline.id, {
      completed: true,
      updated_at: new Date().toISOString(),
      appeal_info: {
        report_date: getTodayDateString(),
        number: appealNumber.trim(),
        year: appealYear.trim(),
        court: appealCourt.trim(),
        session_date: appealFirstSession || undefined
      }
    });
    const updatedDeadline = await db.deadlines.get(appealingDeadline.id);
    if (updatedDeadline) await db.pendingOperations.add({ operation: 'update_deadline', data: updatedDeadline, timestamp: Date.now() });

    // 2. If connected to a file, add an Appeal stage to cases
    if (appealingDeadline.legal_file_id) {
      const parentCase = cases.find((c) => c.id === appealingDeadline.case_id);
      const newStageId = `CASE-APP-${Date.now()}`;

      const newStage = {
        id: newStageId,
        office_id: appealingDeadline.office_id,
        legal_file_id: appealingDeadline.legal_file_id,
        main_file_code: parentCase?.main_file_code || '',
        case_code: parentCase?.case_code || '',
        stage_kind: appealingDeadline.preset === 'cassation' ? 'cassation' : 'appeal',
        stage_order: appealingDeadline.preset === 'cassation' ? 4 : 2,
        case_number: `${appealNumber.trim()} لسنة ${appealYear.trim()}`,
        case_year: appealYear.trim(),
        court_name: appealCourt.trim(),
        circuit: 'دائرة الاستئناف المختصة',
        city: parentCase?.city || '',
        case_type: parentCase?.case_type || 'مدنية',
        case_subject: parentCase?.case_subject || 'طعن بالاستئناف',
        client_name: parentCase?.client_name || '',
        client_role: 'مستأنف',
        opponent_name: parentCase?.opponent_name || '',
        opponent_role: 'مستأنف ضده',
        status: 'قيد النظر',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      } as typeof cases[number];
      await db.cases.add(newStage);
      await db.pendingOperations.add({ operation: 'insert_case', data: newStage, timestamp: Date.now() });

      // If first session provided, add to sessions
      if (appealFirstSession) {
        const newSession = {
          id: `SESS-${Date.now()}`,
          office_id: appealingDeadline.office_id,
          case_id: newStageId,
          legal_file_id: appealingDeadline.legal_file_id,
          session_date: appealFirstSession,
          session_time: '09:30',
          roll: '1',
          case_status: 'أول جلسة بعد الاستئناف',
          court_name: appealCourt.trim(),
          decision: 'أول جلسة لنظر الطعن بالاستئناف وتكليف المستأنف بإعلان صحيفة الاستئناف',
          required_action: 'إعلان صحيفة الطعن بالاستئناف وسداد الكفالة إن وجدت',
          required_when: 'before' as const,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        await db.sessions.add(newSession);
        await db.pendingOperations.add({ operation: 'insert_session', data: newSession, timestamp: Date.now() });
      }
    }
    });
    } catch (err: any) {
      alert(`تعذر حفظ الطعن: ${err?.message || 'خطأ غير معروف'}`);
      return;
    }

    setAppealingDeadline(null);
    onRefreshData();
  };

  const handleCancelAppeal = async (deadlineId: string) => {
    await db.transaction('rw', [db.deadlines, db.pendingOperations], async () => {
      await db.deadlines.update(deadlineId, {
        completed: true,
        cancelled: true,
        updated_at: new Date().toISOString()
      });
      const updated = await db.deadlines.get(deadlineId);
      if (updated) await db.pendingOperations.add({ operation: 'update_deadline', data: updated, timestamp: Date.now() });
    });
    onRefreshData();
  };

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            المواعيد والطعون
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            متابعة دقيقة للمواعيد الحتمية التي يترتب على فواتها سقوط الحق في الطعن (الاستئناف 40 يومًا، النقض 60 يومًا، الشطب 60 يومًا)
          </p>
        </div>

        {/* Action and Filter */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E1D8] rounded">
            <button
              onClick={() => setActiveFilter('open')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                activeFilter === 'open'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              المواعيد السارية ({deadlines.filter((d) => !d.completed && !d.cancelled).length})
            </button>
            <button
              onClick={() => setActiveFilter('completed')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                activeFilter === 'completed'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              المنجزة والمصروف عنها
            </button>
          </div>

          <button
            onClick={onOpenNewDeadlineModal}
            className="h-9 px-4 flex items-center gap-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] rounded transition-colors cursor-pointer shadow-xs"
          >
            <Plus size={15} className="text-[#D3AD6E]" />
            <span>تحديد ميعاد إجراء</span>
          </button>
        </div>
      </div>

      {/* Deadlines List Table */}
      <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E1D8] text-[0.6875rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                <th className="px-4 w-36">نوع الإجراء</th>
                <th className="px-4">الملف والقضية المرتبطة</th>
                <th className="px-4 w-28">تاريخ الصدور</th>
                <th className="px-4 w-28">المدة القانونية</th>
                <th className="px-4 w-32">آخر ميعاد حتمي</th>
                <th className="px-4 w-36 text-center">الموقف والمتبقي</th>
                <th className="px-4 w-44 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredDeadlines.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#5A6472]">
                    لا توجد مواعيد مسجلة في هذا القسم.
                  </td>
                </tr>
              ) : (
                filteredDeadlines.map((dl) => {
                  const matchedFile = files.find((f) => f.id === dl.legal_file_id);
                  const matchedCase = cases.find((c) => c.id === dl.case_id);
                  const daysLeft = calculateRemainingDays(dl.due_date);
                  const isOverdue = daysLeft < 0;
                  const isWarning = daysLeft >= 0 && daysLeft <= dl.lead_days;

                  return (
                    <tr
                      key={dl.id}
                      className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-xs text-[#0B1A2A]"
                    >
                      {/* Preset Label */}
                      <td className="px-4 font-bold text-[#0B1A2A]">
                        {dl.label}
                      </td>

                      {/* File & Case */}
                      <td className="px-4">
                        <div className="font-semibold text-[#0B1A2A] truncate max-w-[260px]">
                          {matchedFile?.title || matchedCase?.case_subject || 'ملف قضائي'}
                        </div>
                        <div className="text-[0.625rem] text-[#5A6472] truncate max-w-[260px]">
                          الموكل: {matchedFile?.client_name || matchedCase?.client_name} · رقم: {matchedCase?.case_number || matchedFile?.file_code}
                        </div>
                      </td>

                      {/* Start Date */}
                      <td className="px-4 tabular-nums text-[#5A6472]">
                        {dl.start_date}
                      </td>

                      {/* Statutory Days */}
                      <td className="px-4 tabular-nums font-medium text-[#0B1A2A]">
                        {dl.days} يومًا
                      </td>

                      {/* Due Date */}
                      <td className="px-4 font-bold tabular-nums text-[#0B1A2A]">
                        {dl.due_date}
                      </td>

                      {/* Status / Countdown */}
                      <td className="px-4 text-center">
                        {dl.completed ? (
                          dl.appeal_info ? (
                            <Badge variant="success">تم الطعن بنجاح</Badge>
                          ) : dl.cancelled ? (
                            <Badge variant="neutral">صُرف النظر عنه</Badge>
                          ) : (
                            <Badge variant="success">مكتمل</Badge>
                          )
                        ) : isOverdue ? (
                          <Badge variant="danger">⚠ فات منذ {-daysLeft} يوم</Badge>
                        ) : isWarning ? (
                          <Badge variant="warning">⚠ يتبقى {daysLeft} يوم</Badge>
                        ) : (
                          <Badge variant="info">سارٍ ({daysLeft} يوم)</Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 text-center">
                        {!dl.completed ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setAppealingDeadline(dl)}
                              className="px-2.5 py-1 text-[0.6875rem] font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded transition-colors cursor-pointer"
                              title="تسجيل إتمام إجراء الطعن وفتح مرحلته"
                            >
                              تم الطعن
                            </button>

                            <button
                              onClick={() => handleCancelAppeal(dl.id)}
                              className="px-2 py-1 text-[0.6875rem] font-semibold text-[#5A6472] hover:bg-[#E8E2D4] rounded transition-colors cursor-pointer"
                              title="الموكل قرر عدم الطعن"
                            >
                              صرف النظر
                            </button>
                          </div>
                        ) : (
                          <span className="text-[0.6875rem] text-[#5A6472]">
                            {dl.appeal_info ? `طعن رقم ${dl.appeal_info.number}` : 'منتهٍ'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for "تم الطعن" Recording */}
      {appealingDeadline && (
        <div className="fixed inset-0 z-50 bg-[#0B1A2A]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E5E1D8] rounded shadow-xl overflow-hidden animate-in fade-in duration-150">
            <div className="h-14 px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale size={18} className="text-[#0B1A2A]" />
                <span className="font-bold text-sm text-[#0B1A2A]">
                  تسجيل تقرير الطعن وإدراج المرحلة في الملف
                </span>
              </div>
              <button
                onClick={() => setAppealingDeadline(null)}
                className="text-xs text-[#5A6472] hover:text-[#0B1A2A]"
              >
                إلغاء
              </button>
            </div>

            <form onSubmit={handleConfirmAppeal} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded text-[#5A6472] leading-relaxed">
                سيتم إغلاق ميعاد الطعن بنجاح، وإدراج درجة تقاضٍ جديدة (استئناف/نقض) تلقائيًا داخل ملف القضية، وربط الجلسة الأولى بالرول والأجندة.
              </div>

              <div>
                <label className="block font-semibold text-[#0B1A2A] mb-1">
                  محكمة الطعن <span className="text-[#A6403A]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={appealCourt}
                  onChange={(e) => setAppealCourt(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded text-[#0B1A2A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#0B1A2A] mb-1">
                    رقم الطعن <span className="text-[#A6403A]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: 412"
                    value={appealNumber}
                    onChange={(e) => setAppealNumber(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded text-[#0B1A2A] tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0B1A2A] mb-1">
                    السنة القضائية
                  </label>
                  <input
                    type="text"
                    value={appealYear}
                    onChange={(e) => setAppealYear(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded text-[#0B1A2A] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#0B1A2A] mb-1">
                  تاريخ أول جلسة لنظر الطعن (اختياري)
                </label>
                <input
                  type="date"
                  value={appealFirstSession}
                  onChange={(e) => setAppealFirstSession(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E5E1D8] rounded text-[#0B1A2A]"
                />
              </div>

              <div className="pt-4 border-t border-[#E5E1D8] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAppealingDeadline(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#5A6472] hover:bg-[#F3EFE6] rounded transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded transition-colors"
                >
                  حفظ الطعن وإدراج المرحلة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
