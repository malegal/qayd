import React, { useState, useEffect } from 'react';
import { LegalFile, CaseStage, CaseParty, db, PARTY_ROLES } from '../db/dexieDb';
import { X, Save, Scale, Briefcase, Users, FileText } from 'lucide-react';

interface EditFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: LegalFile | null;
  primaryCase?: CaseStage | null;
  onSaved: () => void;
}

export const EditFileModal: React.FC<EditFileModalProps> = ({
  isOpen,
  onClose,
  file,
  primaryCase,
  onSaved
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<LegalFile['status']>('in_progress');
  
  // Client info
  const [clientName, setClientName] = useState('');
  const [clientRole, setClientRole] = useState('مدعي');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNationalId, setClientNationalId] = useState('');
  const [clientAddress, setClientAddress] = useState('');

  // Opponent info
  const [opponentName, setOpponentName] = useState('');
  const [opponentRole, setOpponentRole] = useState('مدعى عليه');
  const [opponentPhone, setOpponentPhone] = useState('');
  const [opponentNationalId, setOpponentNationalId] = useState('');

  // Court info (for primary case stage)
  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [caseYear, setCaseYear] = useState('2026');
  const [city, setCity] = useState('القاهرة');

  const [isSubmitting, setIsSubmitting] = useState(false);
  // ملف إجرائي (جهة إدارية)
  const [requestedWork, setRequestedWork] = useState('');
  const [requiredDocs, setRequiredDocs] = useState('');
  const [requiredProcedures, setRequiredProcedures] = useState('');

  useEffect(() => {
    if (file) {
      setTitle(file.title || '');
      setDescription(file.description || '');
      setRequestedWork(file.requested_work || '');
      setRequiredDocs(file.required_documents || '');
      setRequiredProcedures(file.required_procedures || '');
      setStatus(file.status || 'in_progress');
      setClientName(file.client_name || '');
      setClientRole(file.client_role || 'مدعي');
      setClientPhone(file.client_phone || '');
      setClientNationalId(file.client_national_id || '');
      setClientAddress(file.client_address || '');
      setOpponentName(file.opponent_name || '');
      setOpponentRole(file.opponent_role || 'مدعى عليه');
      setOpponentPhone(file.opponent_phone || '');
      setOpponentNationalId(file.opponent_national_id || '');
    }

    if (primaryCase) {
      setCourtName(primaryCase.court_name || '');
      setCircuit(primaryCase.circuit || '');
      setCaseNumber(primaryCase.case_number || '');
      setCaseYear(primaryCase.case_year || '2026');
      setCity(primaryCase.city || 'القاهرة');
    }
  }, [file, primaryCase]);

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

  if (!isOpen || !file) return null;
  const isProc = file.file_category === 'professional';
  const roleOptions = (cur: string) => (PARTY_ROLES as readonly string[]).includes(cur) || !cur ? [...PARTY_ROLES] : [cur, ...PARTY_ROLES];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const filePatch: Partial<LegalFile> = {
        title: title.trim(), description: description.trim() || undefined,
        ...(isProc ? {
          requested_work: requestedWork.trim(), required_documents: requiredDocs.trim(), required_procedures: requiredProcedures.trim(),
          metadata: { ...(file.metadata || {}), requested_work: requestedWork.trim(), required_documents: requiredDocs.trim(), required_procedures: requiredProcedures.trim() }
        } : {}),
        status, client_name: clientName.trim(), client_role: clientRole,
        client_phone: clientPhone.trim() || undefined, client_national_id: clientNationalId.trim() || undefined,
        client_address: clientAddress.trim() || undefined, opponent_name: opponentName.trim() || undefined,
        opponent_role: opponentRole, opponent_phone: opponentPhone.trim() || undefined,
        opponent_national_id: opponentNationalId.trim() || undefined, updated_at: now
      };
      const casePatch: Partial<CaseStage> = {
        case_subject: title.trim(), client_name: clientName.trim(), client_role: clientRole,
        opponent_name: opponentName.trim(), opponent_role: opponentRole, court_name: courtName.trim(),
        circuit: circuit.trim(), case_number: caseNumber.trim(), case_year: caseYear.trim(), city: city.trim(), updated_at: now
      };

      await db.transaction('rw', [db.legalFiles, db.cases, db.caseParties, db.pendingOperations], async () => {
        await db.legalFiles.update(file.id, filePatch);
        if (primaryCase) await db.cases.update(primaryCase.id, casePatch);
        const existingParties = await db.caseParties.where('legal_file_id').equals(file.id).toArray();
        const clientParty = existingParties.find((p) => p.party_type === 'client');
        if (clientParty) await db.caseParties.update(clientParty.id, {
          name: clientName.trim(), role: clientRole, phone: clientPhone.trim() || undefined,
          national_id: clientNationalId.trim() || undefined, address: clientAddress.trim() || undefined, updated_at: now
        });
        const opponentParty = existingParties.find((p) => p.party_type === 'opponent');
        if (opponentParty) await db.caseParties.update(opponentParty.id, {
          name: opponentName.trim(), role: opponentRole, phone: opponentPhone.trim() || undefined,
          national_id: opponentNationalId.trim() || undefined, updated_at: now
        });
        await db.pendingOperations.add({ operation: 'upsert_legal_file', data: { ...file, ...filePatch }, timestamp: Date.now() });
        if (primaryCase) await db.pendingOperations.add({ operation: 'update_case', data: { ...primaryCase, ...casePatch }, timestamp: Date.now() });
        const updatedParties = await db.caseParties.where('legal_file_id').equals(file.id).toArray();
        for (const party of updatedParties) {
          await db.pendingOperations.add({ operation: 'update_case_party', data: party, timestamp: Date.now() });
        }
      });

      onSaved();
      onClose();
    } catch (err: any) {
      console.error('فشل تعديل بيانات الملف والقضية:', err);
      alert(`تعذر حفظ التعديل بالكامل: ${err?.message || 'خطأ في قاعدة البيانات المحلية'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A2A]/60 backdrop-blur-xs flex justify-center items-start p-2 sm:p-4 md:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white border border-[#E5E1D8] rounded shadow-2xl flex flex-col my-2 sm:my-5 max-h-[94vh] overflow-hidden animate-in fade-in zoom-in-95 duration-100">
        {/* Sticky Header */}
        <div className="sticky top-0 z-30 shrink-0 border-b border-[#E5E1D8] bg-[#FBFAF7] p-4 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#0B1A2A] text-[#D3AD6E] flex items-center justify-center">
              <Briefcase size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0B1A2A]">
                تعديل بيانات الملف القضائي والأطراف والمحكمة ({file.file_code})
              </h2>
              <span className="text-[0.6875rem] text-[#5A6472]">
                تصحيح أي خطأ في أسماء الموكلين أو الخصوم أو رقم الدعوى أو المحكمة المختصة
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-[#5A6472] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
            title="إغلاق (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 text-xs flex-1 overflow-y-auto">
          {/* 1. Subject & Status */}
          <div className="p-3.5 bg-[#FAF8F3] border border-[#E5E1D8] rounded space-y-3">
            <span className="font-bold text-[#0B1A2A] block text-xs border-b border-[#E5E1D8] pb-1.5">
              1. موضوع الملف القضائي والموقف العام:
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  موضوع الدعوى / عنوان الملف: <span className="text-[#A6403A]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold focus:border-[#0B1A2A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  حالة الملف:
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold focus:border-[#0B1A2A] focus:outline-none"
                >
                  <option value="in_progress">قيد النظر والتداول</option>
                  <option value="needs_action">يحتاج إجراء ومتابعة</option>
                  <option value="submitting">قيد الإيداع والرفع</option>
                  <option value="decided">منتهية بحكم موضوعي</option>
                  <option value="on_hold">معلقة / موقوفة</option>
                  <option value="archived">مؤرشفة</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                الوصف وتفاصيل النزاع القانوني:
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-2 bg-white border border-[#D5D0C5] rounded text-xs focus:border-[#0B1A2A] focus:outline-none leading-relaxed"
              />
            </div>
          </div>

          {isProc && (
            <div className="p-3.5 bg-white border border-[#E5E1D8] rounded space-y-3">
              <span className="font-bold text-[#0B1A2A] block text-xs border-b border-[#E5E1D8] pb-1.5">الملف الإجرائي: العمل والمستندات والإجراءات</span>
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">العمل المطلوب:</label>
                <textarea rows={2} value={requestedWork} onChange={(e) => setRequestedWork(e.target.value)} className="w-full p-2 bg-white border border-[#D5D0C5] rounded text-xs leading-relaxed" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">المستندات المطلوبة:</label>
                  <textarea rows={3} value={requiredDocs} onChange={(e) => setRequiredDocs(e.target.value)} className="w-full p-2 bg-white border border-[#D5D0C5] rounded text-xs leading-relaxed" />
                </div>
                <div>
                  <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">الإجراءات المطلوبة:</label>
                  <textarea rows={3} value={requiredProcedures} onChange={(e) => setRequiredProcedures(e.target.value)} className="w-full p-2 bg-white border border-[#D5D0C5] rounded text-xs leading-relaxed" />
                </div>
              </div>
            </div>
          )}

          {/* 2. Client Info */}
          <div className="p-3.5 bg-white border border-[#E5E1D8] rounded space-y-3">
            <span className="font-bold text-[#0B1A2A] block text-xs border-b border-[#E5E1D8] pb-1.5 flex items-center justify-between">
              <span>2. بيانات الموكل الرئيسي:</span>
              <span className="text-[0.625rem] text-[#17734E] font-medium">الطرف الأصيل بالملف</span>
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  اسم الموكل: <span className="text-[#A6403A]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold focus:border-[#0B1A2A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  صفته في الدعوى:
                </label>
                <select
                  value={clientRole}
                  onChange={(e) => setClientRole(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold"
                >
                  {roleOptions(clientRole).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  رقم الهاتف / الواتساب:
                </label>
                <input
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  الرقم القومي (14 رقم):
                </label>
                <input
                  type="text"
                  maxLength={14}
                  value={clientNationalId}
                  onChange={(e) => setClientNationalId(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  محل الإقامة / العنوان:
                </label>
                <input
                  type="text"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs"
                />
              </div>
            </div>
          </div>

          {/* 3. Opponent Info */}
          <div className="p-3.5 bg-white border border-[#E5E1D8] rounded space-y-3">
            <span className="font-bold text-[#A6403A] block text-xs border-b border-[#E5E1D8] pb-1.5 flex items-center justify-between">
              <span>{isProc ? '3. الجهة الإدارية:' : '3. بيانات الخصم المقابل:'}</span>
              <span className="text-[0.625rem] text-[#A6403A] font-medium">الطرف المطلوب مواجهته</span>
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  اسم الخصم / الشركة:
                </label>
                <input
                  type="text"
                  value={opponentName}
                  onChange={(e) => setOpponentName(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold focus:border-[#0B1A2A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  صفة الخصم:
                </label>
                <select
                  value={opponentRole}
                  onChange={(e) => setOpponentRole(e.target.value)}
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs font-semibold"
                >
                  {roleOptions(opponentRole).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  الرقم القومي للخصم (إن وجد):
                </label>
                <input
                  type="text"
                  maxLength={14}
                  value={opponentNationalId}
                  onChange={(e) => setOpponentNationalId(e.target.value)}
                  placeholder="الرقم القومي (14 رقم)"
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  هاتف الخصم أو محاميه:
                </label>
                <input
                  type="text"
                  value={opponentPhone}
                  onChange={(e) => setOpponentPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* 4. Court Details */}
          {!isProc && (
          <div className="p-3.5 bg-[#FAF8F3] border border-[#E5E1D8] rounded space-y-3">
            <span className="font-bold text-[#0B1A2A] block text-xs border-b border-[#E5E1D8] pb-1.5 flex items-center justify-between">
              <span>4. بيانات المحكمة والدعوى الحالية:</span>
              <span className="text-[0.625rem] text-[#5A6472]">قيد وتوزيع الجلسات</span>
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  المحكمة:
                </label>
                <input
                  type="text"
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
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded text-xs"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-bold text-[#0B1A2A] mb-1">
                  رقم الدعوى والسنة:
                </label>
                <input
                  type="text"
                  value={caseNumber}
                  onChange={(e) => setCaseNumber(e.target.value)}
                  placeholder="مثال: 1420 لسنة 2026"
                  className="w-full h-8.5 px-2.5 bg-white border border-[#D5D0C5] rounded font-mono text-xs font-bold"
                />
              </div>
            </div>
          </div>
          )}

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
              <span>{isSubmitting ? 'جارٍ الحفظ...' : 'حفظ تعديلات الملف والقضية'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
