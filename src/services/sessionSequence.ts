import type { CourtSession } from '../db/dexieDb';

/** نتائج الجلسة المتاحة في إدخال التسلسل، وحالة الجلسة التي تُحفظ لكل نتيجة. */
export const SESSION_OUTCOMES = [
  { value: 'adjourn', label: 'تأجيل', status: 'مؤجلة', needsNext: true, nextLabel: 'التأجيل إلى' },
  { value: 'reserved', label: 'حجز للحكم', status: 'محجوزة للحكم', needsNext: true, nextLabel: 'النطق بالحكم في' },
  { value: 'judged', label: 'حكم', status: 'منتهية بحكم', needsNext: false, nextLabel: '' },
  { value: 'struck', label: 'شطب', status: 'مشطوبة', needsNext: false, nextLabel: '' }
] as const;

export type SessionOutcomeValue = (typeof SESSION_OUTCOMES)[number]['value'];

/** عبارات قرار شائعة للتأجيل تملأ حقل القرار بنقرة. */
export const QUICK_DECISIONS = [
  'تأجيل للاطلاع',
  'تأجيل للمذكرات',
  'تأجيل للإعلان',
  'تأجيل لندب خبير',
  'تأجيل لتقديم المستندات',
  'تأجيل للمرافعة',
  'تأجيل للرد'
] as const;

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function toWesternDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => {
    const a = ARABIC_DIGITS.indexOf(ch);
    return String(a >= 0 ? a : PERSIAN_DIGITS.indexOf(ch));
  });
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function isValidISODate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d, 12));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/**
 * يحوّل ما يكتبه المستخدم إلى YYYY-MM-DD أو null إن لم يكن تاريخًا حقيقيًا.
 * يقبل: 2024-5-16 و16/5/2024 و16-5-2024 و2024/5/16 والأرقام العربية، وتاريخ ISO الكامل.
 * التواريخ تُقارن نصيًا في أماكن عدة بالتطبيق، لذلك يجب أن تُخزَّن بصيغة موحدة دائمًا.
 */
export function normalizeDateInput(raw: string): string | null {
  const text = toWesternDigits((raw || '').trim());
  if (!text) return null;
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/.exec(text);
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  let y: number, mo: number, d: number;
  if (iso) { y = Number(iso[1]); mo = Number(iso[2]); d = Number(iso[3]); }
  else if (dmy) { d = Number(dmy[1]); mo = Number(dmy[2]); y = Number(dmy[3]); }
  else return null;
  const out = `${String(y).padStart(4, '0')}-${pad(mo)}-${pad(d)}`;
  return isValidISODate(out) ? out : null;
}

