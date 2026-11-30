/**
 * محرك تسعير الأتعاب الاسترشادية وقسمة الدفعات لمكاتب المحاماة في مصر
 * مستند إلى المسوح السوقية وقانون المحاماة رقم 17 لسنة 1983
 */

export interface FeePricingParams {
  classification: string;
  stageKind: string;
  disputeValue: number;
  importance: 'normal' | 'high' | 'urgent';
  hasExperts?: boolean;
  /** أتعاب متفق عليها يدويًا؛ إن وُجدت تُبنى عليها الدفعات بدل التقدير */
  manualFee?: number;
}

export interface FeeEstimateResult {
  suggestedFee: number;
  minRange: number;
  maxRange: number;
  approxCourtFees: number;
  advancePayment: number;
  middlePayment: number;
  finalPayment: number;
  marketMin: number;
  marketMax: number;
  calculatedFee: number;
  isManual: boolean;
  explanation: string;
  paymentPlan: string;
}

export const LEGAL_CLASSES_CONFIG: Record<string, { base: number; courtPercent: number }> = {
  'مدني': { base: 20000, courtPercent: 0.05 },
  'تجاري وشركات': { base: 35000, courtPercent: 0.04 },
  'قضاء إداري ومجلس دولة': { base: 30000, courtPercent: 0.02 },
  'تعويضات ومسؤولية': { base: 25000, courtPercent: 0.05 },
  'جنائي': { base: 25000, courtPercent: 0.01 },
  'أحوال شخصية وأسرة': { base: 15000, courtPercent: 0.01 },
  'عقاري وشهر عقاري': { base: 25000, courtPercent: 0.03 },
  'عمالي': { base: 12000, courtPercent: 0.01 },
  'تنفيذ وإشكالات': { base: 15000, courtPercent: 0.03 },
  'تحقيقات نيابة': { base: 18000, courtPercent: 0.005 },
  'ضرائب وجمارك': { base: 30000, courtPercent: 0.02 },
  'أخرى': { base: 15000, courtPercent: 0.03 }
};

export const STAGES_MULT: Record<string, { label: string; mult: number }> = {
  first_instance: { label: 'أول درجة', mult: 1.0 },
  appeal: { label: 'استئناف', mult: 1.35 },
  cassation: { label: 'طعن بالنقض', mult: 2.2 },
  retrial: { label: 'التماس إعادة نظر', mult: 1.25 },
  opposition: { label: 'معارضة', mult: 0.75 },
  enforcement: { label: 'تنفيذ', mult: 0.85 },
  execution_objection: { label: 'إشكال تنفيذ', mult: 0.85 },
  administrative_high: { label: 'طعن إداري عليا', mult: 1.6 }
};

export const PUBLISHED_MARKET_RANGES: Record<string, { min: number; max: number }> = {
  'مدني': { min: 5000, max: 20000 },
  'تجاري وشركات': { min: 15000, max: 50000 },
  'قضاء إداري ومجلس دولة': { min: 15000, max: 40000 },
  'تعويضات ومسؤولية': { min: 10000, max: 40000 },
  'جنائي': { min: 3000, max: 100000 },
  'أحوال شخصية وأسرة': { min: 2000, max: 10000 },
  'عقاري وشهر عقاري': { min: 5000, max: 25000 },
  'عمالي': { min: 5000, max: 20000 },
  'تنفيذ وإشكالات': { min: 3000, max: 15000 },
  'تحقيقات نيابة': { min: 3000, max: 15000 },
  'ضرائب وجمارك': { min: 15000, max: 50000 },
  'أخرى': { min: 5000, max: 20000 }
};

function valueTierFee(v: number): number {
  if (v <= 0) return 0;
  if (v <= 100000) return v * 0.1;
  if (v <= 500000) return 10000 + (v - 100000) * 0.07;
  if (v <= 2000000) return 38000 + (v - 500000) * 0.05;
  return 113000 + (v - 2000000) * 0.03;
}

