// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getSession: async () => ({ data: {} }) } })
}));

import { db, CaseStage } from '../db/dexieDb';
import { CreateDocketModal } from './CreateDocketModal';

const CASE = {
  id: 'C1', office_id: 'o', legal_file_id: 'LF1', main_file_code: 'MJ-26-00001-ABCD', case_number: '10 لسنة 2024',
  court_name: 'محكمة أسوان الابتدائية', client_name: 'موكل', stage_kind: 'first_instance', status: 'قيد النظر'
} as unknown as CaseStage;

function renderModal() {
  const onRefreshData = vi.fn();
  const onClose = vi.fn();
  render(
    <CreateDocketModal
      isOpen
      onClose={onClose}
      initialTab="session"
      initialCaseId="C1"
      initialSessionRecordType="historical"
      cases={[CASE]}
      files={[]}
      onRefreshData={onRefreshData}
    />
  );
  return { onRefreshData, onClose };
}

const dateInput = () => screen.getByPlaceholderText('16/5/2024') as HTMLInputElement;
const nextInput = () => screen.getByPlaceholderText('16/6/2024') as HTMLInputElement;
const saveBtn = () => screen.getByRole('button', { name: /حفظ الجلسة وإدخال التالية/ }) as HTMLButtonElement;
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

beforeEach(async () => {
  await db.sessions.clear();
  await db.pendingOperations.clear();
});
afterEach(cleanup);

describe('إدخال تسلسل الجلسات التاريخية', () => {
  it('يوحّد صيغة التاريخ، ويحفظ ويعبّئ السجل التالي من «التأجيل إلى»', async () => {
    renderModal();
    type(dateInput(), '16/5/2024');
    fireEvent.blur(dateInput());
    expect(dateInput().value).toBe('2024-05-16');
    await screen.findByText(/الخميس 16 مايو 2024/);

    fireEvent.click(screen.getByRole('button', { name: 'تأجيل للاطلاع' }));
    type(nextInput(), '٣٠/٥/٢٠٢٤');
    fireEvent.blur(nextInput());
    expect(nextInput().value).toBe('2024-05-30');

    fireEvent.click(saveBtn());
    await waitFor(async () => expect(await db.sessions.count()).toBe(1));

    const [s] = await db.sessions.toArray();
    expect(s.session_date).toBe('2024-05-16');
    expect(s.case_status).toBe('مؤجلة');
    expect(s.decision).toBe('تأجيل للاطلاع');
    const ops = await db.pendingOperations.toArray();
    expect(ops.map((o) => o.operation)).toEqual(['insert_session']);

    // السجل التالي معبّأ، والقرار فارغ، ورقم الرول فارغ
    await waitFor(() => expect(dateInput().value).toBe('2024-05-30'));
    expect((screen.getByPlaceholderText(/حضور أمام الدائرة/) as HTMLTextAreaElement).value).toBe('');
    expect(screen.getByText(/السجل التالي معبّأ/)).toBeTruthy();
  });

  it('«حكم» ينهي السلسلة ولا يُنشئ جلسة تالية', async () => {
    renderModal();
    type(dateInput(), '2024-05-30');
    fireEvent.click(screen.getByRole('button', { name: 'حكم' }));
    expect(screen.queryByPlaceholderText('16/6/2024')).toBeNull(); // لا حقل تأجيل
    fireEvent.click(saveBtn());
    await waitFor(async () => expect(await db.sessions.count()).toBe(1));
    const [s] = await db.sessions.toArray();
    expect(s.case_status).toBe('منتهية بحكم');
    await screen.findByText(/القضية منتهية بهذا القرار/);
    expect(dateInput().value).toBe('');
  });

  it('تأجيل إلى تاريخ مستقبلي ينشئ الجلسة القادمة مباشرة بمعرّفين مختلفين', async () => {
    renderModal();
    type(dateInput(), '2024-06-13');
    type(nextInput(), '2099-01-05');
    fireEvent.click(saveBtn());
    await waitFor(async () => expect(await db.sessions.count()).toBe(2));
    const rows = (await db.sessions.toArray()).sort((a, b) => a.session_date.localeCompare(b.session_date));
    expect(rows.map((r) => r.session_date)).toEqual(['2024-06-13', '2099-01-05']);
    expect(rows[1].case_status).toBe('مؤجلة');
    expect(new Set(rows.map((r) => r.id)).size).toBe(2);
    expect((await db.pendingOperations.count())).toBe(2);
    await screen.findByText(/أُنشئت الجلسة القادمة/);
  });

  it('تاريخ يوم جمعة يتطلب تأكيدًا قبل الحفظ', async () => {
    renderModal();
    type(dateInput(), '17/5/2024'); // جمعة
    await screen.findByText(/يوم عطلة قضائية/);
    expect(saveBtn().disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect(saveBtn().disabled).toBe(false));
  });

  it('تاريخ غير صالح أو تأجيل لتاريخ أقدم يمنع الحفظ', async () => {
    renderModal();
    type(dateInput(), '2024-13-45');
    await screen.findByText(/تاريخ غير صالح/);
    expect(saveBtn().disabled).toBe(true);

    type(dateInput(), '2024-05-16');
    type(nextInput(), '2024-05-10');
    await screen.findByText(/لاحقًا لتاريخ الجلسة الحالية/);
    expect(saveBtn().disabled).toBe(true);
    expect(await db.sessions.count()).toBe(0);
  });

  it('يحذّر من تكرار نفس التاريخ للقضية', async () => {
    await db.sessions.add({
      id: 'S0', office_id: 'o', case_id: 'C1', session_date: '2024-05-16', case_status: 'مؤجلة', court_name: 'م'
    });
    renderModal();
    type(dateInput(), '2024-05-16');
    await screen.findByText(/بنفس التاريخ/);
    expect(saveBtn().disabled).toBe(true);
  });
});
