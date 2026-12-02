import { describe, it, expect } from 'vitest';
import type { CourtSession } from '../db/dexieDb';
import {
  normalizeDateInput, formatArabicDate, isCourtOffDay, isTerminalStatus, dateWarnings,
  validateNextDate, planAfterHistorical, sessionOrdinal, sortSessions, todayISO
} from './sessionSequence';

const S = (id: string, date: string, extra: Partial<CourtSession> = {}): CourtSession => ({
  id, office_id: 'o', case_id: 'C1', session_date: date, case_status: 'مؤجلة', court_name: 'م', ...extra
});

describe('normalizeDateInput', () => {
  it('يوحّد الصيغ المختلفة إلى YYYY-MM-DD', () => {
    expect(normalizeDateInput('2024-5-16')).toBe('2024-05-16');
    expect(normalizeDateInput('16/5/2024')).toBe('2024-05-16');
    expect(normalizeDateInput('16-05-2024')).toBe('2024-05-16');
    expect(normalizeDateInput('2024/05/16')).toBe('2024-05-16');
    expect(normalizeDateInput(' 2024-05-16T22:00:00Z ')).toBe('2024-05-16');
  });
  it('يقبل الأرقام العربية والفارسية', () => {
    expect(normalizeDateInput('١٦/٥/٢٠٢٤')).toBe('2024-05-16');
    expect(normalizeDateInput('۲۰۲۴-۰۵-۱۶')).toBe('2024-05-16');
  });
  it('يرفض ما ليس تاريخًا حقيقيًا', () => {
    expect(normalizeDateInput('2024-13-45')).toBeNull();
    expect(normalizeDateInput('2023-02-29')).toBeNull();
    expect(normalizeDateInput('غدا')).toBeNull();
    expect(normalizeDateInput('')).toBeNull();
    expect(normalizeDateInput('16/5/24')).toBeNull();
  });
  it('يقبل 29 فبراير في سنة كبيسة', () => {
    expect(normalizeDateInput('29/2/2024')).toBe('2024-02-29');
  });
});

describe('تواريخ العرض والعطلة', () => {
  it('يعرض اليوم بالعربية', () => {
    expect(formatArabicDate('2024-05-16')).toBe('الخميس 16 مايو 2024');
  });
  it('يكشف الجمعة والسبت فقط', () => {
    expect(isCourtOffDay('2024-05-17')).toBe(true);  // جمعة
    expect(isCourtOffDay('2024-05-18')).toBe(true);  // سبت
    expect(isCourtOffDay('2024-05-16')).toBe(false); // خميس
  });
  it('todayISO محلي', () => {
    expect(todayISO(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});

describe('isTerminalStatus', () => {
  it('ينهي الدعوى: حكم وشطب بكل الصيغ المستخدمة في التطبيق', () => {
    for (const s of ['منتهية بحكم', 'شطب الدعوى', 'مشطوبة', 'تم الحكم', 'judged', 'dismissed', 'settled']) {
      expect(isTerminalStatus(s)).toBe(true);
    }
  });
  it('لا ينهيها: التأجيل والحجز للحكم', () => {
    for (const s of ['مؤجلة', 'محجوزة للحكم', 'مؤجلة للاطلاع', 'أول جلسة', 'مرافعة', '', undefined]) {
      expect(isTerminalStatus(s as any)).toBe(false);
    }
  });
});

describe('dateWarnings', () => {
  const today = '2026-12-02';
  it('بلا تنبيهات لتاريخ سليم متسلسل', () => {
    const w = dateWarnings({ date: '2026-03-12', mode: 'historical', existing: [S('a', '2026-03-05')], today });
    expect(w).toEqual([]);
  });
  it('ينبّه على الجمعة والتكرار والأقدم من آخر جلسة', () => {
    const w = dateWarnings({ date: '2024-05-17', mode: 'historical', existing: [S('a', '2024-05-17'), S('b', '2024-06-01')], today });
    expect(w.length).toBe(3);
  });
  it('ينبّه على مستقبلي في «سابقة» وماضٍ في «قادمة»', () => {
    expect(dateWarnings({ date: '2027-01-04', mode: 'historical', existing: [], today }).length).toBe(1);
    expect(dateWarnings({ date: '2026-01-05', mode: 'upcoming', existing: [], today }).length).toBe(1);
  });
  it('يتجاهل الجلسة المعدَّلة نفسها', () => {
    const w = dateWarnings({ date: '2026-03-12', mode: 'historical', existing: [S('a', '2026-03-12')], today, ignoreSessionId: 'a' });
    expect(w).toEqual([]);
  });
});

describe('validateNextDate', () => {
  it('يقبل تاريخًا لاحقًا حتى لو كان قبل اليوم (إدخال متأخر)', () => {
    expect(validateNextDate({ sessionDate: '2026-11-01', nextDate: '2026-11-15' })).toBeNull();
  });
  it('يرفض المساوي والأقدم', () => {
    expect(validateNextDate({ sessionDate: '2026-11-01', nextDate: '2026-10-30' })).toContain('لاحقًا');
    expect(validateNextDate({ sessionDate: '2026-11-01', nextDate: '2026-11-01' })).toContain('نفس اليوم');
  });
  it('يرفض تاريخًا غير صالح', () => {
    expect(validateNextDate({ sessionDate: '2026-11-01', nextDate: 'abc' })).toContain('غير صالح');
  });
});

describe('planAfterHistorical', () => {
  const today = '2026-12-02';
  it('تأجيل إلى تاريخ ماضٍ: يعبّئ السجل التالي', () => {
    expect(planAfterHistorical({ outcome: 'adjourn', nextDate: '2026-10-01', today })).toEqual({ action: 'prefill', nextDate: '2026-10-01' });
  });
  it('تأجيل إلى اليوم أو المستقبل: ينشئ جلسة قادمة', () => {
    expect(planAfterHistorical({ outcome: 'adjourn', nextDate: '2026-12-02', today }).action).toBe('create-upcoming');
    expect(planAfterHistorical({ outcome: 'reserved', nextDate: '2027-01-10', today }).action).toBe('create-upcoming');
  });
  it('حكم أو شطب ينهي السلسلة، وتأجيل بلا موعد لا يفعل شيئًا', () => {
    expect(planAfterHistorical({ outcome: 'judged', nextDate: '2026-10-01', today })).toEqual({ action: 'end' });
    expect(planAfterHistorical({ outcome: 'struck', today })).toEqual({ action: 'end' });
    expect(planAfterHistorical({ outcome: 'adjourn', today })).toEqual({ action: 'none' });
  });
});

describe('الترتيب والرقم', () => {
  it('يرتب بالتاريخ ثم الساعة', () => {
    const sorted = sortSessions([S('c', '2026-03-12', { session_time: '09:30' }), S('a', '2026-03-05', { session_time: '09:30' }), S('b', '2026-03-12', { session_time: '08:00' })]);
    expect(sorted.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });
  it('رقم الجلسة المتوقع', () => {
    const ex = [S('a', '2026-03-05'), S('b', '2026-03-12')];
    expect(sessionOrdinal(ex, '2026-03-19')).toBe(3);
    expect(sessionOrdinal(ex, '2026-03-01')).toBe(1);
  });
});