export function formatArabicDate(iso: string): string {
  if (!isValidISODate(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return `${WEEKDAYS[dt.getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}

/** الجمعة والسبت: لا انعقاد فيهما عادةً. */
export function isCourtOffDay(iso: string): boolean {
  if (!isValidISODate(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  return day === 5 || day === 6;
}

/** تاريخ اليوم المحلي بصيغة ISO (لا UTC). */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** هل الحالة تنهي الدعوى؟ «محجوزة للحكم» لا تنهيها (يبقى النطق بالحكم). */
export function isTerminalStatus(status?: string | null): boolean {
  const s = (status || '').trim();
  if (!s) return false;
  if (/محجوز/.test(s)) return false;
  return /منتهية|تم الحكم|صدر حكم|مشطوب|شطب|judged|dismissed|settled/i.test(s);
}

const dateOf = (s: Pick<CourtSession, 'session_date'>) => (s.session_date || '').slice(0, 10);

export function sortSessions<T extends CourtSession>(sessions: T[]): T[] {
  return [...sessions].sort((a, b) =>
    dateOf(a).localeCompare(dateOf(b)) ||
    (a.session_time || '').localeCompare(b.session_time || '') ||
    (a.created_at || '').localeCompare(b.created_at || '') ||
    a.id.localeCompare(b.id)
  );
}

/** رقم الجلسة المتوقع للتاريخ المُدخل (يُحسب عند العرض ولا يُخزَّن). */
export function sessionOrdinal(existing: CourtSession[], date: string): number {
  return existing.filter((s) => dateOf(s) <= date).length + 1;
}

export type DateWarningMode = 'historical' | 'upcoming';

/** تنبيهات (لا موانع) على تاريخ الجلسة. تحتاج إلى تأكيد من المستخدم لا إلى منع. */
export function dateWarnings(opts: {
  date: string;
  mode: DateWarningMode;
  existing: CourtSession[];
  today: string;
  ignoreSessionId?: string;
}): string[] {
  const { date, mode, today, ignoreSessionId } = opts;
  if (!isValidISODate(date)) return [];
  const existing = opts.existing.filter((s) => s.id !== ignoreSessionId);
  const warnings: string[] = [];
  if (isCourtOffDay(date)) warnings.push(`${formatArabicDate(date)} يوم عطلة قضائية عادةً (الجمعة أو السبت)`);
  if (existing.some((s) => dateOf(s) === date)) warnings.push('يوجد للقضية جلسة مسجلة بنفس التاريخ (قد يكون إدخالًا مكررًا)');
  const latest = existing.map(dateOf).filter(Boolean).sort().pop();
  if (latest && date < latest) warnings.push(`التاريخ أقدم من آخر جلسة مسجلة للقضية (${latest})`);
  if (mode === 'historical' && date > today) warnings.push('تاريخ مستقبلي في سجل «جلسة سابقة»');
  if (mode === 'upcoming' && date < today) warnings.push('تاريخ ماضٍ في سجل «جلسة قادمة»');
  return warnings;
}

/**
 * التحقق من تاريخ الجلسة التالية (التأجيل إلى). يُرجع رسالة خطأ أو null.
 * المقارنة تكون مع تاريخ الجلسة الحالية لا مع تاريخ اليوم؛ لذلك يمكن
 * إدخال جلسة تاريخية قديمة، لكن لا يمكن جعل التأجيل في نفس اليوم أو يوم سابق.
 */
export function validateNextDate(opts: {
  sessionDate: string;
  sessionTime?: string;
  nextDate: string;
  nextTime?: string;
}): string | null {
  const { sessionDate, nextDate } = opts;
  if (!isValidISODate(nextDate)) return 'تاريخ الجلسة التالية غير صالح';
  if (nextDate > sessionDate) return null;
  return nextDate === sessionDate
    ? 'لا يجوز تأجيل الجلسة إلى نفس اليوم؛ يجب اختيار يوم لاحق'
    : 'لا يجوز تأجيل الجلسة إلى يوم سابق؛ يجب أن يكون التاريخ لاحقًا لتاريخ الجلسة الحالية';
}

export type ChainPlan =
  | { action: 'prefill'; nextDate: string }          // الجلسة التالية في الماضي: تُدخَل كسجل تاريخي
  | { action: 'create-upcoming'; nextDate: string }  // اليوم أو المستقبل: تُنشأ جلسة قادمة وتنتهي السلسلة
  | { action: 'end' }                                 // حكم أو شطب: لا جلسة تالية
  | { action: 'none' };                               // تأجيل بلا موعد محدد

/** ماذا يحدث بعد حفظ سجل تاريخي؟ */
export function planAfterHistorical(opts: { outcome: SessionOutcomeValue; nextDate?: string | null; today: string }): ChainPlan {
  const outcome = SESSION_OUTCOMES.find((o) => o.value === opts.outcome);
  if (!outcome || !outcome.needsNext) return { action: 'end' };
  if (!opts.nextDate) return { action: 'none' };
  return opts.nextDate >= opts.today
    ? { action: 'create-upcoming', nextDate: opts.nextDate }
    : { action: 'prefill', nextDate: opts.nextDate };
}
