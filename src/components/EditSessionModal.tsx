import React, { useState, useEffect } from 'react';
import { CourtSession, db } from '../db/dexieDb';
import { X, Save, Clock, Scale, Calendar, AlertCircle } from 'lucide-react';
import { validateNextDate, isTerminalStatus, isCourtOffDay, formatArabicDate, sortSessions } from '../services/sessionSequence';

interface EditSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: CourtSession | null;
  onSaved: () => void;
}

export const EditSessionModal: React.FC<EditSessionModalProps> = ({
  isOpen,
  onClose,
  session,
  onSaved
}) => {
  const [sessionDate, setSessionDate] = useState('');
  const [sessionTime, setSessionTime] = useState('09:30');
  const [roll, setRoll] = useState('');
  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [caseStatus, setCaseStatus] = useState('مؤجلة للاطلاع');
  const [decision, setDecision] = useState('');
  const [requiredAction, setRequiredAction] = useState('');
  const [responsibleName, setResponsibleName] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // الجلسة القادمة (التأجيل إلى): إن كُتب تاريخ تُنشأ جلسة جديدة لنفس القضية
  const [nextDate, setNextDate] = useState('');
  const [nextTime, setNextTime] = useState('09:30');
  const [nextRequired, setNextRequired] = useState('');
  // أقرب جلسة لاحقة مسجلة للقضية: إن وُجدت فالترحيل قد تم، ولا تُنشأ جلسة تالية ثانية
  const [laterSession, setLaterSession] = useState<CourtSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLaterSession(null);
    if (!session) return;
    const current = session.session_date.slice(0, 10);
    db.sessions
      .where('case_id')
      .equals(session.case_id)
      .toArray()
      .then((rows) => {
        if (cancelled) return;
        const later = sortSessions(rows).find((s) => s.id !== session.id && s.session_date.slice(0, 10) > current);
        setLaterSession(later || null);
      })
      .catch((err) => console.error('تعذر فحص الجلسات اللاحقة:', err));
    return () => { cancelled = true; };
  }, [session]);

  useEffect(() => {
    if (session) {
      setSessionDate(session.session_date.slice(0, 10));
      setSessionTime(session.session_time || '09:30');
      setRoll(session.roll || '');
      setCourtName(session.court_name || '');
      setCircuit(session.circuit || '');
      setCaseStatus(session.case_status || 'مؤجلة للاطلاع');
      setDecision(session.decision || '');
      setRequiredAction(session.required_action || '');
      setResponsibleName(session.responsible_name || 'أ. محمود جاد الرب');
      setNotes(session.notes || '');
      setNextDate('');
      setNextTime(session.session_time || '09:30');
      setNextRequired('');
    }
  }, [session]);

  // Handle Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !session) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const effectiveNextDate = laterSession ? '' : nextDate;
    if (effectiveNextDate) {
      const problem = validateNextDate({ sessionDate, sessionTime, nextDate: effectiveNextDate, nextTime });
      if (problem) {
        alert(problem);
        return;
      }
      if (isTerminalStatus(caseStatus)) {
        alert(`الحالة «${caseStatus}» تنهي الدعوى ولا تجتمع مع جلسة تالية. غيّر الحالة أو اترك الجلسة القادمة فارغة.`);
        return;
      }
      if (isCourtOffDay(effectiveNextDate) && !window.confirm(`تاريخ الجلسة القادمة (${formatArabicDate(effectiveNextDate)}) يوم عطلة قضائية عادةً. هل تؤكد؟`)) {
        return;
      }
    }
    setIsSubmitting(true);
    try {
      const updateData = {
        session_date: sessionDate,
        session_time: sessionTime,
        roll: roll.trim() || undefined,
        court_name: courtName.trim(),
        circuit: circuit.trim(),
        // بعد التأجيل لا تبقى الجلسة «أول جلسة»
        case_status: effectiveNextDate && caseStatus === 'أول جلسة' ? 'مؤجلة' : caseStatus,
        decision: decision.trim() || undefined,
        required_action: requiredAction.trim() || undefined,
        responsible_name: responsibleName.trim(),
        notes: notes.trim() || undefined,
        updated_at: new Date().toISOString()
      };

      await db.transaction('rw', [db.sessions, db.pendingOperations], async () => {
        await db.sessions.update(session.id, updateData);
        const updatedSession = await db.sessions.get(session.id);
        if (updatedSession) await db.pendingOperations.add({ operation: 'update_session', data: updatedSession, timestamp: Date.now() });

        // إنشاء الجلسة القادمة عند تحديد تاريخ التأجيل
        if (effectiveNextDate) {
          const nextSession = {
          id: `SESS-${Date.now()}-N`,
          office_id: session.office_id,
          case_id: session.case_id,
          legal_file_id: session.legal_file_id,
          session_date: effectiveNextDate,
          session_time: nextTime,
          case_status: 'مؤجلة',
          court_name: courtName.trim() || session.court_name,
          circuit: circuit.trim() || undefined,
          required_action: nextRequired.trim() || undefined,
          required_when: 'before' as const,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
          };
          await db.sessions.add(nextSession);
          await db.pendingOperations.add({ operation: 'insert_session', data: nextSession, timestamp: Date.now() });
        }
      });

      onSaved();
      onClose();
    } catch (err) {
      console.error('فشل تعديل بيانات الجلسة:', err);
      alert('تعذر حفظ التعديلات. لم يُحفظ شيء، حاول مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A2A]/50 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white border border-[#E5E1D8] rounded shadow-2xl overflow-hidden my-4 animate-in fade-in zoom-in-95 duration-100">
        {/* Header */}
        <div className="border-b border-[#E5E1D8] bg-[#FBFAF7] p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#0B1A2A] text-[#D3AD6E] flex items-center justify-center">
              <Clock size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0B1A2A]">
                تعديل بيانات الجلسة ورقم الرول والقرار القضائي
              </h2>
              <span className="text-[0.6875rem] text-[#5A6472]">
                تصحيح أي خطأ في تاريخ الجلسة، رقم الرول، منطوق القرار، أو المطلوب إنجازه
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-[#5A6472] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                تاريخ الجلسة: <span className="text-[#A6403A]">*</span>
              </label>
              <input
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs focus:border-[#0B1A2A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                ساعة الانعقاد:
              </label>
              <input
                type="time"
                value={sessionTime}
                onChange={(e) => setSessionTime(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs focus:border-[#0B1A2A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                رقم الرول بالجدول:
              </label>
              <input
                type="text"
                placeholder="مثال: 12"
                value={roll}
                onChange={(e) => setRoll(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs focus:border-[#0B1A2A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                المحكمة المختصة:
              </label>
              <input
                type="text"
                required
                value={courtName}
                onChange={(e) => setCourtName(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs focus:border-[#0B1A2A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                الدائرة / القاعة:
              </label>
              <input
                type="text"
                value={circuit}
                onChange={(e) => setCircuit(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs focus:border-[#0B1A2A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                حالة الدعوى وموقف الجلسة:
              </label>
              <select
                value={caseStatus}
                onChange={(e) => setCaseStatus(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold focus:border-[#0B1A2A] focus:outline-none"
              >
                <option value="مؤجلة">مؤجلة</option>
                <option value="مؤجلة للاطلاع">مؤجلة للاطلاع وتقديم المستندات</option>
                <option value="محجوزة للحكم">محجوزة للحكم</option>
                <option value="مرافعة">مرافعة شفوية</option>
                <option value="لورود التقرير">لورود تقرير الخبير / المفوضين</option>
                <option value="أول جلسة">أول جلسة بعد القيد أو التعجيل</option>
                <option value="إعادة إعلان">إعادة الإعلان والتحريات</option>
                <option value="شطب الدعوى">شطب الدعوى لعدم حضور الطرفين</option>
                <option value="وقف جزائي">وقف جزائي أو تعليقي</option>
                <option value="منتهية بحكم">منتهية بصدور حكم موضوعي</option>
              </select>
            </div>

            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                المحامي المترافع / الحاضر:
              </label>
              <input
                type="text"
                value={responsibleName}
                onChange={(e) => setResponsibleName(e.target.value)}
                className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs focus:border-[#0B1A2A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
              منطوق قرار المحكمة الصادر بالجلسة:
            </label>
            <textarea
              rows={3}
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
              placeholder="مثال: قررت المحكمة التأجيل لجلسة 24-11 للاطلاع على المستندات وسداد أمانة الخبير..."
              className="w-full p-2.5 bg-white border border-[#D5D0C5] rounded text-xs focus:border-[#0B1A2A] focus:outline-none leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-[0.6875rem] font-bold text-[#C2410C] mb-1">
              المطلوب إنجازه للجلسة القادمة:
            </label>
            <input
              type="text"
              value={requiredAction}
              onChange={(e) => setRequiredAction(e.target.value)}
              placeholder="مثال: تجهيز حافظة مستندات وسداد الرسم أو استخراج شهادة من الجدول"
              className="w-full h-8.5 px-2.5 bg-white border border-[#FFEDD5] rounded text-xs font-semibold text-[#9A3412] focus:border-[#C2410C] focus:outline-none"
            />
          </div>

          {/* الجلسة القادمة */}
          <div className="p-3 bg-[#FAF8F3] border border-[#D3AD6E]/60 rounded space-y-2">
            <div className="font-bold text-[#0B1A2A]">الجلسة القادمة (المؤجل إليها):</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">تاريخ الجلسة القادمة</label>
                <input
                  type="date"
                  value={nextDate}
                  disabled={!!laterSession}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs focus:border-[#0B1A2A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">الساعة</label>
                <input
                  type="time"
                  value={nextTime}
                  disabled={!!laterSession}
                  onChange={(e) => setNextTime(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs focus:border-[#0B1A2A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">المطلوب فيها (اختياري)</label>
                <input
                  type="text"
                  value={nextRequired}
                  disabled={!!laterSession}
                  onChange={(e) => setNextRequired(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs focus:border-[#0B1A2A] focus:outline-none"
                />
              </div>
            </div>
            {laterSession ? (
              <p className="text-[0.6875rem] text-[#92400E] font-semibold">
                للقضية جلسة لاحقة مسجلة بتاريخ {formatArabicDate(laterSession.session_date.slice(0, 10))}؛ لذلك لا تُنشأ جلسة تالية جديدة من هنا. إن تغيّر الموعد فعدّل تلك الجلسة.
              </p>
            ) : nextDate ? (
              <p className={`text-[0.6875rem] font-semibold ${
                validateNextDate({ sessionDate, sessionTime, nextDate, nextTime })
                  ? 'text-[#A6403A]'
                  : isCourtOffDay(nextDate) ? 'text-[#92400E]' : 'text-[#17734E]'
              }`}>
                {validateNextDate({ sessionDate, sessionTime, nextDate, nextTime })
                  || `${formatArabicDate(nextDate)}${isCourtOffDay(nextDate) ? ' — يوم عطلة قضائية عادةً' : ''}`}
              </p>
            ) : (
              <p className="text-[0.6875rem] text-[#5A6472]">
                يجب أن يكون التاريخ لاحقًا لتاريخ الجلسة الحالية ({sessionDate})؛ لا يُسمح بنفس اليوم أو بيوم سابق. عند تحديده تُنشأ جلسة جديدة تلقائيًا. اتركه فارغًا إذا لم يُحدَّد موعد بعد.
              </p>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#E5E1D8] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-[#E5E1D8] rounded text-xs font-semibold text-[#5A6472] hover:bg-[#F3EFE6] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-[#0B1A2A] hover:bg-[#16273B] text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
            >
              <Save size={14} className="text-[#D3AD6E]" />
              <span>{isSubmitting ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