const roundTo500 = (n: number) => Math.round(n / 500) * 500;

export function calculateFeeEstimate(p: FeePricingParams): FeeEstimateResult {
  const cls = LEGAL_CLASSES_CONFIG[p.classification] || LEGAL_CLASSES_CONFIG['أخرى'];
  const stage = STAGES_MULT[p.stageKind] || STAGES_MULT.first_instance;
  const impMult = p.importance === 'urgent' ? 1.5 : p.importance === 'high' ? 1.25 : 1.0;
  const dispute = Math.max(0, p.disputeValue || 0);

  const basePart = cls.base;
  const valuePart = valueTierFee(dispute);
  const calculated = Math.max(basePart, basePart * 0.5 + valuePart * 0.5) * stage.mult * impMult + (p.hasExperts ? 5000 : 0);

  const calcAvg = roundTo500(calculated);
  const manual = Math.max(0, Math.round(p.manualFee || 0));
  const avg = manual > 0 ? manual : calcAvg;
  const min = roundTo500(calcAvg * 0.8);
  const max = roundTo500(calcAvg * 1.3);

  const courtFees = dispute > 0
    ? Math.min(25000, Math.round((dispute * cls.courtPercent) / 100) * 100)
    : Math.round((cls.base * 0.08) / 50) * 50;

  const advance = roundTo500(avg * 0.5);
  const second = roundTo500(avg * 0.25);
  const finalPay = avg - advance - second;

  const pubRange = PUBLISHED_MARKET_RANGES[p.classification] || PUBLISHED_MARKET_RANGES['أخرى'];
  const marketMin = roundTo500(pubRange.min * stage.mult);
  const marketMax = roundTo500(pubRange.max * stage.mult);

  return {
    suggestedFee: avg,
    minRange: min,
    maxRange: max,
    approxCourtFees: courtFees,
    advancePayment: advance,
    middlePayment: second,
    finalPayment: finalPay,
    marketMin,
    marketMax,
    calculatedFee: calcAvg,
    isManual: manual > 0,
    explanation: `التقدير مبني على تصنيف «${p.classification}»، مرحلة «${stage.label}»، وأهمية ${p.importance === 'urgent' ? 'عاجلة' : p.importance === 'high' ? 'مهمة' : 'عادية'}${dispute > 0 ? ` مع نزاع بقيمة ${dispute.toLocaleString('ar-EG')} ج.م` : ''}.`,
    paymentPlan: `مقترح الدفعات: ${advance.toLocaleString('ar-EG')} ج.م عند التعاقد وكتابة الصحيفة، ${second.toLocaleString('ar-EG')} ج.م عند إيداع المذكرات وحضور الجلسات، والباقي ${finalPay.toLocaleString('ar-EG')} ج.م عند صدور الحكم.`
  };
}

/**
 * متوسطات متداولة لعام 2026 في مواقع قانونية (ليست تسعيرة رسمية ولا ملزمة؛
 * الأتعاب في مصر تُحدَّد بالاتفاق الحر المكتوب بين المحامي وموكله).
 */
export const INDICATIVE_FEES_2026: { label: string; min: number; max: number }[] = [
  { label: 'مدني وتجاري (عادي)', min: 5000, max: 20000 },
  { label: 'مدني وتجاري (معقد / قيمة كبيرة)', min: 20000, max: 50000 },
  { label: 'صحة توقيع', min: 3000, max: 4000 },
  { label: 'دعاوى الطرد أو الفسخ', min: 10000, max: 10000 },
  { label: 'جنايات', min: 15000, max: 100000 },
  { label: 'جنح', min: 3000, max: 15000 },
  { label: 'أحوال شخصية (نفقة / طلاق / خلع)', min: 2000, max: 10000 },
  { label: 'أحوال شخصية متشابكة', min: 10000, max: 20000 },
  { label: 'مجلس الدولة (قضاء إداري)', min: 4000, max: 6000 },
  { label: 'استشارة قانونية (للجلسة)', min: 500, max: 2000 }
];
