import React, { useState, useEffect } from 'react';
import {
  Wrench,
  X,
  Calculator,
  MessageSquare,
  Hourglass,
  Building,
  Check,
  Copy,
  Plus,
  ArrowRight,
  Sparkles,
  DollarSign,
  Calendar,
  AlertCircle,
  Printer,
  Share2,
  ExternalLink,
  Send
} from 'lucide-react';
import { parseWhatsAppIntake, ParsedClientIntake } from '../services/intakeParser';
import { calculateFeeEstimate, FeeEstimateResult, INDICATIVE_FEES_2026 } from '../services/feeCalculator';
import { addDaysToDate } from '../services/deadlinesEngine';
import { OFFICE_INFO } from '../db/dexieDb';

interface OfficeToolkitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUseIntakeInNewCase: (intake: ParsedClientIntake) => void;
  onUseFeeInNewCase: (fee: FeeEstimateResult) => void;
  initialTab?: 'calculator' | 'intake' | 'deadlines' | 'directory';
}

export const OfficeToolkitModal: React.FC<OfficeToolkitModalProps> = ({
  isOpen,
  onClose,
  onUseIntakeInNewCase,
  onUseFeeInNewCase,
  initialTab = 'calculator'
}) => {
  const [activeTab, setActiveTab] = useState<'calculator' | 'intake' | 'deadlines' | 'directory'>(initialTab);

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

  // 1. Fee Calculator State
  const [litigationStage, setLitigationStage] = useState<string>('first_instance');
  const [disputeNature, setDisputeNature] = useState<string>('مدني');
  const [disputeValue, setDisputeValue] = useState<number>(500000);
  const [hasUrgentStay, setHasUrgentStay] = useState(false);
  const [hasExpertCommittee, setHasExpertCommittee] = useState(true);
  const [copiedContractClause, setCopiedContractClause] = useState(false);
  const [manualFee, setManualFee] = useState<number>(0);

  // Calculate Fee
  const feeEstimate = calculateFeeEstimate({
    classification: disputeNature,
    stageKind: litigationStage,
    disputeValue,
    importance: hasUrgentStay ? 'urgent' : 'normal',
    hasExperts: hasExpertCommittee,
    manualFee
  });

  // 2. WhatsApp Intake State
  const [rawText, setRawText] = useState('');
  const [parsedResult, setParsedResult] = useState<ParsedClientIntake | null>(null);
  const [intakeNotification, setIntakeNotification] = useState<string | null>(null);

  const sampleMessages = [
    {
      title: 'نزاع عقد بيع شقة وتأخير تسليم',
      text: `السلام عليكم يا متر، أنا اسمي إبراهيم صاوي من المعادي. اشتريت شقة في التجمع من شركة إعمار المستقبل برقم بطاقتي 28510150102456 وتليفوني 01098765432، وسددت 3 مليون و500 ألف وميعاد التسليم فات من سنة ومماطلين. الخصم صاحب الشركة اسمه طارق منصور. رفعت محضر في قسم التجمع ومعايا أصل العقد وإيصالات السداد وعايزين نرفع دعوى فسخ واسترداد وتعويض في محكمة القاهرة الجديدة.`
    },
    {
      title: 'استئناف حكم مدني تعويضات',
      text: `يا باشا صباح الخير، صدر ضد شركتنا حكم في دعوى تعويض رقم 891 لسنة 2025 مدني كلي جنوب القاهرة بجلسة أول أمس ومطلوب نعمل استئناف فوري قبل الميعاد ما يفوت. المبلغ المحكوم به 600 ألف جنيه. الخصم هو المقاول مدحت عبد ربه ومحاميه سامح عبد العزيز. تليفوني 01223344556 ومقرنا في الدقي.`
    }
  ];

  const handleParse = (text: string) => {
    setRawText(text);
    const parsed = parseWhatsAppIntake(text);
    setParsedResult(parsed);
  };

  const getFormattedIntakeText = () => {
    if (!parsedResult) return '';
    return `🏛️ ${OFFICE_INFO.firmName}\n` +
      `📋 استمارة حصر بيانات موكل ودعوى قضائية\n` +
      `--------------------------------------\n` +
      `👤 الموكل: ${parsedResult.clientName || '—'}\n` +
      `📞 رقم الهاتف: ${parsedResult.clientPhone || '—'}\n` +
      `🆔 الرقم القومي: ${parsedResult.clientNationalId || '—'}\n` +
      `⚖️ الخصم المقابل: ${parsedResult.opponentName || '—'}\n` +
      `🏛️ المحكمة المختصة: ${parsedResult.courtName || 'محكمة كلي / استئناف'}\n` +
      `📑 موضوع النزاع والطلبات: ${parsedResult.subject || parsedResult.title || '—'}\n` +
      `--------------------------------------\n` +
      `تاريخ التسجيل: ${new Date().toLocaleDateString('ar-EG')}`;
  };

  const handleSendViaWhatsApp = () => {
    const text = encodeURIComponent(getFormattedIntakeText());
    const phone = (parsedResult?.clientPhone || '').replace(/\D/g, '');
    const url = phone ? `https://wa.me/20${phone.startsWith('0') ? phone.slice(1) : phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  };

  const handleCopyFormattedIntake = () => {
    const text = getFormattedIntakeText();
    navigator.clipboard.writeText(text);
    setIntakeNotification('تم نسخ الاستمارة المنسقة بنجاح للحافظة!');
    setTimeout(() => setIntakeNotification(null), 3000);
  };

  const handleCopyBlankTemplate = () => {
    const blank = `🏛️ ${OFFICE_INFO.firmName}\n` +
      `عناية العميل الكريم، يرجى التكرم بتعبئة البيانات أدناه لفتح ملف النزاع القضائي:\n` +
      `1. الاسم الرباعي:\n` +
      `2. الرقم القومي (14 رقماً):\n` +
      `3. رقم الهاتف والواتساب:\n` +
      `4. محل الإقامة والعنوان:\n` +
      `5. اسم الخصم / الشركة المشكو في حقها:\n` +
      `6. عنوان الخصم أو فرعه:\n` +
      `7. ملخص المشكلة ونوع النزاع:\n` +
      `8. المستندات والأوراق المتوفرة لديك:\n` +
      `يرجى إرسال الرد لتسجيل الملف وحجز الميعاد.`;
    navigator.clipboard.writeText(blank);
    setIntakeNotification('تم نسخ نموذج الاستمارة الفارغ لإرساله للموكل عبر واتساب!');
    setTimeout(() => setIntakeNotification(null), 3000);
  };

  const handleShareIntake = async () => {
    const text = getFormattedIntakeText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `استمارة موكل - ${parsedResult?.clientName || ''}`,
          text
        });
        return;
      } catch (e) {
        // Fallback
      }
    }
    handleCopyFormattedIntake();
  };

  const handlePrintIntakeSheet = () => {
    window.print();
  };

  // 3. Quick Deadlines Calculator State
  const [selectedJudgmentDate, setSelectedJudgmentDate] = useState('2026-10-25');
  const appealCivilDueDate = addDaysToDate(selectedJudgmentDate, 40);
  const appealSummaryDueDate = addDaysToDate(selectedJudgmentDate, 15);
  const cassationCivilDueDate = addDaysToDate(selectedJudgmentDate, 60);
  const renewFromStruckDueDate = addDaysToDate(selectedJudgmentDate, 60);

  // Copy Contract Fee Clause
  const handleCopyClause = () => {
    const clause = `البند المالي: اتفق الطرفان على أن يتقاضى الطرف الثاني (الأستاذ محمود عبد الحميد جاد الرب المحامي بالنقض) أتعاب محاماة إجمالية قدرها ${feeEstimate.suggestedFee.toLocaleString('ar-EG')} ج.م (${feeEstimate.suggestedFee.toLocaleString()} جنيه مصري)، تُسدد على ثلاث دفعات: دفعة مقدمة قدرها ${feeEstimate.advancePayment.toLocaleString('ar-EG')} ج.م عند توقيع العقد، ودفعة ثانية قدرها ${feeEstimate.middlePayment.toLocaleString('ar-EG')} ج.م أثناء الجلسات والمذكرات، ودفعة ختامية قدرها ${feeEstimate.finalPayment.toLocaleString('ar-EG')} ج.م عند صدور الحكم.`;
    navigator.clipboard.writeText(clause);
    setCopiedContractClause(true);
    setTimeout(() => setCopiedContractClause(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A2A]/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className="w-full max-w-4xl bg-white border border-[#E5E1D8] rounded shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-150"
        role="dialog"
      >
        {/* Header */}
        <div className="h-16 px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#0B1A2A] text-[#D3AD6E] flex items-center justify-center border border-[#D3AD6E]/40">
              <Wrench size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm text-[#0B1A2A]">
                  منصة أدوات المحاماة والمكتب السريعة
                </h2>
                <span className="text-[0.625rem] px-2 py-0.5 rounded font-semibold bg-[#E8E2D4] text-[#0B1A2A]">
                  أدوات ذكية مساعدة
                </span>
              </div>
              <span className="text-[0.6875rem] text-[#5A6472]">
                حاسبة الأتعاب، تفريغ واتساب، وحاسبة المواعيد الإجرائية الفورية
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

        {/* Tab Selector */}
        <div className="px-6 border-b border-[#E5E1D8] bg-[#FBFAF7] flex gap-2 shrink-0 overflow-x-auto">
          {[
            { id: 'calculator', label: '🧮 حاسبة أتعاب المحاماة والجدولة', icon: Calculator },
            { id: 'intake', label: '📱 تفريغ رسائل واتساب واستمارة الموكل', icon: MessageSquare },
            { id: 'deadlines', label: '⚖️ حاسبة المواعيد الإجرائية الفورية', icon: Hourglass },
            { id: 'directory', label: '🏛️ دليل الشهر العقاري والتوثيق', icon: Building }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`py-3 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === t.id
                  ? 'border-[#0B1A2A] text-[#0B1A2A]'
                  : 'border-transparent text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content Viewport */}
        <div className="flex-1 overflow-y-auto p-6 text-xs text-[#0B1A2A]">
          {/* TAB 1: Fee Calculator */}
          {activeTab === 'calculator' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Input Parameters (Cols 5) */}
              <div className="md:col-span-5 space-y-4 p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                <div className="font-bold text-xs pb-2 border-b border-[#E5E1D8] text-[#0B1A2A]">
                  مدخلات النزاع والمطالبة:
                </div>

                <div>
                  <label className="block text-[0.6875rem] font-semibold text-[#5A6472] mb-1">
                    درجة التقاضي:
                  </label>
                  <select
                    value={litigationStage}
                    onChange={(e) => setLitigationStage(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#D5D0C5] rounded focus:border-[#0B1A2A] focus:outline-none"
                  >
                    <option value="first_instance">محكمة أول درجة (ابتدائي / جزئي)</option>
                    <option value="appeal">محكمة الاستئناف العالي</option>
                    <option value="cassation">محكمة النقض (طعن بالنقض وإعداد مذكرات)</option>
                    <option value="administrative_high">القضاء الإداري / مجلس الدولة</option>
                    <option value="opposition">معارضة استئنافية</option>
                    <option value="enforcement">قضاء مستعجل وتنفيذ وإشكالات</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[0.6875rem] font-semibold text-[#5A6472] mb-1">
                    طبيعة وتصنيف النزاع:
                  </label>
                  <select
                    value={disputeNature}
                    onChange={(e) => setDisputeNature(e.target.value)}
                    className="w-full h-9 px-2 text-xs bg-white border border-[#D5D0C5] rounded focus:border-[#0B1A2A] focus:outline-none"
                  >
                    <option value="مدني">مدني وعقود والتزامات</option>
                    <option value="تجاري وشركات">تجاري وشركات واستثمار</option>
                    <option value="عقاري وشهر عقاري">عقاري وتسجيل وفرز وتجنيب</option>
                    <option value="تعويضات ومسؤولية">تعويضات ومسؤولية عقدية وتقصيرية</option>
                    <option value="قضاء إداري ومجلس دولة">مجلس دولة وإلغاء قرارات وترقيات</option>
                    <option value="عمالي">عمالي ومستحقات وفصل</option>
                    <option value="جنائي">جنايات وأموال عامة</option>
                    <option value="أحوال شخصية وأسرة">أسرة ونفقات وتركات</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[0.6875rem] font-semibold text-[#5A6472] mb-1">
                    قيمة النزاع التقديرية (ج.م):
                  </label>
                  <input
                    type="number"
                    value={disputeValue}
                    onChange={(e) => setDisputeValue(Number(e.target.value) || 0)}
                    step={50000}
                    className="w-full h-9 px-3 text-xs bg-white border border-[#D5D0C5] rounded font-mono font-bold tabular-nums focus:border-[#0B1A2A] focus:outline-none"
                  />
                  <span className="text-[0.625rem] text-[#5A6472] mt-0.5 block">
                    {disputeValue.toLocaleString('ar-EG')} جنيه مصري
                  </span>
                </div>

                <div className="pt-2 border-t border-[#E5E1D8]">
                  <label className="block text-[0.6875rem] font-semibold text-[#5A6472] mb-1">
                    الأتعاب المتفق عليها (إدخال يدوي، اختياري):
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualFee || ''}
                    placeholder={`المقترح: ${feeEstimate.calculatedFee.toLocaleString('ar-EG')}`}
                    onChange={(e) => setManualFee(Number(e.target.value) || 0)}
                    className="w-full h-9 px-3 text-xs bg-white border border-[#D5D0C5] rounded font-mono font-bold tabular-nums focus:border-[#0B1A2A] focus:outline-none"
                  />
                  <span className="text-[0.625rem] text-[#5A6472] mt-0.5 block">
                    اتركه فارغًا لاستخدام التقدير، أو اكتب المبلغ المتفق عليه فتُبنى عليه الدفعات والبند.
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E5E1D8]">
                  <div className="text-[0.6875rem] font-semibold text-[#5A6472]">متوسطات متداولة 2026 (اضغط لاعتماد الحد الأعلى/المبلغ):</div>
                  <div className="space-y-1">
                    {INDICATIVE_FEES_2026.map((r) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => setManualFee(r.max)}
                        className="w-full flex items-center justify-between gap-2 px-2 py-1 text-[0.625rem] bg-white border border-[#E5E1D8] hover:border-[#D3AD6E] rounded cursor-pointer"
                      >
                        <span>{r.label}</span>
                        <span className="tabular-nums font-bold">
                          {r.min === r.max ? r.min.toLocaleString('ar-EG') : `${r.min.toLocaleString('ar-EG')} – ${r.max.toLocaleString('ar-EG')}`}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[0.625rem] text-[#8A93A0] leading-relaxed">
                    لا توجد تسعيرة إلزامية صادرة عن النقابة؛ الأتعاب تُقدَّر بالاتفاق الحر المكتوب مع الموكل. الأرقام متوسطات منشورة في مواقع قانونية وليست ملزمة. وفي التعويضات تُتداول نسبة 10–20% من المحكوم به.
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E5E1D8]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasUrgentStay}
                      onChange={(e) => setHasUrgentStay(e.target.checked)}
                      className="accent-[#0B1A2A] rounded"
                    />
                    <span className="text-[0.6875rem]">يتضمن شق مستعجل / أهمية عاجلة</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasExpertCommittee}
                      onChange={(e) => setHasExpertCommittee(e.target.checked)}
                      className="accent-[#0B1A2A] rounded"
                    />
                    <span className="text-[0.6875rem]">يتضمن ندب خبير ومأمورية هندسية/حسابية</span>
                  </label>
                </div>
              </div>

              {/* Calculator Output and 3 Installments (Cols 7) */}
              <div className="md:col-span-7 space-y-4">
                <div className="p-4 bg-[#FAF8F3] border-2 border-[#D3AD6E]/50 rounded">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5E1D8]">
                    <div>
                      <span className="text-[0.6875rem] text-[#5A6472] block font-semibold">
                        {feeEstimate.isManual ? 'الأتعاب المتفق عليها:' : 'الأتعاب المقترحة (استرشادية):'}
                      </span>
                      <div className="text-2xl font-bold font-mono text-[#0B1A2A] tabular-nums">
                        {feeEstimate.suggestedFee.toLocaleString('ar-EG')} <span className="text-sm font-sans font-normal text-[#5A6472]">ج.م</span>
                      </div>
                    </div>
                    <div className="text-left text-[0.6875rem] text-[#5A6472]">
                      <div>النطاق المتعارف عليه:</div>
                      <div className="font-bold tabular-nums text-[#0B1A2A]">
                        {feeEstimate.minRange.toLocaleString('ar-EG')} – {feeEstimate.maxRange.toLocaleString('ar-EG')} ج.م
                      </div>
                    </div>
                  </div>

                  {/* 3 Installments Plan */}
                  <div className="mt-3">
                    <span className="text-[0.6875rem] font-bold text-[#0B1A2A] block mb-2">
                      جدولة الدفعات المقترحة (نظام 3 مراحل):
                    </span>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 bg-white border border-[#E5E1D8] rounded">
                        <span className="text-[0.625rem] text-[#5A6472] block font-semibold">1. مقدم التعاقد</span>
                        <strong className="text-sm font-mono text-[#0B1A2A] tabular-nums block mt-0.5">
                          {feeEstimate.advancePayment.toLocaleString('ar-EG')} ج.م
                        </strong>
                        <span className="text-[0.5625rem] text-[#8CA0B5]">عند توقيع العقد والتوكيل</span>
                      </div>

                      <div className="p-2.5 bg-white border border-[#E5E1D8] rounded">
                        <span className="text-[0.625rem] text-[#5A6472] block font-semibold">2. الجلسات والدفاع</span>
                        <strong className="text-sm font-mono text-[#0B1A2A] tabular-nums block mt-0.5">
                          {feeEstimate.middlePayment.toLocaleString('ar-EG')} ج.م
                        </strong>
                        <span className="text-[0.5625rem] text-[#8CA0B5]">مع إيداع المذكرات ومأمورية الخبير</span>
                      </div>

                      <div className="p-2.5 bg-white border border-[#E5E1D8] rounded">
                        <span className="text-[0.625rem] text-[#5A6472] block font-semibold">3. عند صدور الحكم</span>
                        <strong className="text-sm font-mono text-[#17734E] tabular-nums block mt-0.5">
                          {feeEstimate.finalPayment.toLocaleString('ar-EG')} ج.م
                        </strong>
                        <span className="text-[0.5625rem] text-[#8CA0B5]">دفعة النجاح وإصدار الصيغة التنفيذية</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Contract Drafting Clause */}
                <div className="p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[0.6875rem] font-bold text-[#0B1A2A]">
                      صيغة بند الأتعاب لعقد الاتفاق مع الموكل:
                    </span>
                    <button
                      onClick={handleCopyClause}
                      className="text-[0.6875rem] font-bold text-[#0B1A2A] hover:text-[#D3AD6E] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedContractClause ? <Check size={13} className="text-[#17734E]" /> : <Copy size={13} />}
                      <span>{copiedContractClause ? 'تم النسخ للحافظة' : 'نسخ البند'}</span>
                    </button>
                  </div>
                  <p className="text-[0.6875rem] text-[#5A6472] leading-relaxed select-all bg-white p-2 border border-[#E5E1D8] rounded">
                    «اتفق الطرفان على أن يتقاضى الطرف الثاني (الأستاذ محمود عبد الحميد جاد الرب المحامي بالنقض) أتعاب محاماة إجمالية قدرها {feeEstimate.suggestedFee.toLocaleString('ar-EG')} ج.م، تُسدد على ثلاث دفعات: دفعة مقدمة قدرها {feeEstimate.advancePayment.toLocaleString('ar-EG')} ج.م عند توقيع العقد، ودفعة ثانية قدرها {feeEstimate.middlePayment.toLocaleString('ar-EG')} ج.م أثناء الجلسات والمذكرات، ودفعة ختامية قدرها {feeEstimate.finalPayment.toLocaleString('ar-EG')} ج.م عند صدور الحكم.»
                  </p>
                </div>

                {/* Action button */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => {
                      onUseFeeInNewCase(feeEstimate);
                      onClose();
                    }}
                    className="h-9 px-4 flex items-center gap-1.5 text-xs font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded transition-all shadow-sm cursor-pointer"
                  >
                    <Plus size={15} strokeWidth={2.5} />
                    <span>تطبيق هذه الأتعاب في قيد ملف قضائي جديد</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WhatsApp Client Intake */}
          {activeTab === 'intake' && (
            <div className="space-y-4">
              <div className="p-3 bg-[#FAF8F3] border border-[#E5E1D8] rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-xs text-[#0B1A2A]">
                    استمارة الموكل وتفريغ رسائل واتساب الذكية
                  </h3>
                  <p className="text-[0.6875rem] text-[#5A6472]">
                    إرسال استمارة حصر للموكل عبر واتساب، أو تفريغ رسالته آلياً، أو نسخها ومشاركتها وطباعتها
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleCopyBlankTemplate}
                    className="h-8 px-2.5 text-[0.6875rem] font-bold text-[#0B1A2A] bg-white hover:bg-[#EAE6DE] border border-[#D5D0C5] rounded cursor-pointer transition-colors flex items-center gap-1 shadow-xs"
                    title="نسخ أسئلة حصر البيانات لإرسالها للموكل الجديد عبر واتساب"
                  >
                    <Send size={12} className="text-[#D3AD6E]" />
                    <span>نسخ نموذج استمارة فارغ لواتساب</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <span className="text-[0.625rem] text-[#5A6472]">نماذج تجربة:</span>
                    {sampleMessages.map((m, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleParse(m.text)}
                        className="px-2 py-1 text-[0.625rem] font-bold bg-white hover:bg-[#EAE6DE] border border-[#D5D0C5] rounded cursor-pointer transition-colors"
                      >
                        {m.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {intakeNotification && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded text-center font-medium">
                  ✓ {intakeNotification}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Input Textarea */}
                <div className="space-y-2">
                  <label className="block text-[0.6875rem] font-bold text-[#0B1A2A]">
                    نص رسالة الواتساب أو بيانات الموكل:
                  </label>
                  <textarea
                    rows={9}
                    value={rawText}
                    onChange={(e) => handleParse(e.target.value)}
                    placeholder="الصق رسالة الواتساب هنا، مثلاً: أنا اسمي فلان من الجيزة وعندي مشكلة مع شركة كذا في محكمة جنوب القاهرة..."
                    className="w-full p-3 text-xs bg-white border border-[#D5D0C5] rounded focus:border-[#0B1A2A] focus:outline-none leading-relaxed"
                  />
                  <div className="text-[0.625rem] text-[#5A6472]">
                    يقوم المحرك تلقائياً برصد اسم الموكل، رقم الهاتف، الرقم القومي، الخصم، والمحكمة.
                  </div>
                </div>

                {/* Extracted Details Card */}
                <div className="space-y-3 p-4 bg-[#FBFAF7] border border-[#E5E1D8] rounded">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                    <span className="font-bold text-xs text-[#0B1A2A]">
                      البيانات المستخلصة من الاستمارة:
                    </span>
                    {parsedResult && (
                      <span className="text-[0.625rem] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        مستخرجة بنجاح
                      </span>
                    )}
                  </div>

                  {parsedResult ? (
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <span className="text-[#5A6472] block text-[0.625rem]">الموكل المقترح:</span>
                        <strong className="text-sm text-[#0B1A2A]">{parsedResult.clientName || 'غير محدد'}</strong>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[#5A6472] block text-[0.625rem]">الهاتف:</span>
                          <span className="font-mono font-bold tabular-nums text-[#0B1A2A]">{parsedResult.clientPhone || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[#5A6472] block text-[0.625rem]">الرقم القومي:</span>
                          <span className="font-mono tabular-nums text-[#0B1A2A]">{parsedResult.clientNationalId || '—'}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[#5A6472] block text-[0.625rem]">الخصم المقابل:</span>
                          <span className="font-bold text-[#A6403A]">{parsedResult.opponentName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[#5A6472] block text-[0.625rem]">المحكمة المختصة:</span>
                          <span className="font-semibold">{parsedResult.courtName || 'محكمة كلي / استئناف'}</span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[#5A6472] block text-[0.625rem]">موضوع الدعوى والطلبات:</span>
                        <p className="p-2 bg-white border border-[#E5E1D8] rounded text-[0.6875rem] leading-relaxed">
                          {parsedResult.subject || parsedResult.title || 'نزاع ومطالبة قضائية'}
                        </p>
                      </div>

                      {/* Multi-channel Actions: WhatsApp, Copy, Share, Print, Create Case */}
                      <div className="pt-2 space-y-2 border-t border-[#E5E1D8]">
                        <div className="grid grid-cols-3 gap-1.5 text-xs">
                          <button
                            onClick={handleSendViaWhatsApp}
                            className="h-8 px-2 text-[0.6875rem] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="إرسال عبر تطبيق واتساب مباشرة"
                          >
                            <ExternalLink size={12} />
                            <span>إرسال واتساب</span>
                          </button>

                          <button
                            onClick={handleCopyFormattedIntake}
                            className="h-8 px-2 text-[0.6875rem] font-semibold text-[#0B1A2A] bg-white border border-[#D5D0C5] hover:bg-[#F3EFE6] rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="نسخ الاستمارة كرسالة منسقة للحافظة"
                          >
                            <Copy size={12} />
                            <span>نسخ الاستمارة</span>
                          </button>

                          <button
                            onClick={handleShareIntake}
                            className="h-8 px-2 text-[0.6875rem] font-semibold text-[#0B1A2A] bg-white border border-[#D5D0C5] hover:bg-[#F3EFE6] rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="مشاركة الاستمارة عبر النظام"
                          >
                            <Share2 size={12} />
                            <span>مشاركة</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={handlePrintIntakeSheet}
                            className="h-8.5 text-[0.6875rem] font-semibold text-[#0B1A2A] bg-white border border-[#0B1A2A] hover:bg-[#F3EFE6] rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            title="طباعة الاستمارة رسمياً بمقاس A4"
                          >
                            <Printer size={13} />
                            <span>طباعة استمارة A4</span>
                          </button>

                          <button
                            onClick={() => {
                              onUseIntakeInNewCase(parsedResult);
                              onClose();
                            }}
                            className="h-8.5 flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] rounded shadow-sm transition-all cursor-pointer"
                          >
                            <Plus size={14} strokeWidth={2.5} />
                            <span>قيد ملف وقضية</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-[#5A6472]">
                      <MessageSquare size={28} className="mx-auto mb-2 text-[#8CA0B5]" />
                      <span>الصق نص المحادثة على اليمين لمعاينة الاستخراج التلقائي</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Statutory Deadlines Quick Engine */}
          {activeTab === 'deadlines' && (
            <div className="space-y-4">
              <div className="p-3 bg-[#FAF8F3] border border-[#E5E1D8] rounded flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-xs text-[#0B1A2A]">
                    حاسبة المواعيد الإجرائية وقوانين المرافعات المصرية
                  </h3>
                  <p className="text-[0.6875rem] text-[#5A6472]">
                    وفقاً لقانون المرافعات المدنية والتجارية رقم 13 لسنة 1968 وتعديلاته وقانون مجلس الدولة
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[0.6875rem] font-semibold text-[#0B1A2A]">تاريخ صدور الحكم / الإعلان:</span>
                  <input
                    type="date"
                    value={selectedJudgmentDate}
                    onChange={(e) => setSelectedJudgmentDate(e.target.value)}
                    className="h-8 px-2 text-xs bg-white border border-[#D5D0C5] rounded font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Civil/Commercial Appeal */}
                <div className="p-4 bg-white border border-[#E5E1D8] rounded space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                    <strong className="text-sm text-[#0B1A2A]">الاستئناف المدني والتجاري</strong>
                    <span className="px-2 py-0.5 rounded text-[0.625rem] font-bold bg-[#FAF8F3] text-[#0B1A2A] border border-[#E5E1D8]">
                      المادة 227 مرافعات
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#5A6472]">المدة القانونية:</span>
                    <strong className="font-mono">40 يوماً</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5A6472]">آخر ميعاد للتقرير بالاستئناف:</span>
                    <strong className="text-sm font-bold text-[#A6403A] font-mono tabular-nums">
                      {appealCivilDueDate}
                    </strong>
                  </div>
                  <div className="text-[0.625rem] text-[#5A6472] bg-[#FBFAF7] p-2 rounded">
                    تبدأ المدة من اليوم التالي لتاريخ صدور الحكم إذا كان حضورياً، أو من تاريخ إعلانه لشخص المحكوم عليه إذا كان بمثابة الحضوري.
                  </div>
                </div>

                {/* 2. Cassation Appeal */}
                <div className="p-4 bg-white border border-[#E5E1D8] rounded space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                    <strong className="text-sm text-[#0B1A2A]">الطعن بالنقض والإدارية العليا</strong>
                    <span className="px-2 py-0.5 rounded text-[0.625rem] font-bold bg-[#FAF8F3] text-[#0B1A2A] border border-[#E5E1D8]">
                      المادة 252 مرافعات
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#5A6472]">المدة القانونية:</span>
                    <strong className="font-mono">60 يوماً</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5A6472]">آخر ميعاد لإيداع صحيفة الطعن:</span>
                    <strong className="text-sm font-bold text-[#A6403A] font-mono tabular-nums">
                      {cassationCivilDueDate}
                    </strong>
                  </div>
                  <div className="text-[0.625rem] text-[#5A6472] bg-[#FBFAF7] p-2 rounded">
                    يتطلب إيداع أسباب الطعن موقعة من محامٍ مقبول للمرافعة أمام محكمة النقض مع سداد الكفالة القانونية وطلب الشق المستعجل إن وجد.
                  </div>
                </div>

                {/* 3. Summary Court Appeal */}
                <div className="p-4 bg-white border border-[#E5E1D8] rounded space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                    <strong className="text-sm text-[#0B1A2A]">استئناف القضايا المستعجلة</strong>
                    <span className="px-2 py-0.5 rounded text-[0.625rem] font-bold bg-[#FAF8F3] text-[#0B1A2A] border border-[#E5E1D8]">
                      المادة 227 فقرة 2
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#5A6472]">المدة القانونية:</span>
                    <strong className="font-mono text-[#C2410C]">15 يوماً (مهلة حرجة)</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5A6472]">آخر ميعاد للطعن:</span>
                    <strong className="text-sm font-bold text-[#A6403A] font-mono tabular-nums">
                      {appealSummaryDueDate}
                    </strong>
                  </div>
                  <div className="text-[0.625rem] text-[#5A6472] bg-[#FBFAF7] p-2 rounded">
                    يطبق على أحكام القضاء المستعجل الصادرة بالطرد للغصب، تعيين الحراس، الأوامر على عرائض، وإشكالات التنفيذ الأولى.
                  </div>
                </div>

                {/* 4. Renewal after Struck */}
                <div className="p-4 bg-white border border-[#E5E1D8] rounded space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E1D8]">
                    <strong className="text-sm text-[#0B1A2A]">تجديد الدعوى من الشطب</strong>
                    <span className="px-2 py-0.5 rounded text-[0.625rem] font-bold bg-[#FAF8F3] text-[#0B1A2A] border border-[#E5E1D8]">
                      المادة 82 مرافعات
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#5A6472]">المدة القانونية:</span>
                    <strong className="font-mono">60 يوماً (سقوط الخصومة)</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5A6472]">آخر ميعاد لإعلان صحيفة التجديد:</span>
                    <strong className="text-sm font-bold text-[#A6403A] font-mono tabular-nums">
                      {renewFromStruckDueDate}
                    </strong>
                  </div>
                  <div className="text-[0.625rem] text-[#5A6472] bg-[#FBFAF7] p-2 rounded">
                    يشترط قانوناً أن يتم القيد والإعلان وإتمامه للخصم خلال الستين يوماً وإلا عُدّت الدعوى كأن لم تكن بقوة القانون.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Directory */}
          {activeTab === 'directory' && (
            <div className="space-y-4">
              <div className="p-3 bg-[#FAF8F3] border border-[#E5E1D8] rounded">
                <h3 className="font-bold text-xs text-[#0B1A2A]">
                  دليل مكاتب الشهر العقاري والتوثيق والجهات القضائية بالقاهرة الكبرى
                </h3>
                <p className="text-[0.6875rem] text-[#5A6472]">
                  بيانات سريعة للأستاذ محمود جاد الرب وفريق عمل المكتب للتوكيلات وقيد الصحف
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {[
                  {
                    name: 'مكتب توثيق الأهرام النموذجي',
                    type: 'توثيق قضايا وتوكيلات',
                    location: 'شارع الهرم - مبنى مجمع المحاكم الجديد',
                    hours: '08:30 ص – 04:30 م (شامل الفترة المسائية)',
                    notes: 'يوجد به نظام الحجز المسبق عبر بوابة مصر الرقمية'
                  },
                  {
                    name: 'مأمورية توثيق جنوب القاهرة (زينهم)',
                    type: 'شهر عقاري وتوثيق رسمي',
                    location: 'مجمع محاكم جنوب القاهرة - السيدة زينب',
                    hours: '09:00 ص – 03:00 م',
                    notes: 'مقر قلم المحضرين وإعلانات صحف الاستئناف والابتدائي'
                  },
                  {
                    name: 'مكتب توثيق المعادي وضواحيها',
                    type: 'توثيق رسمي وعقود شركات',
                    location: 'شارع 9 - المعادي',
                    hours: '09:00 ص – 03:00 م',
                    notes: 'يختص بتوكيلات الشركات والاستشارات الدولية'
                  },
                  {
                    name: 'دار القضاء العالي (محكمة النقض)',
                    type: 'محكمة النقض والمكتب الفني',
                    location: 'شارع رمسيس - وسط البلد - القاهرة',
                    hours: '08:30 ص – 03:30 م',
                    notes: 'جدول الطعون المدنية والجنائية وخزينة سداد الكفالات'
                  }
                ].map((item, i) => (
                  <div key={i} className="p-3 bg-[#FBFAF7] border border-[#E5E1D8] rounded space-y-1">
                    <div className="flex items-center justify-between font-bold text-[#0B1A2A]">
                      <span>{item.name}</span>
                      <span className="text-[0.625rem] px-1.5 py-0.5 rounded bg-white border border-[#E5E1D8]">
                        {item.type}
                      </span>
                    </div>
                    <div className="text-[0.6875rem] text-[#5A6472]">📍 {item.location}</div>
                    <div className="text-[0.6875rem] text-[#5A6472]">⏰ {item.hours}</div>
                    <div className="text-[0.625rem] text-[#8CA0B5] pt-1 border-t border-[#E5E1D8] mt-1">
                      💡 {item.notes}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
