/**
 * محرك حساب المواعيد والمهل الإجرائية وفق قانون المرافعات والإجراءات الجنائية
 */

export interface DeadlinePresetInfo {
  key: string;
  label: string;
  days: number;
  leadWarningDays: number;
  description: string;
}

export const DEADLINE_PRESETS: Record<string, DeadlinePresetInfo> = {
  appeal: {
    key: 'appeal',
    label: 'استئناف مدني / تجاري',
    days: 40,
    leadWarningDays: 10,
    description: 'ميعاد الطعن بالاستئناف في الأحكام الصادرة من المحاكم الابتدائية (40 يومًا من تاريخ صدور الحكم أو إعلانه)'
  },
  appeal_summary: {
    key: 'appeal_summary',
    label: 'استئناف مستعجل',
    days: 15,
    leadWarningDays: 5,
    description: 'ميعاد استئناف الأحكام الصادرة في المسائل المستعجلة والأوامر على عرائض (15 يومًا)'
  },
  cassation: {
    key: 'cassation',
    label: 'طعن بالنقض',
    days: 60,
    leadWarningDays: 15,
    description: 'ميعاد الطعن بالنقض في الأحكام النهائية الصادرة من محاكم الاستئناف (60 يومًا)'
  },
  decision_appeal: {
    key: 'decision_appeal',
    label: 'طعن أمام القضاء الإداري / تظلم',
    days: 60,
    leadWarningDays: 15,
    description: 'ميعاد رفع دعوى الإلغاء أو التظلم الوجوبي من القرارات الإدارية (60 يومًا)'
  },
  renew_struck: {
    key: 'renew_struck',
    label: 'تجديد الدعوى من الشطب',
    days: 60,
    leadWarningDays: 15,
    description: 'وجوب تجديد الدعوى وإعلان الخصم بالجلسة الجديدة خلال 60 يومًا من تاريخ قرار الشطب وإلا اعتُبرت كأن لم تكن'
  },
  expedite_stay: {
    key: 'expedite_stay',
    label: 'تعجيل الدعوى من الوقف',
    days: 15,
    leadWarningDays: 5,
    description: 'ميعاد تعجيل السير في الدعوى بعد زوال سبب الوقف الجزائي أو الاتفاقي'
  },
  custom: {
    key: 'custom',
    label: 'ميعاد إجرائي مخصص',
    days: 30,
    leadWarningDays: 7,
    description: 'ميعاد مخصص لأي إجراء قضائي أو تنفيذي آخر'
  }
};

export function addDaysToDate(dateStr: string, days: number): string {
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  const year = parts[0];
  const month = parts[1] - 1;
  const day = parts[2];
  
  // Use pure UTC noon to avoid any timezone/DST transitions
  const utcDate = new Date(Date.UTC(year, month, day, 12, 0, 0));
  utcDate.setUTCDate(utcDate.getUTCDate() + days);
  return utcDate.toISOString().slice(0, 10);
}

export function calculateRemainingDays(targetDateStr: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  
  const parts = targetDateStr.slice(0, 10).split('-').map(Number);
  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  
  const diffTime = targetUtc - todayUtc;
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}
