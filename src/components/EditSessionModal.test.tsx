// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getSession: async () => ({ data: {} }) } })
}));

import { db, CourtSession } from '../db/dexieDb';
import { EditSessionModal } from './EditSessionModal';

const base = (over: Partial<CourtSession> = {}): CourtSession => ({
  id: 'S1', office_id: 'o', case_id: 'C1', session_date: '2026-11-02', session_time: '09:30',
  case_status: 'أول جلسة', court_name: 'محكمة أسوان', ...over
});

function open(session: CourtSession) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  const { container } = render(<EditSessionModal isOpen onClose={onClose} session={session} onSaved={onSaved} />);
  const dates = () => Array.from(container.querySelectorAll('input[type="date"]')) as HTMLInputElement[];
  const times = () => Array.from(container.querySelectorAll('input[type="time"]')) as HTMLInputElement[];
  return { onSaved, onClose, dates, times, container };
}
const save = () => fireEvent.click(screen.getByRole('button', { name: /حفظ التعديلات/ }));

beforeEach(async () => {
  await db.sessions.clear();
  await db.pendingOperations.clear();
  window.alert = vi.fn();
  window.confirm = vi.fn(() => true);
});
afterEach(cleanup);

describe('ترحيل الجلسة (EditSessionModal)', () => {
  it('ينشئ الجلسة التالية ويحوّل «أول جلسة» إلى «مؤجلة»', async () => {
    const s = base();
    await db.sessions.add(s);
    const { dates, onSaved } = open(s);
    fireEvent.change(dates()[1], { target: { value: '2026-11-16' } }); // الاثنين
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const rows = (await db.sessions.toArray()).sort((a, b) => a.session_date.localeCompare(b.session_date));
    expect(rows.map((r) => r.session_date)).toEqual(['2026-11-02', '2026-11-16']);
    expect(rows[0].case_status).toBe('مؤجلة');
    expect(new Set(rows.map((r) => r.id)).size).toBe(2);
    const ops = (await db.pendingOperations.toArray()).map((o) => o.operation).sort();
    expect(ops).toEqual(['insert_session', 'update_session']);
  });

  it('يمنع تاريخًا أقدم من الجلسة ويعرض السبب ولا يغيّر شيئًا', async () => {
    const s = base();
    await db.sessions.add(s);
    const { dates, onSaved } = open(s);
    fireEvent.change(dates()[1], { target: { value: '2026-10-30' } });
    // الرسالة الحمراء تظهر تحت الحقل فورًا، والنموذج لا يُرسَل أصلًا (قيد min في المتصفح)
    await screen.findByText(/لاحقًا لتاريخ الجلسة الحالية/);
    save();
    await new Promise((r) => setTimeout(r, 50));
    expect(onSaved).not.toHaveBeenCalled();
    expect(await db.sessions.count()).toBe(1);
    expect(await db.pendingOperations.count()).toBe(0);
  });

  it('يرفض التأجيل في نفس اليوم حتى مع ساعة لاحقة', async () => {
    const s = base();
    await db.sessions.add(s);
    const { dates, times, onSaved } = open(s);
    fireEvent.change(dates()[1], { target: { value: '2026-11-02' } });
    fireEvent.change(times()[1], { target: { value: '09:30' } });
    save();
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();

    fireEvent.change(times()[1], { target: { value: '13:00' } });
    save();
    await new Promise((r) => setTimeout(r, 50));
    expect(onSaved).not.toHaveBeenCalled();
    expect(await db.sessions.count()).toBe(1);
  });

  it('لا يسمح بترحيل ثانٍ إن وُجدت جلسة لاحقة للقضية', async () => {
    const s = base();
    await db.sessions.bulkAdd([s, base({ id: 'S2', session_date: '2026-11-16', case_status: 'مؤجلة' })]);
    const { dates } = open(s);
    await screen.findByText(/للقضية جلسة لاحقة مسجلة/);
    expect(dates()[1].disabled).toBe(true);
    save();
    await waitFor(async () => expect((await db.pendingOperations.count())).toBe(1)); // update_session فقط
    expect(await db.sessions.count()).toBe(2);
  });

  it('يمنع الجمع بين «منتهية بحكم» وجلسة تالية', async () => {
    const s = base();
    await db.sessions.add(s);
    const { dates, container, onSaved } = open(s);
    fireEvent.change(container.querySelector('select') as HTMLSelectElement, { target: { value: 'منتهية بحكم' } });
    fireEvent.change(dates()[1], { target: { value: '2026-11-16' } });
    save();
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(String((window.alert as any).mock.calls[0][0])).toContain('تنهي الدعوى');
    expect(onSaved).not.toHaveBeenCalled();
    expect(await db.sessions.count()).toBe(1);
  });

  it('يطلب تأكيدًا عند جلسة قادمة يوم جمعة، ولا يحفظ إن رُفض التأكيد', async () => {
    const s = base();
    await db.sessions.add(s);
    (window.confirm as any) = vi.fn(() => false);
    const { dates, onSaved } = open(s);
    fireEvent.change(dates()[1], { target: { value: '2026-11-13' } }); // جمعة
    save();
    await waitFor(() => expect(window.confirm).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(await db.sessions.count()).toBe(1);
  });
});
